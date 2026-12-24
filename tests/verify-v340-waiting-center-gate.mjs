#!/usr/bin/env node
/**
 * verify-v340-waiting-center-gate.mjs — DSH Chief v3.4.0 等待中心与委派回执放行门禁
 *
 * 覆盖 8 组硬核回放与集成验收：
 *   1. 17 次普通委派 + 0 个官方任务全链路回放（混合 n/a 节点，严禁按同名标题猜测绑定官方任务）
 *   2. 四节点证据严格分离（严禁跨节点互相推定；新版本交付使旧版复核/采纳失效归档）
 *   3. 复合幂等去重：(rootSession, delegationId, attempt, eventId) 重复投递 0 重复计数/弹窗
 *   4. 版本单调性防旧覆新：旧 attempt / 旧 artifactVersion 仅入 staleArchive
 *   5. 停止/取消后迟到事件只留账不复活（overallStatus 保持 cancelled，singleWakeupOwner=null）
 *   6. 断线/重启先对账 & unknown 显式标记（singleWakeupOwner='user'）
 *   7. 唯一唤醒方（5 类互斥）+ 受控超时提醒（静默/急停/冷却）+ idle-guard 防误催联动
 *   8. 凭据脱敏、raw stdout/stderr 过滤、未启用会话 0 字节隔离、handleMissions 集成与前端产物校验
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  WAKEUP_OWNERS,
  createWaitingCenter,
  makeDedupeKey,
  reduceWaitingTimeline,
  resolveSingleWakeupOwner,
  sanitizeField,
} from '../src/server/board/waiting-center.js'
import { shouldGuard } from '../src/server/board/idle-guard.js'
import { handleMissions } from '../src/server/core/api-handlers-v300.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_DIR = path.resolve(__dirname, '..')

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-v340-gate-'))
const prevDataDir = process.env.DSH_CHIEF_DATA_DIR
process.env.DSH_CHIEF_DATA_DIR = tmpDir

let passed = 0
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed += 1
      console.log(`  [PASS] ${name}`)
    })
}

async function main() {
  console.log('Running verify-v340-waiting-center-gate.mjs ...')

  // -------------------------------------------------------------------------
  // 回放 1：17 次普通委派 + 0 个官方任务（含混合 n/a 节点 + 同名标题不猜测关联）
  // -------------------------------------------------------------------------
  await check('1. 17 normal delegations with 0 official host tasks (no title-matching)', () => {
    const t0 = 1_765_000_000_000
    const events = []
    for (let i = 1; i <= 17; i += 1) {
      const id = `del-${String(i).padStart(2, '0')}`
      const hasJob = i % 3 === 0
      const needsReview = i % 4 !== 0
      events.push({
        type: 'delegation_started',
        rootSession: 'root-replay-1',
        delegationId: id,
        title: `同名官方任务冲突标题-${i}`,
        owner: `worker-${i}`,
        attempt: 1,
        eventId: `start-${id}`,
        jobApplicable: hasJob,
        reviewApplicable: needsReview,
        at: t0 + i * 1000,
      })
      if (hasJob) {
        events.push({
          type: 'job_event',
          rootSession: 'root-replay-1',
          delegationId: id,
          eventType: 'job/settled',
          jobId: `job-${i}`,
          exitCode: 0,
          artifactRef: `dist/out-${i}.txt`,
          attempt: 1,
          eventId: `job-${id}`,
          at: t0 + i * 1000 + 200,
        })
      }
      events.push({
        type: 'worker_delivered',
        rootSession: 'root-replay-1',
        delegationId: id,
        attempt: 1,
        artifactVersion: 1,
        summary: `交付第 ${i} 项改动`,
        eventId: `deliv-${id}`,
        at: t0 + i * 1000 + 400,
      })
      if (needsReview) {
        events.push({
          type: 'review_settled',
          rootSession: 'root-replay-1',
          delegationId: id,
          attempt: 1,
          artifactVersion: 1,
          verdict: i % 5 === 0 ? 'advise' : 'approve',
          evidence: `复核通过-${i}`,
          consultId: `c-${i}`,
          eventId: `rev-${id}`,
          at: t0 + i * 1000 + 600,
        })
      }
      events.push({
        type: 'decision_recorded',
        rootSession: 'root-replay-1',
        delegationId: id,
        attempt: 1,
        artifactVersion: 1,
        decision: 'accept',
        decidedBy: 'user',
        eventId: `dec-${id}`,
        at: t0 + i * 1000 + 800,
      })
    }

    const res = reduceWaitingTimeline(events, { now: t0 + 100_000 })
    assert.equal(res.counts.total, 17, 'must track all 17 delegations')
    assert.equal(res.counts.accepted, 17, 'all 17 delegations accepted after full 4-node flow')
    assert.equal(res.counts.waiting, 0)
    assert.equal(res.counts.unknown, 0)
    for (const item of res.items) {
      assert.equal(item.hostTaskId, null, 'must never guess hostTaskId from matching title')
      assert.equal(item.hostTaskRevision, null, 'must never guess hostTaskRevision')
      assert.equal(item.singleWakeupOwner, null, 'accepted delegation must have no wakeup owner')
      const idx = Number(item.delegationId.slice(4))
      if (idx % 3 === 0) {
        assert.equal(item.nodes.job_settled.applicable, true)
        assert.equal(item.nodes.job_settled.status, 'settled')
        assert.equal(item.nodes.job_settled.exitCode, 0)
      } else {
        assert.equal(item.nodes.job_settled.applicable, false)
        assert.equal(item.nodes.job_settled.status, 'n/a')
      }
      if (idx % 4 === 0) {
        assert.equal(item.nodes.review_settled.applicable, false)
        assert.equal(item.nodes.review_settled.status, 'n/a')
        assert.equal(item.nodes.review_settled.verdict, 'n/a')
      } else {
        assert.equal(item.nodes.review_settled.applicable, true)
        assert.equal(item.nodes.review_settled.status, 'settled')
      }
      assert.equal(item.nodes.worker_delivered.status, 'delivered')
      assert.equal(item.nodes.decision_recorded.decision, 'accept')
    }
  })

  // -------------------------------------------------------------------------
  // 回放 2：四节点禁止跨节点推定 + 新版本使旧复核/采纳失效
  // -------------------------------------------------------------------------
  await check('2. Four nodes are strictly isolated (no cross-node inference) and new version supersedes old', () => {
    const t0 = 1_765_001_000_000
    // 2a: 作业 exit=0 ≠ 执行者交付
    let state = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r2', delegationId: 'd2', jobApplicable: true, reviewApplicable: true, eventId: 'e1', at: t0 },
      { type: 'job_event', rootSession: 'r2', delegationId: 'd2', eventType: 'job/settled', jobId: 'j1', exitCode: 0, eventId: 'e2', at: t0 + 10 },
    ], { now: t0 + 20 })
    let it = state.items[0]
    assert.equal(it.nodes.job_settled.status, 'settled')
    assert.equal(it.nodes.worker_delivered.status, 'pending')
    assert.equal(it.nodes.review_settled.status, 'pending')
    assert.equal(it.nodes.decision_recorded.status, 'pending')
    assert.equal(it.singleWakeupOwner, 'subagent')
    assert.match(it.waitingReason, /后台作业已退出/)

    // 2b: 执行者交付 ≠ 复核通过
    state = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r2', delegationId: 'd2', jobApplicable: true, reviewApplicable: true, eventId: 'e1', at: t0 },
      { type: 'job_event', rootSession: 'r2', delegationId: 'd2', eventType: 'job/settled', jobId: 'j1', exitCode: 0, eventId: 'e2', at: t0 + 10 },
      { type: 'worker_delivered', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, summary: 'v1 done', eventId: 'e3', at: t0 + 20 },
    ], { now: t0 + 30 })
    it = state.items[0]
    assert.equal(it.nodes.worker_delivered.status, 'delivered')
    assert.equal(it.nodes.review_settled.status, 'pending')
    assert.equal(it.nodes.decision_recorded.status, 'pending')
    assert.equal(it.singleWakeupOwner, 'advisor')

    // 2c: 复核通过 ≠ 用户采纳（无未完成后台作业时唯一唤醒方为 user）
    state = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r2', delegationId: 'd2', jobApplicable: false, reviewApplicable: true, eventId: 'e1', at: t0 },
      { type: 'worker_delivered', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, summary: 'v1 done', eventId: 'e3', at: t0 + 20 },
      { type: 'review_settled', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, verdict: 'approve', evidence: 'ok', eventId: 'e4', at: t0 + 30 },
    ], { now: t0 + 40 })
    it = state.items[0]
    assert.equal(it.nodes.review_settled.verdict, 'approve')
    assert.equal(it.nodes.decision_recorded.status, 'pending')
    assert.equal(it.overallStatus, 'waiting')
    assert.equal(it.singleWakeupOwner, 'user')

    // 2d: 新版本 v2 交付使 v1 的复核与采纳结论失效归档
    state = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r2', delegationId: 'd2', reviewApplicable: true, eventId: 'e1', at: t0 },
      { type: 'worker_delivered', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, summary: 'v1', eventId: 'e3', at: t0 + 20 },
      { type: 'review_settled', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, verdict: 'approve', evidence: 'v1 ok', eventId: 'e4', at: t0 + 30 },
      { type: 'decision_recorded', rootSession: 'r2', delegationId: 'd2', attempt: 1, artifactVersion: 1, decision: 'accept', eventId: 'e5', at: t0 + 40 },
      { type: 'worker_delivered', rootSession: 'r2', delegationId: 'd2', attempt: 2, artifactVersion: 2, summary: 'v2 reworked', eventId: 'e6', at: t0 + 50 },
    ], { now: t0 + 60 })
    it = state.items[0]
    assert.equal(it.latestAttempt, 2)
    assert.equal(it.latestArtifactVersion, 2)
    assert.equal(it.overallStatus, 'waiting')
    assert.equal(it.nodes.review_settled.status, 'pending')
    assert.equal(it.nodes.decision_recorded.status, 'pending')
    assert.equal(it.singleWakeupOwner, 'advisor')
    assert.equal(it.staleArchive.length, 2, 'v1 review and decision must be archived')
  })

  // -------------------------------------------------------------------------
  // 回放 3：复合幂等去重
  // -------------------------------------------------------------------------
  await check('3. Composite idempotency deduplicates (rootSession, delegationId, attempt, eventId)', () => {
    const key1 = makeDedupeKey({ rootSession: 's1', delegationId: 'd1', attempt: 2, eventId: 'ev-9' })
    assert.equal(key1, 's1|d1|2|ev-9')
    const dup = { type: 'worker_delivered', rootSession: 's1', delegationId: 'd1', attempt: 2, artifactVersion: 1, summary: 'delivered', eventId: 'ev-9', at: 1000 }
    const res = reduceWaitingTimeline([dup, dup, dup], { now: 2000 })
    assert.equal(res.counts.total, 1)
    assert.equal(res.stats.totalAcceptedEvents, 1)
    assert.equal(res.stats.duplicateEventsIgnored, 2)
  })

  // -------------------------------------------------------------------------
  // 回放 4：版本单调性防旧覆新
  // -------------------------------------------------------------------------
  await check('4. Version monotonicity prevents old attempt / artifactVersion from overwriting newer state', () => {
    const res = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r4', delegationId: 'd4', eventId: 's1', at: 100 },
      { type: 'worker_delivered', rootSession: 'r4', delegationId: 'd4', attempt: 2, artifactVersion: 2, summary: 'new v2', eventId: 'd-new', at: 200 },
      { type: 'review_settled', rootSession: 'r4', delegationId: 'd4', attempt: 2, artifactVersion: 2, verdict: 'approve', evidence: 'v2 pass', eventId: 'r-new', at: 300 },
      // 迟到旧版本 attempt=1 / v1 阻断复核与交付到达
      { type: 'worker_delivered', rootSession: 'r4', delegationId: 'd4', attempt: 1, artifactVersion: 1, summary: 'stale v1', eventId: 'd-old', at: 400 },
      { type: 'review_settled', rootSession: 'r4', delegationId: 'd4', attempt: 2, artifactVersion: 1, verdict: 'block', evidence: 'stale block', eventId: 'r-old', at: 500 },
    ], { now: 600 })
    const it = res.items[0]
    assert.equal(it.latestAttempt, 2)
    assert.equal(it.latestArtifactVersion, 2)
    assert.equal(it.nodes.worker_delivered.summary, 'new v2')
    assert.equal(it.nodes.review_settled.verdict, 'approve')
    assert.equal(it.nodes.review_settled.evidence, 'v2 pass')
    assert.equal(res.stats.staleEventsArchived, 2)
    assert.equal(it.staleArchive.length, 2)
  })

  // -------------------------------------------------------------------------
  // 回放 5：停止/取消后迟到事件只留账不复活
  // -------------------------------------------------------------------------
  await check('5. Late events after cancel/stop are audited only and never resurrect status', () => {
    const res = reduceWaitingTimeline([
      { type: 'delegation_started', rootSession: 'r5', delegationId: 'd5', jobApplicable: true, eventId: 's5', at: 100 },
      { type: 'delegation_cancelled', rootSession: 'r5', delegationId: 'd5', reason: 'operator cancelled', eventId: 'c5', at: 200 },
      { type: 'job_event', rootSession: 'r5', delegationId: 'd5', eventType: 'job/progress', jobId: 'j5', eventId: 'late-1', at: 300 },
      { type: 'job_event', rootSession: 'r5', delegationId: 'd5', eventType: 'job/settled', jobId: 'j5', exitCode: 0, eventId: 'late-2', at: 400 },
      { type: 'worker_delivered', rootSession: 'r5', delegationId: 'd5', attempt: 1, artifactVersion: 1, summary: 'late delivery', eventId: 'late-3', at: 500 },
      { type: 'review_settled', rootSession: 'r5', delegationId: 'd5', attempt: 1, artifactVersion: 1, verdict: 'approve', eventId: 'late-4', at: 600 },
    ], { now: 700 })
    const it = res.items[0]
    assert.equal(it.overallStatus, 'cancelled')
    assert.equal(it.terminalState, 'cancelled')
    assert.equal(it.singleWakeupOwner, null)
    assert.equal(it.nodes.worker_delivered.status, 'pending')
    assert.equal(it.nodes.review_settled.status, 'pending')
    assert.equal(res.stats.lateEventsIsolated, 4)
    assert.equal(res.recentLateEvents.length, 4)
  })

  // -------------------------------------------------------------------------
  // 回放 6：断线/重启先对账 & unknown 显式标记
  // -------------------------------------------------------------------------
  await check('6. Restart reconciliation marks unverifiable items explicitly as unknown (owner=user)', () => {
    const wc = createWaitingCenter({ memoryOnly: true, bypassSessionCheck: true })
    wc.recordDelegationStarted('r6', { delegationId: 'live-sub', owner: 'sub-live', childSessionId: 'child-live', jobApplicable: false })
    wc.recordDelegationStarted('r6', { delegationId: 'lost-sub', owner: 'sub-lost', childSessionId: 'child-lost', jobApplicable: false })
    wc.recordJobEvent('r6', { delegationId: 'lost-job', eventType: 'job/registered', jobId: 'job-missing' })

    const rec = wc.reconcile('r6', {
      restarted: true,
      subagents: [{ id: 'child-live', status: 'running' }],
      hostJobs: [],
    })
    assert.ok(rec.confirmed.includes('live-sub'))
    assert.ok(rec.markedUnknown.includes('lost-sub'))
    assert.ok(rec.markedUnknown.includes('lost-job'))

    const summary = wc.getViewSummary('r6', { autoReconcile: false })
    const live = summary.items.find(x => x.delegationId === 'live-sub')
    const lost = summary.items.find(x => x.delegationId === 'lost-sub')
    assert.equal(live.overallStatus, 'waiting')
    assert.equal(live.singleWakeupOwner, 'subagent')
    assert.equal(lost.overallStatus, 'unknown')
    assert.equal(lost.singleWakeupOwner, 'user')
  })

  // -------------------------------------------------------------------------
  // 回放 7：五类唯一唤醒方 + 受控提醒 + idle-guard 防误催联动
  // -------------------------------------------------------------------------
  await check('7. Five exclusive singleWakeupOwners, controlled reminders, and idle-guard sync', () => {
    assert.deepEqual([...WAKEUP_OWNERS], ['monitor', 'subagent', 'advisor', 'user', 'host_team'])
    assert.equal(resolveSingleWakeupOwner({ nodes: { job_settled: { applicable: true, status: 'running' }, worker_delivered: { status: 'pending' } } }), 'monitor')
    assert.equal(resolveSingleWakeupOwner({ nodes: { job_settled: { applicable: false }, worker_delivered: { status: 'pending' }, review_settled: { applicable: true, status: 'pending' } } }), 'subagent')
    assert.equal(resolveSingleWakeupOwner({ nodes: { job_settled: { applicable: false }, worker_delivered: { status: 'delivered' }, review_settled: { applicable: true, status: 'pending' } } }), 'advisor')
    assert.equal(resolveSingleWakeupOwner({ nodes: { job_settled: { applicable: false }, worker_delivered: { status: 'delivered' }, review_settled: { applicable: true, verdict: 'approve', status: 'settled' }, decision_recorded: { applicable: true, status: 'pending' } } }), 'user')
    assert.equal(resolveSingleWakeupOwner({ hostTaskId: 'ht-1', hostTaskStatus: 'blocked', nodes: { job_settled: { applicable: true, status: 'running' } } }), 'host_team')

    const wc = createWaitingCenter({ memoryOnly: true, bypassSessionCheck: true })
    const startAt = 1_765_002_000_000
    wc.recordDelegationStarted('r7', { delegationId: 'd-timeout', owner: 'worker-7', at: startAt, timeoutMs: 60_000 })

    // 默认未开启提醒 => 0 提醒
    assert.equal(wc.evaluateReminders('r7', { now: startAt + 120_000, config: { waitingReminderEnabled: false } }).length, 0)
    // 急停 / 勿扰 => 0 提醒
    assert.equal(wc.evaluateReminders('r7', { now: startAt + 120_000, stopped: true, config: { waitingReminderEnabled: true } }).length, 0)
    assert.equal(wc.evaluateReminders('r7', { now: startAt + 120_000, presenceDnd: true, config: { waitingReminderEnabled: true } }).length, 0)
    // 显式开启 => 仅触发 1 次，冷却期内不重复触发
    const first = wc.evaluateReminders('r7', { now: startAt + 120_000, config: { waitingReminderEnabled: true, waitingTimeoutMin: 1 } })
    assert.equal(first.length, 1)
    assert.equal(first[0].singleWakeupOwner, 'subagent')
    const second = wc.evaluateReminders('r7', { now: startAt + 130_000, config: { waitingReminderEnabled: true, waitingTimeoutMin: 1 } })
    assert.equal(second.length, 0)

    // idle-guard 联动：存在外部唤醒方等待时不误催
    assert.equal(wc.hasActiveExternalWait('r7'), true)
    const board = { objective: 'test', plan: [{ id: 'p1', text: 'step1', done: false }], tasks: [] }
    const session = { messages: [{ role: 'assistant', turn: 1, content: [{ type: 'text', text: '正在等子代理结果。' }] }] }
    const verdict = shouldGuard({
      board,
      session,
      sessionId: 'r7',
      turn: 1,
      settings: { guardIdle: true },
      hasWaitingExternalOwner: wc.hasActiveExternalWait('r7'),
    })
    assert.equal(verdict, null, 'shouldGuard must not nudge when waiting on external wakeup owner')
  })

  // -------------------------------------------------------------------------
  // 回放 8：脱敏、raw 日志剥离、未启用会话隔离、handleMissions 集成与前端产物校验
  // -------------------------------------------------------------------------
  await check('8. Redaction, zero-byte isolation for disabled sessions, handleMissions API & client bundle', async () => {
    const cleaned = sanitizeField('token sk-1234567890abcdefghijklmnop stdout: raw build log spam', 200)
    assert.ok(!cleaned.includes('sk-1234567890'), 'API key must be redacted')
    assert.ok(!cleaned.includes('raw build log spam'), 'raw stdout block must be stripped')

    // 未启用会话 0 字节隔离
    const { activateChiefSession, updateChiefConfig } = await import('../src/server/core/chief-state.js')
    const bindingsFile = path.join(tmpDir, 'missions.json')
    const wcDisk = createWaitingCenter({
      missionBindingsFile: () => bindingsFile,
      withBoardLock: (_f, fn) => fn(),
      isWaitingSessionEnabled: (sid) => sid === 'enabled-sid',
    })
    const offRes = wcDisk.recordDelegationStarted('disabled-sid', { delegationId: 'x1' })
    assert.equal(offRes.ignored, true)
    assert.equal(wcDisk.getViewSummary('disabled-sid'), null)
    assert.equal(fs.existsSync(path.join(tmpDir, 'waiting', 'disabled-sid.jsonl')), false, 'disabled session must write 0 bytes')

    // 启用会话走 handleMissions waiting.decide / waiting.reconcile / waiting.remind
    activateChiefSession('enabled-sid', { force: true })
    updateChiefConfig({ sessionId: 'enabled-sid', waitingReminderEnabled: true, waitingTimeoutMin: 1, byUser: true, _fromUiPanel: true })
    wcDisk.recordDelegationStarted('enabled-sid', { delegationId: 'del-api', owner: 'sub-api', reviewApplicable: false })
    wcDisk.recordWorkerDelivered('enabled-sid', { delegationId: 'del-api', attempt: 1, artifactVersion: 1, summary: 'done api', stdout: 'SHOULD_NOT_APPEAR' })

    const callMissions = async (body) => {
      let statusCode = 0
      let payload = null
      const req = { method: 'POST' }
      const res = {}
      await handleMissions({
        deps: { waitingCenter: wcDisk, hostState: {} },
        runtime: null,
        sendJson: (_res, s, v) => { statusCode = s; payload = v },
        readBody: async () => body,
        requirePost: () => true,
        resolveBoundRootSid: (sid) => sid,
      }, req, res)
      return { statusCode, payload }
    }

    const rRec = await callMissions({ op: 'waiting.reconcile', session: 'enabled-sid' })
    assert.equal(rRec.statusCode, 200)
    assert.equal(rRec.payload.ok, true)
    assert.ok(!JSON.stringify(rRec.payload).includes('SHOULD_NOT_APPEAR'), 'raw stdout field must never persist')

    const decision = { op: 'waiting.decide', session: 'enabled-sid', delegationId: 'del-api', decision: 'accept', attempt: 1, artifactVersion: 1 }
    for (const patch of [{ delegationId: 'absent' }, { attempt: undefined }, { artifactVersion: 0 }, { artifactVersion: 2 }]) {
      assert.equal((await callMissions({ ...decision, ...patch })).statusCode, 409)
    }
    const rDec = await callMissions({ op: 'waiting.decide', session: 'enabled-sid', delegationId: 'del-api', decision: 'accept', attempt: 1, artifactVersion: 1 })
    assert.equal(rDec.statusCode, 200)
    assert.equal((await callMissions({ ...decision, decision: 'reject' })).statusCode, 409)
    assert.equal(rDec.payload.waitingCenter.counts.accepted, 1)

    const rRem = await callMissions({ op: 'waiting.remind', session: 'enabled-sid', action: 'check' })
    assert.equal(rRem.statusCode, 200)
    assert.equal(rRem.payload.reminders.length, 0)

    // 校验前端产物包含等待中心组件与样式
    const clientJs = fs.readFileSync(path.join(PKG_DIR, 'client.js'), 'utf8')
    assert.ok(clientJs.includes('CuiWaitingCenter'), 'client.js must bundle CuiWaitingCenter')
    assert.ok(clientJs.includes('cui-waiting-center'), 'client.js must include waiting center styles')
    assert.ok(clientJs.includes('data-cui-waiting-unknown-bar'), 'client.js must include compact unknown bar')
    assert.ok(clientJs.includes('data-cui-waiting-dismiss-unknown'), 'client.js must include dismiss-unknown action')
  })

  await check('9. Ephemeral shell job flood auto-archives & waiting.dismiss clears unknown items', async () => {
    const { activateChiefSession } = await import('../src/server/core/chief-state.js')
    const wcFlood = createWaitingCenter({
      memoryOnly: true,
      isWaitingSessionEnabled: () => true,
      bypassSessionCheck: true,
    })
    for (let i = 0; i < 156; i++) {
      const hex = i.toString(16).padStart(16, '0')
      const jid = `pwsh-${hex}`
      wcFlood.recordJobEvent('flood-sid', {
        eventType: 'job/registered',
        jobId: jid,
        label: `$p='D:\\test\\the-gilded-pelican.html'`,
        at: Date.now() - 60_000,
      })
      wcFlood.recordJobEvent('flood-sid', {
        eventType: 'job/removed',
        jobId: jid,
        status: 'removed',
        exitCode: 0,
        at: Date.now() - 59_000,
      })
    }
    // 保留一个显式命名的失联作业验证不会被误归档
    wcFlood.recordJobEvent('flood-sid', { delegationId: 'lost-explicit', eventType: 'job/registered', jobId: 'job-missing', at: Date.now() - 60_000 })
    const summary = wcFlood.getViewSummary('flood-sid', { hostJobs: [], subagents: [] })
    assert.equal(summary.counts.unknown, 0, '156 ephemeral pwsh-* jobs must auto-archive cleanly')
    const rec2 = wcFlood.reconcile('flood-sid', { restarted: true, hostJobs: [], subagents: [] })
    assert.ok(rec2.markedUnknown.includes('lost-explicit'), 'Explicit lost delegation must still be marked unknown')
    const sumAfter = wcFlood.getViewSummary('flood-sid', { hostJobs: [], subagents: [], autoReconcile: false })
    assert.equal(sumAfter.counts.unknown, 1)

    // waiting.dismiss API 一键清理 unknown 项
    activateChiefSession('flood-sid', { force: true })
    const callFloodMissions = async (body) => {
      let statusCode = 0
      let payload = null
      await handleMissions({
        deps: { waitingCenter: wcFlood, hostState: {} },
        runtime: null,
        sendJson: (_res, s, v) => { statusCode = s; payload = v },
        readBody: async () => body,
        requirePost: () => true,
        resolveBoundRootSid: (sid) => sid,
      }, {}, {})
      return { statusCode, payload }
    }
    const rDis = await callFloodMissions({ op: 'waiting.dismiss', session: 'flood-sid', scope: 'unknown' })
    assert.equal(rDis.statusCode, 200)
    assert.equal(rDis.payload.ok, true)
    assert.equal(rDis.payload.dismissed.dismissed, 1)
    assert.equal(rDis.payload.waitingCenter.counts.unknown, 0)
  })

  console.log(`\nV340_WAITING_CENTER_GATE OK (${passed}/9 checks passed)`)
}

main()
  .catch((err) => {
    console.error('V340_WAITING_CENTER_GATE FAILED:', err)
    process.exitCode = 1
  })
  .finally(() => {
    if (prevDataDir === undefined) delete process.env.DSH_CHIEF_DATA_DIR
    else process.env.DSH_CHIEF_DATA_DIR = prevDataDir
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  })
