import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setRuntimeUiLang } from '../src/client/i18n.js'

setRuntimeUiLang('zh')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

test('v4.0.2: computeDeliverMenuPosition handles downward, upward flip, maxHeight clamp, and removes scrollIntoView detachment', async () => {
  const { computeDeliverMenuPosition } = await import('../src/client/simple/deliverables.js')
  const root = { top: 0, left: 0, right: 1200, bottom: 800, width: 1200, height: 800 }
  const down = computeDeliverMenuPosition({ top: 100, bottom: 130, right: 1180 }, root)
  assert.equal(down.top, 136)
  assert.equal(down.bottom, 'auto')
  assert.equal(down.right, 20)
  assert.ok(down.maxHeight >= 300 && down.maxHeight <= 360)

  const up = computeDeliverMenuPosition({ top: 680, bottom: 710, right: 1180 }, root)
  assert.equal(up.top, 'auto')
  assert.equal(up.bottom, 126)
  assert.ok(up.maxHeight >= 300 && up.maxHeight <= 360)

  const tight = computeDeliverMenuPosition({ top: 500, bottom: 530, right: 1180 }, root, { width: 1200, height: 800 }, 320)
  assert.equal(tight.top, 'auto')
  assert.ok(tight.maxHeight <= 360)

  const src = fs.readFileSync(path.join(PKG, 'src/client/simple/deliverables.js'), 'utf8')
  assert.equal(src.includes('scrollIntoView'), false, 'fixed menu must not trigger scrollIntoView')
  assert.ok(src.includes("addEventListener('scroll', onScrollOrResize, true)"), 'must close menu on capture scroll')
  assert.ok(src.includes("addEventListener('resize', onScrollOrResize)"), 'must close menu on resize')
  const stageCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  assert.ok(stageCss.includes('max-height: min(360px, calc(100vh - 32px));'), 'menu max-height must fit 8+ items without clipping Firefox')
})

test('v4.0.2: findRecentMatchingApprove reuses valid approve only when unblocked and not superseded by block', async () => {
  const { findRecentMatchingApprove } = await import('../src/server/core/advisor-consult.js')
  const now = Date.parse('2026-12-24T08:05:00Z')
  const wsOk = {
    advisorHolds: [],
    advisorConsults: [
      { id: 'advc-1', stage: 'before_done', taskId: 'step4', status: 'done', verdict: 'approve', blocked: false, finishedAt: now - 30_000 },
    ],
  }
  assert.equal(findRecentMatchingApprove(wsOk, { stage: 'before_done', taskId: 'step4', now })?.id, 'advc-1')
  assert.equal(findRecentMatchingApprove(wsOk, { stage: 'before_done', taskId: 'step4', now: now + 600_000 }), null, 'expired approve must not be reused')

  const wsHeld = { ...wsOk, advisorHolds: [{ taskId: 'step4', consultId: 'advc-0', reason: 'fix bug' }] }
  assert.equal(findRecentMatchingApprove(wsHeld, { stage: 'before_done', taskId: 'step4', now }), null, 'active hold must prevent approve reuse')

  const wsBlockedLater = {
    advisorHolds: [],
    advisorConsults: [
      { id: 'advc-1', stage: 'before_done', taskId: 'step4', status: 'done', verdict: 'approve', blocked: false, finishedAt: now - 40_000 },
      { id: 'advc-2', stage: 'before_done', taskId: 'step4', status: 'done', verdict: 'block', blocked: true, finishedAt: now - 10_000 },
    ],
  }
  assert.equal(findRecentMatchingApprove(wsBlockedLater, { stage: 'before_done', taskId: 'step4', now }), null, 'newer block must override older approve')

  const src = fs.readFileSync(path.join(PKG, 'src/server/core/advisor-consult.js'), 'utf8')
  assert.ok(src.includes('reusedPriorApprove: true'), 'throttled consult must reuse prior valid approve')
  assert.ok(src.includes('此为频控提示而非验收失败，请勿连续重试'), 'throttle guidance must tell router not to retry loop')
})

test('v4.0.2: rewritePrematurePendingReply neutralizes premature dispatch claims while pending approval', async () => {
  const { rewritePrematurePendingReply } = await import('../src/server/core/command-post-actions.js')
  const raw = '【执行】已整包下达 step5 收尾单，并已标为完成！'
  const out = rewritePrematurePendingReply(raw, { queuedCount: 1, hasDeliveredRelay: false })
  assert.ok(out.includes('人机协作'), 'must warn user approval is pending')
  assert.ok(out.includes('【待确认】'), 'must replace 【执行】 badge')
  assert.equal(out.includes('已整包下达'), false)
  assert.equal(out.includes('已标为完成'), false)
  assert.ok(out.includes('待你确认后将执行：'))
  assert.ok(out.includes('待你确认后标为完成'))

  const delivered = rewritePrematurePendingReply(raw, { queuedCount: 1, hasDeliveredRelay: true })
  assert.equal(delivered, raw, 'already delivered relays must not be rewritten')
})

test('v4.0.2: openDeliverableFile normalizes Windows mixed slashes with win32 backslashes', async () => {
  const { openDeliverableFile } = await import('../src/server/core/delivered-files.js')
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'chief norm dir '))
  try {
    fs.writeFileSync(path.join(base, 'demo.html'), '<h1>ok</h1>', 'utf8')
    const calls = []
    const mockSpawn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts })
      return { on() {}, unref() {} }
    }
    const res = openDeliverableFile(base, 'demo.html', { action: 'reveal', platform: 'win32', spawnFn: mockSpawn })
    assert.equal(res.ok, true)
    assert.equal(calls[0].cmd, 'explorer.exe')
    assert.ok(calls[0].args[0].startsWith('/select,"'))
    assert.ok(calls[0].args[0].endsWith('"'))
    assert.equal(calls[0].args[0].slice(9, -1).includes('/'), false, 'win32 reveal path must not contain forward slashes')
    assert.equal(calls[0].opts.windowsVerbatimArguments, true)
  } finally {
    fs.rmSync(base, { recursive: true, force: true })
  }
})

test('v4.0.2: console-state keeps 4-green delivered on compact approval, avoids elapsed blow-to-zero, and skips expired approvals', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const now = Date.parse('2026-12-24T08:10:00Z')
  const board = {
    tasks: [
      { id: 's1', title: 'step1', status: 'done', startedAt: now - 600_000, completedAt: now - 300_000, updatedAt: now - 300_000 },
      { id: 's2', title: 'step2', status: 'done', startedAt: now - 300_000, completedAt: now - 60_000, updatedAt: now - 60_000 },
    ],
  }
  const viewCompact = {
    sessionId: 's-done',
    secBusy: false,
    chiefMeta: {
      sessionEnabled: true,
      deliveredFiles: [{ relPath: 'out/starport.html', name: 'starport.html', size: 2048 }],
      pendingApprovals: [{ id: 'apr-c', kind: 'compact', status: 'pending', expiresAt: now + 60_000 }],
    },
  }
  const snapCompact = deriveSimpleConsoleState({ view: viewCompact, board, now })
  assert.equal(snapCompact.phase, 'delivered', 'compact suggestion after completion must keep delivered phase')
  assert.deepEqual(snapCompact.stepStates, ['done', 'done', 'done', 'done'])

  const viewExpired = {
    sessionId: 's-exp',
    secBusy: true,
    secBusyStartedAt: 0,
    chiefMeta: {
      sessionEnabled: true,
      deliveredFiles: [{ relPath: 'out/starport.html', name: 'starport.html', size: 2048 }],
      pendingApprovals: [{ id: 'apr-old', kind: 'relay', status: 'pending', expiresAt: now - 1000 }],
    },
  }
  const snapExpired = deriveSimpleConsoleState({ view: viewExpired, board, now })
  assert.equal(snapExpired.waitingUser, false, 'expired pending approval must not force waitingUser')
  assert.equal(snapExpired.timing.elapsedAnchor, now - 600_000, 'busy turn without busyStartedAt must keep baseIdleStart fallback')
})

test('v4.0.2: sanitizeConciseBriefText strips markdown local links, angle paths, and spaces in Windows paths without swallowing prose', async () => {
  const { sanitizeConciseBriefText } = await import('../src/server/core/chief-view.js')
  const mdLink = '单文件：[starport-observatory.html](<D:\\Agents WorkSpace\\DSH-Data\\01-Projects\\StarportObservatory\\starport-observatory.html>)'
  assert.equal(sanitizeConciseBriefText(mdLink), '单文件：starport-observatory.html')

  const truncLink = '单文件：![starport-observatory.html](<D:\\Agents WorkSpace\\DSH-Data\\starport-observatory.htm…'
  assert.equal(sanitizeConciseBriefText(truncLink), '单文件：starport-observatory.html')

  const bare = '产物在 D:\\Agents WorkSpace\\DSH-Data\\a.html 已完成'
  assert.equal(sanitizeConciseBriefText(bare), '产物在 本地相关目录 已完成')

  const dual = '对比 D:\\a.txt 和 D:\\b\\c.js 已完成'
  assert.equal(sanitizeConciseBriefText(dual), '对比 本地相关目录 和 本地相关目录 已完成')

  const keep = sanitizeConciseBriefText('当前处于「L0 · 顾问模式」，见 `server.js` L12-L40')
  assert.ok(keep.includes('L0 · 顾问模式'))
  assert.ok(keep.includes('server.js'))
  assert.equal(keep.includes('L12-L40'), false)
})

test('v4.0.2: home/progress deduplicate repeated headline statusText and skip expired approvals', () => {
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const progressSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/progress.js'), 'utf8')
  assert.ok(homeSrc.includes('hideStatusText: Boolean(isPage && progress'), 'home.js must pass hideStatusText to avoid duplicate headline')
  assert.ok(progressSrc.includes('hideStatusText = false'), 'SimpleProgressBar must support hideStatusText')
  assert.ok(progressSrc.includes('Number(a.expiresAt) < nowMs'), 'aggregateSimpleDecisions must filter expired approvals')
  assert.ok(progressSrc.includes("if (item.kind === 'approval' || item.kind === 'elevation') e.stopPropagation()"), 'approval button must stopPropagation')
})

test('v4.0.2: wave-field enables full-height hover and click effects inside workspace', async () => {
  const { computeWaveVerticalMask } = await import('../src/client/v3/wave-field.js')
  assert.equal(computeWaveVerticalMask(0.1, true, false), 1.0)
  assert.equal(computeWaveVerticalMask(0.1, true, true), 1.0)
  assert.ok(computeWaveVerticalMask(0.1, false, false) >= 0.7, 'active workspace wave must remain clearly visible near top')
  assert.ok(computeWaveVerticalMask(0.25, false, true) >= 0.4, 'rest workspace lattice must remain visible in upper half')
  assert.ok(computeWaveVerticalMask(0.9, false, false) > computeWaveVerticalMask(0.1, false, false), 'bottom should ramp smoothly slightly stronger')

  const waveSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/wave-field.js'), 'utf8')
  assert.equal(waveSrc.includes('pt.y < height * 0.54'), false, 'must not block pointermove/pointerdown in upper 54% of workspace')
  assert.equal(waveSrc.includes('smoothstep(0.45, 0.76'), false, 'must not zero-mask waves in upper 45% of workspace')
})

test('v4.0.2 (round 2): deliver menu avoids row hover transform containing block and ignores unrelated scroll containers', () => {
  const extrasCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8')
  assert.equal(extrasCss.includes(':is(.c4-deliver-row,.c4-entry-row):hover { transform: translateY(-2px); }'), false, 'deliver row must not transform on hover')
  assert.ok(extrasCss.includes('.c4-entry-row:hover { transform: translateY(-2px); }'), 'entry row hover lift should remain')

  const deliverSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/deliverables.js'), 'utf8')
  assert.ok(deliverSrc.includes('export function findFixedContainingRect'), 'must detect real fixed containing block')
  assert.ok(deliverSrc.includes('target.contains(cardRef.current)'), 'must ignore unrelated scroll containers')
  assert.ok(deliverSrc.includes("'data-menu-open': menuOpen ? '1' : '0'"), 'must mark row when menu is open')
})

test('v4.0.2 (round 2): mergeAdvisorImages prioritizes explicit imagePaths and deduplicates by SHA-256', async () => {
  const { mergeAdvisorImages } = await import('../src/server/core/advisor-consult.js')
  const sameHeader = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwAD'
  const explicit1 = { type: 'image', data: sameHeader + 'EXPLICIT_ONE', mediaType: 'image/png' }
  const explicit2 = { type: 'image', data: sameHeader + 'EXPLICIT_TWO', mediaType: 'image/png' }
  const digestDup = { type: 'image', data: sameHeader + 'EXPLICIT_ONE', mediaType: 'image/png' }
  const digest3 = { type: 'image', data: sameHeader + 'DIGEST_THREE', mediaType: 'image/png' }
  const digest4 = { type: 'image', data: sameHeader + 'DIGEST_FOUR', mediaType: 'image/png' }
  const digest5 = { type: 'image', data: sameHeader + 'DIGEST_FIVE', mediaType: 'image/png' }

  const merged = mergeAdvisorImages({
    explicitImages: [explicit1, explicit2],
    digestImages: [digestDup, digest3, digest4, digest5],
    maxImages: 4,
  })
  assert.equal(merged.length, 4)
  assert.equal(merged[0].data, explicit1.data)
  assert.equal(merged[1].data, explicit2.data, 'same 64-char PNG header must not collide')
  assert.equal(merged[2].data, digest3.data, 'duplicate explicit/digest image must be skipped')
  assert.equal(merged[3].data, digest4.data)
})

test('v4.0.2 (round 2): rewritePrematurePendingReply catches 【派发】/已整包发下去 and 【已下单】/马上让执行端开始', async () => {
  const { rewritePrematurePendingReply } = await import('../src/server/core/command-post-actions.js')
  const a = rewritePrematurePendingReply('## 已放行全套实拍\n- 【派发】4 项收口清单已整包发下去', { queuedCount: 1, hasDeliveredRelay: false })
  assert.ok(a.includes('人机协作'))
  assert.ok(a.includes('【待确认】'))
  assert.equal(a.includes('【派发】'), false)
  assert.equal(a.includes('已整包发下去'), false)

  const b = rewritePrematurePendingReply('## 派单情况\n- 【已下单】复测通过，马上让执行端开始归档', { queuedCount: 1, hasDeliveredRelay: false })
  assert.ok(b.includes('人机协作'))
  assert.ok(b.includes('【待确认】'))
  assert.equal(b.includes('【已下单】'), false)
})

test('v4.0.2 (round 2): deliverablesFinal separates WIP drafts from finished deliverables', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const now = Date.parse('2026-12-24T12:00:00Z')
  const view = {
    sessionId: 's-wip',
    secBusy: true,
    chiefMeta: {
      sessionEnabled: true,
      deliveredFiles: [{ relPath: 'orbital-ring-station.html', name: 'orbital-ring-station.html', size: 102400 }],
    },
  }
  const boardOpen = { tasks: [{ id: 's1', title: 'step1', status: 'doing', startedAt: now - 10_000 }] }
  const wip = deriveSimpleConsoleState({ view, board: boardOpen, now })
  assert.equal(wip.hasDelivered, true, 'backward compat field preserved')
  assert.equal(wip.deliverablesFinal, false, 'must not mark files final while tasks remain open')

  const boardDone = { tasks: [{ id: 's1', title: 'step1', status: 'done', startedAt: now - 20_000, completedAt: now - 1000 }] }
  const fin = deriveSimpleConsoleState({ view: { ...view, secBusy: false }, board: boardDone, now })
  assert.equal(fin.deliverablesFinal, true, 'must mark final once done and idle')
})

test('v4.0.2 (round 2): isDuplicateSimpleStatusText deduplicates prefixed/truncated progress lines', async () => {
  const { isDuplicateSimpleStatusText } = await import('../src/client/simple/progress.js')
  assert.equal(
    isDuplicateSimpleStatusText(
      '正在推进：搭建离线单文件骨架：WebGL2 渲染管线、深空银河恒星场、地球地平线…（已完成 0/7）',
      '搭建离线单文件骨架：WebGL2 渲染管线、深空银河恒星场、地球地平线（瑞利大气散射蓝金辉光）',
    ),
    true,
  )
  assert.equal(isDuplicateSimpleStatusText('正在推进：编写制作（已完成 1/5）', '完全不同的阶段标题'), false)
})

test('v4.0.2 (round 2): autonomy pill contrast, safety modal FIFO ordering, and composer send spacing', () => {
  const extrasCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8')
  const stageCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  const baseCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/base.js'), 'utf8')
  const safetySrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/safety.js'), 'utf8')

  assert.ok(extrasCss.includes('aria-checked="false"] { opacity: 0.54; }'), 'unselected mode button must dim')
  assert.ok(stageCss.includes('min-width: 68px;'), 'mode pill must fit switching label')
  assert.ok(baseCss.includes('margin-left: 10px;'), 'send button must keep safe gap from model trigger')
  assert.ok(safetySrc.includes("a.kind === 'compact' ? 1 : 0"), 'maintenance compact approvals must sort after business approvals')
  assert.ok(safetySrc.includes('Number(item.expiresAt) < nowMs'), 'safety modal must filter expired approvals')
})

test('v4.0.2 (round 3): console-state exposes advisorSummary and c4StageFormatFreshness', async () => {
  const { deriveSimpleConsoleState, c4StageFormatFreshness } = await import('../src/client/simple/console-state.js')
  setRuntimeUiLang('zh')
  const now = Date.parse('2026-12-25T00:00:00Z')
  assert.equal(c4StageFormatFreshness(now - 5_000, now), '刚刚更新')
  assert.equal(c4StageFormatFreshness(now - 32_000, now), '32秒前更新')
  assert.equal(c4StageFormatFreshness(now - 180_000, now), '3分钟前更新')
  assert.equal(c4StageFormatFreshness(now - 7200_000, now), '')

  const snap = deriveSimpleConsoleState({
    view: {
      sessionId: 's-adv',
      chiefMeta: {
        sessionEnabled: true,
        advisorConsults: {
          history: [
            { id: 'c1', status: 'done', verdict: 'advise' },
            { id: 'c2', status: 'done', verdict: 'approve' },
          ],
        },
        liveToolActivity: { running: true, updatedAt: now - 12_000, startedAt: now - 40_000 },
      },
    },
    board: { tasks: [{ id: 't1', title: 'step1', status: 'doing' }] },
    now,
  })
  assert.equal(snap.advisorSummary.count, 2)
  assert.equal(snap.advisorSummary.verdict, 'approve')
  assert.equal(snap.advisorSummary.label, '已审 2 次 · 通过')
  assert.equal(snap.lastActivityAt, now - 12_000)
})

test('v4.0.2 (round 3): stage-visuals folds duration breakdown, labels Total vs Turn timers, shows advisor verdict & compact toggle', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-visuals.js'), 'utf8')
  assert.ok(src.includes("className: 'c4-dur-fold'"), 'duration breakdown must be folded in <details>')
  assert.ok(src.includes("bi('总用时', 'Total')"), 'metrics elapsed chip must be labeled 总用时')
  assert.ok(src.includes("bi('本轮 ', 'Turn ')"), 'pulse timer must be labeled 本轮')
  assert.ok(src.includes('snap.advisorSummary?.label'), 'advisor topology node must surface review summary')
  assert.ok(src.includes('c4-topo-strip'), 'topology must support compact pill strip')
  assert.ok(src.includes('dsh_chief_topo_compact'), 'compact preference must persist')
})

test('v4.0.2 (round 3): home shows single CTA pill & freshness, folds request recall, and safety modal trims boilerplate', () => {
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const safetySrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/safety.js'), 'utf8')
  const extrasCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8')

  assert.ok(homeSrc.includes('c4-cta-pill'), 'stage head must render single CTA pill')
  assert.ok(homeSrc.includes('c4-freshness'), 'stage head must render freshness heartbeat')
  assert.ok(homeSrc.includes('c4-recall-fold'), 'request recall must fold inside <details>')
  assert.ok(safetySrc.includes("backdropFilter: 'blur(3px)'"), 'simple approval backdrop must use light blur')
  assert.ok(safetySrc.includes('动作：'), 'simple approval modal must merge operation and target')
  assert.ok(extrasCss.includes('c4-topo-strip'), 'CSS must style compact topology strip')
  assert.ok(extrasCss.includes('c4-dur-fold'), 'CSS must style folded duration breakdown')
})

test('v4.0.2 (round 4): C4LiveTopology uses shape-conforming circular/rounded-rect focus rings and prevents text selection', async () => {
  const { C4LiveTopology } = await import('../src/client/simple/stage-visuals.js')
  const flatten = (node, out = []) => {
    if (node == null || typeof node === 'boolean') return out
    if (Array.isArray(node)) { node.forEach(n => flatten(n, out)); return out }
    if (typeof node === 'object') {
      out.push(node)
      if (node.props?.children != null) flatten(node.props.children, out)
    }
    return out
  }
  const tree = C4LiveTopology({
    view: { sessionId: 's-topo', chiefMeta: { sessionEnabled: true, advisorModelRef: 'adv/test' } },
    board: { tasks: [{ id: 't1', title: 'step1', status: 'doing' }] },
    v3Theme: 'prism',
    onSelectNode() {},
    activeInspect: 'mode',
  })
  const all = flatten(tree)
  const svg = all.find(n => n.type === 'svg' && n.props?.className === 'c4-topo-svg')
  assert.ok(svg, 'must render c4-topo-svg')
  assert.ok(svg.props.viewBox === '0 0 360 158' || svg.props.viewBox === '0 0 360 228', 'viewBox must stay unchanged')

  const hub = all.find(n => n.type === 'g' && String(n.props?.className || '').includes('c4-topo-hub'))
  assert.ok(hub, 'must render hub group')
  assert.equal(typeof hub.props.onMouseDown, 'function', 'hub must bind onMouseDown to prevent multi-click text selection')
  const hubKids = flatten(hub.props.children)
  const hubFocus = hubKids.find(n => n.type === 'circle' && n.props?.className === 'c4-topo-hub-focus')
  assert.ok(hubFocus, 'hub must render circular focus ring')
  assert.equal(hubFocus.props.r, 37.5)
  assert.equal(hubFocus.props['aria-hidden'], 'true')

  const topoNodes = all.filter(n => n.type === 'g' && String(n.props?.className || '').includes('c4-topo-node'))
  assert.ok(topoNodes.length >= 2, 'must render topology nodes')
  for (const node of topoNodes) {
    assert.equal(typeof node.props.onMouseDown, 'function', 'node must bind onMouseDown')
    const kids = flatten(node.props.children)
    const rects = kids.filter(n => n.type === 'rect')
    assert.equal(rects.length, 1, 'node must keep exactly one <rect> so existing selectors stay scoped')
    const focusPath = kids.find(n => n.type === 'path' && n.props?.className === 'c4-topo-node-focus')
    assert.ok(focusPath, 'node must render rounded-rect <path> focus ring')
    assert.ok(String(focusPath.props.d || '').startsWith('M') && String(focusPath.props.d || '').endsWith('Z'))
  }

  const stageCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  assert.ok(stageCss.includes('overflow: visible;'), 'topo svg must allow overflow: visible for focus ring')
  assert.ok(stageCss.includes('user-select: none;'), 'topo svg/nodes must disable text selection')
  assert.ok(stageCss.includes('outline: none;'), 'topo <g> nodes must disable default rectangular focus outline')
  assert.ok(stageCss.includes('.c4-topo-hub-focus'), 'CSS must style circular hub focus ring')
  assert.ok(stageCss.includes('.c4-topo-node-focus'), 'CSS must style rounded-rect node focus ring')
  assert.ok(stageCss.includes('.c4-route-tag.is-clickable:is(:hover, :focus, :focus-visible) .c4-route-pill'), 'CSS must style clickable route tag focus')
})

test('v4.0.2 (round 4): chief-state writes compact JSON, deduplicates resumeTasks on disk with memory hydration, and cold-archives stale workspaces safely', async () => {
  const prevHome = process.env.DSH_HOME
  const prevCap = process.env.DSH_CHIEF_HOT_WORKSPACES_CAP
  const prevAge = process.env.DSH_CHIEF_COLD_ARCHIVE_AGE_MS
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v402-state-'))
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_HOT_WORKSPACES_CAP = '2'
  process.env.DSH_CHIEF_COLD_ARCHIVE_AGE_MS = '1000'
  try {
    const stateMod = await import('../src/server/core/chief-state.js')
    const now = Date.now()
    const oldAt = now - 60_000
    const mkTask = (id, status = 'completed') => ({ id, kind: 'approval_resume', status, originalText: `task-${id}`, createdAt: oldAt, updatedAt: oldAt })

    const rawState = {
      links: { 'sess-linked-old': ['sess-peer-old'] },
      workspaces: {
        global: { chat: [{ id: 'g1', role: 'chief', text: 'global note', at: oldAt }] },
        'sess-pending-old': {
          chat: [{ id: 'p1', role: 'user', text: 'pending apr', at: oldAt }],
          pendingApprovals: [{ id: 'apr-p', kind: 'relay', status: 'pending', operationLabel: 'op', targetLabel: 'tgt', createdAt: oldAt, expiresAt: now + 60_000 }],
        },
        'sess-linked-old': {
          chat: [{ id: 'l1', role: 'chief', text: 'linked old', at: oldAt }],
        },
        'msn_active_old': {
          chat: [{ id: 'm1', role: 'chief', text: 'mission old', at: oldAt }],
        },
        'sess-newly-enabled': {
          config: { sessionEnabled: true },
        },
        'sess-hot-1': {
          chat: [{ id: 'h1', role: 'user', text: 'hot one', at: now - 10 }],
          taskLedger: [mkTask('hot1-t1')],
        },
        'sess-hot-2': {
          chat: [{ id: 'h2', role: 'user', text: 'hot two', at: now - 5 }],
        },
        'sess-stale-1': {
          chat: [{ id: 's1', role: 'chief', text: 'stale one history', at: oldAt - 10_000 }],
          facts: [{ id: 'f1', text: 'remember stale 1', addedAt: oldAt - 10_000 }],
          taskLedger: [mkTask('stale1-t1')],
        },
        'sess-stale-2': {
          chat: [{ id: 's2', role: 'chief', text: 'stale two history', at: oldAt - 20_000 }],
        },
        'sess-stale-3': {
          chat: [{ id: 's3', role: 'chief', text: 'stale three history', at: oldAt - 30_000 }],
        },
      },
    }

    stateMod.saveChiefState(rawState)
    const stateFile = path.join(tmpHome, 'chief', 'chief-state.json')
    const rawDiskText = fs.readFileSync(stateFile, 'utf8')
    assert.equal(rawDiskText.includes('\n  '), false, 'chief-state.json must be compact without pretty-print indentation')

    const parsedDisk = JSON.parse(rawDiskText)
    // Verify resumeTasks dedup on disk for hot workspace
    assert.equal(Object.prototype.hasOwnProperty.call(parsedDisk.workspaces['sess-hot-1'], 'resumeTasks'), false, 'identical resumeTasks must be omitted on disk')
    assert.equal(parsedDisk.workspaces['sess-hot-1'].taskLedger.length, 1, 'taskLedger must stay persisted')

    // Verify protected + newest 2 stay hot, stale 3 archived
    assert.ok(parsedDisk.workspaces.global, 'global must stay hot')
    assert.ok(parsedDisk.workspaces['sess-pending-old'], 'pending approval session must stay hot')
    assert.ok(parsedDisk.workspaces['sess-linked-old'], 'linked session must stay hot')
    assert.ok(parsedDisk.workspaces['msn_active_old'], 'active mission session must stay hot')
    assert.ok(parsedDisk.workspaces['sess-newly-enabled'], 'newly enabled session with zero activity timestamp must stay hot')
    assert.ok(parsedDisk.workspaces['sess-hot-1'], 'newest hot session 1 must stay hot')
    assert.ok(parsedDisk.workspaces['sess-hot-2'], 'newest hot session 2 must stay hot')
    for (const sid of ['sess-stale-1', 'sess-stale-2', 'sess-stale-3']) {
      assert.equal(Boolean(parsedDisk.workspaces[sid]), false, `${sid} must be evicted from hot state`)
      assert.equal(fs.existsSync(path.join(stateMod.stateArchiveDir(), `${sid}.json`)), true, `${sid} archive file must exist`)
    }

    // Verify memory hydration of resumeTasks
    const loaded = stateMod.loadChiefState({ forceDisk: true })
    assert.equal(loaded.workspaces['sess-hot-1'].resumeTasks.length, 1, 'resumeTasks must hydrate in memory on load')
    assert.equal(loaded.workspaces['sess-hot-1'].resumeTasks, loaded.workspaces['sess-hot-1'].taskLedger, 'resumeTasks and taskLedger must share reference in memory')

    // Verify transparent cold-archive readback via hydrateArchivedWorkspace & ensureWorkspace
    const hydrated = stateMod.hydrateArchivedWorkspace(loaded, 'sess-stale-1')
    assert.ok(hydrated, 'hydrateArchivedWorkspace must restore stale session')
    assert.equal(hydrated.chat[0].text, 'stale one history')
    assert.equal(hydrated.facts[0].text, 'remember stale 1')
    assert.equal(hydrated.resumeTasks.length, 1)
    assert.equal(hydrated.resumeTasks, hydrated.taskLedger)

    const loadedAgain = stateMod.loadChiefState({ forceDisk: true })
    const ensured = stateMod.ensureWorkspace(loadedAgain, 'sess-stale-2')
    assert.equal(ensured.chat[0].text, 'stale two history')
    assert.equal(ensured.runtimeGuard.lastActivityAt, 0, 'restored workspace must not invent synthetic lastActivityAt')

    // Verify re-saving restored workspace cleans up stale archive copy
    loadedAgain.workspaces['sess-stale-2'].chat.push({ id: 's2-new', role: 'user', text: 'revived', at: Date.now() })
    stateMod.saveChiefState(loadedAgain)
    const afterReviveDisk = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    assert.ok(afterReviveDisk.workspaces['sess-stale-2'], 'revived newest session must return to hot state')
    assert.equal(fs.existsSync(path.join(stateMod.stateArchiveDir(), 'sess-stale-2.json')), false, 'stale archive copy must be removed once restored into hot state')
  } finally {
    if (prevHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevHome
    if (prevCap === undefined) delete process.env.DSH_CHIEF_HOT_WORKSPACES_CAP
    else process.env.DSH_CHIEF_HOT_WORKSPACES_CAP = prevCap
    if (prevAge === undefined) delete process.env.DSH_CHIEF_COLD_ARCHIVE_AGE_MS
    else process.env.DSH_CHIEF_COLD_ARCHIVE_AGE_MS = prevAge
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})
