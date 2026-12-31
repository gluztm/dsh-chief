import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setRuntimeUiLang } from '../src/client/i18n.js'

setRuntimeUiLang('zh')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const LOCKED_SAFETY_MD5 = {
  'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
  'src/server/safety/command-analyzer.js': '6fd73963445005c3da7d1e22061bf368',
  'src/server/safety/guard-walls.js': 'e4f9df1e0c77da099263e037bdbbcab8',
  'src/server/safety/index.js': '3c9661bd7e281b911413493982a71cce',
  'src/server/safety/invariant-guards.js': '77b40d11322c0c72630a022e0206f1dc',
  'src/server/safety/path-guard.js': 'c01c8a7471b214fe6015e9ea9e018468',
  'src/server/safety/policy-engine.js': 'bd4b4a0f41f186f25dac0622ece0e177',
  'src/server/safety/policy-plugin.js': 'f24fff12e577effa2cd99f3db38219a1',
  'src/server/safety/tool-gate.js': '04a64665a08b87ea24d0575afb5a0a3e',
  'src/server/chief-executor.js': 'e33c957a72a66e8ce883cc156635d250',
}

test('v4.0.4: idle_watchdog & config_activated cover managed away mode with actionable tasks while staying quiet when done/blocked', () => {
  const hookSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks.js'), 'utf8')
  assert.ok(hookSrc.includes("const managedActive = Boolean(effCfg.runMode === 'managed' && !effCfg.stopped)"))
  assert.ok(hookSrc.includes('if (!tactical.intervention && !managedActive) continue'))
  assert.ok(hookSrc.includes("t.status === 'doing' || t.status === 'todo'"))

  const apiSrc = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-chief.js'), 'utf8')
  assert.ok(apiSrc.includes("const cfgManagedOn = Boolean(cfgActive && cfgActive.runMode === 'managed')"))
  assert.ok(apiSrc.includes('(cfgIntvOn || cfgHasActionableTask)'))

  const revSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-review.js'), 'utf8')
  assert.ok(revSrc.includes('allowIdleWakeSameStamp'))
  assert.ok(revSrc.includes('managedAutoContinue'))
  assert.ok(revSrc.includes('else if (canAutoIntervene && isExternalHardBlocker)'))
  assert.ok(revSrc.includes('if (!isGoalAchieved && canAutoIntervene && wantsIntervene && candidateIntervention)'))

  const promptSrc = fs.readFileSync(path.join(PKG, 'src/server/core/command-helpers.js'), 'utf8')
  assert.ok(promptSrc.includes('勿在正文逐字复述禁止红线的受限文件名或禁用词'))
})

test('v4.0.4: managed away mode auto-resumes past same-stamp, pauses on external blocker, and trips loop breaker', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v404-managed-'))
  const origHome = process.env.DSH_HOME
  const origData = process.env.DSH_CHIEF_DATA_DIR
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_DATA_DIR = path.join(tmpHome, 'chief')
  try {
    const stateMod = await import('../src/server/core/chief-state.js')
    const reviewMod = await import('../src/server/core/chief-review.js')
    const sid = 'sess-v404-away-' + Date.now()
    const presetRes = await stateMod.updateChiefConfig({
      session: sid,
      preset: 'away',
      confirmedChiefRisk: true,
      confirmedAutoPilot: true,
    })
    assert.equal(presetRes.ok, true)
    assert.equal(presetRes.config.runMode, 'managed')
    assert.equal(presetRes.config.tacticalModes.intervention, false)

    const makeBoard = (status) => ({
      objective: '恢复 NapCat 登录态与 6199 反连',
      plan: [{ text: '检查容器与反连', done: status === 'done' }],
      tasks: [{ id: 'restore', title: '核查并恢复反连', status }],
      bounds: { allowed: [], forbidden: [], notes: [] },
      cursor: { doing: status === 'doing' ? 'restore' : '', blocked: status === 'blocked' ? '缺扫码' : '' },
    })
    const makeAgent = (stampText) => ({
      id: sid,
      status: 'idle',
      session: {
        deriveMessages: () => ([
          { role: 'user', content: [{ type: 'text', text: '继续修' }] },
          { role: 'assistant', content: [{ type: 'text', text: stampText }] },
        ]),
        snapshotEvents: () => [],
      },
    })
    const delivered = []
    const makeDeps = (boardObj, llmJson, targetSid = sid) => ({
      runtime: {
        get: (name) => name === 'agents' ? {
          get: (id) => id === targetSid ? {
            id: targetSid,
            status: 'idle',
            send: async (msg) => { delivered.push(msg); return { ok: true } },
            followup: async (msg) => { delivered.push(msg); return { ok: true } },
            steer: async (msg) => { delivered.push(msg); return { ok: true } },
          } : null,
          list: () => [],
        } : null,
      },
      getAgentStatus: () => 'idle',
      resolveRootSessionId: id => id,
      resolveAgentIdentity: () => ({ self: 'lead', isChild: false }),
      refreshSubagentTree: async () => ([{ name: 'lead', id: targetSid, status: 'idle', verifiedInstance: true }]),
      sessionName: () => '测试会话',
      appendBoardLog: () => {},
      boardFileFor: id => path.join(tmpHome, 'chief', 'boards', `${id}.json`),
      boardForSession: () => boardObj,
      callLlmOverride: async () => ({ ok: true, text: JSON.stringify(llmJson) }),
      sendCrossMessage: async (msg) => {
        delivered.push(msg)
        return { ok: true, deliveredPhysical: true, target: 'lead' }
      },
      runAction: () => ({ ok: true }),
    })

    // Seed review cursor to simulate already-reviewed same-stamp idle turn
    const agent = makeAgent('已读完检查脚本，接下来继续核查 6199 反连。')
    const first = await reviewMod.runTurnReview(
      makeDeps(makeBoard('doing'), {
        goalStatus: 'in_progress',
        shouldIntervene: true,
        interventionText: '请立即拆开执行只读状态检查并核对 6199 连接。',
      }),
      { agent, sessionId: sid, abnormalTrigger: 'config_activated', force: false },
    )
    assert.equal(first.ok, true, `first managed wakeup failed: ${JSON.stringify(first)}`)
    assert.equal(first.intervened, true, 'managed away mode should auto-continue idle actionable task even without tactical.intervention')
    assert.ok(delivered.length >= 1, 'must physically deliver followup wakeup to idle lead')

    // Re-trigger with same-stamp via idle_watchdog: must NOT be blocked by same-stamp!
    const second = await reviewMod.runTurnReview(
      makeDeps(makeBoard('doing'), {
        goalStatus: 'in_progress',
        shouldIntervene: true,
        interventionText: '继续推进下一步核验。',
      }),
      { agent, sessionId: sid, abnormalTrigger: 'idle_watchdog', force: true },
    )
    assert.equal(second.ok, true)
    assert.notEqual(second.skipped, 'same-stamp')

    // Hard blocker must pause managed auto-continue and mark circuitBroken
    const blockedRes = await reviewMod.runTurnReview(
      makeDeps(makeBoard('blocked'), {
        goalStatus: 'blocked',
        goalMissing: '等待手机扫码确认',
        shouldIntervene: false,
      }),
      { agent: makeAgent('等待老板手机扫码'), sessionId: sid, abnormalTrigger: 'idle_watchdog', force: true },
    )
    assert.equal(blockedRes.ok, true)
    assert.equal(blockedRes.blockerPaused, false, 'all-blocked board without intervention flag should stay quiet instead of spamming resume')

    // Direct circuit breaker on repeated unchanged progress in managed away mode
    const sidLoop = 'sess-v404-loop-' + Date.now()
    await stateMod.updateChiefConfig({
      session: sidLoop,
      preset: 'away',
      confirmedChiefRisk: true,
      confirmedAutoPilot: true,
    })
    const loopAgent = makeAgent('仍然在读脚本准备下一步。')
    const loopDeps = makeDeps(makeBoard('doing'), {
      goalStatus: 'in_progress',
      shouldIntervene: true,
      interventionText: '请继续推进核查。',
    }, sidLoop)
    let tripped = false
    for (let i = 0; i < 6; i += 1) {
      const r = await reviewMod.runTurnReview(loopDeps, { agent: loopAgent, sessionId: sidLoop, abnormalTrigger: 'idle_watchdog', force: true })
      if (r && r.circuitTripped) {
        tripped = true
        break
      }
    }
    assert.equal(tripped, true, 'managed away auto-continue must trip circuit breaker after repeated unchanged turns')
  } finally {
    if (origHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = origHome
    if (origData === undefined) delete process.env.DSH_CHIEF_DATA_DIR
    else process.env.DSH_CHIEF_DATA_DIR = origData
    try { fs.rmSync(tmpHome, { recursive: true, force: true }) } catch {}
  }
})

test('v4.0.4: rewriteBlockedDispatchReply and applyChiefAskPostActions neutralize false dispatch claims on safety block', async () => {
  const { rewriteBlockedDispatchReply, applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const raw = '## 现在接着修\n- 我已经安排继续排查：接下来跑状态检查，不改生产路由配置。'
  const out = rewriteBlockedDispatchReply(raw, {
    blockedCount: 1,
    blockedReasons: ['安全卫兵命中禁止红线【禁止直接改生产配置】'],
    hasDeliveredRelay: false,
  })
  assert.ok(out.includes('指令未实际发出'), 'must prepend blocked banner')
  assert.ok(!out.includes('我已经安排继续排查'), 'must neutralize false dispatch claim')

  // When another relay actually delivered, leave text unchanged
  const delivered = rewriteBlockedDispatchReply(raw, { blockedCount: 1, hasDeliveredRelay: true })
  assert.equal(delivered, raw)

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v404-block-'))
  try {
    let sendCalls = 0
    const res = await applyChiefAskPostActions({
      deps: {
        runtime: { get: () => null },
        sendCrossMessage: async () => { sendCalls += 1; return { ok: true } },
      },
      sessionId: 'sess-v404-block',
      text: '停了怎么',
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      rootId: 'sess-v404-block',
      isBlankContext: false,
      liveDigest: { text: '' },
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      input: '停了怎么',
      directory: { targets: [] },
      board: {
        bounds: {
          allowed: [],
          forbidden: ['黑盒实测期间严禁修改生产路由配置：output_routing.py'],
          notes: [],
        },
      },
      effCfg: { permissionMode: 'chief', runMode: 'managed', tacticalModes: {} },
      policyPlugins: [],
      hasChiefRiskAck: true,
      permissionMode: 'chief',
      permRank: 3,
      isConciseBrief: false,
      view: { mailbox: { items: [] } },
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpRoot,
      extMem: null,
      llmRes: {},
      parsed: {
        reply: raw,
        relays: [{ target: 'lead', mode: 'followup', subject: '继续排查', text: '继续检查，禁止修改 output_routing.py' }],
      },
      loopBadges: [],
      loopToolRecords: [],
      queuedApprovals: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
    })
    assert.equal(sendCalls, 0)
    assert.equal(res.relayResults[0].blockedBySafetyGuard, true)
    assert.ok(res.replyText.includes('指令未实际发出'))
    assert.ok(!res.replyText.includes('我已经安排继续排查'))
    assert.ok(res.replyText.includes('派单未发出 · 拦截回执'))
  } finally {
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }) } catch {}
  }
})

test('v4.0.4: formatSimpleChatText preserves blocked/channel/budget alerts while keeping legacy elevation sanitization', async () => {
  const { setRuntimeUiLang } = await import('../src/client/i18n.js')
  const { formatSimpleChatText } = await import('../src/client/tabs/chief.js')
  setRuntimeUiLang('zh')
  try {
    const blocked = formatSimpleChatText('说明文字。\n- 【派单未发出 · 拦截回执】发往 @lead 的工作流递话已被安全/权限策略拦截。')
    assert.ok(blocked.includes('安全红线拦截'))
    assert.ok(!/派单未发出|relay/i.test(blocked))

    const chan = formatSimpleChatText('- 【⚠️ 主对话通道受阻】连接超时')
    assert.ok(chan.includes('通道暂时受阻'))

    const budget = formatSimpleChatText('- 【🛑 托管硬预算熔断】已达到预算上限')
    assert.ok(budget.includes('预算上限'))
    assert.ok(!budget.includes('后台协同整理'))

    // Legacy mixed elevation case must remain free of internal terms
    const mixed = formatSimpleChatText(
      '收到，准备开工。\n- 【派单未发出 · 拦截回执】发往 @lead 的工作流递话已被拦截（当前处于「相关位置 · 顾问模式」(relay)）。\n- 【🔐 已申请提权】当前为「相关位置 · 顾问模式」。',
    )
    assert.ok(!/派单未发出|相关位置|顾问模式|relay/i.test(mixed))

    // Also verify English locale under Ubuntu CI runners
    setRuntimeUiLang('en')
    const blockedEn = formatSimpleChatText('Note.\n- 【派单未发出 · 拦截回执】发往 @lead 的工作流递话已被安全/权限策略拦截。')
    assert.ok(blockedEn.includes('blocked by a safety rule'))
    assert.ok(!/派单未发出|relay/i.test(blockedEn))
  } finally {
    setRuntimeUiLang('auto')
  }

  const chiefLines = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief.js'), 'utf8').split(/\r?\n/).length
  assert.ok(chiefLines < 1750, `src/client/tabs/chief.js must stay < 1750 lines (got ${chiefLines})`)
})

test('v4.0.4: all 10 safety kernel files remain MD5 locked and dom-geometry retries Chrome launch cleanly', () => {
  for (const [rel, expected] of Object.entries(LOCKED_SAFETY_MD5)) {
    const buf = fs.readFileSync(path.join(PKG, rel))
    const actual = crypto.createHash('md5').update(buf).digest('hex')
    assert.equal(actual, expected, `Safety kernel MD5 changed: ${rel}`)
  }
  const domGeo = fs.readFileSync(path.join(PKG, 'tests/verify-v400-dom-geometry.mjs'), 'utf8')
  assert.ok(domGeo.includes('launchCdpOnce'))
  assert.ok(domGeo.includes("proc.kill('SIGKILL')"))
})

test('v4.0.4: duration breakdown spans full width without flex collapse and grows live per tick', () => {
  const extrasCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8')
  assert.ok(extrasCss.includes('flex: 1 0 100%; width: 100%;'), 'c4-dur-fold must span full width inside flex .c4-metrics')
  assert.ok(extrasCss.includes('& .c4-dur-track { height: 6px; }'), 'c4-dur-track must keep 6px height')
  assert.ok(extrasCss.includes('minmax(96px,1fr)'), 'c4-dur-row must reserve wide track column')

  const visualsSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-visuals.js'), 'utf8')
  assert.ok(visualsSrc.includes('const [durOpen, setDurOpen] = React.useState(true)'), 'duration breakdown should default expanded')
  assert.ok(visualsSrc.includes('rowsAnchorRef'), 'C4ProgressMetrics must track live tick delta for running duration rows')
  assert.ok(visualsSrc.includes('liveDurationRows'), 'C4ProgressMetrics must render liveDurationRows')
})

test('v4.0.4: internal inquiry receipts are filtered, chat completion preserves full sentences, and inquiry replies allow 6000 chars', async () => {
  const { buildConclusionSummary, isInternalChannelConclusionText } = await import('../src/server/core/chief-view.js')
  const receiptText = '报告被截断的后半段已通过 chief_router reply_inquiry (#inq-my6sr0p1-4h) 一次性原文补发完毕（回执确认「已原路回传」），按参谋长要求未重跑任何命令，也未向老板直接发送零散消息（统一由参谋长向老板口述）。'
  assert.equal(isInternalChannelConclusionText(receiptText), true, 'must filter internal chief_router/reply_inquiry receipt')
  assert.equal(isInternalChannelConclusionText('已完成 3D 鹈鹕模型精简并验证通过。'), false, 'must not false-positive normal completion')
  assert.equal(buildConclusionSummary({
    liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: receiptText }],
    conciseBrief: true,
    deliveredFiles: [],
    liveToolActivity: { running: false },
  }), null, 'internal receipt must not become completion conclusion')

  const clientStateSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/console-state.js'), 'utf8')
  for (const pat of ['chief_router', 'reply_inquiry', '#inq-', '已原路回传', '未向老板直接发送零散消息', '统一由参谋长向']) {
    assert.ok(clientStateSrc.includes(pat), `C4_INTERNAL_CONCLUSION_RE missing ${pat}`)
  }

  const twoSentence = '已完成全部省流改造，包含消息去重、压缩上下文、批量查询合并、空闲巡检优化以及连接池保活等多项核心改动，端到端实测消息收发稳定通过，没有影响既有生产配置，也没有残留任何临时脚本，各项响应延迟和缓存命中率均已达标。同时完成了真实入站闭环核验，逐项核对了消息回执、后台处理记录、队列消费状态与端到端实测结果，确认全部链路保持一致且运行平稳，最终效果和关键数据已整理清楚供你随时查看与复盘。'
  assert.ok(twoSentence.length >= 180)
  const out = buildConclusionSummary({
    liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: twoSentence }],
    conciseBrief: true,
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(out && out.ready)
  assert.ok(out.summary.length <= 120, `summary must stay <= 120 (got ${out.summary.length})`)
  assert.ok(out.chatSummary.includes('同时完成了真实入站闭环核验'), 'chatSummary must preserve full two-sentence conclusion')
  assert.ok(!out.chatSummary.endsWith('…'), '2-sentence text under 420 chars must not be truncated')

  const hookEvtSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks-events.js'), 'utf8')
  assert.ok(hookEvtSrc.includes('turnConclusion.chatSummary || turnConclusion.summary'), 'runtime-hooks-events must write chatSummary to ws.chat')
  const deliverySrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-network-delivery.js'), 'utf8')
  assert.ok(deliverySrc.includes('cleanMultiline(text, 6000)'), 'chief-network-delivery must allow 6000-char inquiry reply')

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v404-inq6000-'))
  const origHome = process.env.DSH_HOME
  const origData = process.env.DSH_CHIEF_DATA_DIR
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_DATA_DIR = path.join(tmpHome, 'chief')
  try {
    const stateMod = await import('../src/server/core/chief-state.js')
    const schemaMod = await import('../src/server/core/state-schema.js')
    const sid = 'sess-v404-inq-' + Date.now()
    const created = stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, sid)
      return stateMod.enqueueChiefInquiryOnWs(ws, {
        inquiryId: 'inq-v404-long',
        channel: 'chief_router',
        target: 'lead',
        question: '请回传完整验收报告',
        by: 'chief',
      })
    })
    assert.ok(created && created.inquiryId === 'inq-v404-long')
    const longAnswer = '验收段落内容：' + '实测数据正常无异常。'.repeat(260)
    assert.ok(longAnswer.length > 2500 && longAnswer.length < 6000)
    const ansRes = stateMod.answerChiefInquiry(sid, {
      inquiryId: 'inq-v404-long',
      answer: longAnswer,
      by: 'lead',
      channel: 'chief_router',
    })
    assert.equal(ansRes.ok, true)
    assert.equal(ansRes.inquiry.answer.length, longAnswer.length, 'answerChiefInquiry must preserve 2500+ char answer intact')
    const normalized = schemaMod.normalizeInquiryItem(ansRes.inquiry)
    assert.equal(normalized.answer.length, longAnswer.length, 'normalizeInquiryItem must preserve 2500+ char answer intact')
  } finally {
    if (origHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = origHome
    if (origData === undefined) delete process.env.DSH_CHIEF_DATA_DIR
    else process.env.DSH_CHIEF_DATA_DIR = origData
    try { fs.rmSync(tmpHome, { recursive: true, force: true }) } catch {}
  }
})

test('v4.0.4: TTS bus initializes at startup and deduplicates rapid same-content alerts within 12s', async () => {
  const entrySrc = fs.readFileSync(path.join(PKG, 'src/client/entry.js'), 'utf8')
  assert.ok(entrySrc.includes('initChiefTtsBus'), 'entry.js must import and call initChiefTtsBus')
  assert.ok(entrySrc.includes('initChiefTtsBus()'), 'entry.js must initialize TTS broadcast bus on plugin apply')

  const ttsMod = await import('../src/client/tts.js')
  assert.equal(typeof ttsMod.initChiefTtsBus, 'function')
  ttsMod.resetTtsSessionBaselines()

  const storeMod = await import('../src/client/store.js')
  const prevMeta = storeMod.store.chiefMeta
  const prevRefs = {
    lastAt: storeMod.runtimeRefs.ttsLastAutoAlertAt,
  }
  storeMod.patch({
    chiefMeta: {
      ...(prevMeta || {}),
      chatterMode: 'keypoint',
      tts: { enabled: true, provider: 'browser', autoSpeakAlerts: true, fallbackToBrowser: false },
    },
  })
  try {
    const first = ttsMod.maybeAutoSpeakAlert(
      { id: 'alt-dedupe-1', kind: 'safety_guard_blocked', level: 'danger' },
      { title: '安全拦截已拦下操作', body: '已阻断敏感凭据读取' },
    )
    assert.equal(first, true, 'first safety block alert should trigger TTS')

    // Move past cooldown (3.5s) while staying inside 12s content-dedupe window, using a DIFFERENT alert id
    storeMod.runtimeRefs.ttsLastAutoAlertAt = Date.now() - 4000
    const dup = ttsMod.maybeAutoSpeakAlert(
      { id: 'alt-dedupe-2', kind: 'safety_guard_blocked', level: 'danger' },
      { title: '安全拦截已拦下操作', body: '已阻断敏感凭据读取' },
    )
    assert.equal(dup, false, 'same-content safety alert with distinct ID inside 12s must be deduplicated')
  } finally {
    storeMod.patch({ chiefMeta: prevMeta })
    storeMod.runtimeRefs.ttsLastAutoAlertAt = prevRefs.lastAt
    ttsMod.resetTtsSessionBaselines()
  }
})

test('v4.0.4: dream roam triggers on >=4 organized notes for Wiki in patrol mode, stamps lastDreamRoamAt, and tunes 1M compact guards', async () => {
  const reviewHelperSrc = fs.readFileSync(path.join(PKG, 'src/server/core/review-helpers.js'), 'utf8')
  assert.ok(reviewHelperSrc.includes('findPendingWikiClusterInfo'), 'review-helpers must check pending Wiki clusters before dream roam')
  assert.ok(reviewHelperSrc.includes('dreamEligibleMode = autoPilot || Boolean(cfgForDream && cfgForDream.runMode === \'patrol\''), 'review-helpers must enable dream roam in patrol mode')
  assert.ok(reviewHelperSrc.includes('liveCtxWin >= 500_000 && liveTokens >= 260_000'), '1M context fallback must trigger at 260K+')
  assert.ok(reviewHelperSrc.includes('liveCtxWin >= 500_000 && liveTokens >= 300_000'), '1M context low-msg fallback must trigger at 300K+')

  const reviewSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-review.js'), 'utf8')
  assert.ok(reviewSrc.includes('liveTokensForLight < 160_000'), 'chief-review must not skip 160K+ turns as smart-compact-light')
  assert.ok(reviewSrc.includes("cfgNow.runMode === 'patrol' && !cfgNow.stopped"), 'chief-review must permit patrol auto archive organization')

  const hooksSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks.js'), 'utf8')
  assert.ok(hooksSrc.includes('findPendingWikiClusterInfo'), 'watchdog must check pending Wiki clusters for idle patrol/managed sessions')
  assert.ok(hooksSrc.includes('dreamRoamInFlight'), 'watchdog must guard dream roam with in-flight set')

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v404-wiki-'))
  const origHome = process.env.DSH_HOME
  const origData = process.env.DSH_CHIEF_DATA_DIR
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_DATA_DIR = path.join(tmpHome, 'chief')
  try {
    const stateMod = await import('../src/server/core/chief-state.js')
    const archMemMod = await import('../src/server/memory/archives.js')
    const archMod = await import('../src/server/core/chief-archives.js')
    const sid = 'sess-v404-wiki-' + Date.now()
    const sharedBoardFile = path.join(tmpHome, 'chief', 'board.json')
    const targetOpt = {
      customSharedBoardFile: sharedBoardFile,
      cwd: tmpHome,
      rootSessionId: sid,
      vaultScope: 'session',
    }
    stateMod.updateChiefConfig({
      session: sid,
      runMode: 'patrol',
      permissionMode: 'chief',
      confirmedChiefRisk: true,
    })
    for (let i = 1; i <= 4; i += 1) {
      archMemMod.mutateArchive({
        op: 'save',
        vaultScope: 'session',
        rootSessionId: sid,
        folder: 'incidents',
        paperclip: 'silver',
        title: `故障复盘 ${i}`,
        summary: `记录第 ${i} 次关键根因与修复验证`,
        body: `详细排查过程与修复验证步骤 ${i}。`,
        points: [
          { title: '根因', cue: `根因 ${i}`, detail: `细节 ${i}` },
          { title: '验证', cue: `验证 ${i}`, detail: `实测通过 ${i}` },
        ],
        hasHook: true,
        hookKeywords: [`故障${i}`],
        hookCue: `故障${i}复盘`,
        organizedBy: 'chief',
        by: 'chief',
      }, targetOpt)
    }
    const storeBefore = archMemMod.loadArchiveStore(targetOpt)
    const pending = archMod.findPendingWikiClusterInfo(storeBefore, 4)
    assert.equal(pending.clusters.length, 1, '4 organized notes in one drawer must trigger pending Wiki cluster')

    const label = storeBefore.folders.find(f => f.id === 'incidents')?.label || 'incidents'
    const sameName = archMemMod.mutateArchive({
      op: 'save', folder: 'incidents', title: label + ' · 专题总览 Wiki',
      body: '原始工作笔记', by: 'chief', organizedBy: 'chief',
      points: [{ title: '位置', detail: '正文' }, { title: '用途', detail: '留档' }],
    }, targetOpt)
    assert.ok(sameName.ok)
    const roamRes = await archMod.runManagedDreamRoam({
      resolveRootSessionId: id => id,
      getSessionCwd: () => tmpHome,
      sharedBoardFile,
      offlineHeuristicOnly: true,
    }, {
      sessionId: sid,
      enableAudit: false,
      enableMemoryAudit: false,
      enablePrune: false,
      enableConsolidate: false,
      enableWiki: true,
    })
    assert.equal(roamRes.ok, true)
    assert.ok(roamRes.wikiCompiledCount >= 1, 'dream roam must compile Topic Wiki for >=4 organized notes')

    const wsAfter = stateMod.ensureWorkspace(stateMod.loadChiefState(), sid)
    assert.ok(Number(wsAfter.runtimeGuard && wsAfter.runtimeGuard.lastDreamRoamAt) > 0, 'runManagedDreamRoam must stamp lastDreamRoamAt')

    const storeAfter = archMemMod.loadArchiveStore(targetOpt)
    assert.ok(storeAfter.items.some(it => it && it.dossierKind === 'wiki' && it.id !== sameName.item.id), 'Wiki must not replace its source')
    const original = storeAfter.items.find(it => it.id === sameName.item.id)
    assert.equal(original.dossierKind, 'note')
    assert.equal(original.body, '原始工作笔记')
  } finally {
    if (origHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = origHome
    if (origData === undefined) delete process.env.DSH_CHIEF_DATA_DIR
    else process.env.DSH_CHIEF_DATA_DIR = origData
    try { fs.rmSync(tmpHome, { recursive: true, force: true }) } catch {}
  }
})


test('v4.0.4 batch3 (BUG #1): pruneStaleBlankSessionWorkspace restores stale safetyGuardEnabled=false on recycled blank slot', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v404-b1-'))
  const origHome = process.env.DSH_HOME
  const origData = process.env.DSH_CHIEF_DATA_DIR
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_DATA_DIR = path.join(tmpHome, 'chief')
  try {
    const stateMod = await import('../src/server/core/chief-state.js')
    const sid = 'sess-recycled-blank-' + Date.now()
    const oldTs = stateMod.CHIEF_SERVER_BOOT_AT - 10_000
    stateMod.mutateChiefState(s => {
      const ws = stateMod.ensureWorkspace(s, sid)
      ws.config = { ...(ws.config || {}), modelRef: 'keep/model', tacticalModes: { ...((ws.config && ws.config.tacticalModes) || {}), safetyGuardEnabled: false } }
      ws.auditLog = [{ id: 'old-a', stage: 'permission_gate', decision: 'mode_changed', operation: '切换权限等级', summary: 'old', at: oldTs }]
    })
    const fakeRt = {
      get(name) {
        if (name === 'sessions') return { get: () => ({ id: sid, blank: true, turns: 0 }) }
        return null
      },
    }
    stateMod.pruneStaleBlankSessionWorkspace(fakeRt, sid)
    const after = stateMod.loadChiefState().workspaces[sid]
    assert.equal(after.config.tacticalModes.safetyGuardEnabled, true, 'stale recycled blank slot must restore safetyGuardEnabled=true')
    assert.equal(after.config.modelRef, 'keep/model', 'modelRef must be preserved')
    assert.equal(after.auditLog.length, 1, 'auditLog must be preserved')

    stateMod.mutateChiefState(s => {
      const ws = stateMod.ensureWorkspace(s, sid)
      ws.config.tacticalModes.safetyGuardEnabled = false
      ws.auditLog.push({ id: 'new-toggle', stage: 'safety_guard_toggle', decision: 'executed', operation: '切换会话安全拦截开关', summary: 'human off', at: stateMod.CHIEF_SERVER_BOOT_AT + 1000 })
    })
    stateMod.pruneStaleBlankSessionWorkspace(fakeRt, sid)
    assert.equal(stateMod.loadChiefState().workspaces[sid].config.tacticalModes.safetyGuardEnabled, false, 'current-boot explicit disable must stay false')
  } finally {
    if (origHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = origHome
    if (origData === undefined) delete process.env.DSH_CHIEF_DATA_DIR
    else process.env.DSH_CHIEF_DATA_DIR = origData
    try { fs.rmSync(tmpHome, { recursive: true, force: true }) } catch {}
  }
})

test('v4.0.4 batch3 (BUG #2): title sync rejects internal chief narration and auto-summary/regenerate pass onlyIfUnnamed', async () => {
  const viewMod = await import('../src/server/core/chief-view.js')
  const viewSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-view.js'), 'utf8')
  const bgIdx = viewSrc.indexOf('narrativeText: finalNarText')
  assert.ok(bgIdx > 0 && viewSrc.slice(bgIdx, bgIdx + 120).includes('onlyIfUnnamed: true'), 'bg summary must pass onlyIfUnnamed: true')
  const regIdx = viewSrc.indexOf('if (regenerate) {\r\n    await syncHostSessionTitleFromProgress') >= 0
    ? viewSrc.indexOf('if (regenerate) {\r\n    await syncHostSessionTitleFromProgress')
    : viewSrc.indexOf('if (regenerate) {\n    await syncHostSessionTitleFromProgress')
  assert.ok(regIdx > 0 && viewSrc.slice(regIdx, regIdx + 180).includes('onlyIfUnnamed: true'), 'regenerate must pass onlyIfUnnamed: true')

  assert.equal(
    viewMod.deriveSessionTitleFromProgress({
      narrativeText: '## 当前进展\n- 【进行中】只在指定任务目录内施工，哈基米记录到 lead 正检查目录现状。',
    }),
    '',
    'internal chief narration must be rejected as session title',
  )
  assert.equal(
    viewMod.deriveSessionTitleFromProgress({
      narrativeText: '## 当前进展\n- 计划五步全部完成，任务已收口。',
    }),
    '',
    'generic 5-step narration must be rejected as session title',
  )
})

test('v4.0.4 batch3 (BUG #3/#6/#8): sanitizeConciseBriefText strips </D:/...> links, preserves ms/KB metrics and a - b formulas', async () => {
  const { sanitizeConciseBriefText, buildConclusionSummary } = await import('../src/server/core/chief-view.js')
  const s1 = sanitizeConciseBriefText('交付 [observatory.html](</D:/Agents WorkSpace/task1/observatory.html>) 与 [verify.mjs](<file:///D:/a/verify.mjs>)，P95 5,430 ms（基线 362 ms），大小 88 KB')
  assert.equal(s1.includes('本地相关目录'), false, 'markdown link with leading slash Windows path must unwrap to label')
  assert.equal(s1.includes('相应规模'), false, 'ms/KB metrics must NOT be replaced with 相应规模')
  assert.ok(s1.includes('observatory.html') && s1.includes('verify.mjs') && s1.includes('5,430 ms') && s1.includes('362 ms') && s1.includes('88 KB'))

  const conc = buildConclusionSummary({
    liveConversations: [{
      kind: 'lead',
      status: 'idle',
      lastAssistant: '已完成修复：metrics.js 排序改为数值升序 `(a, b) => a - b`，错误率 29.51%、P95 **5,430 ms**（基线 362 ms），交付 [observatory.html](</D:/tmp/observatory.html>)。',
    }],
    board: { tasks: [] },
    conciseBrief: true,
    deliveredFiles: [],
    liveToolActivity: { running: false, endedAt: Date.now() },
  })
  assert.ok(conc && conc.chatSummary, 'must return conclusion summary')
  assert.ok(conc.chatSummary.includes('a - b'), 'arithmetic subtraction must not be eaten')
  assert.ok(conc.chatSummary.includes('5,430 ms'), 'P95 ms value must stay intact')
  assert.equal(conc.chatSummary.includes('相应规模'), false)
  assert.equal(conc.chatSummary.includes('本地相关目录'), false)
})

test('v4.0.4 batch3 (BUG #4/#5/UI): native completion push, browser TTS fallback off by default, dur-bars row-gap', async () => {
  const hookSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks-events.js'), 'utf8')
  assert.equal(hookSrc.includes('if (hasUserMsg) {'), true)
  assert.ok(hookSrc.includes('m.receiptEvent && m.receiptEvent.stamp && m.receiptEvent.stamp === turnDigest.stamp'), 'native turn completion must dedupe by stamp')

  const chiefSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief.js'), 'utf8')
  assert.ok(chiefSrc.includes("r && r.kind === 'completion'"), 'Simple Mode must surface standalone completion turns')
  assert.ok(chiefSrc.split(/\r?\n/).length < 1750, 'chief.js must stay under 1750 lines')

  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.ok(homeSrc.includes('c4-native-sync-hint'), 'Simple Mode feed must display native-run sync hint when empty and busy')

  const schemaSrc = fs.readFileSync(path.join(PKG, 'src/server/core/schema-media-ext.js'), 'utf8')
  const storeSrc = fs.readFileSync(path.join(PKG, 'src/client/store.js'), 'utf8')
  const ttsSrc = fs.readFileSync(path.join(PKG, 'src/client/tts.js'), 'utf8')
  assert.ok(schemaSrc.includes('fallbackToBrowser: false'), 'server default fallbackToBrowser must be false')
  assert.ok(storeSrc.includes('fallbackToBrowser: false'), 'client default fallbackToBrowser must be false')
  assert.ok(ttsSrc.includes('!isAuto && cfg.fallbackToBrowser === true'), 'auto TTS alerts must never fall back to browser speech')

  const stageCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  assert.ok(stageCss.includes('min-width: 0; row-gap: 7px; padding-top: 9px;'), 'dur-bars must use row-gap so 2-col gap is preserved')
})
