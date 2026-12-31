import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resultLibrary, summarizeResultLibrary } from '../src/server/core/result-library.js'
import { createTurnTelemetry } from '../src/server/core/turn-telemetry.js'
import { buildLeadDelegationRelay } from '../src/server/core/simple-router.js'
import { accessResults } from '../src/client/simple/result-library.js'
import { store } from '../src/client/store.js'
import { C4TelemetryPill } from '../src/client/simple/telemetry-pill.js'
import { TelemetryCockpit } from '../src/client/components/TelemetryCockpit.js'
import { C4_STYLE_TELEMETRY } from '../src/client/simple/styles/telemetry.js'
import { C4AutonomySwitch } from '../src/client/simple/collab-controls.js'
import { C4ProgressMetrics } from '../src/client/simple/stage-visuals.js'
import { C4StageInspector } from '../src/client/simple/stage-inspector.js'
import { formatCompactionReceiptText } from '../src/server/core/schema-text-utils.js'
import { mutateArchive, listArchiveHeaders } from '../src/server/memory/archives.js'
import { findFixedContainingRect } from '../src/client/simple/deliverables.js'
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
  const attrs = []
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || k === 'key' || k === 'ref' || k.startsWith('on') || v == null || v === false || typeof v === 'function') continue
    if (k === 'style') continue
    attrs.push(`${k === 'className' ? 'class' : k}="${String(v)}"`)
  }
  return `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>${renderTree(props.children)}</${tag}>`
}

test('v4.1.0 UI polish: deliverables menu uses Top Layer popover, contain/willChange detection & CSS inset reset', () => {
  const deliverSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/deliverables.js'), 'utf8')
  assert.ok(deliverSrc.includes("popover: 'manual'"), 'deliver menu must render as manual popover')
  assert.ok(deliverSrc.includes('showPopover()'), 'deliver menu must enter Top Layer via showPopover')
  assert.ok(deliverSrc.includes('hasContain') && deliverSrc.includes('hasWillChange'), 'containing-block probe must check contain & willChange')
  assert.equal(deliverSrc.includes('c4-deliver-curate-btn'), false, 'deliver row must stay clean without inline curate button')
  assert.equal(deliverSrc.includes('data-c4-deliver-curate-all'), false, 'deliver card header must stay clean without batch save button')
  assert.equal(deliverSrc.includes('localCuratedPaths'), false, 'deliverables.js must rely on server librarySummary instead of stale localCuratedPaths')
  assert.ok(deliverSrc.includes('uncurate_file'), 'deliverables.js dropdown must toggle curated state via uncurate_file')

  const libSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/result-library.js'), 'utf8')
  assert.ok(libSrc.includes('c4-shelf-backdrop') && libSrc.includes('c4-shelf-modal'), 'ResultShelf must render as a standalone centered modal')
  assert.ok(libSrc.includes('data-c4-shelf-remove'), 'ResultShelf must provide one-click remove for file entries')
  assert.ok(libSrc.includes("action: 'delete', id: m.id, revision: m.revision"), 'uncurate_file must fall back to list+delete on un-restarted backends')

  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const deckIdx = homeSrc.indexOf('const deliverableNodes =')
  const deckEndIdx = homeSrc.indexOf('const hasAnyDeliverable =', deckIdx)
  assert.equal(homeSrc.slice(deckIdx, deckEndIdx).includes('StableShelf'), false, 'home.js must NOT render StableShelf inline inside deliverableNodes')
  assert.ok(homeSrc.includes('shelfModalNode'), 'home.js must mount ResultShelf as a top-level modal node')

  const stageCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  assert.ok(stageCss.includes('margin: 0;') && stageCss.includes('inset: auto;'), 'popover menu CSS must reset browser centered margin/inset')
  assert.ok(stageCss.includes('max-height: min(360px, calc(100vh - 32px));'))

  assert.equal(findFixedContainingRect(null), null)
})

test('v4.1.0 UI polish: resultLibrary supports curate_file, dedupe update, rename, open, delete & summarizeResultLibrary', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-curate-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const sid = 'sess-curate-1'

  assert.deepEqual(summarizeResultLibrary(sid, dir), { count: 0, curatedFilePaths: [] })

  const first = resultLibrary(sid, {
    action: 'curate_file',
    relPath: 'out/rainy-convenience-store-3d.html',
    name: 'rainy-convenience-store-3d.html',
    kind: 'web',
    size: 403428,
    mtimeMs: 1735370000000,
    title: '雨町广场 3D',
  }, null, dir)
  assert.equal(first.curated, true)
  assert.equal(first.alreadyCurated, false)
  assert.equal(first.book.bookKind, 'file')
  assert.equal(first.book.fileRef.relPath, 'out/rainy-convenience-store-3d.html')

  // Dedupe & metadata refresh on same relPath
  const updated = resultLibrary(sid, {
    action: 'curate_file',
    relPath: 'out/rainy-convenience-store-3d.html',
    name: 'rainy-convenience-store-3d.html',
    kind: 'web',
    size: 410000,
    mtimeMs: 1735371000000,
  }, null, dir)
  assert.equal(updated.alreadyCurated, true)
  assert.equal(updated.books.length, 1)
  assert.equal(updated.book.fileRef.size, 410000)

  // Coexist with normal structured artifact
  const spec = {
    title: '对照清单',
    columns: ['名称', '类别', '数值'],
    rows: [['甲', 'A', 12], ['乙', 'B', 9]],
    views: ['table'],
    format: 'html',
    filter: '类别',
    number: '数值',
    check: false,
    total: false,
  }
  const savedSpec = resultLibrary(sid, { action: 'save' }, spec, dir)
  assert.equal(savedSpec.book.title, '对照清单')

  const sum = summarizeResultLibrary(sid, dir)
  assert.equal(sum.count, 2)
  assert.deepEqual(sum.curatedFilePaths, ['out/rainy-convenience-store-3d.html'])

  const openedFile = resultLibrary(sid, { action: 'open', id: first.book.id, version: 1 }, null, dir)
  assert.equal(openedFile.bookKind, 'file')
  assert.equal(openedFile.fileRef.relPath, 'out/rainy-convenience-store-3d.html')

  const renamed = resultLibrary(sid, {
    action: 'rename',
    id: first.book.id,
    revision: updated.book.revision,
    title: '雨町广场 3D（终版）',
  }, null, dir)
  assert.equal(renamed.book.title, '雨町广场 3D（终版）')

  const delRes = resultLibrary(sid, { action: 'delete', id: first.book.id, revision: renamed.book.revision }, null, dir)
  assert.equal(delRes.books.length, 1)
  assert.deepEqual(summarizeResultLibrary(sid, dir), { count: 1, curatedFilePaths: [] })

  // Curate again then uncurate by relPath (and confirm idempotency)
  const reCurated = resultLibrary(sid, {
    action: 'curate_file',
    relPath: 'out/second.html',
    name: 'second.html',
    kind: 'web',
    size: 1024,
    mtimeMs: 1735372000000,
  }, null, dir)
  assert.equal(reCurated.curated, true)
  assert.deepEqual(summarizeResultLibrary(sid, dir), { count: 2, curatedFilePaths: ['out/second.html'] })

  const uncurated = resultLibrary(sid, { action: 'uncurate_file', relPath: 'out/second.html' }, null, dir)
  assert.equal(uncurated.removed, true)
  assert.equal(uncurated.relPath, 'out/second.html')
  assert.deepEqual(summarizeResultLibrary(sid, dir), { count: 1, curatedFilePaths: [] })

  const uncuratedAgain = resultLibrary(sid, { action: 'uncurate_file', relPath: 'out/second.html' }, null, dir)
  assert.equal(uncuratedAgain.removed, false)
  assert.equal(uncuratedAgain.books.length, 1)
})

test('v4.1.0 UI polish: turnTelemetry.hydrateFromSessionEvents restores multi-step totals & retries after empty poll', () => {
  const tel = createTurnTelemetry({ maxTurns: 20 })
  const sid = 'sess-hydrate-1'
  // Empty poll must NOT lock out future hydration once ownEvents() loads
  assert.equal(tel.hydrateFromSessionEvents(sid, []), false)

  const ok = tel.hydrateFromSessionEvents(sid, [
    { type: 'request/header', at: 1000, data: { header: { config: { provider: 'kimi', model: 'kimi-k3.2-flash' } } } },
    { type: 'turn/start', at: 1100, data: { turn: 1 } },
    { type: 'assistant/chunk', at: 1500, data: { chunk: { type: 'text-delta', text: 'hi' } } },
    { type: 'assistant/message', at: 2000, data: { usage: { inputTokens: 200, cacheReadTokens: 800, outputTokens: 100, costCny: 0.001, planCostCny: 0.5 } } },
    { type: 'tool/result', at: 2100, data: { callId: 'c1' } },
    { type: 'step/start', at: 2200, data: { step: 2 } },
    { type: 'assistant/message', at: 2500, data: { usage: { inputTokens: 300, cacheReadTokens: 900, outputTokens: 50, costCny: 0.002, planCostCny: 0.7 } } },
    { type: 'turn/end', at: 2500, data: { turn: 1, reason: 'stop' } },
    { type: 'assistant/message', at: 7500, data: { text: 'standalone reply', usage: { inputTokens: 400, cacheReadTokens: 1200, outputTokens: 100 } } },
  ])
  assert.equal(ok, true)
  const snap = tel.getSnapshot(sid, { now: 8000 })
  assert.equal(snap.history.length, 2)
  assert.equal(snap.totals.turnsCount, 2)
  assert.equal(snap.totals.inputTokens, 900, 'must sum inputTokens across all steps and turns')
  assert.equal(snap.totals.cacheReadTokens, 2900, 'must sum cacheReadTokens across all steps and turns')
  assert.equal(snap.totals.outputTokens, 250)
  assert.equal(snap.totals.costCny, 0.003)
  assert.equal(snap.totals.planCostCny, 1.2)
  assert.equal(snap.cache.hitRate, 75)
  assert.equal(snap.context.modelRef, 'kimi/kimi-k3.2-flash')
  // Once populated, repeated hydrate is idempotent no-op
  assert.equal(tel.hydrateFromSessionEvents(sid, []), false)
  assert.equal(tel.hydrateFromSessionEvents(sid, [{ type: 'assistant/message', at: 9000 }]), false)
})

test('v4.1.0 UI polish: in-page visual telemetry dashboard module & inspector telemetry tab render cleanly with compliant CSS', () => {
  const telCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/telemetry.js'), 'utf8')
  assert.doesNotMatch(telCss, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(telCss, /\brgba?\s*\(/i)
  assert.equal(telCss.includes('!important'), false)
  assert.doesNotMatch(telCss, /backdrop-filter|blur\(|requestAnimationFrame/i)
  for (const m of telCss.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi)) {
    assert.ok(Number(m[1]) >= 11, `font-size must be >= 11px, got ${m[0]}`)
  }

  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const stageIdx = homeSrc.indexOf("className: 'c4-stage-card'")
  const instIdx = homeSrc.indexOf("className: 'c4-instruments'", stageIdx)
  const telIdx = homeSrc.indexOf('h(C4TelemetryPill,', stageIdx)
  const feedIdx = homeSrc.indexOf('h(C4LiveActivityFeed,', instIdx)
  assert.ok(stageIdx > 0 && telIdx > stageIdx && instIdx > telIdx && feedIdx > instIdx, 'home.js must place C4TelemetryPill inside c4-stage-card before the collapsible instruments and C4LiveActivityFeed')

  const sampleView = {
    sessionId: 'sess-polish',
    chiefMeta: {
      sessionEnabled: true,
      liveTelemetry: {
        context: { usedTokens: 32_000, contextWindow: 200_000, pct: 16, systemTokens: 12_000, toolsTokens: 4_000, messageTokens: 16_000 },
        latest: { turn: 1, ttftMs: 420, tps: 218, estimatedTps: false, cacheHitRate: 87 },
        avg5: { count: 1, ttftMs: 420, tps: 218, cacheHitRate: 87 },
        cache: { hitRate: 87, cumulativeHitRate: 86.8, state: 'warm', remainingWarmMin: 20 },
        totals: { turnsCount: 1, inputTokens: 19_600_000, cacheReadTokens: 129_000_000, outputTokens: 1_200_000, totalTokens: 149_800_000, costCny: 0.0001, planCostCny: 53.698 },
        history: [{ turn: 1, ttftMs: 420, tps: 218 }],
      },
    },
    secView: { chat: [], mailbox: [], auditLog: [], liveConversations: [] },
  }

  const prevState = React.useState
  const prevEffect = React.useEffect
  const prevRef = React.useRef
  const prevMemo = React.useMemo
  const prevLayout = React.useLayoutEffect
  React.useState = init => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = init => ({ current: init })
  React.useMemo = fn => fn()
  try {
    setRuntimeUiLang('zh')
    const barHtml = renderTree(C4TelemetryPill({ view: sampleView, isPage: true, onOpenInspector: () => {} }))
    assert.ok(barHtml.includes('data-variant="inline"'))
    assert.ok(barHtml.includes('c4-tel-bar'))
    assert.ok(barHtml.includes('c4-tel-ring-svg'))
    assert.ok(barHtml.includes('c4-tel-mini-track'))
    assert.ok(barHtml.includes('218 tok/s'))
    assert.ok(barHtml.includes('缓存') && barHtml.includes('87%'))
    assert.ok(barHtml.includes('输入 19.6M'))
    assert.ok(barHtml.includes('缓存 129M'))
    assert.ok(barHtml.includes('输出 1.2M'))
    assert.ok(barHtml.includes('16%'))
    assert.ok(barHtml.includes('data-c4-tel-toggle="1"'))
    assert.equal(barHtml.includes('data-telemetry-cockpit="simple"'), false, 'controls drawer should stay collapsed by default')

    // Verify otherPct fills gap when usedTokens > system + tools + message
    const gapView = {
      sessionId: 'sess-gap',
      chiefMeta: {
        sessionEnabled: true,
        liveTelemetry: {
          context: { usedTokens: 166_000, contextWindow: 1_000_000, systemTokens: 8_200, toolsTokens: 20_000, messageTokens: 33_900 },
        },
      },
    }
    const gapHtml = renderTree(C4TelemetryPill({ view: gapView, isPage: true }))
    assert.ok(gapHtml.includes('c4-tel-seg-other'), 'mini bar must render otherPct segment to align with ring percentage')

    const inspHtml = renderTree(C4StageInspector({
      view: sampleView,
      board: { tasks: [] },
      team: null,
      deliveredFiles: [],
      inspector: { kind: 'telemetry' },
      onSelectInspect: () => {},
      onClose: () => {},
    }))
    assert.ok(inspHtml.includes('用量与设置'))
    assert.ok(inspHtml.includes('data-telemetry-cockpit="simple"'))
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
    React.useRef = prevRef
    React.useMemo = prevMemo
    React.useLayoutEffect = prevLayout
  }
})

test('v4.1.0 UI polish: advisor pre-delivery relay prompt & manual review button in Advisor tab', () => {
  const relayBoth = buildLeadDelegationRelay('做一个单文件 3D 便利店网页', { cleanIntermediateArtifacts: true, advisorReviewEnabled: true }).text
  assert.ok(relayBoth.includes('chief_advisor') && relayBoth.includes('before_done'), 'relay must instruct lead to invoke chief_advisor(before_done)')
  assert.ok(relayBoth.includes('4) 【顾问把关】') && relayBoth.includes('5) 【交付清场】'), 'advisor check must precede cleanup with sequential numbering')

  const relayDefault = buildLeadDelegationRelay('做一个单文件 3D 便利店网页').text
  assert.equal(relayDefault.includes('【顾问把关】'), false, 'advisor check must stay opt-in via advisorReviewEnabled flag')

  const relayCleanup = buildLeadDelegationRelay('清理 DSH-Data 下的临时产物', { cleanIntermediateArtifacts: true, advisorReviewEnabled: true }).text
  assert.equal(relayCleanup.includes('【顾问把关】'), false, 'cleanup/analysis tasks must not force advisor review clause')

  const promptBuilderSrc = fs.readFileSync(path.join(PKG, 'src/server/core/command-prompt-builder.js'), 'utf8')
  assert.ok(promptBuilderSrc.includes('## 6.10 顾问完工把关规则（已开启）'))
  assert.ok(promptBuilderSrc.includes('advisorReviewEnabled !== false'))

  const sampleView = {
    sessionId: 'sess-adv',
    chiefMeta: { sessionEnabled: true, advisorEnabled: true, advisorEffectiveEnabled: true, tacticalModes: { advisorReviewEnabled: true } },
    secView: { chat: [], mailbox: [], auditLog: [], liveConversations: [] },
  }
  const prevState = React.useState
  const prevEffect = React.useEffect
  const prevRef = React.useRef
  const prevMemo = React.useMemo
  const prevLayout = React.useLayoutEffect
  React.useState = init => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = init => ({ current: init })
  React.useMemo = fn => fn()
  try {
    setRuntimeUiLang('zh')
    const advHtml = renderTree(C4StageInspector({
      view: sampleView,
      board: { tasks: [] },
      team: null,
      deliveredFiles: [],
      inspector: { kind: 'advisor' },
      onSelectInspect: () => {},
      onOpenCollab: () => {},
      onClose: () => {},
    }))
    assert.ok(advHtml.includes('data-c4-advisor-consult="1"'))
    assert.ok(advHtml.includes('立即请顾问复核'))
    assert.ok(advHtml.includes('新发包的成品任务会在交付前提示送审'))
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
    React.useRef = prevRef
    React.useMemo = prevMemo
    React.useLayoutEffect = prevLayout
  }
})

test('auto archive dedup merges near-duplicate pre-compaction and post-done notes while receipt drops raw harvestId', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v410-dedup-'))
  try {
    const targetOpt = { customSharedBoardFile: path.join(tmpDir, 'board.json'), vaultScope: 'session', rootSessionId: 'sess-dedup-1', cabinetId: 'cab-dedup-1' }
    const bodyFull = [
      '完成便利店单层商场改造与雨夜材质重构，新增四名店员与自动收伞区间判定。',
      '主文件 rainy-convenience-store-3d.html 已实测桌面与移动端零报错。',
      '验证记录：2D 原文件 SHA-256 保持一致，临时截图与测试目录已全部清场。',
    ].join('\n')
    const r1 = mutateArchive({
      op: 'save',
      session: 'sess-dedup-1',
      folder: 'incidents',
      paperclip: 'gold',
      title: '【压缩前抢救】便利店单层商场改造现场 (17:32)',
      summary: '已完成便利店改造并清场',
      tags: ['压缩抢救'],
      body: bodyFull,
      organizedBy: 'chief',
      by: 'chief',
    }, targetOpt)
    assert.equal(r1.ok, true)
    const r2 = mutateArchive({
      op: 'save',
      session: 'sess-dedup-1',
      folder: 'incidents',
      paperclip: 'silver',
      title: '【完成后归档】便利店单层商场改造现场 (17:35)',
      summary: '补充最终交付确认摘要',
      tags: ['完成后归档'],
      body: '便利店单层商场改造已完成并交付。',
      organizedBy: 'chief',
      by: 'chief',
    }, targetOpt)
    assert.equal(r2.ok, true)
    assert.equal(r2.deduplicated, true)
    assert.equal(r2.item.id, r1.item.id)
    assert.equal(r2.item.paperclip, 'gold', 'existing gold priority must be preserved during dedup merge')
    assert.ok(r2.item.tags.includes('压缩抢救') && r2.item.tags.includes('完成后归档'))
    assert.ok(Array.isArray(r2.item.history) && r2.item.history.length >= 1, 'dedup merge must preserve history snapshot')
    assert.ok(r2.item.body.includes('rainy-convenience-store-3d.html'), 'longer original body must not be truncated away')
    const list = listArchiveHeaders('sess-dedup-1', {}, targetOpt)
    assert.equal(list.items.length, 1)

    const longSummary = '要点'.repeat(900)
    const receipt = formatCompactionReceiptText('- 【自动判断压缩】已先将本轮关键细节抢救入本会话档案柜，并完成主对话静默压缩。', {
      compactionSummary: longSummary,
      harvestId: 'arch-secret-999',
      shadowedItemCount: 12,
      shadowedTokenCount: 48000,
    })
    assert.ok(!receipt.includes('#arch-secret-999'), 'user-facing compaction receipt must not leak raw internal harvestId')
    assert.ok(receipt.includes('完整细节见本会话档案柜'))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('C4AutonomySwitch distinguishes manual runMode=off and C4ProgressMetrics smooths zero-file WIP readout', () => {
  const prevState = React.useState
  const prevEffect = React.useEffect
  const prevRef = React.useRef
  const prevMemo = React.useMemo
  const prevLayout = React.useLayoutEffect
  React.useState = init => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = init => ({ current: init })
  React.useMemo = fn => fn()
  try {
    setRuntimeUiLang('zh')
    const manualHtml = renderTree(C4AutonomySwitch({
      view: { sessionId: 'sess-m1', chiefMeta: { sessionEnabled: true, runMode: 'off', permissionMode: 'strategist' } },
      compact: false,
    }))
    assert.ok(manualHtml.includes('data-manual="1"'))
    assert.ok(manualHtml.includes('手动响应模式'))

    const patrolHtml = renderTree(C4AutonomySwitch({
      view: { sessionId: 'sess-m2', chiefMeta: { sessionEnabled: true, runMode: 'patrol', permissionMode: 'strategist' } },
      compact: true,
    }))
    assert.ok(patrolHtml.includes('data-manual="0"'))

    const wipHtml = renderTree(C4ProgressMetrics({
      view: { sessionId: 'sess-w1' },
      consoleState: {
        tasks: [],
        doneTasks: 0,
        doingTasks: 1,
        totalWorkers: 0,
        doneWorkers: 0,
        busy: true,
        hasDelivered: false,
        deliverablesFinal: false,
        fileCount: 0,
        hasOutput: false,
        autoHarnessOn: false,
        enrolledHarnesses: [],
        activeExternalRuns: [],
        linkedPeersCount: 0,
        events: [],
        timing: { elapsedAnchor: 0, elapsedEnd: 0, durationRows: [] },
      },
    }))
    assert.ok(wipHtml.includes('data-wip="1"'))
    assert.ok(wipHtml.includes('制作中'))

    const idleHtml = renderTree(C4ProgressMetrics({
      view: { sessionId: 'sess-w2' },
      consoleState: {
        tasks: [],
        doneTasks: 0,
        doingTasks: 0,
        totalWorkers: 0,
        doneWorkers: 0,
        busy: false,
        hasDelivered: false,
        deliverablesFinal: false,
        fileCount: 0,
        hasOutput: false,
        autoHarnessOn: false,
        enrolledHarnesses: [],
        activeExternalRuns: [],
        linkedPeersCount: 0,
        events: [],
        timing: { elapsedAnchor: 0, elapsedEnd: 0, durationRows: [] },
      },
    }))
    assert.ok(idleHtml.includes('data-wip="0"'))
    assert.ok(idleHtml.includes('>0</strong>'))
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
    React.useRef = prevRef
    React.useMemo = prevMemo
    React.useLayoutEffect = prevLayout
  }
})

test('billing telemetry dashboard highlights real cost chips and token mix without fabricating prices or breaking style hygiene', () => {
  const prevState = React.useState
  const prevEffect = React.useEffect
  const prevRef = React.useRef
  const prevMemo = React.useMemo
  const prevLayout = React.useLayoutEffect
  React.useState = init => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = init => ({ current: init })
  React.useMemo = fn => fn()
  try {
    setRuntimeUiLang('zh')
    const billedView = {
      sessionId: 'sess-bill-1',
      chiefMeta: {
        liveTelemetry: {
          context: { contextWindow: 1_000_000, usedTokens: 160_000, systemTokens: 10_000, toolsTokens: 20_000, messageTokens: 30_000 },
          latest: { tps: 48, ttftMs: 420 },
          avg5: { count: 3, tps: 45, ttftMs: 460, cacheHitRate: 88 },
          cache: { hitRate: 88, cumulativeHitRate: 86.8, cacheReadTokens: 129_000_000, state: 'warm', remainingWarmMin: 60 },
          totals: { turnsCount: 12, inputTokens: 19_600_000, outputTokens: 1_200_000, cacheReadTokens: 129_000_000, totalTokens: 149_800_000, costCny: 0.0001, planCostCny: 53.698 },
          history: [{ tps: 42, ttftMs: 480 }, { tps: 48, ttftMs: 420 }],
        },
      },
      secView: {},
    }
    const pillHtml = renderTree(C4TelemetryPill({ view: billedView, isPage: true }))
    assert.ok(pillHtml.includes('data-c4-tel-cost="1"'))
    assert.ok(pillHtml.includes('c4-tel-cost-chip'))
    assert.ok(pillHtml.includes('¥0.0001'))
    assert.ok(pillHtml.includes('Plan ¥53.698'))

    const cockpitHtml = renderTree(TelemetryCockpit({ view: billedView, variant: 'simple', open: true }))
    assert.ok(cockpitHtml.includes('本次会话费用'))
    assert.match(cockpitHtml, /用量与设置/)
    assert.doesNotMatch(cockpitHtml, /遥测驾驶舱|抢救压缩|仪表盘调控|隔夜冷压/)
    assert.match(cockpitHtml, />思考强度</)
    assert.match(cockpitHtml, />自动压缩</)
    assert.equal(cockpitHtml.split('¥0.0001').length, 2)
    assert.ok(cockpitHtml.indexOf('本次会话费用') < cockpitHtml.indexOf('c4-tel-ctx'))
    assert.ok(cockpitHtml.indexOf('data-telemetry-controls') < cockpitHtml.indexOf('c4-tel-spark-box'))
    assert.ok(cockpitHtml.includes('is-billing'))
    assert.ok(cockpitHtml.includes('data-telemetry-billing="1"'))
    assert.ok(cockpitHtml.includes('c4-tel-mix-in'))
    assert.ok(cockpitHtml.includes('c4-tel-mix-cache'))
    assert.ok(cockpitHtml.includes('c4-tel-mix-out'))
    assert.ok(cockpitHtml.includes('Plan 等值 ¥53.698'))

    const tokenOnlyView = {
      sessionId: 'sess-bill-2',
      chiefMeta: {
        liveTelemetry: {
          context: { contextWindow: 128_000, usedTokens: 20_000, systemTokens: 4_000, toolsTokens: 6_000, messageTokens: 10_000 },
          totals: { turnsCount: 2, inputTokens: 15_000, outputTokens: 3_000, cacheReadTokens: 2_000, totalTokens: 20_000 },
          cache: { hitRate: 12, state: 'cold' },
          history: [],
        },
      },
      secView: {},
    }
    const tokenOnlyCockpit = renderTree(TelemetryCockpit({ view: tokenOnlyView, variant: 'simple', open: true }))
    assert.ok(tokenOnlyCockpit.includes('本次会话用量'))
    assert.ok(!tokenOnlyCockpit.includes('¥'), 'must never fabricate currency symbols when no cost data exists')
    assert.ok(tokenOnlyCockpit.includes('data-telemetry-billing="1"'))

    for (const totals of [{}, { costCny: true, planCostCny: Infinity }, { costCny: -1 }]) {
      tokenOnlyView.chiefMeta.liveTelemetry.cache = { state: 'warm' }
      tokenOnlyView.chiefMeta.liveTelemetry.totals = totals
      const empty = renderTree(TelemetryCockpit({ view: tokenOnlyView, variant: 'simple', open: true }))
      assert.match(empty, /暂无用量/)
      assert.doesNotMatch(empty, />0ms<|undefined|NaN/)
      assert.doesNotMatch(empty + renderTree(C4TelemetryPill({ view: tokenOnlyView })), /¥|data-telemetry-billing/)
    }
    tokenOnlyView.chiefMeta.liveTelemetry.totals = { planCostCny: 0.00004 }
    const plan = renderTree(TelemetryCockpit({ view: tokenOnlyView, variant: 'simple', open: true }))
    assert.match(plan, /Plan 等值 ¥0.00004/)
    assert.doesNotMatch(plan, /API ¥/)
    // Style hygiene guard for simple telemetry sheet
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(C4_STYLE_TELEMETRY), 'telemetry.js must contain zero hex colors')
    assert.ok(!/\brgba?\s*\(/i.test(C4_STYLE_TELEMETRY), 'telemetry.js must contain zero rgb/rgba calls')
    assert.ok(!C4_STYLE_TELEMETRY.includes('!important'), 'telemetry.js must contain zero !important')
    assert.ok(!/backdrop-filter|\bblur\s*\(/i.test(C4_STYLE_TELEMETRY), 'telemetry.js must contain zero blur/backdrop-filter')
    assert.ok(!/requestAnimationFrame/.test(C4_STYLE_TELEMETRY), 'telemetry.js must contain zero rAF')
    const fontSizes = [...C4_STYLE_TELEMETRY.matchAll(/font-size\s*:\s*([\d.]+)px/g)].map(m => Number(m[1]))
    assert.ok(fontSizes.length > 0 && fontSizes.every(sz => sz >= 11), `all telemetry font-size must be >= 11px, got: ${fontSizes.join(',')}`)
  } finally {
    React.useState = prevState
    React.useEffect = prevEffect
    React.useRef = prevRef
    React.useMemo = prevMemo
    React.useLayoutEffect = prevLayout
  }
})

test('archive dedup respects both sides, exact-title fallback and 15 minute boundary', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-archive-boundary-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const clock = Date.now()
  const now = t.mock.method(Date, 'now', () => clock)
  const auto = { by: 'chief', organizedBy: 'chief', title: '【压缩前抢救】工程测试同名工作记录', body: '完整正文和重要末尾' }
  let i = 0
  const pair = (first, second, minutes = 0, vaultScope = 'session') => {
    const session = 'case-' + (++i)
    const opt = { customSharedBoardFile: path.join(dir, session, 'board.json'), rootSessionId: session, vaultScope }
    const save = data => {
      const r = mutateArchive({ op: 'save', session, ...auto, ...data }, opt)
      assert.equal(r.ok, true, r.error)
      return r
    }
    now.mock.mockImplementation(() => clock)
    const a = save(first)
    now.mock.mockImplementation(() => clock + minutes * 60000)
    const b = save(second)
    return { merged: a.item.id === b.item.id, b }
  }
  for (const excluded of [{ by: 'user' }, { by: 'agent' }, { dossierKind: 'wiki' }, { slot: 'project.topic' }, { title: '归档系统设计普通笔记' }]) {
    assert.equal(pair(excluded, {}).merged, false, JSON.stringify(excluded))
    assert.equal(pair({}, excluded).merged, false, JSON.stringify(excluded))
  }
  assert.equal(pair({}, {}, 16).merged, false)
  assert.equal(pair({}, {}, -1).merged, false)
  assert.equal(pair({}, {}, 0, 'global').merged, false)
  const hit = pair({ by: undefined }, { body: '短些的更新正文' }, 15)
  assert.equal(hit.b.deduplicated, true)
  assert.match(hit.b.item.body, /重要末尾/)
  assert.match(hit.b.item.body, /短些的更新正文/)
  assert.equal(pair({}, { upsertByTitle: false }).merged, false)
  assert.equal(pair({ body: '甲'.repeat(20000) }, { body: '乙'.repeat(12000) }).merged, false)
  const generic = { title: '【压缩前抢救】本轮工作现场细节 (08:35)' }
  assert.equal(pair(generic, { ...generic, body: '另一个任务' }).merged, false)
  const opt = { customSharedBoardFile: path.join(dir, 'editor', 'board.json'), rootSessionId: 'editor', vaultScope: 'session' }
  const draft = mutateArchive({ op: 'save', ...auto }, opt)
  const manual = mutateArchive({ op: 'save', archiveId: draft.item.id, body: '手工校正的结论' }, opt)
  assert.equal(manual.item.by, 'user')
  const fresh = mutateArchive({ op: 'save', ...auto }, opt)
  assert.notEqual(fresh.item.id, manual.item.id)
})

test('live and historical totals reject untyped currency and avoid rounding or counting a turn twice', () => {
  const tel = createTurnTelemetry()
  const sid = 'billing-test'
  const emit = (type, usage, at) => tel.observeSessionEvent(sid, sid, { type, data: { usage } }, at)
  emit('turn/start', null, 5000)
  emit('assistant/message', { inputTokens: 100, costCny: 1 }, 5100)
  emit('tool/result', null, 5200)
  const history = [{ cost: 4, currency: 'USD' }, { costCny: true }, { cost: 3 },
    ...Array.from({ length: 10 }, () => ({ totalTokens: 567, costCny: 0.00004, planCostCny: 0.00004 }))]
  tel.hydrateFromSessionEvents(sid, history.map((usage, i) => ({ type: 'assistant/message', at: 1000 + i, usage })))
  emit('assistant/message', { inputTokens: 200, costCny: 2 }, 5300)
  emit('turn/end', { inputTokens: 300, costCny: 3 }, 5400)
  const { totals } = tel.getSnapshot(sid, { now: 6000 })
  assert.equal(totals.totalTokens, 5970)
  assert.equal(totals.inputTokens, 300)
  assert.ok(Math.abs(totals.costCny - 3.0004) < 1e-10)
  assert.ok(Math.abs(totals.planCostCny - 0.0004) < 1e-10)
})

test('legacy removal only deletes matching file references after explicit unsupported action', async t => {
  const before = { ...store }
  t.after(() => Object.assign(store, before))
  Object.assign(store, { sessionId: 'legacy', sessionEpoch: 1, chiefMeta: { sessionEnabled: true }, uiExperienceMode: 'simple' })
  const file = { id: 'file', bookKind: 'file', fileRef: { relPath: 'out/demo.html' }, revision: 2, head: 1 }
  const calls = []
  let status = 403
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    const { library } = JSON.parse(init.body)
    calls.push(library)
    if (library.action === 'uncurate_file') return Response.json({ ok: false, error: '不支持的作品操作' }, { status })
    if (library.action === 'list') return Response.json({ ok: true, books: [file, { ...file, id: 'doc', bookKind: 'doc' }, { ...file, id: 'other', fileRef: { relPath: 'out/other.html' } }] })
    return Response.json({ ok: true })
  })
  const remove = () => accessResults('uncurate_file', null, undefined, undefined, { relPath: './out/demo.html' })
  assert.equal(await remove(), false)
  assert.equal(calls.length, 1)
  status = 400
  assert.equal(await remove(), true, store.notice)
  assert.deepEqual(calls.map(x => x.action), ['uncurate_file', 'uncurate_file', 'list', 'delete'])
  assert.deepEqual(calls.at(-1), { action: 'delete', id: 'file', revision: 2, version: 1 })
  assert.deepEqual(store.chiefMeta.librarySummary.curatedFilePaths, ['out/other.html'])
})

test('Lead preview distinguishes a previous answer from a reply to the current request', async () => {
  const { collectLiveConversationsDigest } = await import('../src/server/core/turn-digest.js')
  const messages = [{ role: 'assistant', content: '上一轮回复' }, { role: 'user', content: '新问题' }]
  const runtime = { get: () => ({ get: () => ({ session: { deriveMessages: () => messages } }) }) }
  const read = () => collectLiveConversationsDigest({ runtime }, 'lead', { targets: [] }).entries[0]
  assert.equal(read().repliedToLastUser, false)
  messages.push({ role: 'assistant', content: '本轮回复' })
  assert.equal(read().repliedToLastUser, true)
  messages.push({ role: 'user', content: '再问一次' })
  assert.equal(read().repliedToLastUser, false)
})

test('Topic Wiki skips retired sources, respects explicit updates and ranks before top-K selection', async () => {
  const { findPendingWikiClusterInfo } = await import('../src/server/core/chief-archives-dream.js')
  const { scoreAndRankArchiveItems } = await import('../src/server/memory/dossier-ranking.js')
  const now = Date.now()
  const notes = Array.from({length: 4}, (_, i) => ({
    id: 'n' + i, title: 'build deploy checklist', folder: 'incidents', dossierKind: 'note', updatedAt: now,
  }))
  const archived = { ...notes[3], status: 'archived' }
  const retired = { ...notes[3], supersededBy: 'n0' }
  for (const stale of [archived, retired]) {
    assert.equal(findPendingWikiClusterInfo({ items: [...notes.slice(0, 3), stale] }).clusters.length, 0)
  }
  const wiki = { ...notes[0], id: 'w', dossierKind: 'wiki', updatedAt: now - 100, compiledFrom: notes.map(n => n.id) }
  const pending = findPendingWikiClusterInfo({ items: [...notes, { ...wiki, status: 'archived' }] })
  assert.equal(pending.activeWikiCount, 0)
  assert.equal(pending.clusters[0].existingWiki, null)
  assert.equal(findPendingWikiClusterInfo({ items: [...notes, wiki] }).clusters[0].existingWiki.id, 'w')
  assert.equal(findPendingWikiClusterInfo({ items: [...notes, { ...wiki, updatedAt: now }] }).clusters.length, 0)
  const items = [notes[0], wiki]
  for (const enableMmr of [true, false]) {
    const top = (q, pool = items) => scoreAndRankArchiveItems({ items: pool }, q, { limit: 1, enableMmr }).hits[0]?.id
    assert.equal(top('build deploy checklist'), 'w')
    assert.equal(top('build'), 'n0')
    assert.equal(top('totally irrelevant penguin'), undefined)
    assert.equal(top('build deploy checklist', [notes[0], { ...wiki, status: 'archived' }]), 'n0')
  }
})

test('ResultShelf English UI has zero Chinese leaks, renderPhase typo fixed, and empty price band avoids off-peak label', async () => {
  const { ResultShelf } = await import('../src/client/simple/result-library.js')
  const prev = [React.useState, React.useEffect, React.useLayoutEffect, React.useRef, React.useMemo, React.useCallback]
  React.useState = init => [typeof init === 'function' ? init() : init, () => {}]
  React.useEffect = () => {}
  React.useLayoutEffect = () => {}
  React.useRef = init => ({ current: init })
  React.useMemo = fn => fn()
  React.useCallback = fn => fn
  try {
    setRuntimeUiLang('en')
    const shelfEnHtml = renderTree(ResultShelf({
      shelf: {
        sid: 's-en',
        books: [
          { id: 'b1', title: 'Demo Page', bookKind: 'file', head: 1, fileRef: { relPath: 'demo.html', name: 'demo.html', kind: 'web', size: 1024 }, history: [{ version: 1, at: Date.now() }] },
          { id: 'b2', title: 'Spec Sheet', head: 2, history: [{ version: 1, at: Date.now() }, { version: 2, at: Date.now() }] },
        ],
      },
      deliveredFiles: [{ relPath: 'other.html', name: 'other.html', kind: 'web', size: 512 }],
      v3Theme: 'class',
    }))
    assert.ok(!/[\u4e00-\u9fa5]/.test(shelfEnHtml), 'English ResultShelf must not leak Chinese text')

    setRuntimeUiLang('zh')
    const phaseHtml = renderTree(C4StageInspector({
      view: { sessionId: 's-phase', chiefMeta: { sessionEnabled: true }, secView: {} },
      board: { tasks: [{ id: 'p1', title: '核查', status: 'doing' }] },
      team: null,
      deliveredFiles: [],
      inspector: { kind: 'phase', id: 'p1', phaseKey: 'work', title: '核查' },
      onSelectInspect: () => {},
      onClose: () => {},
    }))
    assert.ok(!phaseHtml.includes('查看查看主对话'))
    assert.ok(phaseHtml.includes('查看主对话'))

    const unknownBandHtml = renderTree(TelemetryCockpit({
      view: {
        sessionId: 's-band',
        chiefMeta: {
          followModelRef: 'deepseek-official/deepseek-flash',
          liveTelemetry: {
            context: { contextWindow: 128000, usedTokens: 20000 },
            totals: { inputTokens: 10000, outputTokens: 2000, cacheReadTokens: 0, totalTokens: 12000 },
            pricing: { ref: 'deepseek-official/deepseek-flash', official: true, auto: true, stale: false, syncedAt: Date.now(), current: { source: 'official', band: '', rates: [1, 0.02, 4] } },
          },
        },
      },
      variant: 'simple',
      open: true,
    }))
    assert.ok(!unknownBandHtml.includes('官方 · 空闲'))
    assert.ok(unknownBandHtml.includes('官方参考价'))
    assert.ok(C4_STYLE_TELEMETRY.includes('.c4-tel-close') && /c4-tel-btn\s*\{[^}]*cursor:\s*pointer/.test(C4_STYLE_TELEMETRY))
  } finally {
    ;[React.useState, React.useEffect, React.useLayoutEffect, React.useRef, React.useMemo, React.useCallback] = prev
    setRuntimeUiLang('zh')
  }
})

test('v4.1.0 UI polish: librarySummary resets on session switch and syncs from applySecView', () => {
  const apiSrc = fs.readFileSync(path.join(PKG, 'src/client/api.js'), 'utf8')
  const resetStart = apiSrc.indexOf('function buildResetChiefMeta(')
  const resetEnd = apiSrc.indexOf('function clearSessionSideEffects(', resetStart)
  assert.ok(resetStart > 0 && resetEnd > resetStart)
  assert.ok(apiSrc.slice(resetStart, resetEnd).includes('librarySummary: null'), 'buildResetChiefMeta must clear librarySummary to prevent cross-session ghost badge')

  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  const applyStart = transportSrc.indexOf('export function applySecView(')
  const applyEnd = transportSrc.indexOf('export function callChiefAction(', applyStart)
  assert.ok(applyStart > 0 && applyEnd > applyStart)
  assert.ok(transportSrc.slice(applyStart, applyEnd).includes('viewData.librarySummary'), 'applySecView must sync viewData.librarySummary into chiefMeta')
})

test('v4.1.0 live test fixes: dir-expanded stale artifacts filtered, truncated spaced paths redacted cleanly, reconnect modal copy plain', async (t) => {
  const { sanitizeConciseBriefText } = await import('../src/server/core/chief-view.js')
  const { collectDeliveredWorkspaceFiles } = await import('../src/server/core/delivered-files.js')

  // 1) Truncated Windows paths containing spaces must NOT leave trailing `Wor..`
  assert.equal(sanitizeConciseBriefText('保存到 D:\\Agents Wor..'), '保存到 本地相关目录')
  assert.equal(sanitizeConciseBriefText('处理 D:\\Agents WorkSpace\\DSH-Data… 完毕'), '处理 本地相关目录 完毕')

  // 2) Stale files pulled via fuzzy directory scan must be excluded from a newer session,
  //    while explicitly named files remain included.
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-deliv-floor-'))
  t.after(() => fs.rmSync(ws, { recursive: true, force: true }))
  const dir = path.join(ws, '02-Artifacts', 'repro-old')
  fs.mkdirSync(dir, { recursive: true })
  const oldImg = path.join(dir, 'old-shot.png')
  const explicitDoc = path.join(dir, 'explicit-report.md')
  const freshHtml = path.join(ws, '02-Artifacts', 'focus.html')
  fs.writeFileSync(oldImg, 'old')
  fs.writeFileSync(explicitDoc, '# report')
  fs.writeFileSync(freshHtml, '<h1>ok</h1>')
  const now = Date.now()
  const oldTime = new Date(now - 30 * 24 * 3600_000)
  fs.utimesSync(oldImg, oldTime, oldTime)
  fs.utimesSync(explicitDoc, oldTime, oldTime)
  const freshTime = new Date(now - 60_000)
  fs.utimesSync(freshHtml, freshTime, freshTime)

  const items = collectDeliveredWorkspaceFiles(
    { receipts: null },
    'sess-floor',
    ws,
    { tasks: [{ id: 't1', at: now - 10 * 60_000, note: '旧目录 02-Artifacts/repro-old，保留 02-Artifacts/repro-old/explicit-report.md' }], notes: [], memory: [] },
    [{ role: 'user', at: now - 10 * 60_000, text: '生成 02-Artifacts/focus.html' }],
    [],
  )
  const rels = items.map(x => x.relPath)
  assert.ok(rels.includes('02-Artifacts/focus.html'), 'fresh file must be included')
  assert.ok(rels.includes('02-Artifacts/repro-old/explicit-report.md'), 'explicitly named older file must remain included')
  assert.equal(rels.includes('02-Artifacts/repro-old/old-shot.png'), false, 'stale file from fuzzy dir scan must be filtered out')

  // 3) Reconnect modal copy must stay plain-language without raw protocol envelope tag
  const hookSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks-engines.js'), 'utf8')
  assert.equal(hookSrc.includes('[EXECUTION_REQUEST] 信封'), false, 'reconnect modal must not leak raw protocol envelope tag')
  assert.ok(hookSrc.includes('参谋长会唤醒主对话接着完成未收尾的任务'))
})
