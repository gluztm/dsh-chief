import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createTurnTelemetry, computeContextWatermark } from '../src/server/core/turn-telemetry.js'
import { TelemetryCockpit, deriveTelemetryViewModel, buildSparklineGeometry } from '../src/client/components/TelemetryCockpit.js'
import { C4TelemetryPill } from '../src/client/simple/telemetry-pill.js'
import { setRuntimeUiLang } from '../src/client/i18n.js'
import { React } from '../src/client/react-runtime.js'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function renderTree(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderTree).join('')
  if (typeof node !== 'object') return ''
  if (node.type === React.Fragment) return renderTree(node.props?.children)
  if (typeof node.type === 'function') return renderTree(node.type(node.props || {}))
  const tag = String(node.type || '')
  const props = node.props || {}
  const attrParts = []
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || k === 'key' || k === 'ref' || k.startsWith('on') || v == null || v === false || typeof v === 'function') continue
    if (k === 'style') continue
    attrParts.push(`${k === 'className' ? 'class' : k}="${String(v)}"`)
  }
  return `<${tag}${attrParts.length ? ' ' + attrParts.join(' ') : ''}>${renderTree(props.children)}</${tag}>`
}

test('v4.1.0 WP4: streaming turn telemetry computes exact TTFT, TPS, KV cache hit rate & avg5', () => {
  const tel = createTurnTelemetry({ maxTurns: 20 })
  const sid = 'sess-stream-1'

  tel.observeSessionEvent(sid, sid, { type: 'request/header', data: { header: { config: { provider: 'deepseek', model: 'deepseek-chat' } } } }, 900)
  tel.observeSessionEvent(sid, sid, { type: 'turn/start', data: { turn: 1 } }, 1000)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'reasoning-delta', text: 'thinking' } } }, 1400)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'text-delta', text: 'hello world' } } }, 2400)
  tel.observeSessionEvent(sid, sid, {
    type: 'assistant/message',
    data: { usage: { inputTokens: 200, cacheReadTokens: 800, outputTokens: 200 } },
  }, 3400)
  tel.observeSessionEvent(sid, sid, { type: 'turn/end', data: { turn: 1, reason: 'stop' } }, 3400)

  const snap = tel.getSnapshot(sid, {
    now: 4000,
    contextUsage: { contextWindow: 128_000, systemTokens: 12_000, toolsTokens: 2_000, messageTokens: 10_000, usedTokens: 24_000 },
    tacticalModes: { autoCompact: true, smartCompact: true },
    coldResume: { cacheState: 'warm', idleMin: 2, ttlMin: 30 },
  })

  assert.equal(snap.history.length, 1)
  assert.equal(snap.latest.ttftMs, 400)
  assert.equal(snap.latest.genMs, 2000)
  assert.equal(snap.latest.tps, 100)
  assert.equal(snap.latest.estimatedTps, false)
  assert.equal(snap.latest.hasStreamChunks, true)
  assert.equal(snap.latest.cacheHitRate, 80)
  assert.equal(snap.avg5.ttftMs, 400)
  assert.equal(snap.avg5.tps, 100)
  assert.equal(snap.avg5.cacheHitRate, 80)
  assert.equal(snap.cache.state, 'warm')
  assert.equal(snap.cache.remainingWarmMin, 28)
  assert.equal(snap.degradedNoStreamChunks, false)
  assert.equal(snap.context.modelRef, 'deepseek/deepseek-chat')
  assert.equal(snap.context.watermark.policy, 'smart')
  assert.equal(snap.context.watermark.thresholdTokens, 51_200)
})

test('v4.1.0 WP4: multi-step tool turn deduplicates chunk+message usage and sums across steps', () => {
  const tel = createTurnTelemetry({ maxTurns: 20 })
  const sid = 'sess-multistep'

  tel.observeSessionEvent(sid, sid, { type: 'turn/start', data: { turn: 1 } }, 1000)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'text-delta', text: 'step1' } } }, 1200)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'usage', usage: { inputTokens: 100, cacheReadTokens: 300, outputTokens: 50 } } } }, 1500)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/message', data: { usage: { inputTokens: 100, cacheReadTokens: 300, outputTokens: 50 } } }, 1600)
  tel.observeSessionEvent(sid, sid, { type: 'tool/result', data: { callId: 'c1' } }, 1700)
  tel.observeSessionEvent(sid, sid, { type: 'step/start', data: { step: 2 } }, 1800)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'text-delta', text: 'step2' } } }, 2000)
  tel.observeSessionEvent(sid, sid, { type: 'assistant/message', data: { usage: { inputTokens: 150, cacheReadTokens: 450, outputTokens: 100 } } }, 2200)
  tel.observeSessionEvent(sid, sid, { type: 'turn/end', data: { turn: 1, reason: 'stop' } }, 2200)

  const snap = tel.getSnapshot(sid, { now: 2500 })
  assert.equal(snap.latest.outputTokens, 150, 'must not double-count chunk+message usage in same step')
  assert.equal(snap.latest.inputTokens, 150)
  assert.equal(snap.latest.cacheReadTokens, 450)
  assert.equal(snap.latest.cacheHitRate, 75)
})

test('v4.1.0 WP4: graceful degradation when host omits streaming chunks & child events ignored', () => {
  const tel = createTurnTelemetry({ maxTurns: 20 })
  const sid = 'sess-nostream'

  tel.observeSessionEvent(sid, 'child-subagent', { type: 'turn/start', data: { turn: 9 } }, 500)
  tel.observeSessionEvent(sid, sid, { type: 'turn/start', data: { turn: 1 } }, 1000)
  tel.observeSessionEvent(sid, sid, {
    type: 'assistant/message',
    data: { text: 'complete response text', usage: { inputTokens: 400, outputTokens: 120 } },
  }, 3000)
  tel.observeSessionEvent(sid, sid, { type: 'turn/end', data: { turn: 1, reason: 'stop' } }, 3000)

  const snap = tel.getSnapshot(sid, { now: 3500 })
  assert.equal(snap.history.length, 1)
  assert.equal(snap.latest.turn, 1)
  assert.equal(snap.latest.ttftMs, null)
  assert.equal(snap.latest.tps, 60)
  assert.equal(snap.latest.estimatedTps, true)
  assert.equal(snap.degradedNoStreamChunks, true)
})

test('v4.1.0 WP4: 20-turn ring buffer cap, zero disk I/O and watermark calculation matrix', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/server/core/turn-telemetry.js'), 'utf8')
  assert.equal(/node:fs|from\s+['"]fs['"]/.test(src), false, 'turn-telemetry.js must NOT import fs')
  assert.equal(/^export\s+(?:let|var)\s+/m.test(src), false, 'turn-telemetry.js must not have mutable exports')

  const tel = createTurnTelemetry({ maxTurns: 20 })
  const sid = 'sess-ring'
  for (let i = 1; i <= 35; i += 1) {
    const t0 = i * 5000
    tel.observeSessionEvent(sid, sid, { type: 'turn/start', data: { turn: i } }, t0)
    tel.observeSessionEvent(sid, sid, { type: 'assistant/chunk', data: { chunk: { type: 'text-delta', text: 'ok' } } }, t0 + 300)
    tel.observeSessionEvent(sid, sid, { type: 'assistant/message', data: { usage: { inputTokens: 100, outputTokens: 100 } } }, t0 + 1300)
    tel.observeSessionEvent(sid, sid, { type: 'turn/end', data: { turn: i } }, t0 + 1300)
  }
  const snap = tel.getSnapshot(sid, { now: 200_000 })
  assert.equal(snap.history.length, 20)
  assert.equal(snap.history[0].turn, 16)
  assert.equal(snap.history[19].turn, 35)
  assert.equal(snap.totals.turnsCount, 35)
  assert.equal(snap.totals.outputTokens, 3500)

  const wmSmart1M = computeContextWatermark({ contextWindow: 1_000_000, usedTokens: 120_000 }, { autoCompact: true, smartCompact: true })
  assert.equal(wmSmart1M.policy, 'smart')
  assert.equal(wmSmart1M.thresholdTokens, 260_000)
  assert.equal(wmSmart1M.remainingTokens, 140_000)
  assert.equal(wmSmart1M.exceeded, false)

  const wmSmart128K = computeContextWatermark({ contextWindow: 128_000, usedTokens: 60_000 }, { autoCompact: true, smartCompact: true })
  assert.equal(wmSmart128K.thresholdTokens, 51_200)
  assert.equal(wmSmart128K.exceeded, true)

  const wmThresholdPct = computeContextWatermark({ contextWindow: 200_000, usedTokens: 80_000 }, { autoCompact: true, smartCompact: false, compactThresholdMode: 'pct', compactThresholdPct: 75 })
  assert.equal(wmThresholdPct.policy, 'threshold')
  assert.equal(wmThresholdPct.thresholdTokens, 150_000)
  assert.equal(wmThresholdPct.label, '75%')

  const wmThresholdTok = computeContextWatermark({ contextWindow: 200_000, usedTokens: 50_000 }, { autoCompact: true, smartCompact: false, compactThresholdMode: 'tokens', compactThresholdTokens: 96_000 })
  assert.equal(wmThresholdTok.thresholdTokens, 96_000)
  assert.equal(wmThresholdTok.label, '96K')

  const wmOff = computeContextWatermark({ contextWindow: 128_000, usedTokens: 50_000 }, { autoCompact: false })
  assert.equal(wmOff.policy, 'off')
})

test('v4.1.0 WP4: pure SVG zero-rAF UI renders bilingual dual-track cockpit & controls', () => {
  const newFiles = [
    'src/client/components/TelemetryCockpit.js',
    'src/client/simple/telemetry-pill.js',
    'src/client/simple/styles/telemetry.js',
  ]
  for (const rel of newFiles) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.equal(/requestAnimationFrame/.test(src), false, `${rel} must NOT use requestAnimationFrame`)
    assert.equal(/backdrop-filter|blur\(/i.test(src), false, `${rel} must NOT use backdrop-filter/blur`)
    assert.equal(/^export\s+(?:let|var)\s+/m.test(src), false, `${rel} must NOT have mutable exports`)
    assert.equal(/call\(\s*['"]\/api\//.test(src), false, `${rel} must NOT use raw /api/ prefix in call()`)
    if (rel.includes('simple/styles/')) {
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/)
      assert.doesNotMatch(src, /\brgba?\s*\(/i)
      assert.equal(src.includes('!important'), false)
    }
  }

  const sampleView = {
    sessionId: 'sess-ui',
    secModelsCatalog: { models: [{ ref: 'deepseek/deepseek-chat', label: 'DeepSeek Chat' }] },
    chiefMeta: {
      sessionEnabled: true,
      tacticalModes: { autoCompact: true, smartCompact: true },
      liveToolActivity: { running: false },
      liveTelemetry: {
        context: {
          usedTokens: 64_000,
          contextWindow: 200_000,
          pct: 32,
          systemTokens: 16_000,
          toolsTokens: 4_000,
          messageTokens: 44_000,
          modelRef: 'deepseek/deepseek-chat',
          reasoningEffort: 'medium',
          watermark: { policy: 'smart', mode: 'pct', label: '40%', thresholdTokens: 80_000, thresholdPct: 40, remainingTokens: 16_000, exceeded: false },
        },
        latest: { turn: 2, ttftMs: 420, tps: 88.5, estimatedTps: false, cacheHitRate: 76.2, cacheReadTokens: 3200, inputTokens: 1000, outputTokens: 240, hasStreamChunks: true },
        avg5: { count: 2, ttftMs: 450, tps: 82.0, cacheHitRate: 74.0 },
        cache: { hitRate: 76.2, cumulativeHitRate: 74.0, cacheReadTokens: 3200, inputTokens: 1000, state: 'warm', remainingWarmMin: 24 },
        totals: { turnsCount: 2, inputTokens: 2000, outputTokens: 500, cacheReadTokens: 6000, totalTokens: 8500 },
        history: [
          { turn: 1, ttftMs: 480, tps: 75.5, cacheHitRate: 71.8, hasStreamChunks: true },
          { turn: 2, ttftMs: 420, tps: 88.5, cacheHitRate: 76.2, hasStreamChunks: true },
        ],
        degradedNoStreamChunks: false,
      },
    },
  }

  const spark = buildSparklineGeometry([75.5, 88.5], 240, 52, 5)
  assert.equal(spark.count, 2)
  assert.ok(spark.polyline.length > 0 && spark.areaPath.startsWith('M '))

  const vm = deriveTelemetryViewModel(sampleView)
  assert.equal(vm.pct, 32)
  assert.equal(vm.activeTps, 88.5)
  assert.equal(vm.activeTtftMs, 420)

  const prevState = React.useState
  const prevEffect = React.useEffect
  const prevLayout = React.useLayoutEffect
  const prevRef = React.useRef
  const prevMemo = React.useMemo
  React.useState = (init) => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = (init) => ({ current: init })
  React.useMemo = (fn) => fn()
  try {
    setRuntimeUiLang('zh')
    const htmlZh = renderTree(TelemetryCockpit({ view: sampleView, variant: 'expert', open: true }))
    assert.ok(htmlZh.includes('用量与设置'))
    assert.ok(htmlZh.includes('<svg'))
    assert.ok(htmlZh.includes('<polyline'))
    assert.ok(htmlZh.includes('data-telemetry-watermark="smart"'))
    assert.ok(htmlZh.includes('data-tel-action="rescue-compact"'))
    assert.ok(htmlZh.includes('data-tel-action="cold-compact"'))
    assert.ok(htmlZh.includes('data-tel-action="lead-drawer"'))
    assert.ok(htmlZh.includes('data-tel-action="pause-resume"'))
    assert.ok(htmlZh.includes('data-tel-model-select="1"'))
    assert.ok(htmlZh.includes('data-tel-effort="xhigh"'))
    assert.equal(htmlZh.includes('data-tel-effort="max"'), false)
    assert.ok(htmlZh.includes('保存并压缩'))
    assert.match(htmlZh, /近2轮 450ms/)
    assert.match(htmlZh, /data-tel-policy="off"/)
    const waiting = { ...sampleView, chiefMeta: { ...sampleView.chiefMeta, liveTelemetry: {
      ...sampleView.chiefMeta.liveTelemetry, live: { active: true, waitingFirstToken: true },
    } } }
    const initial = deriveTelemetryViewModel(waiting)
    assert.equal(initial.activeTps, null)
    assert.equal(initial.activeTtftMs, null)
    const bar = renderTree(C4TelemetryPill({ view: waiting }))
    assert.match(bar, /等待首字/)
    assert.doesNotMatch(bar, /88.5 tok|420ms/)
    const emptyView = { sessionId: 'empty', chiefMeta: { sessionEnabled: true, tacticalModes: { autoCompact: false } } }
    assert.doesNotMatch(renderTree(C4TelemetryPill({ view: emptyView })), /— tok|缓存 —/)
    const freshPanel = renderTree(TelemetryCockpit({ view: emptyView, variant: 'simple', open: true }))
    assert.doesNotMatch(freshPanel, /c4-tel-kpis/)
    assert.match(freshPanel, /自动压缩已关闭/)

    const actionText = meta => renderTree(TelemetryCockpit({
      view: { ...sampleView, chiefMeta: { ...sampleView.chiefMeta, ...meta } },
      variant: 'simple', open: true, onStopActive() {},
    }))
    assert.match(actionText({ stopped: true }), /继续执行/)
    assert.match(actionText({ liveToolActivity: { leadRunning: true }, runMode: 'managed' }), /停止生成并结束托管/)
    assert.match(actionText({ liveToolActivity: { leadRunning: true }, runMode: 'patrol' }), /停止生成</)
    let closed = false, focused = false, stopped = false
    const saved = React.useState
    React.useState = () => [true, value => { closed = value === false }]
    const pill = C4TelemetryPill({ view: sampleView })
    React.useState = saved
    pill.props.children[0].props.ref.current = { focus() { focused = true } }
    const escape = { key: 'Escape', stopPropagation() { stopped = true } }
    pill.props.onKeyDown({ ...escape, target: { tagName: 'SELECT' } })
    assert.ok(!closed)
    pill.props.onKeyDown(escape)
    assert.ok(closed && focused && stopped)
    const pillZh = renderTree(C4TelemetryPill({ view: sampleView }))
    assert.ok(pillZh.includes('data-c4-telemetry="1"'))
    assert.ok(pillZh.includes('32%'))
    assert.ok(pillZh.includes('88.5 tok/s'))
    assert.ok(pillZh.includes('缓存') && pillZh.includes('76%'))

    setRuntimeUiLang('en')
    const htmlEn = renderTree(TelemetryCockpit({ view: sampleView, variant: 'simple', open: true }))
    assert.ok(htmlEn.includes('Usage and settings'))
    assert.ok(htmlEn.includes('Save and compact'))
    assert.ok(htmlEn.includes('Compact if idle'))
    assert.ok(htmlEn.includes('Main chat'))
    assert.ok(htmlEn.includes('data-tel-effort="xhigh"'))
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
    React.useLayoutEffect = prevLayout
    React.useRef = prevRef
    React.useMemo = prevMemo
    setRuntimeUiLang('zh')
  }
})

test('v4.1.0 WP4: server wires rescue_compact & keeps 38 API routes without modifying chief.js', () => {
  const apiRoutes = fs.readFileSync(path.join(PKG, 'src/server/core/api-routes.js'), 'utf8')
  const routeCount = (apiRoutes.match(/path:\s*API\s*\+/g) || []).length
  assert.equal(routeCount, 38, `Expected exactly 38 loopback routes, got ${routeCount}`)

  const chiefApi = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-chief.js'), 'utf8')
  assert.ok(chiefApi.includes("quickAction === 'rescue_compact'"))
  assert.ok(chiefApi.includes("quickAction === 'interrupt_lead'"))
  assert.ok(chiefApi.includes('buildChiefCompactFn'))

  const cockpitSrc = fs.readFileSync(path.join(PKG, 'src/client/components/TelemetryCockpit.js'), 'utf8')
  assert.ok(cockpitSrc.includes("'interrupt_lead'"))
  assert.equal(cockpitSrc.includes("'team.interrupt'"), false)

  const boardApi = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-board.js'), 'utf8')
  assert.ok(boardApi.includes('liveTelemetry'))

  const viewSrv = fs.readFileSync(path.join(PKG, 'src/server/core/chief-view.js'), 'utf8')
  assert.ok(viewSrv.includes('liveTelemetry'))

  const hooksEv = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks-events.js'), 'utf8')
  assert.ok(hooksEv.includes('turnTelemetry?.observeSessionEvent'))

  const chiefTabLines = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief.js'), 'utf8').split(/\r?\n/).length
  assert.ok(chiefTabLines < 1750, `src/client/tabs/chief.js exceeded 1750 line ceiling: ${chiefTabLines}`)
})

test('Official rates use Beijing hours, fail closed on schema drift and retain previous revisions', async t => {
  const { createPriceBook, parseDeepSeekPrices, priceBand } = await import('../src/server/core/model-prices.js')
  const { tmpdir } = await import('node:os')
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'chief-prices-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'rates.json')
  const ref = 'deepseek-official/deepseek-flash'
  let now = Date.parse('2026-12-30T09:00:00+08:00')
  assert.equal(priceBand(now - 1), 'idle')
  assert.equal(priceBand(now), 'peak')
  assert.equal(priceBand(now + 3 * 3600000), 'idle')
  assert.equal(priceBand(now + 5 * 3600000), 'peak')
  assert.equal(priceBand(now + 9 * 3600000), 'idle')
  assert.equal(priceBand(Date.parse('2027-01-01T10:00:00+08:00')), 'idle')
  const tr = (...cells) => '<tr>' + cells.map(cell => '<td>' + cell + '</td>').join('') + '</tr>'
  const html = '<table>' + tr('模型','deepseek-v4-pro','deepseek-flash') +
    ['输入（缓存命中）','输入（缓存未命中）','输出'].map((label,i) =>
      tr('百万tokens' + label, '空闲时段', '0.5元', (i + 1) + '元') + tr('高峰时段','1元', (i + 1) * 2 + '元')).join('') +
    '</table>北京时间周一至周五（不含中国法定节假日）9:00 - 12:00、14:00 - 18:00 为高峰时段'
  assert.throws(() => parseDeepSeekPrices(html.replace('高峰时段', '未知')))
  assert.throws(() => parseDeepSeekPrices(html.replace('9:00', '8:00')))
  let count = 0
  const fetchImpl = async (url, init) => {
    count++
    assert.equal(url, 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.redirect, 'error')
    assert.ok(!init.body && !init.headers)
    return new Response(count === 1 ? html : 'unexpected')
  }
  const options = { file, clock: () => now, fetchImpl }
  const book = createPriceBook(options)
  assert.equal(book.quote('other/deepseek-flash', now), null)
  assert.equal(book.quote('deepseek-account/deepseek-flash', now), null)
  assert.equal(book.quote(ref, 123), null)
  const old = book.quote(ref, now - 1)
  book.setAuto(false)
  book.syncIfDue(book.describe(ref))
  assert.equal(count, 0)
  book.setAuto(true)
  book.syncIfDue(book.describe(ref))
  assert.equal(await book.refresh(), true)
  assert.equal(count, 1)
  assert.deepEqual(book.quote(ref, now).rates, [4,2,6])
  assert.deepEqual(book.quote(ref, now - 1), old)
  now += 61000
  assert.equal(await book.refresh(), true)
  assert.equal(count, 1)
  assert.equal(await book.refresh(true), false)
  assert.equal(book.describe(ref).failed, true)
  assert.deepEqual(createPriceBook(options).quote(ref, now).rates, [4,2,6])
  assert.equal(count, 2)
})

test('Rates apply to measured steps only and keep host, Plan and estimates distinct through replay', async t => {
  const { createPriceBook } = await import('../src/server/core/model-prices.js')
  const { tmpdir } = await import('node:os')
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'chief-custom-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'prices.json')
  const a = 'relay/model-a', b = 'relay/model-b'
  let now = Date.parse('2026-12-30T10:00:00+08:00')
  const options = { file, clock: () => now }
  const priceBook = createPriceBook(options)
  for (const bad of [[], [true,1,2], [1,-1,2], [0,0,Infinity], ['1',2,3]]) assert.throws(() => priceBook.setCustom(a, bad))
  priceBook.setCustom(a, [1,0.2,4])
  priceBook.setCustom(b, [2,0,8])
  const tel = createTurnTelemetry({ priceBook, maxTurns: 2 })
  const events = []
  const emit = (type, data) => {
    const event = { type, time: ++now, data }
    events.push(event)
    tel.observeSessionEvent('s', 's', event)
  }
  const usage = { prompt_tokens: 1200, prompt_cache_hit_tokens: 200, completion_tokens: 100, total_tokens: 1300 }
  const run = (ref, u) => {
    emit('model/selection', { provider: 'relay', model: ref.split('/')[1] })
    emit('turn/start', {})
    emit('assistant/message', { usage: u })
    emit('turn/end', { usage: u })
  }
  run(a, usage)
  run(b, usage)
  run(a, { ...usage, costCny: 0.5 })
  run(a, { ...usage, planCostCny: 0.2 })
  run(a, { ...usage, costCny: 0 })
  run(a, { totalTokens: 80 })
  run(a, { ...usage, cost: 1, currency: 'USD' })
  const first = tel.getSnapshot('s')
  assert.equal(first.totals.costCny, 0.5)
  assert.equal(first.totals.planCostCny, 0.2)
  assert.equal(first.totals.unpricedTurns, 1)
  assert.deepEqual(first.estimates.map(r => r.tokens), [[1000,200,100],[1000,200,100]])
  assert.ok(Math.abs(first.totals.estimatedCny - 0.00424) < 1e-12)
  assert.equal(first.history.length, 2)
  now++
  priceBook.setCustom(a, [10,2,40])
  run(a, usage)
  assert.ok(Math.abs(tel.getSnapshot('s').totals.estimatedCny - 0.01864) < 1e-12)
  now++
  priceBook.setCustom(a, null)
  assert.equal(priceBook.quote(a, now), null)
  const replay = createTurnTelemetry({ priceBook: createPriceBook(options) })
  replay.hydrateFromSessionEvents('s', events)
  assert.deepEqual(replay.getSnapshot('s').totals, tel.getSnapshot('s').totals)
  replay.hydrateFromSessionEvents('missing-time', [{type:'assistant/message',data:{modelRef:b,usage}}])
  assert.equal(replay.getSnapshot('missing-time').estimates.length, 0)
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /prompt_tokens|assistant|usage|session/)
  const prior = tel.getSnapshot('s').totals.estimatedCny
  emit('model/selection', { provider: 'relay', model: b.split('/')[1] })
  emit('turn/start', {})
  emit('assistant/message', { usage: { ...usage, costCny: 1 } })
  emit('step/start', {})
  emit('assistant/message', { usage })
  emit('turn/end', {})
  assert.equal(tel.getSnapshot('s').totals.costCny, 1.5)
  assert.ok(Math.abs(tel.getSnapshot('s').totals.estimatedCny - prior - 0.0028) < 1e-12)
  const official = 'deepseek-official/deepseek-flash'
  now = Date.parse('2027-01-10T10:00:00+08:00')
  const start = now
  for (let i = 0; i < 65; i++) {
    priceBook.setCustom(official, [i,0,1])
    now++
  }
  assert.equal(createPriceBook(options).quote(official, start), null)
  assert.deepEqual(priceBook.quote(official, now).rates, [64,0,1])
})

test('Post-compaction estimates ignore stale pressure until a fresh prompt sample', async () => {
  const { createSubagentTelemetry } = await import('../src/server/board/subagent-telemetry.js')
  const events = [
    { type: 'request/header', data: { header: { config: { provider: 'relay', model: 'flash' } } } },
    { type: 'assistant/message', data: { usage: { inputTokens: 876000 } } },
    { type: 'compaction/summary', data: { shadowedTokenCount: 573000 } },
    { type: 'compaction/end' },
    { type: 'request/header', data: { header: { config: { provider: 'relay', model: 'flash' } } } },
  ]
  const values = {
    contextBreakdown: { systemTokens: 8200, toolsTokens: 20000, messageTokens: 33000 },
    contextPressure: { projectedTokens: 303000, pressureTokens: 876000, contextWindow: 1048576 },
    contextTimeline: { current: { total: 876000 } },
  }
  const agent = { id: 'compact-test', session: { ownEvents: () => events } }
  const rt = { get: key => key === 'sessionProjections' ? { snapshot: () => ({ values }) } : null }
  const bus = createSubagentTelemetry({ hostState: { activeRuntime: rt, subagentRootMap: new Map() } })
  const tel = createTurnTelemetry()
  const read = () => {
    const contextUsage = bus.getSessionContextBreakdown(rt, agent.id, agent)
    const liveTelemetry = tel.getSnapshot(agent.id, { contextUsage })
    return deriveTelemetryViewModel({ chiefMeta: { liveTelemetry } })
  }
  const vm = read()
  assert.equal(vm.usedTokens, 61200)
  assert.equal(vm.afterCompaction, true)
  assert.equal(vm.otherPct, 0)
  assert.equal(Math.round(vm.pct), 6)
  assert.equal(vm.watermark.exceeded, false)
  values.contextPressure.projectedTokens = 64000
  events.push({ type: 'assistant/message', data: { usage: { inputTokens: 63500 } } })
  assert.equal(read().usedTokens, 64000)
  assert.equal(read().afterCompaction, false)
  events.push({ type: 'compaction/prune' })
  delete values.contextBreakdown
  assert.equal(read().usedTokens, 0)
  assert.equal(read().afterCompaction, true)
})
