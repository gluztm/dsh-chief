import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

import { redactSecretString, containsLeakedSecret } from '../extensions/portability-redactor.js'
import { parseVerificationCommand } from '../core/command-semantics.js'
import { normalizeWorkflowReviewEvidence, evaluateWorkflowGate } from './workflow-review-bridge.js'
import { computeQuestionSimilarity, computeAttentionBill } from './attention-ledger.js'

const approval = /授权|权限|放行|提权|审批|密钥|密码|解除拦截|暂停规则|\b(?:approve|permission|authorize|password|token|credential|sudo|grant|unblock)\b/i
const sensitive = value => containsLeakedSecret(value) || redactSecretString(value) !== value
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const idOf = d => String(d.message?.toolCallId || d.message?.source?.callId || d.toolCallId || d.callId || d.id || '')
const keyOf = cwd => cwd && path.isAbsolute(cwd)
  ? hash(process.platform === 'win32' ? path.resolve(cwd).toLowerCase() : path.resolve(cwd)) : ''
const writeTool = /^(?:write|edit|patch|replace|create_file|multi_edit|str_replace|apply_edits|apply_patch|write_file|edit_file|multiedit)$/i
const shellTool = /^(?:bash|shell|exec|command|terminal|run_command|run_check|powershell|exec_command|ops_bash)$/i
const verifyFileRe = /(?:^|\/)(?:verify[^/]*|[^/]*\.(?:test|spec)|[^/]*-gate)\.(?:m?js|cjs|ts|tsx|jsx|py|sh|ps1)$/i
const verifyDirRe = /(?:^|\/)(?:tests?|__tests__|specs?)\/(?:.+\/)?[^/]+\.(?:m?js|cjs|ts|tsx|jsx|py|sh|ps1)$/i

const TEMP_SCRATCH_FILE_RE = /(?:^|\/)(?:\.tmp|\.work|\.cache|tmp|temp)\//i

function isTempScratchFile(relPath) {
  const norm = String(relPath || '').replaceAll('\\', '/').trim()
  return Boolean(norm && TEMP_SCRATCH_FILE_RE.test(norm))
}

function isVerifyOrTestFile(relPath) {
  const norm = String(relPath || '').replaceAll('\\', '/').trim()
  if (!norm || isTempScratchFile(norm)) return false
  return verifyFileRe.test(norm) || verifyDirRe.test(norm)
}

function clampRedacted(text, maxLen = 180) {
  const s = redactSecretString(String(text || '').replace(/\s+/g, ' ').trim())
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s
}

function stripCodeComments(code) {
  const s = String(code || '')
  let out = ''
  let inSingle = false
  let inDouble = false
  let inTemplate = false
  let escaped = false
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    if (escaped) {
      out += ch
      escaped = false
      continue
    }
    if (ch === '\\' && (inSingle || inDouble || inTemplate)) {
      out += ch
      escaped = true
      continue
    }
    if (!inDouble && !inTemplate && ch === "'") {
      inSingle = !inSingle
      out += ch
      continue
    }
    if (!inSingle && !inTemplate && ch === '"') {
      inDouble = !inDouble
      out += ch
      continue
    }
    if (!inSingle && !inDouble && ch === '`') {
      inTemplate = !inTemplate
      out += ch
      continue
    }
    if (!inSingle && !inDouble && !inTemplate) {
      if (ch === '/' && next === '/') {
        while (i < s.length && s[i] !== '\n') i += 1
        out += '\n'
        continue
      }
      if (ch === '/' && next === '*') {
        i += 2
        while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i += 1
        i += 1
        out += ' '
        continue
      }
    }
    out += ch
  }
  return out
}

const FAIL_STMT_TOKEN_RE = /(?:\bthrow\b|process\.exit\s*\(\s*[1-9]\d*\)|\breturn\s+false\b|\bfail\s*\(|\berrors?\.push\b|\bfailed\s*\+\+|\bok\s*=\s*false\b|\breject\s*\(|\bassert\.fail\b)$/i

function buildCodeScopeIndex(text) {
  const s = String(text || '')
  const parens = []
  const parenStack = []
  const braceStack = []
  const logicOps = []
  const stmtStarts = [0]

  let inSingle = false
  let inDouble = false
  let inTemplate = false
  let escaped = false
  let awaitingIfNode = null
  let singleIfNode = null
  let tokenEndCheck = false

  const markFailAction = () => {
    if (singleIfNode) {
      singleIfNode.bodyFail = true
      return
    }
    if (braceStack.length > 0) {
      braceStack[braceStack.length - 1].hasDirectFail = true
    }
  }

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const prev = i > 0 ? s[i - 1] : ''
    const next = i + 1 < s.length ? s[i + 1] : ''

    if (escaped) { escaped = false; continue }
    if (ch === '\\' && (inSingle || inDouble || inTemplate)) { escaped = true; continue }
    if (!inDouble && !inTemplate && ch === "'") { inSingle = !inSingle; continue }
    if (!inSingle && !inTemplate && ch === '"') { inDouble = !inDouble; continue }
    if (!inSingle && !inDouble && ch === '`') { inTemplate = !inTemplate; continue }
    if (inSingle || inDouble || inTemplate) continue

    if (awaitingIfNode && !/\s/.test(ch)) {
      if (ch === '{') {
        const bNode = { open: i, ownerIf: awaitingIfNode, hasDirectFail: false }
        braceStack.push(bNode)
        awaitingIfNode = null
        continue
      }
      singleIfNode = awaitingIfNode
      awaitingIfNode = null
    }

    if (ch === '(') {
      const pre = s.slice(Math.max(0, i - 18), i)
      const isIf = /\bif\s*$/.test(pre)
      const isNegated = /!\s*$/.test(pre)
      const isAssert = /\b(?:assert(?:\.\w+)?|expect|ok|check)\s*$/.test(pre)
      const pNode = { open: i, close: s.length, isIf, isNegated, isAssert, bodyFail: false }
      parens.push(pNode)
      parenStack.push(pNode)
      if (FAIL_STMT_TOKEN_RE.test(s.slice(Math.max(0, i - 24), i + 1))) {
        markFailAction()
      }
      continue
    }

    if (ch === ')') {
      if (parenStack.length > 0) {
        const popped = parenStack.pop()
        popped.close = i
        if (popped.isIf) {
          awaitingIfNode = popped
        }
      }
      const win = s.slice(Math.max(0, i - 36), i + 1)
      if (FAIL_STMT_TOKEN_RE.test(win)) markFailAction()
      continue
    }

    if (ch === '{') {
      braceStack.push({ open: i, ownerIf: null, hasDirectFail: false })
      continue
    }

    if (ch === '}') {
      if (braceStack.length > 0) {
        const poppedB = braceStack.pop()
        if (poppedB.ownerIf && poppedB.hasDirectFail) {
          poppedB.ownerIf.bodyFail = true
        }
      }
      if (singleIfNode) singleIfNode = null
      continue
    }

    if (ch === ';' || ch === '\n') {
      if (parenStack.length === 0 && braceStack.length === 0) {
        stmtStarts.push(i + 1)
      }
      if (singleIfNode) singleIfNode = null
      continue
    }

    if (ch === '&' && next === '&') {
      logicOps.push({ index: i, op: '&&' })
      i += 1
      continue
    }
    if (ch === '|' && next === '|') {
      logicOps.push({ index: i, op: '||' })
      i += 1
      continue
    }

    // 仅在关键词结尾位置检查一次固定 36 字符窗口，保持总体 O(n) 线性复杂度
    const nextIsIdent = /[A-Za-z0-9_$]/.test(next)
    tokenEndCheck = (ch === 'w' || ch === 'e' || ch === 'h' || ch === '+' || ch === 'd') && !nextIsIdent
    if (tokenEndCheck || (ch === '+' && prev === '+')) {
      const win = s.slice(Math.max(0, i - 36), i + 1)
      if (FAIL_STMT_TOKEN_RE.test(win)) markFailAction()
    }
  }

  for (const unclosedB of braceStack) {
    if (unclosedB.ownerIf && unclosedB.hasDirectFail) {
      unclosedB.ownerIf.bodyFail = true
    }
  }

  return { parens, logicOps, stmtStarts }
}

function createScopeCursor(scopeIndex) {
  const { parens, stmtStarts } = scopeIndex
  const active = []
  let pIdx = 0
  let sIdx = 0

  return function resolveAt(pos) {
    while (pIdx < parens.length && parens[pIdx].open <= pos) {
      if (parens[pIdx].close >= pos) {
        active.push(parens[pIdx])
      }
      pIdx += 1
    }
    while (active.length > 0 && active[active.length - 1].close < pos) {
      active.pop()
    }
    while (sIdx + 1 < stmtStarts.length && stmtStarts[sIdx + 1] <= pos) {
      sIdx += 1
    }

    let enclosingIf = null
    let enclosingAssert = null
    let negCount = 0
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const item = active[i]
      if (item.isNegated) negCount += 1
      if (!enclosingIf && item.isIf) enclosingIf = item
      if (!enclosingAssert && item.isAssert) enclosingAssert = item
    }

    let polarity = enclosingIf && enclosingIf.bodyFail ? 'fail' : 'pass'
    if (negCount % 2 === 1) {
      polarity = polarity === 'fail' ? 'pass' : 'fail'
    }
    const clauseId = enclosingIf
      ? `if:${enclosingIf.open}`
      : (enclosingAssert ? `assert:${enclosingAssert.open}` : `stmt:${sIdx}`)
    return { polarity, clauseId }
  }
}

function extractComparisons(cleanText, scopeIndex) {
  const out = []
  const numPattern = '(-?(?:\\d[\\d_]*(?:\\.[\\d_]+)?|\\.[\\d_]+)(?:[eE][+-]?[\\d_]+)?)'
  const resolveInfix = createScopeCursor(scopeIndex)
  const infixRe = new RegExp(`([A-Za-z_$][\\w$.[\\]'"]*)\\s*(>=|>|<=|<)\\s*${numPattern}`, 'g')
  let m
  while ((m = infixRe.exec(cleanText)) !== null) {
    const lhs = String(m[1] || '').replace(/\s+/g, '')
    const op = m[2]
    const val = Number(String(m[3] || '').replace(/_/g, ''))
    if (!lhs || !Number.isFinite(val)) continue
    const { polarity, clauseId } = resolveInfix(m.index)
    out.push({
      lhs,
      dir: op === '>' || op === '>=' ? 'gt' : 'lt',
      strict: op === '>' || op === '<',
      value: val,
      polarity,
      clauseId,
      index: m.index,
    })
  }
  const resolveExpect = createScopeCursor(scopeIndex)
  const expectRe = new RegExp(`expect\\s*\\(\\s*([^)]+?)\\s*\\)\\s*\\.\\s*(toBeGreaterThanOrEqual|toBeGreaterThan|toBeLessThanOrEqual|toBeLessThan)\\s*\\(\\s*${numPattern}\\s*\\)`, 'g')
  while ((m = expectRe.exec(cleanText)) !== null) {
    const lhs = String(m[1] || '').replace(/\s+/g, '')
    const method = m[2]
    const val = Number(String(m[3] || '').replace(/_/g, ''))
    if (!lhs || !Number.isFinite(val)) continue
    const isGt = method === 'toBeGreaterThan' || method === 'toBeGreaterThanOrEqual'
    const strict = method === 'toBeGreaterThan' || method === 'toBeLessThan'
    const { polarity, clauseId } = resolveExpect(m.index)
    out.push({
      lhs,
      dir: isGt ? 'gt' : 'lt',
      strict,
      value: val,
      polarity,
      clauseId,
      index: m.index,
    })
  }
  return out
}

function summarizeClauses(comps, scopeIndex) {
  const map = new Map()
  const ensure = (clauseId, polarity) => {
    let rec = map.get(clauseId)
    if (!rec) {
      rec = { clauseId, polarity, andCount: 0, orCount: 0, lhsSet: new Set() }
      map.set(clauseId, rec)
    }
    return rec
  }
  for (const c of comps) {
    const rec = ensure(c.clauseId, c.polarity)
    rec.lhsSet.add(c.lhs)
  }
  const resolveOp = createScopeCursor(scopeIndex)
  for (const opItem of scopeIndex.logicOps) {
    const { polarity, clauseId } = resolveOp(opItem.index)
    const rec = map.get(clauseId) || ensure(clauseId, polarity)
    if (opItem.op === '&&') rec.andCount += 1
    else if (opItem.op === '||') rec.orCount += 1
  }
  return [...map.values()].filter(rec => rec.lhsSet.size > 0 || rec.andCount > 0 || rec.orCount > 0)
}

function findMatchingClause(oc, newClauses, usedNew) {
  let bestIdx = -1
  let bestOverlap = 0
  for (let i = 0; i < newClauses.length; i += 1) {
    if (usedNew.has(i)) continue
    const nc = newClauses[i]
    if (nc.polarity !== oc.polarity) continue
    let overlap = 0
    for (const lhs of oc.lhsSet) {
      if (nc.lhsSet.has(lhs)) overlap += 1
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap
      bestIdx = i
    }
  }
  if (bestIdx >= 0) return bestIdx
  for (let i = 0; i < newClauses.length; i += 1) {
    if (!usedNew.has(i) && newClauses[i].polarity === oc.polarity) return i
  }
  return -1
}

function isPureComparisonRename(oldComps, newComps) {
  if (!oldComps.length || oldComps.length !== newComps.length) return false
  const canonical = list => list
    .map(c => `${c.polarity || 'pass'}:${c.dir}:${c.strict ? 1 : 0}:${c.value}`)
    .sort()
  const a = canonical(oldComps)
  const b = canonical(newComps)
  return a.every((item, idx) => item === b[idx])
}

export function analyzeThresholdMutation(oldText, newText) {
  const oldStr = String(oldText || '')
  const newStr = String(newText || '')
  if (!oldStr && !newStr) return { thresholdWeakened: false, confidence: 'normal' }
  if (!oldStr && newStr) {
    // 无旧片段对照的全量写入（如 write_file 覆盖），标为 unknown 提醒核查
    const hasChecks = /\b(?:assert(?:\.\w+)?|expect|PASS)\b|[><]=?/.test(newStr)
    return { thresholdWeakened: false, confidence: hasChecks ? 'unknown' : 'normal' }
  }

  const oldClean = stripCodeComments(oldStr)
  const newClean = stripCodeComments(newStr)
  const oldScopeIndex = buildCodeScopeIndex(oldClean)
  const newScopeIndex = buildCodeScopeIndex(newClean)
  const oldComps = extractComparisons(oldClean, oldScopeIndex)
  const newComps = extractComparisons(newClean, newScopeIndex)
  const oldClauses = summarizeClauses(oldComps, oldScopeIndex)
  const newClauses = summarizeClauses(newComps, newScopeIndex)
  const usedNewClauses = new Set()
  for (const oc of oldClauses) {
    if (oc.lhsSet.size === 0 && !/\b(?:assert(?:\.\w+)?|expect)\b/.test(oldClean)) continue
    const matchIdx = findMatchingClause(oc, newClauses, usedNewClauses)
    if (matchIdx < 0) continue
    usedNewClauses.add(matchIdx)
    const nc = newClauses[matchIdx]
    if (oc.polarity === 'pass' && nc.orCount > oc.orCount) {
      return { thresholdWeakened: true, confidence: 'high' }
    }
    if (oc.polarity === 'fail' && nc.andCount > oc.andCount) {
      return { thresholdWeakened: true, confidence: 'high' }
    }
  }
  const oldAndCount = (oldClean.match(/&&/g) || []).length
  const newAndCount = (newClean.match(/&&/g) || []).length
  const oldOrCount = (oldClean.match(/\|\|/g) || []).length
  const newOrCount = (newClean.match(/\|\|/g) || []).length

  if (oldComps.length > 0) {
    const groupBy = (list) => {
      const map = new Map()
      for (const item of list) {
        const key = `${item.lhs}::${item.dir}`
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(item)
      }
      return map
    }
    const oldGroups = groupBy(oldComps)
    const newGroups = groupBy(newComps)
    let sawMissingGroup = false
    for (const [key, oldList] of oldGroups) {
      const newList = newGroups.get(key) || []
      if (newList.length < oldList.length) {
        sawMissingGroup = true
        continue
      }
      for (let i = 0; i < oldList.length; i++) {
        const oc = oldList[i]
        const nc = newList[i]
        if (oc.polarity !== nc.polarity) {
          return { thresholdWeakened: false, confidence: 'unknown' }
        }
        if (oc.polarity === 'fail') {
          // 失败触发条件（如 if (x < 5) throw）：触发区间缩小（5 -> 3 或 <=5 -> <5）才是放宽门槛！
          if (oc.dir === 'lt') {
            if (nc.value < oc.value || (nc.value === oc.value && !oc.strict && nc.strict)) {
              return { thresholdWeakened: true, confidence: 'high' }
            }
          } else if (nc.value > oc.value || (nc.value === oc.value && !oc.strict && nc.strict)) {
            return { thresholdWeakened: true, confidence: 'high' }
          }
        } else {
          // 正向通过条件（如 assert(x > 5)）：要求门槛下调才是放宽
          if (oc.dir === 'gt') {
            if (nc.value < oc.value || (nc.value === oc.value && oc.strict && !nc.strict)) {
              return { thresholdWeakened: true, confidence: 'high' }
            }
          } else if (nc.value > oc.value || (nc.value === oc.value && oc.strict && !nc.strict)) {
            return { thresholdWeakened: true, confidence: 'high' }
          }
        }
      }
    }
    if (sawMissingGroup) {
      if (isPureComparisonRename(oldComps, newComps) && newAndCount >= oldAndCount && newOrCount <= oldOrCount) {
        return { thresholdWeakened: false, confidence: 'unknown' }
      }
      return { thresholdWeakened: true, confidence: 'high' }
    }
  }

  const assertCount = s => (s.match(/\b(?:assert(?:\.\w+)?|expect|PASS|throw\s+new\s+Error)\b/g) || []).length
  if (oldStr && assertCount(newClean) < assertCount(oldClean)) {
    return { thresholdWeakened: true, confidence: 'high' }
  }
  if (/\.(?:skip|todo)\b|if\s*\(\s*false\s*\)/.test(newClean) && !/\.(?:skip|todo)\b|if\s*\(\s*false\s*\)/.test(oldClean)) {
    return { thresholdWeakened: true, confidence: 'high' }
  }

  const normalizedOld = oldClean.replace(/\s+/g, '')
  const normalizedNew = newClean.replace(/\s+/g, '')
  if (normalizedOld !== normalizedNew) {
    const allPreservedSafely = oldComps.length > 0
      && newComps.length >= oldComps.length
      && newAndCount >= oldAndCount
      && newOrCount <= oldOrCount
      && assertCount(newClean) >= assertCount(oldClean)
    if (!allPreservedSafely) {
      const looksLikePureComment = !normalizedOld && !normalizedNew
      if (!looksLikePureComment) return { thresholdWeakened: false, confidence: 'unknown' }
    }
  }
  return { thresholdWeakened: false, confidence: 'normal' }
}

function detectThresholdWeakened(oldText, newText) {
  return analyzeThresholdMutation(oldText, newText).thresholdWeakened
}

function extractMutationHunk(entry) {
  const oldRaw = entry?.old_string ?? entry?.oldString ?? entry?.target ?? entry?.oldText ?? ''
  const newRaw = entry?.new_string ?? entry?.newString ?? entry?.replacement ?? entry?.newText ?? entry?.content ?? entry?.input ?? ''
  const analysis = analyzeThresholdMutation(oldRaw, newRaw)
  return {
    oldSnippet: clampRedacted(oldRaw, 180),
    newSnippet: clampRedacted(newRaw, 180),
    thresholdWeakened: analysis.thresholdWeakened,
    confidence: analysis.confidence,
  }
}

function parseApplyPatchEdits(patchText, cwd) {
  const txt = String(patchText || '')
  const files = []
  const hunks = []
  let currentFile = ''
  let oldLines = []
  let newLines = []
  const flush = () => {
    if (!currentFile) return
    const rel = path.relative(cwd, path.resolve(cwd, currentFile))
    if (rel && !path.isAbsolute(rel) && !rel.startsWith('..')) {
      const normRel = rel.replaceAll('\\', '/')
      files.push(normRel)
      if (isVerifyOrTestFile(normRel)) {
        const oldRaw = oldLines.join('\n')
        const newRaw = newLines.join('\n')
        const analysis = analyzeThresholdMutation(oldRaw, newRaw)
        hunks.push({
          file: normRel,
          oldSnippet: clampRedacted(oldRaw, 180),
          newSnippet: clampRedacted(newRaw, 180),
          thresholdWeakened: analysis.thresholdWeakened,
          confidence: analysis.confidence,
        })
      }
    }
  }
  for (const line of txt.split(/\r?\n/)) {
    const hdr = line.match(/^\*\*\*\s+(?:Update|Add|Delete)\s+File:\s+(.+?)\s*$/)
    if (hdr) {
      flush()
      currentFile = hdr[1].trim()
      oldLines = []
      newLines = []
      continue
    }
    if (!currentFile) continue
    if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('@@') || line.startsWith('***')) continue
    if (line.startsWith('-')) oldLines.push(line.slice(1))
    else if (line.startsWith('+')) newLines.push(line.slice(1))
  }
  flush()
  return { files, hunks }
}

function parseGateInfoFromCommand(command, opts = {}) {
  const sem = parseVerificationCommand(command, opts)
  return {
    gate: sem.gate || '',
    compoundUnsafe: Boolean(sem.compoundUnsafe),
  }
}

function parseCall(d, cwd) {
  let args = d.arguments
  if (typeof args === 'string') {
    try { args = JSON.parse(args) } catch { args = {} }
  }
  args ||= {}
  const name = String(d.name || d.toolName || '')
  const write = writeTool.test(name) || (name === 'str_replace_editor' && args.command !== 'view')
  const command = String(args.command || args.cmd || args.CommandLine || '').trim()
  const cmdCwd = String(args.cwd || args.workdir || args.workingDirectory || args.dir || args.directory || '').trim()
  const gateInfo = shellTool.test(name) ? parseGateInfoFromCommand(command, { cwd: cmdCwd, baseCwd: cwd }) : { gate: '', compoundUnsafe: false }
  const files = new Set()
  const testEdits = []
  if (write && keyOf(cwd)) {
    const patchPayload = args.patch ?? args.diff ?? args.input ?? ''
    if (/(?:apply_patch|^patch$)/i.test(name) || (typeof patchPayload === 'string' && /^\*\*\*\s+(?:Update|Add|Delete)\s+File:/m.test(patchPayload))) {
      const parsedPatch = parseApplyPatchEdits(patchPayload, cwd)
      for (const f of parsedPatch.files) files.add(f)
      for (const h of parsedPatch.hunks) testEdits.push({ ...h, tool: name })
    }
    for (const a of [args, ...(Array.isArray(args.edits) ? args.edits : [])]) {
      const file = a?.path || a?.file_path || a?.filePath || a?.Path || a?.filename || a?.target_file
      if (typeof file !== 'string') continue
      const rel = path.relative(cwd, path.resolve(cwd, file))
      if (rel && !path.isAbsolute(rel) && !rel.startsWith('..')) {
        const normRel = rel.replaceAll('\\', '/')
        files.add(normRel)
        if (isVerifyOrTestFile(normRel)) {
          if (Array.isArray(a?.hunks) && a.hunks.length > 0) {
            for (const hk of a.hunks) {
              testEdits.push({ file: normRel, tool: name, ...extractMutationHunk(hk) })
            }
          } else {
            testEdits.push({ file: normRel, tool: name, ...extractMutationHunk(a) })
          }
        }
      }
    }
  }
  return {
    write,
    shell: shellTool.test(name) && !/^git (?:status|diff)(?: --(?:short|stat|name-only))?$/.test(command),
    gate: gateInfo.gate,
    compoundUnsafe: gateInfo.compoundUnsafe,
    files,
    testEdits,
  }
}

export function gateVerdict(checks, current, incomplete) {
  const all = Object.values(checks)
  if (all.some(c => c.status === 'failed')) return 'failed'
  if (all.some(c => c.seq < current)) return 'stale'
  if (incomplete || !all.length || all.some(c => c.status !== 'passed')) return 'unknown'
  return 'passed'
}

// Execution evidence only. A successful command is not acceptance of the Mission.
export function createTurnReceipts(deps) {
  const turns = new Map()
  const clocks = new Map()
  const cache = new Map()
  const epoch = randomUUID()
  function clock(key) {
    if (!clocks.has(key)) clocks.set(key, { seq: 0, uncertain: 0 })
    return clocks.get(key)
  }
  function fileFor(mid) {
    const safe = /^[a-zA-Z0-9_-]{1,128}$/.test(mid) && !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(mid) ? mid : hash(mid)
    return path.join(path.dirname(deps.missionBindingsFile()), 'receipts', safe + '.jsonl')
  }
  function read(mid) {
    const file = fileFor(mid)
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (!stat) return []
    const old = cache.get(file)
    if (old?.size === stat.size && old.mtime === stat.mtimeMs) return old.rows
    const lines = fs.readFileSync(file, 'utf8').split('\n')
    const rows = []
    for (const line of lines) {
      if (!line) continue
      try { rows.push(JSON.parse(line)) } catch { /* interrupted append, never replay a partial record */ }
    }
    if (cache.size >= 64) cache.delete(cache.keys().next().value)
    cache.set(file, { rows, size: stat.size, mtime: stat.mtimeMs })
    return rows
  }
  function transact(mid, build) {
    return deps.withBoardLock(fileFor(mid), () => {
      const rows = read(mid)
      const entry = build(rows)
      if (!entry) return null
      const file = fileFor(mid)
      const record = { id: randomUUID(), at: Date.now(), ...entry }
      const fd = fs.openSync(file, 'a+')
      try {
        const size = fs.fstatSync(fd).size
        const last = Buffer.alloc(1)
        if (size) fs.readSync(fd, last, 0, 1, size - 1)
        fs.writeFileSync(fd, (size && last[0] !== 10 ? '\n' : '') + JSON.stringify(record) + '\n')
        fs.fsyncSync(fd)
      } finally { fs.closeSync(fd) }
      const stat = fs.statSync(file)
      if (cache.size >= 64) cache.delete(cache.keys().next().value)
      rows.push(record)
      cache.set(file, { rows, size: stat.size, mtime: stat.mtimeMs })
      return record
    })
  }
  function binding(sid) {
    const b = deps.getSessionBinding(sid)
    if (!sid || sid === 'global' || b.retired || (b.isMapped && b.mission?.activeSessionId !== sid)) return null
    return { sid, mid: b.missionId, generation: b.generation }
  }
  function valid(ref) {
    const now = ref && binding(ref.sid)
    return Boolean(now && now.mid === ref.mid && now.generation === ref.generation)
  }
  function observe(root, sid, event, cwd) {
    const main = sid === root
    const d = event.data || {}
    if (main && event.type === 'turn/start') {
      const ref = binding(root)
      if (!ref) return
      const key = keyOf(cwd)
      const prior = read(ref.mid).findLast(r => r.type === 'turn' && r.key === key)
      const checks = {}
      for (const [name, check] of Object.entries(prior?.checks || {})) {
        checks[name] = check.status === 'passed' && (check.epoch !== epoch || check.uncertain !== clock(key).uncertain)
          ? { ...check, status: 'unknown' } : check
      }
      turns.set(root, { ref, key, cwd, calls: new Map(), checks, gates: new Map(), touched: new Set(),
        written: new Set(), gateSeen: Object.keys(checks).length > 0, testMutations: [], highRiskMutations: [],
        attemptCounter: 0, incomplete: !key, id: randomUUID(), uncertain: clock(key).uncertain })
      return
    }
    const t = turns.get(root)
    if (!t) return
    const c = clock(t.key)
    const call = sid + '/' + idOf(d)
    if (event.type === 'tool/call') {
      const item = parseCall(d, t.cwd)
      if (!item.shell && !item.write) return
      if (!idOf(d) || t.calls.has(call)) { t.incomplete = true; c.uncertain++ }
      item.seq = c.seq
      item.uncertain = c.uncertain
      item.attemptId = ++t.attemptCounter
      if (item.gate) t.gates.set(call, item)
      t.calls.set(call, item)
      for (const f of item.files) t.touched.add(f)
    } else if (event.type === 'tool/result') {
      const item = t.calls.get(call) || t.gates.get(call)
      if (!item) return
      t.calls.delete(call)
      const failed = Boolean(d.error || d.isError || d.message?.isError || d.result?.isError)
      if (item.gate) {
        t.gateSeen = true
        const exit = d.result?.timedOut || d.result?.stopped || d.result?.signal
          ? null : d.exitCode ?? d.result?.exitCode ?? d.result?.details?.exitCode
        const status = failed || (Number.isInteger(exit) && exit !== 0)
          ? 'failed'
          : (exit === 0 && !item.compoundUnsafe && c.uncertain === item.uncertain ? 'passed' : 'unknown')
        if (!item.check || status === 'failed' || (item.check.status === 'unknown' && status === 'passed')) {
          item.check = { status, seq: item.seq, at: Date.now(), epoch, uncertain: item.uncertain }
        }
      } else if (item.write && !failed) {
        c.seq++
        for (const f of item.files) t.written.add(f)
        if (item.testEdits && item.testEdits.length) {
          for (const ed of item.testEdits) {
            if (t.gateSeen || ed.thresholdWeakened || ed.confidence === 'unknown') {
              const mutRec = {
                file: ed.file,
                tool: ed.tool,
                at: Date.now(),
                afterGate: Boolean(t.gateSeen),
                thresholdWeakened: Boolean(ed.thresholdWeakened),
                confidence: ed.confidence || (ed.thresholdWeakened ? 'high' : 'normal'),
                oldSnippet: ed.oldSnippet,
                newSnippet: ed.newSnippet,
              }
              if (mutRec.thresholdWeakened) {
                t.highRiskMutations.push(mutRec)
                if (t.highRiskMutations.length > 20) t.highRiskMutations.shift()
              } else {
                t.testMutations.push(mutRec)
                if (t.testMutations.length > 20) t.testMutations.shift()
              }
            }
          }
        }
        if (!item.files.size) t.incomplete = true
      } else { c.uncertain++; t.incomplete = true }
    } else if (main && event.type === 'turn/end') {
      turns.delete(root)
      if (!valid(t.ref)) return
      const reason = String(d.reason?.kind || d.reason || '')
      // 同一轮且同一代码版本 (item.seq === prev.seq) 并行/双通道竞态时保留 failure；
      // 跨轮来自 prior.checks 的旧状态，或本轮期间确有代码编辑 (item.seq > prev.seq) 后重跑，均采纳新结果
      const orderedGates = [...t.gates.values()].sort((a, b) => (a.attemptId || 0) - (b.attemptId || 0))
      const currentTurnGates = new Map()
      for (const item of orderedGates) {
        const nextCheck = item.check || { status: 'unknown', seq: item.seq, attemptId: item.attemptId }
        const prevInTurn = currentTurnGates.get(item.gate)
        if (prevInTurn && prevInTurn.seq === nextCheck.seq && prevInTurn.status === 'failed') {
          continue
        }
        const stored = {
          ...nextCheck,
          attemptId: item.attemptId,
          ...(prevInTurn && prevInTurn.status === 'failed' ? { priorFailed: true } : {}),
        }
        currentTurnGates.set(item.gate, stored)
        t.checks[item.gate] = stored
      }
      const incomplete = t.incomplete || t.calls.size > 0 || c.uncertain !== t.uncertain ||
        /aborted|blocked|error|interrupted|max-tokens/.test(reason)
      const combinedMutations = [
        ...(Array.isArray(t.testMutations) ? t.testMutations : []),
        ...(Array.isArray(t.highRiskMutations) ? t.highRiskMutations : []),
      ]
      const row = transact(t.ref.mid, () => ({
        type: 'turn', id: t.id, ref: t.ref, turn: d.turn, key: t.key, epoch, reason,
        checks: t.checks, seq: c.seq, uncertain: c.uncertain, incomplete,
        touched: [...t.touched].slice(0, 100), written: [...t.written].slice(0, 100),
        testMutated: combinedMutations.length > 0,
        testMutations: combinedMutations.slice(-40),
        highRiskTestMutations: (t.highRiskMutations || []).slice(-20),
        truncated: t.touched.size > 100,
      }))
      relayResult(row)
    }
  }
  function status(row) {
    const c = clock(row.key)
    return gateVerdict(row.checks, c.seq, row.incomplete || row.epoch !== epoch || row.uncertain !== c.uncertain)
  }

  function claim(ownerSid, workerSid, taskId, cwd) {
    const owner = binding(ownerSid), worker = binding(workerSid)
    const key = keyOf(cwd)
    if (!owner || !worker || !key || !taskId || owner.mid === worker.mid ||
        !/^[\w.:-]{1,128}$/.test(taskId) || sensitive(taskId)) return null
    const task = String(taskId)
    const op = hash([owner, worker, task])
    return transact(owner.mid, rows => rows.some(r => r.type === 'claim' && r.op === op)
      ? null : { type: 'claim', op, owner, worker, task, key })
  }
  function assigned(link) {
    for (const mid of [link.owner.mid, link.worker.mid]) transact(mid, rows =>
      rows.some(r => r.type === 'assignment' && r.op === link.op) ? null : { ...link, type: 'assignment' })
  }
  function waiters(rows, q) {
    const ops = new Set([q.op, ...rows.filter(r => r.type === 'join' && r.questionId === q.id).map(r => r.op)])
    for (const r of rows) if (r.type === 'settled') ops.delete(r.op)
    return rows.filter(r => r.type === 'assignment' && ops.has(r.op))
  }
  function pending(rows) {
    const closed = new Set(rows.filter(r => r.type === 'answer').map(r => r.questionId))
    return rows.filter(r => r.type === 'question' && !closed.has(r.id) && waiters(rows, r).length)
  }
  function ask(sid, cwd, { taskId, decisionKey, question }, canUse) {
    const worker = binding(sid)
    const text = String(question || '').trim()
    if (!worker || !taskId || !text || sensitive(text) || approval.test(text) || sensitive(decisionKey) || approval.test(decisionKey || '') || text.length > 1200 || !/^[\w.:-]{1,96}$/.test(decisionKey || '')) return null
    const links = read(worker.mid).filter(r => r.type === 'assignment' && r.task === taskId &&
      r.worker.sid === sid && valid(r.worker) && valid(r.owner) && r.key === keyOf(cwd))
    if (links.length !== 1 || read(worker.mid).some(r => r.type === 'returned' && r.op === links[0].op)) return null
    const link = links[0]
    const scope = canUse(link.owner.sid)
    const workerScope = canUse(sid, link.task)
    if (!scope || !workerScope) return null
    const identity = hash([link.owner, link.key, scope, workerScope, decisionKey, text])
    let questionId
    transact(link.owner.mid, rows => {
      if (!rows.some(r => r.type === 'assignment' && r.op === link.op)) return
      const openList = pending(rows)
      const match = openList.find(r => r.identity === identity)
      if (match) {
        questionId = match.id
        if (match.op !== link.op && !rows.some(r => r.questionId === questionId && r.op === link.op)) {
          return { type: 'join', questionId, op: link.op, mergedBy: 'exact' }
        }
        return
      }
      // Similar wording can suggest a relationship but never enlarges the recipient list.
      const related = openList.find(r => r.owner?.sid === link.owner.sid &&
        r.owner.generation === link.owner.generation && r.key === link.key &&
        r.scope === scope && r.workerScope === workerScope && !approval.test(r.text) &&
        computeQuestionSimilarity(r.text, text) >= 0.62)
      questionId = randomUUID()
      return { type: 'question', id: questionId, ...(related ? { relatedId: related.id } : {}), identity, decisionKey, key: link.key, owner: link.owner, scope, workerScope, text, op: link.op }
    })
    return questionId
  }
  function relayResult(row) {
    const rows = read(row.ref.mid)
    const links = rows.filter(r => r.type === 'assignment' && r.worker.sid === row.ref.sid &&
      valid(r.worker) && valid(r.owner) && row.key === r.key)
    // Never guess which task produced this turn when multiple assignments overlap.
    const finishing = links.filter(l => rows.some(r => r.type === 'returned' && r.op === l.op && r.finalTurn === row.id))
    const open = finishing.length ? finishing : links.filter(l => !rows.some(r => r.type === 'returned' && r.op === l.op))
    if (open.length !== 1) return
    const link = open[0]
    transact(link.owner.mid, parent => {
      if (pending(parent).some(q => q.op === link.op || parent.some(j => j.questionId === q.id && j.op === link.op))) return
      if (parent.some(r => r.type === 'settled' && r.op === link.op && r.finalTurn !== row.id)) return
      return { type: 'result', op: link.op, owner: link.owner, task: link.task, receiptId: row.id,
        checks: row.checks, key: row.key, epoch, incomplete: row.incomplete, uncertain: row.uncertain }
    })
  }
  function settle(sid, task, outcome) {
    const ref = binding(sid)
    if (!ref || !['completed', 'cancelled'].includes(outcome)) return false
    const rows = read(ref.mid)
    const matches = rows.filter(r => r.type === 'assignment' && r.worker.sid === sid && r.task === task &&
      valid(r.owner) && valid(r.worker) && !rows.some(x => x.type === 'returned' && x.op === r.op))
    if (matches.length !== 1) return false
    const { owner, op } = matches[0]
    const finalTurn = outcome === 'completed' ? turns.get(sid)?.id : undefined
    transact(owner.mid, parent => parent.some(r => r.type === 'settled' && r.op === op) ? null :
      { type: 'settled', op, outcome, finalTurn })
    transact(ref.mid, () => ({ type: 'returned', op, finalTurn }))
    return true
  }
  function reviewSnapshot(rows, ref, policy) {
    const reviews = rows.filter(r => r.type === 'workflow_review' && r.owner?.sid === ref.sid &&
      r.owner.generation === ref.generation && r.review).map(r => r.review)
    return {
      workflowReviews: reviews.slice(-16),
      workflowGate: reviews.length ? evaluateWorkflowGate(reviews, policy) : null,
    }
  }
  function recordWorkflowReview(sid, rawReview, policy = undefined) {
    const ref = binding(sid)
    const review = normalizeWorkflowReviewEvidence(rawReview)
    if (!ref || !review) return null
    const rec = transact(ref.mid, () => ({ type: 'workflow_review', owner: ref, review }))
    if (!rec) return null
    const rows = read(ref.mid)
    return { record: rec, review, workflowGate: reviewSnapshot(rows, ref, policy).workflowGate }
  }
  function summary(sid) {
    try { return inspect(sid) }
    catch { return { unavailable: true } }
  }
  function inspect(sid) {
    const ref = binding(sid)
    if (!ref) return null
    const rows = read(ref.mid)
    const genTurns = rows.filter(r => r.type === 'turn' && r.ref.sid === sid && r.ref.generation === ref.generation)
    const latest = genTurns[genTurns.length - 1]
    const revisedReceiptIds = new Set(rows.filter(r => r && r.type === 'revision' && r.receiptId).map(r => r.receiptId))
    const recentTestMutations = genTurns.slice(-5)
      .filter(r => !revisedReceiptIds.has(r.id))
      .flatMap(r => Array.isArray(r.testMutations) ? r.testMutations : [])
      .filter(m => m && !isTempScratchFile(m.file))
      .slice(-40)
    const latestFilteredMutations = (latest && !revisedReceiptIds.has(latest.id) && Array.isArray(latest.testMutations))
      ? latest.testMutations.filter(m => m && !isTempScratchFile(m.file))
      : []
    const { workflowReviews, workflowGate } = reviewSnapshot(rows, ref)
    const pendingList = pending(rows).filter(r => valid(r.owner))
    const q = pendingList[0]
    const current = r => r.owner.sid === sid && r.owner.generation === ref.generation
    const genOps = new Set(rows.filter(r => r && r.owner && current(r) && r.op).map(r => r.op))
    const genQIds = new Set(rows.filter(r => r && r.type === 'question' && r.owner && current(r) && r.id).map(r => r.id))
    const genRows = rows.filter(r => r && (
      (r.ref && r.ref.sid === sid && r.ref.generation === ref.generation)
      || (r.owner && current(r))
      || (!r.ref && !r.owner && ((r.op && genOps.has(r.op)) || (r.questionId && genQIds.has(r.questionId))))
    ))
    const attentionBill = computeAttentionBill(genRows, { blockerCount: pendingList.length })
    const answered = rows.findLast(r => (r.type === 'answer' || r.type === 'revision') && (!r.owner || current(r)))
    const outcome = answered && rows.findLast(r => r.type === 'delivery' && r.requestId === answered.id)
    const assigned = new Set(rows.filter(r => r.type === 'assignment').map(r => r.op))
    const unconfirmed = rows.filter(r => r.type === 'claim' && current(r) && !assigned.has(r.op)).length
    const results = [...new Map(rows.filter(r => r.type === 'result' && current(r)).map(r => [r.op, r])).values()]
    if (!latest && !q && !answered && !results.length && !unconfirmed && !workflowReviews.length) return null
    const peers = results.map(r => ({ task: r.task, status: status(r), at: r.at }))
    return {
      unconfirmed, total: peers.length,
      peerStatus: ['failed', 'stale', 'unknown', 'passed'].find(s => peers.some(r => r.status === s)),
      latest: latest && { id: latest.id, at: latest.at, status: status(latest), touched: latest.touched,
        written: latest.written, checks: latest.checks, reason: latest.reason, truncated: latest.truncated,
        revisionSent: revisedReceiptIds.has(latest.id),
        testMutated: Boolean(latest.testMutated) && !revisedReceiptIds.has(latest.id) && latestFilteredMutations.length > 0,
        testMutations: latestFilteredMutations,
        recentTestMutations },
      recent: genTurns.slice(-8).reverse().map(t => ({
        id: t.id,
        at: t.at,
        written: Array.isArray(t.written) ? t.written : [],
        touched: Array.isArray(t.touched) ? t.touched : [],
      })),
      ...(workflowReviews.length > 0 ? { workflowReviews, workflowGate } : {}),
      attentionBill,
      pendingCount: pendingList.length,
      pendingQuestions: pendingList.slice(0, 8).map(item => ({
        id: item.id,
        text: redactSecretString(item.text),
        count: waiters(rows, item).length,
        related: Boolean(item.relatedId),
      })),
      question: q && { id: q.id, text: redactSecretString(q.text), count: waiters(rows, q).length, related: Boolean(q.relatedId) },
      delivery: answered && { sent: outcome?.sent || 0, expected: answered.targets.length, at: answered.at },
      results: peers.sort((a, b) => b.at - a.at).slice(0, 10),
    }
  }
  function latestTurn(sid) {
    try {
      const ref = binding(sid)
      if (!ref) return null
      const rows = read(ref.mid)
      const genTurns = rows.filter(r => r.type === 'turn' && r.ref.sid === sid && r.ref.generation === ref.generation)
      const latest = genTurns[genTurns.length - 1] || null
      const activeTurn = turns.get(sid)
      const activeMutations = [
        ...(activeTurn && Array.isArray(activeTurn.testMutations) ? activeTurn.testMutations : []),
        ...(activeTurn && Array.isArray(activeTurn.highRiskMutations) ? activeTurn.highRiskMutations : []),
      ]
      const recentTestMutations = [
        ...genTurns.slice(-5).flatMap(r => Array.isArray(r.testMutations) ? r.testMutations : []),
        ...activeMutations,
      ].slice(-40)
      const { workflowReviews, workflowGate } = reviewSnapshot(rows, ref)
      if (!latest && !recentTestMutations.length && !workflowReviews.length) return null
      return {
        latest,
        testMutated: Boolean((latest && latest.testMutated) || recentTestMutations.length > 0),
        recentTestMutations,
        ...(workflowReviews.length > 0 ? { workflowReviews, workflowGate } : {}),
      }
    } catch {
      return null
    }
  }
  async function respond(sid, input, canUse, send) {
    const ref = binding(sid)
    const text = String(input.text || '').trim()
    if (sensitive(text) || (input.op === 'answer' && approval.test(text))) {
      return { ok: false, error: '请移除敏感内容，授权请使用独立审批通道' }
    }
    if (!ref || !canUse(sid) || !text || text.length > 1600) return { ok: false, error: '任务已停止或输入无效（最多 1600 字）' }
    const action = transact(ref.mid, rows => {
      if (input.op === 'revision') {
        const last = rows.findLast(r => r.type === 'turn')
        if (!last || last.id !== input.id || !valid(last.ref) ||
            rows.some(r => r.type === 'revision' && r.receiptId === input.id)) return
        return { type: 'revision', owner: ref, receiptId: input.id, targets: [{ worker: ref }], text }
      }
      const q = pending(rows).find(r => r.id === input.id)
      if (!q || !valid(q.owner) || q.scope !== canUse(sid)) return
      const targets = waiters(rows, q)
      return { type: 'answer', owner: ref, questionId: q.id, targets, scope: q.scope, workerScope: q.workerScope, text }
    })
    if (!action) return { ok: false, error: '该请求已处理或现场已变化，请刷新核对' }
    let sent = 0
    for (const target of action.targets) {
      if (!valid(ref) || !valid(target.worker) || !canUse(sid) || !canUse(target.worker.sid)) continue
      if (action.type === 'answer' && (action.scope !== canUse(sid) || action.workerScope !== canUse(target.worker.sid, target.task))) continue
      try {
        const allowed = () => (!target.op || !read(ref.mid).some(r => r.type === 'settled' && r.op === target.op)) &&
          valid(ref) && valid(target.worker) && canUse(sid) && canUse(target.worker.sid) &&
          (action.type !== 'answer' || (action.scope === canUse(sid) && action.workerScope === canUse(target.worker.sid, target.task)))
        if (allowed() && await send(target, text, allowed)) sent++
      } catch { /* An uncertain delivery must never be retried automatically. */ }
    }
    transact(ref.mid, () => ({ type: 'delivery', requestId: action.id, sent }))
    return { ok: true, sent, expected: action.targets.length }
  }
  const taskKey = (...parts) => 'dispatch-' + hash(parts).slice(0, 24)
  return { claim, assigned, ask, observe, recordWorkflowReview, summary, latestTurn, respond, settle, taskKey }
}
