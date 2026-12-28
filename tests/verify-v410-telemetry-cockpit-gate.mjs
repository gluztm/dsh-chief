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

  const wmQuotaPct = computeContextWatermark({ contextWindow: 200_000, usedTokens: 80_000 }, { autoCompact: true, smartCompact: false, compactThresholdMode: 'pct', compactThresholdPct: 75 })
  assert.equal(wmQuotaPct.policy, 'threshold')
  assert.equal(wmQuotaPct.thresholdTokens, 150_000)
  assert.equal(wmQuotaPct.label, '75%')

  const wmQuotaTok = computeContextWatermark({ contextWindow: 200_000, usedTokens: 50_000 }, { autoCompact: true, smartCompact: false, compactThresholdMode: 'tokens', compactThresholdTokens: 96_000 })
  assert.equal(wmQuotaTok.thresholdTokens, 96_000)
  assert.equal(wmQuotaTok.label, '96K')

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
  const prevMemo = React.useMemo
  React.useState = (init) => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useMemo = (fn) => fn()
  try {
    setRuntimeUiLang('zh')
    const htmlZh = renderTree(TelemetryCockpit({ view: sampleView, variant: 'expert', open: true }))
    assert.ok(htmlZh.includes('遥测驾驶舱'))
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
    assert.ok(htmlZh.includes('立即抢救压缩'))

    const pillZh = renderTree(C4TelemetryPill({ view: sampleView }))
    assert.ok(pillZh.includes('data-c4-telemetry="1"'))
    assert.ok(pillZh.includes('32%'))
    assert.ok(pillZh.includes('88.5 t/s'))
    assert.ok(pillZh.includes('420ms'))

    setRuntimeUiLang('en')
    const htmlEn = renderTree(TelemetryCockpit({ view: sampleView, variant: 'simple', open: true }))
    assert.ok(htmlEn.includes('Telemetry Cockpit'))
    assert.ok(htmlEn.includes('Rescue Compact'))
    assert.ok(htmlEn.includes('Cold Compact'))
    assert.ok(htmlEn.includes('Live Stream'))
    assert.ok(htmlEn.includes('data-tel-effort="xhigh"'))
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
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
