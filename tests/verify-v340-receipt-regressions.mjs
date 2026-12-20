import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createWaitingCenter } from '../src/server/board/waiting-center.js'
import { createHostJobsMonitor } from '../src/server/extensions/host-jobs-monitor.js'

const d = { delegationId: 'd' }
const v = { ...d, attempt: 1, artifactVersion: 1 }
const accept = { ...v, decision: 'accept' }
const make = () => createWaitingCenter({ bypassSessionCheck: true, memoryOnly: true })
const item = wc => wc.getViewSummary('s').items[0]
function accepted(wc) {
  wc.recordWorkerDelivered('s', v)
  wc.recordReviewSettled('s', { ...v, verdict: 'approve' })
  assert.equal(wc.recordDecision('s', accept).ok, true)
}

test('retry clears prior acceptance and restarts numbering', () => {
  const wc = make()
  accepted(wc)
  wc.recordDelegationStarted('s', { ...d, attempt: 2 })
  assert.equal(item(wc).terminalState, null)
  wc.recordWorkerDelivered('s', { ...v, attempt: 2 })
  assert.equal(item(wc).nodes.decision_recorded.status, 'pending')
  assert.equal(item(wc).nodes.review_settled.status, 'pending')
  wc.recordDelegationStarted('s', { ...d, attempt: 1, reviewApplicable: false })
  assert.equal(item(wc).nodes.review_settled.applicable, true)
})

test('out-of-order review cannot advance delivery or carry over acceptance', () => {
  const wc = make()
  accepted(wc)
  wc.recordReviewSettled('s', { ...v, artifactVersion: 2, verdict: 'approve' })
  assert.equal(item(wc).latestArtifactVersion, 1)
  wc.recordWorkerDelivered('s', { ...v, artifactVersion: 2 })
  assert.equal(item(wc).terminalState, null)
  assert.equal(item(wc).nodes.review_settled.status, 'pending')
})

test('late or unversioned reviews only leave evidence', () => {
  const wc = make()
  wc.recordWorkerDelivered('s', v)
  const target = wc.deliveryTarget('s', 'd')
  wc.recordWorkerDelivered('s', { ...v, artifactVersion: 2 })
  wc.recordReviewSettled('s', { ...target, verdict: 'block' })
  wc.recordReviewSettled('s', { ...d, verdict: 'approve' })
  assert.equal(item(wc).nodes.review_settled.status, 'pending')
  assert.equal(item(wc).staleArchive.length, 2)
})

test('reject invalid decisions at write time, even for direct callers', () => {
  const wc = make()
  assert.equal(wc.recordDecision('s', accept).ok, false)
  wc.recordWorkerDelivered('s', v)
  assert.equal(wc.recordDecision('s', accept).ok, false)
  wc.recordReviewSettled('s', { ...v, verdict: 'block' })
  assert.equal(wc.recordDecision('s', accept).ok, false)
  wc.recordReviewSettled('s', { ...v, verdict: 'advise' })
  for (const patch of [{ attempt: 2 }, { artifactVersion: 0 }, { artifactVersion: 2 }, { decision: 'bad' }]) {
    assert.equal(wc.recordDecision('s', { ...accept, ...patch }).ok, false)
  }
  assert.equal(wc.recordDecision('s', accept).ok, true)
  assert.equal(wc.recordDecision('s', { ...accept, decision: 'reject' }).ok, false)
})

test('stable fallback delivery identity and explicit new revision', () => {
  const wc = make()
  wc.recordWorkerDelivered('s', d)
  assert.equal(wc.recordWorkerDelivered('s', d).duplicate, true)
  assert.equal(item(wc).latestArtifactVersion, 1)
  wc.recordWorkerDelivered('s', { ...d, artifactVersion: 2 })
  assert.equal(item(wc).latestArtifactVersion, 2)
})

test('monitor retains explicit task binding through settlement without IDs', () => {
  const wc = make()
  const monitor = createHostJobsMonitor({ onJobEvent: (eventType, job) => wc.recordJobEvent(job.rootId, { eventType, job }) })
  wc.recordDelegationStarted('s', d)
  const job = { sessionId: 's', jobId: 'j' }
  monitor.handleJobEvent('job/registered', { ...job, taskId: 'd' })
  monitor.handleJobEvent('job/settled', { ...job, exitCode: 0 })
  accepted(wc)
  assert.equal(wc.getViewSummary('s').items.length, 1)
  assert.equal(item(wc).nodes.job_settled.status, 'settled')
  assert.equal(wc.hasActiveExternalWait('s'), false)
})

test('disk replay, repeated polls, rollover and restart preserve terminal state', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chief340-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const open = () => createWaitingCenter({ bypassSessionCheck: true, missionBindingsFile: () => path.join(tmp, 'b') })
  let wc = open()
  accepted(wc)
  wc.recordDelegationStarted('s', { delegationId: 'live', childSessionId: 'c' })
  const file = path.join(tmp, 'waiting', 's.jsonl')
  wc = open()
  const poll = () => wc.getViewSummary('s', { subagents: [{ id: 'c', status: 'running' }] })
  poll()
  const before = fs.readFileSync(file, 'utf8')
  for (let i = 0; i < 5; i++) poll()
  assert.equal(fs.readFileSync(file, 'utf8').length, before.length)
  const rows = Array.from({ length: 1201 }, (_, i) => JSON.stringify({ type: 'delegation_mute', delegationId: 'live', rootSession: 's', eventId: 'm' + i, muted: true }))
  fs.appendFileSync(file, rows.join('\n') + '\n')
  wc.recordEvent('s', { type: 'delegation_mute', delegationId: 'live', muted: false })
  assert.ok(fs.readFileSync(file, 'utf8').trim().split('\n').length <= 1200)
  assert.equal(poll().counts.accepted, 1)
  assert.equal(wc.getViewSummary('s', { config: { waitingTimeoutMin: 3 } }).items.find(i => i.delegationId === 'live').timeoutMs, 180000)
  wc = open()
  assert.equal(poll().counts.accepted, 1)
  assert.equal(poll().counts.unknown, 0)
})

test('native job without explicit task identity does not suppress the idle guard after exit', () => {
  const wc = make()
  const monitor = createHostJobsMonitor({ onJobEvent: (eventType, job) => wc.recordJobEvent(job.rootId, { eventType, job }) })
  const job = { owner: 's', jobId: 'solo', label: 'same title' }
  monitor.handleJobEvent('job/registered', job)
  assert.equal(wc.hasActiveExternalWait('s'), true)
  monitor.handleJobEvent('job/settled', { ...job, status: 'completed' })
  assert.equal(wc.hasActiveExternalWait('s'), false)
  assert.equal(item(wc).overallStatus, 'unknown')
  assert.equal(item(wc).singleWakeupOwner, 'user')
})

test('late block and cancellation cannot change a completed decision', () => {
  const wc = make()
  accepted(wc)
  wc.recordReviewSettled('s', { ...v, verdict: 'block' })
  wc.recordDelegationCancelled('s', v)
  assert.equal(item(wc).overallStatus, 'accepted')
  assert.equal(item(wc).nodes.review_settled.verdict, 'approve')
  assert.equal(item(wc).staleArchive.length, 2)
})

test('F1: duplicate delivery after long-log compaction never revokes accepted state (memory + disk)', t => {
  // 1) 内存记录器逐条写入 2500 条 B 进度（经历多轮压缩）
  const mem = make()
  const a = { delegationId: 'A', attempt: 1, summary: 'same' }
  const va = { ...a, artifactVersion: 1 }
  mem.recordWorkerDelivered('s', a)
  mem.recordReviewSettled('s', { ...va, verdict: 'approve' })
  assert.equal(mem.recordDecision('s', { ...va, decision: 'accept' }).ok, true)
  for (let i = 0; i < 2500; i++) {
    mem.recordEvent('s', { rootSession: 's', delegationId: 'B', type: 'job_event', eventType: 'job/progress', attempt: 1, jobId: 'jobB', eventId: 'p' + i, at: Date.now() + i })
  }
  const getA = w => w.getViewSummary('s', { autoReconcile: false }).items.find(i => i.delegationId === 'A')
  assert.equal(getA(mem).latestArtifactVersion, 1)
  assert.equal(getA(mem).overallStatus, 'accepted')
  assert.equal(mem.recordWorkerDelivered('s', a).duplicate, true)
  assert.equal(getA(mem).latestArtifactVersion, 1)
  assert.equal(getA(mem).overallStatus, 'accepted')
  // 同摘要但显式提交 v2 仍可合法升版
  const v2Res = mem.recordWorkerDelivered('s', { ...a, artifactVersion: 2 })
  assert.equal(v2Res.ok, true)
  assert.equal(v2Res.duplicate, false)
  assert.equal(getA(mem).latestArtifactVersion, 2)
  assert.equal(getA(mem).overallStatus, 'waiting')

  // 2) 磁盘日志压缩后重建记录器再重放旧交付
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief340-f1-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const open = () => createWaitingCenter({ bypassSessionCheck: true, missionBindingsFile: () => path.join(dir, 'bindings.json') })
  let wc = open()
  wc.recordWorkerDelivered('s', a)
  wc.recordReviewSettled('s', { ...va, verdict: 'approve' })
  wc.recordDecision('s', { ...va, decision: 'accept' })
  const log = path.join(dir, 'waiting', 's.jsonl')
  const rows = Array.from({ length: 2500 }, (_, i) => JSON.stringify({
    rootSession: 's', delegationId: 'B', type: 'job_event', eventType: 'job/progress',
    attempt: 1, jobId: 'jobB', eventId: 'p' + i, at: Date.now() + i,
  }))
  fs.appendFileSync(log, rows.join('\n') + '\n')
  wc.recordEvent('s', { type: 'delegation_mute', delegationId: 'B', muted: true })
  wc = open()
  assert.equal(getA(wc).latestArtifactVersion, 1)
  assert.equal(getA(wc).overallStatus, 'accepted')
  assert.equal(wc.recordWorkerDelivered('s', a).duplicate, true)
  assert.equal(getA(wc).latestArtifactVersion, 1)
  assert.equal(getA(wc).overallStatus, 'accepted')
  // 跨压缩后未显式版本号的不同摘要交付不得默认撤销已采纳状态
  const unversionedNew = wc.recordWorkerDelivered('s', { delegationId: 'A', attempt: 1, summary: 'different-unversioned' })
  assert.equal(unversionedNew.ok, false)
  assert.equal(getA(wc).overallStatus, 'accepted')
  // 提醒不因压缩重复发射
  const remAt = Date.now() + 20 * 60_000
  const r1 = wc.evaluateReminders('s', { now: remAt, config: { waitingReminderEnabled: true, waitingTimeoutMin: 1 } })
  const r2 = wc.evaluateReminders('s', { now: remAt + 1000, config: { waitingReminderEnabled: true, waitingTimeoutMin: 1 } })
  assert.equal(r2.length, 0)
  assert.ok(r1.length <= 1)
})

test('F2: concurrent jobs under same delegation keep monitor owner until all settle', () => {
  // 顺序 1: j1 先退出，j2 仍在运行
  const w1 = make()
  const m1 = createHostJobsMonitor({ onJobEvent: (eventType, job) => w1.recordJobEvent(job.rootId, { eventType, job }) })
  const base = { sessionId: 's', delegationId: 'A', attempt: 1 }
  w1.recordDelegationStarted('s', base)
  for (const jobId of ['j1', 'j2']) m1.handleJobEvent('job/registered', { ...base, jobId })
  m1.handleJobEvent('job/settled', { ...base, jobId: 'j1', exitCode: 0 })
  let it = w1.getViewSummary('s', { hostJobs: m1.listJobs('s') }).items[0]
  assert.equal(it.nodes.job_settled.jobId, 'j2')
  assert.equal(it.nodes.job_settled.activeCount, 1)
  assert.equal(it.nodes.job_settled.totalCount, 2)
  assert.equal(it.singleWakeupOwner, 'monitor')
  m1.handleJobEvent('job/settled', { ...base, jobId: 'j2', exitCode: 0 })
  it = w1.getViewSummary('s', { hostJobs: m1.listJobs('s') }).items[0]
  assert.equal(it.nodes.job_settled.activeCount, 0)
  assert.equal(it.nodes.job_settled.status, 'settled')
  assert.equal(it.singleWakeupOwner, 'subagent')

  // 顺序 2: j2 先失败 (exit=1)，j1 仍在运行 => 保持 monitor；j1 成功后聚合终态仍保留 failed
  const w2 = make()
  const m2 = createHostJobsMonitor({ onJobEvent: (eventType, job) => w2.recordJobEvent(job.rootId, { eventType, job }) })
  w2.recordDelegationStarted('s', base)
  for (const jobId of ['j1', 'j2']) m2.handleJobEvent('job/registered', { ...base, jobId })
  m2.handleJobEvent('job/settled', { ...base, jobId: 'j2', exitCode: 1, status: 'failed' })
  it = w2.getViewSummary('s', { hostJobs: m2.listJobs('s') }).items[0]
  assert.equal(it.nodes.job_settled.jobId, 'j1')
  assert.equal(it.nodes.job_settled.failedCount, 1)
  assert.equal(it.singleWakeupOwner, 'monitor')
  m2.handleJobEvent('job/settled', { ...base, jobId: 'j1', exitCode: 0 })
  it = w2.getViewSummary('s', { hostJobs: m2.listJobs('s') }).items[0]
  assert.equal(it.nodes.job_settled.status, 'failed')
  assert.equal(it.singleWakeupOwner, 'subagent')

  // 取消后两作业迟到事件只留账不复活
  const w3 = make()
  w3.recordDelegationStarted('s', base)
  w3.recordJobEvent('s', { ...base, jobId: 'j1', eventType: 'job/registered' })
  w3.recordJobEvent('s', { ...base, jobId: 'j2', eventType: 'job/registered' })
  w3.recordDelegationCancelled('s', { delegationId: 'A', attempt: 1, reason: 'user cancelled' })
  w3.recordJobEvent('s', { ...base, jobId: 'j1', eventType: 'job/settled', exitCode: 0 })
  w3.recordJobEvent('s', { ...base, jobId: 'j2', eventType: 'job/settled', exitCode: 0 })
  it = w3.getViewSummary('s').items[0]
  assert.equal(it.overallStatus, 'cancelled')
  assert.equal(it.singleWakeupOwner, null)
  assert.equal(it.lateAuditEvents.length, 3)

  // 独立未绑定作业不干扰委派 A
  m1.handleJobEvent('job/registered', { sessionId: 's', jobId: 'solo-job' })
  assert.equal(w1.getViewSummary('s').items.find(x => x.delegationId === 'A').nodes.job_settled.totalCount, 2)
})

test('F3: unknown delegation auto-recovers only on exact ID live evidence without churn writes', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief340-f3-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const wc = createWaitingCenter({ bypassSessionCheck: true, missionBindingsFile: () => path.join(dir, 'bindings.json') })
  wc.recordDelegationStarted('t', { delegationId: 'C', childSessionId: 'child', owner: 'worker-name' })
  wc.reconcile('t', { restarted: true, subagents: [] })
  const file = path.join(dir, 'waiting', 't.jsonl')
  const sizeAtUnknown = fs.readFileSync(file, 'utf8').length

  // 空快照 & 同名不同 ID 均不恢复且 0 写入
  assert.equal(wc.getViewSummary('t', { subagents: [] }).items[0].overallStatus, 'unknown')
  assert.equal(wc.getViewSummary('t', { subagents: [{ id: 'other-id', name: 'worker-name', status: 'running' }] }).items[0].overallStatus, 'unknown')
  assert.equal(wc.getViewSummary('t', { subagents: [{ id: 'other-id', name: 'child', status: 'running' }] }).items[0].overallStatus, 'unknown')
  assert.equal(fs.readFileSync(file, 'utf8').length, sizeAtUnknown)

  // 同 ID 运行中子代理到达 => getViewSummary 自动恢复 waiting，且连续刷新 5 次 0 写入
  const live = { subagents: [{ id: 'child', status: 'running' }] }
  assert.equal(wc.getViewSummary('t', live).items[0].overallStatus, 'waiting')
  const sizeAfterRecover = fs.readFileSync(file, 'utf8').length
  for (let i = 0; i < 5; i++) {
    assert.equal(wc.getViewSummary('t', live).items[0].overallStatus, 'waiting')
  }
  assert.equal(fs.readFileSync(file, 'utf8').length, sizeAfterRecover)

  // 取消/急停终态后同 ID 活跃快照绝不复活
  wc.recordDelegationCancelled('t', { delegationId: 'C', stopped: true, reason: 'emergency_stop' })
  assert.equal(wc.getViewSummary('t', live).items[0].overallStatus, 'stopped')
})
