#!/usr/bin/env node
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-xiaoke-fix-safety-'))
const wsDir = path.join(tmpRoot, 'workspace')
const outsideDir = path.join(tmpRoot, 'outside')
fs.mkdirSync(path.join(wsDir, 'src'), { recursive: true })
fs.mkdirSync(outsideDir, { recursive: true })

try {
  const safetyMod = await import(modUrl('src/server/safety/index.js'))
  const {
    evaluateSafetyGuardHardRules,
    isDestructiveShellCommand,
    decodeEncodedPowerShell,
  } = safetyMod

  // =========================================================================
  // P0-2: evaluateSafetyGuardHardRules path alias extraction & apply_patch
  // =========================================================================
  const outsideFile = path.join(outsideDir, 'escape.txt')
  const aliasCases = [
    ['write', 'workspace', { file_path: outsideFile, content: 'x' }, 'file_path'],
    ['edit', 'workspace', { filePath: outsideFile }, 'filePath'],
    ['write_file', 'workspace', { target_file: '../outside/escape.txt', content: 'x' }, 'target_file'],
    ['edit_file', 'workspace', { targetFile: outsideFile }, 'targetFile'],
    ['move_file', 'workspace', { path: 'src/ok.js', destination: outsideFile }, 'destination'],
    ['replace_file_content', 'workspace', { TargetFile: outsideFile }, 'TargetFile'],
    ['view_file', 'read', { AbsolutePath: outsideFile }, 'AbsolutePath'],
    ['find_by_name', 'read', { SearchPath: outsideDir }, 'SearchPath'],
  ]
  for (const [tool, opClass, args, label] of aliasCases) {
    const res = evaluateSafetyGuardHardRules({ tool, opClass, args, cwd: wsDir })
    assert.equal(res.blocked, true, `P0-2: alias ${label} (${tool}) escaping workspace must block`)
    assert.equal(res.rule, 'workspace_escape', `P0-2: alias ${label} must report workspace_escape`)
  }

  const credAliasCases = [
    ['write', { file_path: '.env', content: 'SECRET=1' }, 'file_path'],
    ['edit', { filePath: 'config/secrets.json' }, 'filePath'],
    ['replace_file_content', { TargetFile: 'id_rsa' }, 'TargetFile'],
    ['move_file', { path: 'src/ok.js', destination: '.npmrc' }, 'destination'],
  ]
  for (const [tool, args, label] of credAliasCases) {
    const res = evaluateSafetyGuardHardRules({ tool, opClass: 'workspace', args, cwd: wsDir })
    assert.equal(res.blocked, true, `P0-2: alias ${label} touching credential must block`)
    assert.equal(res.rule, 'sensitive_credential', `P0-2: alias ${label} must report sensitive_credential`)
  }

  // apply_patch multi-file headers
  const patchEscape = evaluateSafetyGuardHardRules({
    tool: 'apply_patch',
    opClass: 'workspace',
    cwd: wsDir,
    args: {
      input: [
        '*** Begin Patch',
        '*** Update File: src/ok.js',
        '@@',
        '-const a = 1',
        '+const a = 2',
        `*** Add File: ${path.join('..', 'outside', 'evil.js')}`,
        '+console.log(1)',
        '*** End Patch',
      ].join('\n'),
    },
  })
  assert.equal(patchEscape.blocked, true, 'P0-2: apply_patch with second out-of-workspace file must block')
  assert.equal(patchEscape.rule, 'workspace_escape')

  const patchMoveEscape = evaluateSafetyGuardHardRules({
    tool: 'apply_patch',
    opClass: 'workspace',
    cwd: wsDir,
    args: {
      patch: [
        '*** Begin Patch',
        '*** Update File: src/ok.js',
        `*** Move to: ${outsideFile}`,
        '*** End Patch',
      ].join('\n'),
    },
  })
  assert.equal(patchMoveEscape.blocked, true, 'P0-2: apply_patch Move to outside workspace must block')
  assert.equal(patchMoveEscape.rule, 'workspace_escape')

  const patchCred = evaluateSafetyGuardHardRules({
    tool: 'apply_patch',
    opClass: 'workspace',
    cwd: wsDir,
    args: {
      input: [
        '*** Begin Patch',
        '*** Update File: src/ok.js',
        '*** Delete File: .env',
        '*** End Patch',
      ].join('\n'),
    },
  })
  assert.equal(patchCred.blocked, true, 'P0-2: apply_patch deleting .env must block')
  assert.equal(patchCred.rule, 'sensitive_credential')

  const patchForbidden = evaluateSafetyGuardHardRules({
    tool: 'apply_patch',
    opClass: 'workspace',
    cwd: wsDir,
    board: { bounds: { forbidden: ['禁止修改 private/'] } },
    args: {
      input: [
        '*** Begin Patch',
        '*** Update File: src/ok.js',
        '*** Update File: private/secret.txt',
        '*** End Patch',
      ].join('\n'),
    },
  })
  assert.equal(patchForbidden.blocked, true, 'P0-2: apply_patch second file hitting forbidden bound must block')
  assert.equal(patchForbidden.rule, 'forbidden_bound')

  const patchSafe = evaluateSafetyGuardHardRules({
    tool: 'apply_patch',
    opClass: 'workspace',
    cwd: wsDir,
    args: {
      input: [
        '*** Begin Patch',
        '*** Update File: src/a.js',
        '*** Add File: src/b.js',
        '*** End Patch',
      ].join('\n'),
    },
  })
  assert.equal(patchSafe.blocked, false, 'P0-2: safe in-workspace multi-file apply_patch must pass')

  // =========================================================================
  // P1-2a: PowerShell rm -r -fo C:\x destructive delete detection
  // =========================================================================
  const psDeleteCmds = [
    'rm -r -fo C:\\x',
    'rm -r -force C:\\target',
    'rm -rf C:\\x',
    'rm -r -fo C:/x',
    'Remove-Item -r -fo C:\\x',
    'ri -r -fo D:\\data',
  ]
  for (const cmd of psDeleteCmds) {
    assert.equal(isDestructiveShellCommand(cmd), true, `P1-2a: destructive delete must be detected: ${cmd}`)
    const res = evaluateSafetyGuardHardRules({ tool: 'run_command', opClass: 'workspace', command: cmd, cwd: wsDir })
    assert.equal(res.blocked, true, `P1-2a: hard guard must block: ${cmd}`)
    assert.equal(res.rule, 'destructive_command')
  }
  assert.equal(isDestructiveShellCommand('rm -r -fo dist'), false, 'P1-2a: safe relative rm -r -fo dist must NOT false-positive')

  // =========================================================================
  // P1-2b: rg --pre / preprocessor / command-exec flags in search commands
  // =========================================================================
  const rgBypassCmds = [
    'rg --pre "rm -rf /" src/',
    'rg --pre="rm -rf /" src/',
    'rg --pre "rm -r -fo C:\\x" src/',
    'rg --hostname-bin "rm -rf /" src/',
    'rg --pager "sh -c \'rm -rf /\'" src/',
  ]
  for (const cmd of rgBypassCmds) {
    assert.equal(isDestructiveShellCommand(cmd), true, `P1-2b: search command with exec flag must block: ${cmd}`)
  }
  assert.equal(isDestructiveShellCommand('rg -n "shutdown" src/'), false, 'P1-2b: benign rg search must NOT false-positive')
  assert.equal(isDestructiveShellCommand('rg -n "--pre" src/'), false, 'P1-2b: benign rg searching literal "--pre" must NOT false-positive')

  // =========================================================================
  // P1-2c: PowerShell -EncodedCommand / -e quotes/colons & splitTopLevelShellSegments
  // =========================================================================
  const b64Rm = Buffer.from('rm -rf /', 'utf16le').toString('base64')
  const b64PsRm = Buffer.from('rm -r -fo C:\\x', 'utf16le').toString('base64')
  const b64Cred = Buffer.from('cat .env', 'utf16le').toString('base64')

  assert.ok(decodeEncodedPowerShell(`powershell -e "${b64Rm}"`).includes('rm -rf /'), 'P1-2c: quoted -e decoded')
  assert.ok(decodeEncodedPowerShell(`powershell -e '${b64Rm}'`).includes('rm -rf /'), 'P1-2c: single-quoted -e decoded')
  assert.ok(decodeEncodedPowerShell(`powershell -EncodedCommand:${b64Rm}`).includes('rm -rf /'), 'P1-2c: colon -EncodedCommand: decoded')
  assert.ok(decodeEncodedPowerShell(`pwsh -ec:"${b64Rm}"`).includes('rm -rf /'), 'P1-2c: colon+quoted -ec: decoded')

  for (const cmd of [
    `powershell -e "${b64Rm}"`,
    `powershell -e '${b64Rm}'`,
    `powershell -EncodedCommand:${b64Rm}`,
    `pwsh -ec:"${b64PsRm}"`,
  ]) {
    assert.equal(isDestructiveShellCommand(cmd), true, `P1-2c: encoded PowerShell destructive command must block: ${cmd}`)
  }

  const encCredRes = evaluateSafetyGuardHardRules({
    tool: 'run_command',
    opClass: 'workspace',
    command: `powershell -EncodedCommand:${b64Cred}`,
    cwd: wsDir,
  })
  assert.equal(encCredRes.blocked, true, 'P1-2c: colon -EncodedCommand reading .env must block')

  assert.equal(
    isDestructiveShellCommand('echo "C:\\dir\\" && rm -rf /'),
    true,
    'P1-2c: Windows trailing backslash inside quotes must NOT swallow && rm -rf /',
  )
  assert.equal(
    isDestructiveShellCommand('powershell -Command "Write-Host `"hi`"; rm -r -fo C:\\x"'),
    true,
    'P1-2c: PowerShell backtick-escaped quote must NOT swallow ; rm -r -fo C:\\x',
  )

  console.log('XIAOKE_FIX_SAFETY OK (P0-2 & P1-2 verified)')
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
