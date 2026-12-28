import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const EXPECTED_IDS = new Set([
  'chief-cabinets',
  'chief-global-vault',
  'chief-precipitated',
  'chief-archive-evidence',
  'chief-archives-index',
  'chief-board',
  'chief-boards',
  'chief-mission-bindings',
])

const EXPECTED_DIR_EXCLUDES = ['*.lock', '*.tmp', '*.tmp.*', '*.bak', '*.bak-*']

const HARD_EXCLUDED_TOKENS = [
  'chief-state',
  'backups',
  'rollbacks',
  'guard-walls',
  'chief-audit',
  'USER_PROFILE',
  'EMBEDDINGS_CACHE',
  'indexes',
  'state-archive',
  'receipts',
  'waiting',
  'results',
  'teams',
  'voice-inbox',
  'uploads',
  'chief-profile',
  'github-star',
  'agy-hook',
]

test('v4.1.0 WP1: package.json declares fail-closed dsh.dataDirs v2 allowlist (zero runtime deps)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  assert.equal(Object.keys(pkg.dependencies || {}).length, 0, 'dependencies must remain empty')
  assert.equal(pkg.dsh?.dataDirsVersion, 2, 'dsh.dataDirsVersion must be 2')
  const dirs = pkg.dsh?.dataDirs
  assert.ok(Array.isArray(dirs), 'dsh.dataDirs must be an array')
  assert.equal(dirs.length, 8, `Expected exactly 8 allowlisted entries, got ${dirs.length}`)

  const seenIds = new Set()
  const seenPaths = new Set()
  let dirEntryCount = 0

  for (const entry of dirs) {
    assert.ok(entry && typeof entry === 'object', 'Each dataDirs entry must be an object')
    assert.equal(typeof entry.id, 'string')
    assert.ok(entry.id.trim().length > 0)
    assert.ok(EXPECTED_IDS.has(entry.id), `Unexpected dataDirs id: ${entry.id}`)
    assert.equal(seenIds.has(entry.id), false, `Duplicate dataDirs id: ${entry.id}`)
    seenIds.add(entry.id)

    assert.equal(entry.root, 'dshHome', `${entry.id} must use root=dshHome`)
    assert.equal(entry.role, 'config', `${entry.id} must use role=config`)
    assert.equal(typeof entry.path, 'string')
    assert.ok(entry.path.startsWith('chief/'), `${entry.id} path must stay under chief/: ${entry.path}`)
    assert.notEqual(entry.path.replace(/\/+$/, ''), 'chief', 'Top-level chief directory must NOT be allowlisted')
    assert.equal(entry.path.includes('..'), false, `${entry.id} path must not contain ..`)
    assert.equal(entry.path.startsWith('/'), false, `${entry.id} path must not start with /`)
    assert.equal(entry.path.includes('\\'), false, `${entry.id} path must use POSIX slashes`)
    assert.equal(/^[a-zA-Z]:/.test(entry.path), false, `${entry.id} path must not include Windows drive letters`)
    assert.equal(seenPaths.has(entry.path), false, `Duplicate dataDirs path: ${entry.path}`)
    seenPaths.add(entry.path)

    assert.equal(typeof entry.label?.zh, 'string')
    assert.ok(entry.label.zh.trim().length > 0, `${entry.id} missing zh label`)
    assert.equal(typeof entry.label?.en, 'string')
    assert.ok(entry.label.en.trim().length > 0, `${entry.id} missing en label`)

    for (const token of HARD_EXCLUDED_TOKENS) {
      const lowPath = entry.path.toLowerCase()
      const lowTok = token.toLowerCase()
      assert.equal(lowPath.includes(lowTok), false, `${entry.id} path "${entry.path}" hits excluded token "${token}"`)
      const probe = `chief/${token}`
      assert.equal(
        probe.toLowerCase().startsWith(lowPath.replace(/\/+$/, '') + '/'),
        false,
        `${entry.id} directory "${entry.path}" must not cover excluded path "${probe}"`,
      )
    }

    if (!entry.path.endsWith('.json')) {
      dirEntryCount += 1
      assert.ok(Array.isArray(entry.exclude), `${entry.id} directory entry must define exclude array`)
      for (const pat of EXPECTED_DIR_EXCLUDES) {
        assert.ok(entry.exclude.includes(pat), `${entry.id} exclude missing pattern "${pat}"`)
      }
    }
  }

  assert.equal(dirEntryCount, 5, `Expected 5 directory entries requiring exclude guards, got ${dirEntryCount}`)
  assert.equal(seenIds.size, EXPECTED_IDS.size, 'All expected dataDirs IDs must be present')
})

test('v4.1.0 WP1: SECURITY.md, README.md and README.en.md document dsh.dataDirs boundaries', () => {
  const security = fs.readFileSync(path.join(PKG, 'SECURITY.md'), 'utf8')
  const readmeZh = fs.readFileSync(path.join(PKG, 'README.md'), 'utf8')
  const readmeEn = fs.readFileSync(path.join(PKG, 'README.en.md'), 'utf8')

  assert.ok(security.includes('dsh.dataDirs'), 'SECURITY.md must document dsh.dataDirs')
  assert.ok(security.includes('*.bak-*'), 'SECURITY.md must mention *.bak-* exclusion')
  assert.ok(security.includes('chief-state.json'), 'SECURITY.md must list chief-state.json exclusion')
  assert.ok(security.includes('guard-walls.json'), 'SECURITY.md must list guard-walls.json exclusion')
  assert.ok(security.includes('chief-audit.jsonl'), 'SECURITY.md must list chief-audit.jsonl exclusion')
  assert.ok(security.includes('.chief-bundle.zip'), 'SECURITY.md must cross-reference .chief-bundle.zip')

  assert.ok(readmeZh.includes('dsh.dataDirs'), 'README.md must mention dsh.dataDirs')
  assert.ok(readmeZh.includes('.chief-bundle.zip'), 'README.md must mention .chief-bundle.zip')
  assert.ok(readmeEn.includes('dsh.dataDirs'), 'README.en.md must mention dsh.dataDirs')
  assert.ok(readmeEn.includes('.chief-bundle.zip'), 'README.en.md must mention .chief-bundle.zip')
})
