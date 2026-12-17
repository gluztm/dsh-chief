import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const PKG = path.resolve(path.dirname(__filename), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

if (!isMainThread) {
  const { task, tmpRoot, sharedFile, ctrlSab } = workerData
  const ctrl = ctrlSab ? new Int32Array(ctrlSab) : null
  const warnings = []
  const origWarn = console.warn
  console.warn = (...args) => {
    warnings.push(args.map(a => String(a)).join(' '))
  }

  try {
    if (task === 'p0_3_groupA_rename') {
      // Wait until save worker holds cabFile.lock before renameCabinet starts acquiring regFile.lock
      Atomics.wait(ctrl, 1, 0, 2000)
      const origOpenSync = fs.openSync
      let regLockCount = 0
      fs.openSync = function patchedOpenSync(p, flags, mode) {
        const fd = origOpenSync.call(fs, p, flags, mode)
        if (String(p).endsWith('registry.json.lock') && flags === 'wx') {
          regLockCount += 1
          // 1st lock is initial ensureProjectCabinet(); 2nd lock is mutateCabinetRegistry() holding regFile while calling acquireFileLock(cabFile)
          if (regLockCount === 2) {
            Atomics.store(ctrl, 0, 1)
            Atomics.notify(ctrl, 0)
          }
        }
        return fd
      }
      const { mutateCabinetRegistry } = await import(modUrl('src/server/memory/archive-cabinets.js'))
      const res = mutateCabinetRegistry(
        { op: 'renameCabinet', cabinetId: workerData.cabinetId, name: 'Renamed-By-Worker', rootSessionId: workerData.sid },
        { customSharedBoardFile: sharedFile, rootSessionId: workerData.sid, vaultScope: 'session' },
      )
      fs.openSync = origOpenSync
      parentPort.postMessage({ ok: true, res, warnings })
    } else if (task === 'p0_3_groupA_save') {
      const origOpenSync = fs.openSync
      let signaled = false
      fs.openSync = function patchedOpenSync(p, flags, mode) {
        const fd = origOpenSync.call(fs, p, flags, mode)
        const sp = String(p)
        if (!signaled && sp.endsWith('.json.lock') && !sp.endsWith('registry.json.lock') && flags === 'wx') {
          signaled = true
          Atomics.store(ctrl, 1, 1)
          Atomics.notify(ctrl, 1)
          Atomics.wait(ctrl, 0, 0, 1500)
        }
        return fd
      }
      const { mutateArchive } = await import(modUrl('src/server/memory/dossier-mutations.js'))
      const res = mutateArchive(
        { op: 'save', title: 'GroupA Concurrent Save', body: 'group A body', rootSessionId: workerData.sid, vaultScope: 'session' },
        { customSharedBoardFile: sharedFile, rootSessionId: workerData.sid, vaultScope: 'session' },
      )
      fs.openSync = origOpenSync
      parentPort.postMessage({ ok: true, res, warnings })
    } else if (task === 'p0_3_groupB_copyToGlobal' || task === 'p0_3_groupB_copyToSession') {
      const isToGlobal = task === 'p0_3_groupB_copyToGlobal'
      const mySlot = isToGlobal ? 0 : 1
      const otherSlot = isToGlobal ? 1 : 0
      const origOpenSync = fs.openSync
      let signaled = false
      fs.openSync = function patchedOpenSync(p, flags, mode) {
        const fd = origOpenSync.call(fs, p, flags, mode)
        const sp = String(p)
        if (!signaled && sp.endsWith('.json.lock') && !sp.endsWith('registry.json.lock') && flags === 'wx') {
          signaled = true
          Atomics.store(ctrl, mySlot, 1)
          Atomics.notify(ctrl, mySlot)
          Atomics.wait(ctrl, otherSlot, 0, 600)
        }
        return fd
      }
      const { mutateArchive } = await import(modUrl('src/server/memory/dossier-mutations.js'))
      const res = mutateArchive(
        isToGlobal
          ? { op: 'copyToGlobal', archiveId: workerData.itemId, rootSessionId: workerData.sid, vaultScope: 'session' }
          : { op: 'copyToSession', archiveId: workerData.itemId, rootSessionId: workerData.sid, vaultScope: 'global' },
        { customSharedBoardFile: sharedFile, rootSessionId: workerData.sid, vaultScope: isToGlobal ? 'session' : 'global' },
      )
      fs.openSync = origOpenSync
      parentPort.postMessage({ ok: true, res, warnings })
    } else if (task === 'p1_6_board_lock_timeout') {
      const { createBoardStore } = await import(modUrl('src/server/board/board-store.js'))
      const store = createBoardStore({ resolveRootSessionId: sid => sid })
      let threw = false
      let errMsg = ''
      try {
        const rel = store.acquireBoardLock(workerData.targetFile)
        rel()
      } catch (err) {
        threw = true
        errMsg = err && err.message ? err.message : String(err)
      }
      parentPort.postMessage({ ok: true, threw, errMsg, warnings })
    } else if (task === 'p1_6_archive_lock_timeout') {
      const { acquireFileLock } = await import(modUrl('src/server/memory/archive-core.js'))
      let threw = false
      let errMsg = ''
      try {
        const rel = acquireFileLock(workerData.targetFile)
        rel()
      } catch (err) {
        threw = true
        errMsg = err && err.message ? err.message : String(err)
      }
      parentPort.postMessage({ ok: true, threw, errMsg, warnings })
    }
  } catch (err) {
    parentPort.postMessage({ ok: false, error: err && err.stack ? err.stack : String(err), warnings })
  } finally {
    console.warn = origWarn
  }
  process.exit(0)
}

function runWorker(workerData) {
  return new Promise((resolve, reject) => {
    const w = new Worker(__filename, { workerData })
    let settled = false
    w.on('message', msg => {
      settled = true
      resolve(msg)
    })
    w.on('error', err => {
      if (!settled) {
        settled = true
        reject(err)
      }
    })
    w.on('exit', code => {
      if (!settled) {
        settled = true
        reject(new Error(`worker exited with code ${code} without message`))
      }
    })
  })
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-xiaoke-locks-'))
const prevDshHome = process.env.DSH_HOME
process.env.DSH_HOME = tmpRoot

try {
  const { ensureProjectCabinet, loadArchiveStore, loadGlobalVaultRaw } = await import(modUrl('src/server/memory/archive-cabinets.js'))
  const { mutateArchive } = await import(modUrl('src/server/memory/dossier-mutations.js'))
  const { createBoardStore } = await import(modUrl('src/server/board/board-store.js'))

  const failures = []
  const runSection = async (label, fn) => {
    try {
      await fn()
    } catch (err) {
      const msg = err && err.message ? err.message : String(err)
      console.error(`[FAIL ${label}] ${msg}`)
      failures.push(`${label}: ${msg}`)
    }
  }

  // =========================================================================
  // 1. P0-3 Group A: regFile <-> cabFile AB-BA lock order inversion
  // =========================================================================
  await runSection('P0-3 Group A', async () => {
    const sharedA = path.join(tmpRoot, 'groupA', 'board.json')
    const sidA = 'sess-group-a'
    const resolvedA = ensureProjectCabinet({ customSharedBoardFile: sharedA, rootSessionId: sidA, vaultScope: 'session' })
    const seedA = mutateArchive(
      { op: 'save', title: 'Seed A', body: 'seed body A', rootSessionId: sidA, vaultScope: 'session' },
      { customSharedBoardFile: sharedA, rootSessionId: sidA, vaultScope: 'session' },
    )
    assert.equal(seedA.ok, true)

    const ctrlA = new SharedArrayBuffer(8)
    const t0 = Date.now()
    const [rRename, rSave] = await Promise.all([
      runWorker({ task: 'p0_3_groupA_rename', tmpRoot, sharedFile: sharedA, sid: sidA, cabinetId: resolvedA.cabinetId, ctrlSab: ctrlA }),
      runWorker({ task: 'p0_3_groupA_save', tmpRoot, sharedFile: sharedA, sid: sidA, ctrlSab: ctrlA }),
    ])
    const elapsedA = Date.now() - t0
    assert.equal(rRename.ok, true, `Group A rename worker error: ${rRename.error}`)
    assert.equal(rSave.ok, true, `Group A save worker error: ${rSave.error}`)
    assert.equal(rRename.res.ok, true, 'Group A renameCabinet must succeed')
    assert.equal(rSave.res.ok, true, 'Group A mutateArchive save must succeed')
    const warnA = [...rRename.warnings, ...rSave.warnings].filter(w => w.includes('timed out'))
    assert.equal(warnA.length, 0, `P0-3 Group A AB-BA deadlock/timeout detected (${elapsedA}ms): ${warnA.join(' | ')}`)
    assert.ok(elapsedA < 5000, `P0-3 Group A took too long (${elapsedA}ms), indicates lock contention/deadlock`)
    console.log(`[P0-3 Group A PASS] regFile/cabFile concurrent rename+save finished in ${elapsedA}ms with 0 lock timeouts`)
  })

  // =========================================================================
  // 2. P0-3 Group B: session <-> global AB-BA lock order inversion
  // =========================================================================
  await runSection('P0-3 Group B', async () => {
    const sharedB = path.join(tmpRoot, 'groupB', 'board.json')
    const sidB = 'sess-group-b'
    const sItem = mutateArchive(
      { op: 'save', title: 'Session-To-Global Doc', body: 'from session', rootSessionId: sidB, vaultScope: 'session' },
      { customSharedBoardFile: sharedB, rootSessionId: sidB, vaultScope: 'session' },
    )
    const gItem = mutateArchive(
      { op: 'save', title: 'Global-To-Session Doc', body: 'from global', rootSessionId: sidB, vaultScope: 'global' },
      { customSharedBoardFile: sharedB, rootSessionId: sidB, vaultScope: 'global' },
    )
    assert.equal(sItem.ok, true)
    assert.equal(gItem.ok, true)

    const ctrlB = new SharedArrayBuffer(8)
    const t0 = Date.now()
    const [rToGlobal, rToSession] = await Promise.all([
      runWorker({ task: 'p0_3_groupB_copyToGlobal', tmpRoot, sharedFile: sharedB, sid: sidB, itemId: sItem.item.id, ctrlSab: ctrlB }),
      runWorker({ task: 'p0_3_groupB_copyToSession', tmpRoot, sharedFile: sharedB, sid: sidB, itemId: gItem.item.id, ctrlSab: ctrlB }),
    ])
    const elapsedB = Date.now() - t0
    assert.equal(rToGlobal.ok, true, `Group B copyToGlobal worker error: ${rToGlobal.error}`)
    assert.equal(rToSession.ok, true, `Group B copyToSession worker error: ${rToSession.error}`)
    assert.equal(rToGlobal.res.ok, true, 'Group B copyToGlobal must succeed')
    assert.equal(rToSession.res.ok, true, 'Group B copyToSession must succeed')
    const warnB = [...rToGlobal.warnings, ...rToSession.warnings].filter(w => w.includes('timed out'))
    assert.equal(warnB.length, 0, `P0-3 Group B AB-BA deadlock/timeout detected (${elapsedB}ms): ${warnB.join(' | ')}`)
    assert.ok(elapsedB < 5000, `P0-3 Group B took too long (${elapsedB}ms), indicates lock contention/deadlock`)

    const sessAfter = loadArchiveStore({ customSharedBoardFile: sharedB, rootSessionId: sidB, vaultScope: 'session' })
    const globAfter = loadGlobalVaultRaw({ customSharedBoardFile: sharedB, rootSessionId: sidB, vaultScope: 'global' })
    assert.ok(sessAfter.items.some(x => x.title === 'Global-To-Session Doc'), 'Group B: copied-to-session item must persist')
    assert.ok(globAfter.items.some(x => x.title === 'Session-To-Global Doc'), 'Group B: copied-to-global item must persist')
    console.log(`[P0-3 Group B PASS] concurrent copyToGlobal + copyToSession finished in ${elapsedB}ms with 0 lock timeouts`)
  })

  // =========================================================================
  // 3. P1-6a: lock timeout after break-and-retry must throw, not fall back
  // =========================================================================
  await runSection('P1-6a LockTimeout', async () => {
    const lockTestDir = path.join(tmpRoot, 'lock-timeout')
    fs.mkdirSync(lockTestDir, { recursive: true })
    const boardTarget = path.join(lockTestDir, 'board.json')
    const archTarget = path.join(lockTestDir, 'cab.json')
    // Non-empty directory at *.lock causes EEXIST on openSync('wx') and EPERM/EISDIR on unlinkSync
    fs.mkdirSync(boardTarget + '.lock', { recursive: true })
    fs.writeFileSync(path.join(boardTarget + '.lock', 'blocker'), 'x', 'utf8')
    fs.mkdirSync(archTarget + '.lock', { recursive: true })
    fs.writeFileSync(path.join(archTarget + '.lock', 'blocker'), 'x', 'utf8')

    const [bTimeout, aTimeout] = await Promise.all([
      runWorker({ task: 'p1_6_board_lock_timeout', tmpRoot, targetFile: boardTarget }),
      runWorker({ task: 'p1_6_archive_lock_timeout', tmpRoot, targetFile: archTarget }),
    ])
    assert.equal(bTimeout.ok, true)
    assert.equal(aTimeout.ok, true)
    assert.equal(bTimeout.threw, true, 'P1-6: acquireBoardLock must throw on timeout after break-and-retry fails (currently falls back unlocked)')
    assert.equal(aTimeout.threw, true, 'P1-6: acquireFileLock must throw on timeout after break-and-retry fails (currently falls back unlocked)')
    console.log(`[P1-6a PASS] acquireBoardLock & acquireFileLock throw explicitly on timeout: ${bTimeout.errMsg} | ${aTimeout.errMsg}`)
  })

  // =========================================================================
  // 4. P1-6b: loadBoard / loadArchiveStore must throw on non-ENOENT errors
  // =========================================================================
  await runSection('P1-6b LoadIOError', async () => {
    const ioDir = path.join(tmpRoot, 'io-errors')
    fs.mkdirSync(ioDir, { recursive: true })
    const store = createBoardStore({ resolveRootSessionId: sid => sid })

    // 4a: loadBoard on a directory (EISDIR) -> must throw
    const dirBoardPath = path.join(ioDir, 'dir-board.json')
    fs.mkdirSync(dirBoardPath, { recursive: true })
    assert.throws(
      () => store.loadBoard(dirBoardPath),
      err => err && err.code && err.code !== 'ENOENT',
      'P1-6: loadBoard must throw on non-ENOENT I/O error (EISDIR), not return emptyBoard()',
    )

    // 4b: loadBoard on EBUSY read error -> must throw
    const busyBoardPath = path.join(ioDir, 'busy-board.json')
    fs.writeFileSync(busyBoardPath, JSON.stringify({ objective: 'keep me' }), 'utf8')
    const origReadFileSync = fs.readFileSync
    fs.readFileSync = (p, enc) => {
      if (path.resolve(String(p)) === path.resolve(busyBoardPath)) {
        const e = new Error('EBUSY: resource busy or locked')
        e.code = 'EBUSY'
        throw e
      }
      return origReadFileSync.call(fs, p, enc)
    }
    try {
      assert.throws(
        () => store.loadBoard(busyBoardPath),
        err => err && err.code === 'EBUSY',
        'P1-6: loadBoard must throw on EBUSY instead of silently returning emptyBoard()',
      )
    } finally {
      fs.readFileSync = origReadFileSync
    }

    // 4c: loadArchiveStore (session) on EISDIR and corrupt JSON -> must throw
    const sharedIo = path.join(ioDir, 'shared-board.json')
    const sidIo = 'sess-io-err'
    const resIo = ensureProjectCabinet({ customSharedBoardFile: sharedIo, rootSessionId: sidIo, vaultScope: 'session' })
    fs.writeFileSync(resIo.cabinetFile, '{not valid json', 'utf8')
    assert.throws(
      () => loadArchiveStore({ customSharedBoardFile: sharedIo, rootSessionId: sidIo, vaultScope: 'session' }),
      err => err instanceof SyntaxError,
      'P1-6: loadArchiveStore(session) must throw on JSON parse error instead of returning empty store',
    )

    // EBUSY on valid session cabinet file -> must throw
    fs.writeFileSync(resIo.cabinetFile, JSON.stringify({ items: [] }), 'utf8')
    fs.readFileSync = (p, enc) => {
      if (path.resolve(String(p)) === path.resolve(resIo.cabinetFile)) {
        const e = new Error('EPERM: operation not permitted')
        e.code = 'EPERM'
        throw e
      }
      return origReadFileSync.call(fs, p, enc)
    }
    try {
      assert.throws(
        () => loadArchiveStore({ customSharedBoardFile: sharedIo, rootSessionId: sidIo, vaultScope: 'session' }),
        err => err && err.code === 'EPERM',
        'P1-6: loadArchiveStore(session) must throw on EPERM instead of returning empty store',
      )
    } finally {
      fs.readFileSync = origReadFileSync
    }

    // 4d: loadArchiveStore (global) on corrupt JSON & EBUSY -> must throw
    const globDir = path.join(ioDir, 'global-vault')
    fs.mkdirSync(globDir, { recursive: true })
    const globFile = path.join(globDir, 'vault-chief-global.json')
    fs.writeFileSync(globFile, '{bad global json', 'utf8')
    assert.throws(
      () => loadArchiveStore({ customSharedBoardFile: sharedIo, rootSessionId: sidIo, vaultScope: 'global' }),
      err => err instanceof SyntaxError,
      'P1-6: loadArchiveStore(global) must throw on JSON parse error instead of returning empty store',
    )

    // 4e: loadBoard corrupt JSON compatibility check with verify-v214 (outside withBoardLock keeps backup+emptyBoard; inside withBoardLock throws)
    const corruptBoardPath = path.join(ioDir, 'corrupt-board.json')
    fs.writeFileSync(corruptBoardPath, '{not valid json', 'utf8')
    const outsideLoaded = store.loadBoard(corruptBoardPath)
    assert.equal(outsideLoaded.plan.length, 0, 'v214 compat: unlocked loadBoard on corrupt JSON still returns emptyBoard after backup')
    assert.throws(
      () => store.withBoardLock(corruptBoardPath, () => store.loadBoard(corruptBoardPath)),
      err => err instanceof SyntaxError,
      'P1-6: loadBoard inside withBoardLock must throw on SyntaxError to prevent RMW overwrite',
    )

    console.log('[P1-6b PASS] loadBoard & loadArchiveStore throw on non-ENOENT errors while preserving v214 corrupt-board read compat')
  })

  assert.equal(failures.length, 0, `Lock verification failed (${failures.length}):\n${failures.join('\n')}`)
  console.log('XIAOKE_FIX_LOCKS OK')
} finally {
  if (prevDshHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevDshHome
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
