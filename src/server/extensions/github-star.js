/**
 * github-star.js — gluztm/dsh-chief 公开 Star 数拉取与本机 `gh` CLI 一键直连点星同步
 *
 * 【设计说明（方案 1 混搭双模）】
 *   1. 公开总数：优先实时抓取 GitHub 零缓存轻量网页端点（`hovercard` `max-age=0` -> 主页 HTML `"stargazerCount"`），
 *      彻底绕开 `api.github.com` 60 秒边缘 CDN 缓存且不消耗每小时 60 次匿名 API 配额；失败时自动回退
 *      `https://api.github.com/repos/gluztm/dsh-chief`（支持 `DSH_CHIEF_GITHUB_API_BASE` / `DSH_CHIEF_GITHUB_WEB_BASE` 测试注入）。
 *   2. 个人同步与直连点星：当用户本机已安装且登录官方 GitHub CLI（`gh`）时，仅通过宿主沙箱
 *      `subprocess.spawn` 调用 `/user/starred/gluztm/dsh-chief` 读取真实已点/未点状态；
 *      用户主动点击星标时可直接在面板内 `PUT` 点亮（已点亮时默认直接打开仓库避免误取消，
 *      显式传入 `desired: false` 时才执行 `DELETE`）。
 *   3. 严格遵守安全边界：绝不引入 `node:child_process`，绝不读取或缓存任何用户 Token，
 *      未登录/无 `gh` 时零感知优雅降级为「跳转 GitHub 仓库网页」。
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const GITHUB_OWNER = 'gluztm'
export const GITHUB_REPO = 'dsh-chief'
export const GITHUB_REPO_SLUG = `${GITHUB_OWNER}/${GITHUB_REPO}`
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO_SLUG}`

const PUBLIC_TTL_MS = 30 * 60 * 1000
const PERSONAL_TTL_MS = 2 * 60 * 1000

const publicCache = { at: 0, count: null, source: '' }
const ghCache = { at: 0, envSig: '', starred: null, ghAuthenticated: false, ghBin: '' }
let inProcessStarSyncSeq = 0

function starStateFilePath() {
  const customDir = String(process.env.DSH_CHIEF_DATA_DIR || '').trim()
  if (customDir) return path.join(customDir, 'github-star-state.json')
  const dshHome = String(process.env.DSH_HOME || '').trim() || path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'chief', 'github-star-state.json')
}

export function readPersistedLocalStar() {
  try {
    const file = starStateFilePath()
    if (!fs.existsSync(file)) return null
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object') return null
    const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
    const state = parsed.state === 'starred' || parsed.state === 'unstarred'
      ? parsed.state
      : (parsed.starred ? 'starred' : 'unstarred')
    return {
      state,
      starred: state === 'starred',
      revision: Number(parsed.revision) > 0 ? Math.round(Number(parsed.revision)) : 1,
      clientSeq: Number(parsed.clientSeq) > 0 ? Math.round(Number(parsed.clientSeq)) : 0,
      serverSeq: Number(parsed.serverSeq) > 0 ? Math.round(Number(parsed.serverSeq)) : 0,
      serverPid: Number(parsed.serverPid) > 0 ? Math.round(Number(parsed.serverPid)) : 0,
      litAt: Number(parsed.litAt) > 0 ? Math.round(Number(parsed.litAt)) : 0,
      litCount: numOrNull(parsed.litCount),
      lastKnownCount: numOrNull(parsed.lastKnownCount),
      updatedAt: Number(parsed.updatedAt) > 0 ? Math.round(Number(parsed.updatedAt)) : 0,
    }
  } catch {
    return null
  }
}

export function writePersistedLocalStarWithMeta({
  starred = false,
  litCount = null,
  lastKnownCount = null,
  syncSeq = 0,
  serverSeq = 0,
} = {}) {
  const prev = readPersistedLocalStar()
  const reqClientSeq = (typeof syncSeq === 'number' && Number.isFinite(syncSeq) && syncSeq > 0) ? Math.round(syncSeq) : 0
  const reqServerSeq = (typeof serverSeq === 'number' && Number.isFinite(serverSeq) && serverSeq > 0) ? Math.round(serverSeq) : 0

  if (prev) {
    if (reqClientSeq > 0 && prev.clientSeq > 0) {
      if (reqClientSeq < prev.clientSeq) {
        return { ok: true, persisted: true, stale: true, data: prev, error: '' }
      }
      if (
        reqClientSeq === prev.clientSeq
        && reqServerSeq > 0
        && prev.serverPid === process.pid
        && prev.serverSeq > 0
        && reqServerSeq < prev.serverSeq
      ) {
        return { ok: true, persisted: true, stale: true, data: prev, error: '' }
      }
    } else if (reqServerSeq > 0 && prev.serverPid === process.pid && prev.serverSeq > 0 && reqServerSeq < prev.serverSeq) {
      return { ok: true, persisted: true, stale: true, data: prev, error: '' }
    }
  }

  try {
    const file = starStateFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const now = Date.now()
    const cleanNum = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
    const nextRevision = (prev && prev.revision > 0 ? prev.revision : 0) + 1
    const nextClientSeq = reqClientSeq > 0
      ? Math.max(reqClientSeq, prev ? prev.clientSeq : 0)
      : (prev ? prev.clientSeq : 0)
    const nextServerSeq = reqServerSeq > 0
      ? Math.max(reqServerSeq, prev && prev.serverPid === process.pid ? prev.serverSeq : 0)
      : (++inProcessStarSyncSeq)
    const next = {
      state: Boolean(starred) ? 'starred' : 'unstarred',
      starred: Boolean(starred),
      revision: nextRevision,
      clientSeq: nextClientSeq,
      serverSeq: nextServerSeq,
      serverPid: process.pid,
      litAt: Boolean(starred) ? ((prev && prev.starred && prev.litAt > 0) ? prev.litAt : now) : 0,
      litCount: Boolean(starred) ? (cleanNum(litCount) ?? (prev ? prev.litCount : null)) : null,
      lastKnownCount: cleanNum(lastKnownCount) ?? cleanNum(litCount) ?? (prev ? prev.lastKnownCount : null),
      updatedAt: now,
    }
    const tmp = `${file}.tmp.${process.pid}.${Math.random().toString(16).slice(2, 8)}`
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8')
    try {
      fs.renameSync(tmp, file)
    } catch {
      try { fs.rmSync(tmp, { force: true }) } catch {}
      fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8')
    }
    return { ok: true, persisted: true, stale: false, data: next, error: '' }
  } catch (err) {
    return {
      ok: false,
      persisted: false,
      stale: false,
      data: prev,
      error: String(err && err.message ? err.message : err || 'star_persist_failed'),
    }
  }
}

export function writePersistedLocalStar(opts = {}) {
  const res = writePersistedLocalStarWithMeta(opts)
  return res.ok ? res.data : null
}

function isFileSafe(p) {
  if (!p) return false
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

export function probeLocalGhBinary() {
  const override = String(process.env.DSH_CHIEF_GH_BIN || '').trim()
  if (override) {
    return isFileSafe(override) ? override : ''
  }

  const names = process.platform === 'win32'
    ? ['gh.exe', 'gh.cmd', 'gh.bat', 'gh']
    : ['gh']

  const rawPath = String(process.env.PATH || '')
  if (rawPath) {
    for (const dir of rawPath.split(path.delimiter)) {
      const clean = dir.trim().replace(/^"+|"+$/g, '')
      if (!clean) continue
      for (const name of names) {
        const full = path.join(clean, name)
        if (isFileSafe(full)) return full
      }
    }
  }

  const home = os.homedir()
  const localApp = String(process.env.LOCALAPPDATA || '')
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\GitHub CLI\\gh.exe',
        'C:\\Program Files (x86)\\GitHub CLI\\gh.exe',
        localApp ? path.join(localApp, 'Programs', 'GitHub CLI', 'gh.exe') : '',
        path.join(home, 'scoop', 'shims', 'gh.exe'),
        path.join(home, 'scoop', 'shims', 'gh.cmd'),
      ]
    : [
        '/opt/homebrew/bin/gh',
        '/usr/local/bin/gh',
        path.join(home, '.local', 'bin', 'gh'),
      ]

  for (const c of candidates) {
    if (c && isFileSafe(c)) return c
  }
  return ''
}

function resolveGhArgv(ghBin, args = []) {
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(ghBin)) {
    return [process.env.ComSpec || 'cmd.exe', '/d', '/s', '/c', ghBin, ...args]
  }
  return [ghBin, ...args]
}

async function runGhViaSubprocess(subprocessSvc, ghBin, args = [], timeoutMs = 5500) {
  if (!subprocessSvc || typeof subprocessSvc.spawn !== 'function' || !ghBin) {
    return { ok: false, exitCode: -1, stdout: '', stderr: 'subprocess unavailable' }
  }
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
  const outChunks = []
  const errChunks = []
  let handle = null
  let timer = null

  try {
    handle = subprocessSvc.spawn({
      argv: resolveGhArgv(ghBin, args),
      cwd: os.tmpdir(),
      graceMs: 1500,
      ...(ac ? { signal: ac.signal } : {}),
      stdio: { stdout: 'pipe', stderr: 'pipe' },
    })
    if (!handle || !handle.done) {
      return { ok: false, exitCode: -1, stdout: '', stderr: 'invalid spawn handle' }
    }
    try { handle.stdout?.on?.('data', c => outChunks.push(Buffer.isBuffer(c) ? c.toString('utf8') : String(c || ''))) } catch {}
    try { handle.stderr?.on?.('data', c => errChunks.push(Buffer.isBuffer(c) ? c.toString('utf8') : String(c || ''))) } catch {}

    const raceList = [Promise.resolve(handle.done)]
    if (timeoutMs > 0) {
      raceList.push(new Promise((resolve) => {
        timer = setTimeout(() => {
          try { if (ac) ac.abort() } catch {}
          try { if (typeof handle.terminate === 'function') handle.terminate() } catch {}
          resolve({ exitCode: 124, timedOut: true })
        }, timeoutMs)
      }))
    }

    const doneRes = await Promise.race(raceList)
    const exitCode = Number(doneRes && doneRes.exitCode)
    return {
      ok: !doneRes?.timedOut && exitCode === 0,
      exitCode: Number.isFinite(exitCode) ? exitCode : -1,
      stdout: outChunks.join('').trim(),
      stderr: errChunks.join('').trim(),
      timedOut: Boolean(doneRes && doneRes.timedOut),
    }
  } catch (err) {
    return {
      ok: false,
      exitCode: -1,
      stdout: '',
      stderr: String((err && err.message) || err || 'gh failed'),
    }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

function parseHovercardExactStars(html) {
  if (typeof html !== 'string' || !html) return null
  const slugEscaped = GITHUB_REPO_SLUG.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`href=["']\\/${slugEscaped}\\/stargazers["'][\\s\\S]*?<\\/svg>\\s*([^<]+?)\\s*<\\/a>`, 'i')
  const m = html.match(re)
  if (!m) return null
  const token = String(m[1] || '').replace(/\s+/g, '').trim()
  if (!/^\d[\d,]*$/.test(token)) return null
  const n = Number(token.replace(/,/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

function parseRepoHtmlExactStars(html) {
  if (typeof html !== 'string' || !html) return null
  const m = html.match(/"stargazerCount"\s*:\s*(\d+)/)
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

async function fetchWithTimeout(url, headers, timeoutMs) {
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = setTimeout(() => {
    try { if (ac) ac.abort() } catch {}
  }, timeoutMs)
  try {
    return await fetch(url, {
      headers,
      ...(ac ? { signal: ac.signal } : {}),
    })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fetchFromGithubWebLive() {
  const webBase = String(process.env.DSH_CHIEF_GITHUB_WEB_BASE || 'https://github.com').replace(/\/+$/, '')
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'

  const hoverResp = await fetchWithTimeout(
    `${webBase}/${GITHUB_REPO_SLUG}/hovercard`,
    {
      Accept: 'text/html',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': ua,
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
    3000,
  )
  if (hoverResp && hoverResp.ok) {
    try {
      const hoverCount = parseHovercardExactStars(await hoverResp.text())
      if (hoverCount !== null) return { count: hoverCount, source: 'hovercard' }
    } catch {}
  }

  const pageResp = await fetchWithTimeout(
    `${webBase}/${GITHUB_REPO_SLUG}`,
    {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent': ua,
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
    4200,
  )
  if (pageResp && pageResp.ok) {
    try {
      const htmlCount = parseRepoHtmlExactStars(await pageResp.text())
      if (htmlCount !== null) return { count: htmlCount, source: 'repo_html' }
    } catch {}
  }

  return null
}

async function fetchFromGithubApi(apiBase) {
  const resp = await fetchWithTimeout(
    `${apiBase}/repos/${GITHUB_REPO_SLUG}`,
    {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'dsh-chief-plugin',
    },
    3500,
  )
  if (!resp || !resp.ok) return null
  try {
    const data = await resp.json()
    const raw = data && typeof data.stargazers_count === 'number' ? data.stargazers_count : null
    if (raw !== null && Number.isFinite(raw) && raw >= 0) {
      return { count: Math.round(raw), source: 'api' }
    }
  } catch {}
  return null
}

export async function fetchPublicStarCount({ force = false } = {}) {
  if (process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH === '1') {
    return publicCache.count
  }
  const now = Date.now()
  if (!force && publicCache.count !== null && (now - publicCache.at) < PUBLIC_TTL_MS) {
    return publicCache.count
  }
  const rawCustomApiBase = String(process.env.DSH_CHIEF_GITHUB_API_BASE || '').trim()
  const hasCustomApiBase = Boolean(rawCustomApiBase)
  const hasCustomWebBase = Boolean(String(process.env.DSH_CHIEF_GITHUB_WEB_BASE || '').trim())
  const apiBase = (rawCustomApiBase || 'https://api.github.com').replace(/\/+$/, '')

  const picked = (hasCustomApiBase && !hasCustomWebBase)
    ? (await fetchFromGithubApi(apiBase))
    : ((await fetchFromGithubWebLive()) || (await fetchFromGithubApi(apiBase)))

  if (picked && typeof picked.count === 'number' && Number.isFinite(picked.count) && picked.count >= 0) {
    publicCache.count = Math.round(picked.count)
    publicCache.at = Date.now()
    publicCache.source = picked.source || ''
  }
  return publicCache.count
}

async function queryPersonalGhStar({ subprocessSvc, ghBin, force = false } = {}) {
  const now = Date.now()
  const envSig = `${ghBin}|${process.env.DSH_CHIEF_GH_BIN || ''}`
  if (!force && ghCache.envSig === envSig && (now - ghCache.at) < PERSONAL_TTL_MS) {
    return {
      starred: ghCache.starred,
      ghAuthenticated: ghCache.ghAuthenticated,
    }
  }

  const res = await runGhViaSubprocess(
    subprocessSvc,
    ghBin,
    ['api', `/user/starred/${GITHUB_REPO_SLUG}`],
    5000,
  )
  const combined = `${res.stdout}\n${res.stderr}`
  if (res.ok && res.exitCode === 0) {
    ghCache.at = Date.now()
    ghCache.envSig = envSig
    ghCache.ghBin = ghBin
    ghCache.ghAuthenticated = true
    ghCache.starred = true
    return { starred: true, ghAuthenticated: true }
  }
  if (/404|not found/i.test(combined)) {
    ghCache.at = Date.now()
    ghCache.envSig = envSig
    ghCache.ghBin = ghBin
    ghCache.ghAuthenticated = true
    ghCache.starred = false
    return { starred: false, ghAuthenticated: true }
  }
  ghCache.at = Date.now()
  ghCache.envSig = envSig
  ghCache.ghBin = ghBin
  ghCache.ghAuthenticated = false
  ghCache.starred = null
  return { starred: null, ghAuthenticated: false }
}

export async function getGithubStarStatus({
  subprocessSvc = null,
  checkPersonal = false,
  force = false,
  syncLocalStar = null,
  syncSeq = 0,
} = {}) {
  const ghBin = probeLocalGhBinary()
  const ghAvailable = Boolean(ghBin && subprocessSvc && typeof subprocessSvc.spawn === 'function')
  // 在任何异步网络请求之前先同步分配单调序号，防止并发乱序回包覆写最新取消/点亮操作
  let persisted = readPersistedLocalStar()
  if (persisted && persisted.serverPid === process.pid && persisted.serverSeq > inProcessStarSyncSeq) {
    inProcessStarSyncSeq = persisted.serverSeq
  }
  const reqServerSeq = ++inProcessStarSyncSeq
  const reqClientSeq = (typeof syncSeq === 'number' && Number.isFinite(syncSeq) && syncSeq > 0) ? Math.round(syncSeq) : 0
  const starCount = await fetchPublicStarCount({ force })

  persisted = readPersistedLocalStar()
  let persistStatus = 'unchanged'
  let persistedOk = true
  let writeError = ''
  if (typeof syncLocalStar === 'boolean') {
    const w = writePersistedLocalStarWithMeta({
      starred: syncLocalStar,
      litCount: starCount,
      lastKnownCount: starCount,
      syncSeq: reqClientSeq,
      serverSeq: reqServerSeq,
    })
    persisted = w.data
    if (!w.ok) {
      persistedOk = false
      persistStatus = 'failed'
      writeError = w.error || 'star_persist_failed'
    } else if (w.stale) {
      persistStatus = 'stale_ignored'
    } else {
      persistStatus = 'saved'
    }
  }

  let starred = null
  let ghAuthenticated = false
  if (checkPersonal && ghAvailable) {
    const personal = await queryPersonalGhStar({ subprocessSvc, ghBin, force })
    starred = personal.starred
    ghAuthenticated = personal.ghAuthenticated
    if (ghAuthenticated && typeof starred === 'boolean') {
      const w = writePersistedLocalStarWithMeta({
        starred,
        litCount: starCount,
        lastKnownCount: starCount,
        syncSeq: reqClientSeq,
        serverSeq: reqServerSeq,
      })
      persisted = w.data
      if (!w.ok) {
        persistedOk = false
        persistStatus = 'failed'
        writeError = w.error || 'star_persist_failed'
      } else if (w.stale) {
        persistStatus = 'stale_ignored'
      } else {
        persistStatus = 'saved'
      }
    }
  }

  const persistedStarred = Boolean(persisted && persisted.starred === true)
  const persistedState = persisted ? persisted.state : 'unset'
  return {
    ok: true,
    repo: GITHUB_REPO_SLUG,
    repoUrl: GITHUB_REPO_URL,
    starCount,
    starSource: publicCache.source || '',
    starred,
    persistedStarred,
    persistedState,
    persistedRevision: persisted ? persisted.revision : 0,
    persisted: persistedOk,
    persistStatus,
    ...(writeError ? { writeError } : {}),
    ghAvailable,
    ghAuthenticated,
    syncedVia: ghAuthenticated ? 'gh' : 'public',
    checkedAt: Date.now(),
  }
}

export async function toggleGithubStar({
  subprocessSvc = null,
  desired = null,
} = {}) {
  const ghBin = probeLocalGhBinary()
  const ghAvailable = Boolean(ghBin && subprocessSvc && typeof subprocessSvc.spawn === 'function')
  const starCountBefore = await fetchPublicStarCount({ force: false })

  if (!ghAvailable) {
    return {
      ok: true,
      mode: 'web_fallback',
      reason: 'gh_unavailable',
      repo: GITHUB_REPO_SLUG,
      repoUrl: GITHUB_REPO_URL,
      fallbackUrl: GITHUB_REPO_URL,
      starred: null,
      ghAvailable: false,
      ghAuthenticated: false,
      starCount: starCountBefore,
      syncedVia: 'public',
    }
  }

  const cur = await queryPersonalGhStar({ subprocessSvc, ghBin, force: true })
  if (!cur.ghAuthenticated) {
    return {
      ok: true,
      mode: 'web_fallback',
      reason: 'gh_auth_required',
      repo: GITHUB_REPO_SLUG,
      repoUrl: GITHUB_REPO_URL,
      fallbackUrl: GITHUB_REPO_URL,
      starred: null,
      ghAvailable: true,
      ghAuthenticated: false,
      starCount: starCountBefore,
      syncedVia: 'public',
    }
  }

  if (desired === null && cur.starred === true) {
    return {
      ok: true,
      mode: 'already_starred',
      changed: false,
      repo: GITHUB_REPO_SLUG,
      repoUrl: GITHUB_REPO_URL,
      starred: true,
      ghAvailable: true,
      ghAuthenticated: true,
      starCount: starCountBefore,
      syncedVia: 'gh',
    }
  }

  const targetState = typeof desired === 'boolean' ? desired : true
  if (targetState === cur.starred) {
    return {
      ok: true,
      mode: 'gh_direct',
      changed: false,
      repo: GITHUB_REPO_SLUG,
      repoUrl: GITHUB_REPO_URL,
      starred: cur.starred,
      ghAvailable: true,
      ghAuthenticated: true,
      starCount: starCountBefore,
      syncedVia: 'gh',
    }
  }

  const method = targetState ? 'PUT' : 'DELETE'
  const mutRes = await runGhViaSubprocess(
    subprocessSvc,
    ghBin,
    ['api', '-X', method, `/user/starred/${GITHUB_REPO_SLUG}`],
    5500,
  )

  if (!mutRes.ok || mutRes.exitCode !== 0) {
    return {
      ok: true,
      mode: 'web_fallback',
      reason: 'gh_mutation_failed',
      repo: GITHUB_REPO_SLUG,
      repoUrl: GITHUB_REPO_URL,
      fallbackUrl: GITHUB_REPO_URL,
      starred: null,
      ghAvailable: true,
      ghAuthenticated: false,
      starCount: starCountBefore,
      syncedVia: 'public',
    }
  }

  ghCache.at = Date.now()
  ghCache.envSig = `${ghBin}|${process.env.DSH_CHIEF_GH_BIN || ''}`
  ghCache.ghBin = ghBin
  ghCache.ghAuthenticated = true
  ghCache.starred = targetState

  let nextCount = starCountBefore
  if (typeof nextCount === 'number') {
    nextCount = targetState ? nextCount + 1 : Math.max(0, nextCount - 1)
    publicCache.count = nextCount
    publicCache.at = Date.now()
  }

  const writeRes = writePersistedLocalStarWithMeta({
    starred: targetState,
    litCount: nextCount,
    lastKnownCount: nextCount,
  })
  const actualPersisted = Boolean(writeRes.data && writeRes.data.starred === true)

  return {
    ok: true,
    mode: 'gh_direct',
    changed: true,
    repo: GITHUB_REPO_SLUG,
    repoUrl: GITHUB_REPO_URL,
    starred: targetState,
    persistedStarred: writeRes.ok ? actualPersisted : false,
    persistedState: writeRes.data ? writeRes.data.state : 'unset',
    persistedRevision: writeRes.data ? writeRes.data.revision : 0,
    persisted: writeRes.ok,
    persistStatus: writeRes.ok ? (writeRes.stale ? 'stale_ignored' : 'saved') : 'failed',
    ...(writeRes.ok ? {} : { writeError: writeRes.error }),
    ghAvailable: true,
    ghAuthenticated: true,
    starCount: nextCount,
    syncedVia: 'gh',
  }
}

export function resetGithubStarCacheForTests() {
  publicCache.at = 0
  publicCache.count = null
  publicCache.source = ''
  ghCache.at = 0
  ghCache.envSig = ''
  ghCache.starred = null
  ghCache.ghAuthenticated = false
  ghCache.ghBin = ''
}
