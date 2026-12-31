import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expandLightThemeSelectors } from '../src/client/styles/theme.js'
import { CSS_BASE } from '../src/client/styles/base.js'
import { CSS_CHIEF } from '../src/client/styles/chief.js'
import { CSS_MODALS } from '../src/client/styles/modals.js'
import { CSS_CUI_V3 } from '../src/client/v3/styles.js'
import { CSS_CUI_PAGES } from '../src/client/v3/pages-styles.js'
import { simpleStyle } from '../src/client/simple/style.js'
import { C4TelemetryPill } from '../src/client/simple/telemetry-pill.js'
import { TelemetryCockpit } from '../src/client/components/TelemetryCockpit.js'
import { SimpleHeader, SimpleConversation } from '../src/client/simple/home.js'
import { C4CollabDrawer } from '../src/client/simple/collab-controls.js'
import { AwayPresetConfirmModal } from '../src/client/components/modals/intervention.js'
import { CuiExpertPulseHero } from '../src/client/tabs/chief/expert-visuals.js'
import { deriveSimpleConsoleState } from '../src/client/simple/console-state.js'
import { setRuntimeUiLang } from '../src/client/i18n.js'
import { React } from '../src/client/react-runtime.js'

setRuntimeUiLang('zh')
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean)

function findBrowser() {
  return BROWSER_CANDIDATES.find(p => fs.existsSync(p)) || ''
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const SVG_ATTR_MAP = {
  viewBox: 'viewBox',
  strokeDasharray: 'stroke-dasharray',
  strokeDashoffset: 'stroke-dashoffset',
  strokeWidth: 'stroke-width',
  textAnchor: 'text-anchor',
  fillRule: 'fill-rule',
  clipRule: 'clip-rule',
  preserveAspectRatio: 'preserveAspectRatio',
  strokeLinecap: 'stroke-linecap',
  strokeLinejoin: 'stroke-linejoin',
  fontSize: 'font-size',
  fontWeight: 'font-weight',
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function styleObjToCss(obj) {
  if (!obj || typeof obj !== 'object') return ''
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => {
      const prop = k.startsWith('--') ? k : k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())
      const needsPx = typeof v === 'number' && v !== 0 && !/^(?:opacity|z-index|flex|flex-grow|flex-shrink|font-weight|line-height|order|grid-row|grid-column)$/.test(prop)
      return `${prop}:${needsPx ? v + 'px' : v}`
    })
    .join(';')
}

function renderToHtml(node, inSvg = false) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return escapeHtml(node)
  if (Array.isArray(node)) return node.map(n => renderToHtml(n, inSvg)).join('')
  if (typeof node !== 'object') return ''
  if (node.type === React.Fragment) return renderToHtml(node.props?.children, inSvg)
  if (typeof node.type === 'function') {
    return renderToHtml(node.type(node.props || {}), inSvg)
  }
  const tag = String(node.type || '')
  if (!tag) return ''
  const nextSvg = inSvg || tag === 'svg'
  const props = node.props || {}
  const attrs = []
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || k === 'key' || k === 'ref' || v == null || v === false || typeof v === 'function') continue
    if (k.startsWith('on')) continue
    if (k === 'className') attrs.push(`class="${escapeHtml(v)}"`)
    else if (k === 'style') {
      const css = styleObjToCss(v)
      if (css) attrs.push(`style="${escapeHtml(css)}"`)
    } else if (k === 'dangerouslySetInnerHTML') {
      continue
    } else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'open') {
      if (v) attrs.push(k)
    } else {
      const attrName = SVG_ATTR_MAP[k] || (nextSvg ? k : k.toLowerCase())
      attrs.push(`${attrName}="${escapeHtml(v === true ? 'true' : v)}"`)
    }
  }
  const open = `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>`
  if (VOID_TAGS.has(tag)) return open
  const inner = props.dangerouslySetInnerHTML?.__html ?? renderToHtml(props.children, nextSvg)
  return `${open}${inner}</${tag}>`
}

const FULL_CSS = [
  '@layer dsh-base, dsh-v3;',
  '@layer dsh-base {\n' + expandLightThemeSelectors([CSS_BASE, CSS_MODALS, CSS_CHIEF].join('\n')) + '\n}',
  '@layer dsh-v3 {\n' + expandLightThemeSelectors(CSS_CUI_V3 + '\n' + CSS_CUI_PAGES) + '\n}',
  simpleStyle,
  'html,body{margin:0;padding:0;height:100%;overflow:hidden;}',
  '.dnb-panel.cui-v3-host{height:100vh;width:100vw;display:flex;flex-direction:column;}',
].join('\n')

function buildHtmlDoc({ theme, isPage, view, board, deliveredFiles, drawerOpen = false, focusSection = '', modal = null }) {
  const header = SimpleHeader({
    view,
    board,
    name: '克劳德',
    version: '4.0.0',
    githubStarNode: { type: 'a', props: { className: 'dnb-star-btn cui-star-icon-btn', href: '#', children: '★' } },
    isPage,
    onLayout() {},
    onClose() {},
    onExpert() {},
    onOpenCollab() {},
    themes: [],
    onTheme() {},
  })
  const conv = SimpleConversation({
    view,
    board,
    isPage,
    v3Theme: theme,
    onOpenCollab() {},
    composer: { type: 'div', props: { className: 'dnb-sec-bar', children: { type: 'div', props: { className: 'dnb-sec-shell', children: { type: 'textarea', props: { className: 'dnb-sec-input', placeholder: '说说你想完成的事...' } } } } } },
    feed: deliveredFiles ? { type: 'div', props: { className: 'cui-simple-qa-card', children: '测试对话消息' } } : null,
  })
  const drawer = drawerOpen ? C4CollabDrawer({ view, open: true, focusSection, onClose() {} }) : null
  const body = renderToHtml({
    type: 'div',
    props: {
      className: 'dnb-panel cui-v3-host',
      'data-cui-theme': theme,
      children: [
        {
          type: 'div',
          props: {
            className: 'cui-root c4-root',
            'data-cui-theme': theme,
            'data-c4-page': isPage ? '1' : '0',
            children: [header, { type: 'div', props: { className: 'cui-stage', children: conv } }, drawer],
          },
        },
        modal,
      ],
    },
  })
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><style>${FULL_CSS}</style></head><body>${body}</body></html>`
}

async function launchCdpOnce(browserPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-dom-geo-'))
  const proc = spawn(browserPath, [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--remote-debugging-port=0',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    `--user-data-dir=${tmpDir}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] })

  const killAndClean = () => {
    try { proc.kill('SIGKILL') } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }

  let port
  try {
    port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome DevTools startup timeout')), 12000)
      let buf = ''
      proc.stderr.on('data', chunk => {
        buf += chunk.toString()
        const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)
        if (m) {
          clearTimeout(timer)
          resolve(Number(m[1]))
        }
      })
      proc.once('exit', code => {
        clearTimeout(timer)
        reject(new Error(`Browser exited early (${code}): ${buf.slice(0, 400)}`))
      })
    })
  } catch (err) {
    killAndClean()
    throw err
  }

  let targets
  let ws
  try {
    targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
    const pageTarget = targets.find(t => t.type === 'page')
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error('No page target found in headless browser')

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true })
      ws.addEventListener('error', reject, { once: true })
    })
  } catch (err) {
    try { ws?.close() } catch {}
    killAndClean()
    throw err
  }
  let seq = 0
  const pending = new Map()
  const eventWaiters = new Map()
  const clearAllPending = (err) => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer)
      reject(err)
    }
    pending.clear()
    for (const waiters of eventWaiters.values()) {
      for (const w of waiters) w(null)
    }
    eventWaiters.clear()
  }
  ws.addEventListener('close', () => clearAllPending(new Error('CDP WebSocket closed')))
  ws.addEventListener('error', () => clearAllPending(new Error('CDP WebSocket error')))
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(String(ev.data))
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject, timer } = pending.get(msg.id)
      clearTimeout(timer)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)))
      else resolve(msg.result)
    } else if (msg.method && eventWaiters.has(msg.method)) {
      const waiters = eventWaiters.get(msg.method)
      eventWaiters.delete(msg.method)
      for (const fn of waiters) fn(msg.params)
    }
  })
  const send = (method, params = {}, timeoutMs = 15000) => new Promise((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error(`CDP timeout: ${method}`))
    }, timeoutMs)
    pending.set(id, { resolve, reject, timer })
    try {
      ws.send(JSON.stringify({ id, method, params }))
    } catch (err) {
      clearTimeout(timer)
      pending.delete(id)
      reject(err)
    }
  })
  const waitForEvent = (method, timeoutMs = 10000) => new Promise((resolve) => {
    const fn = (params) => {
      clearTimeout(timer)
      resolve(params)
    }
    const timer = setTimeout(() => {
      const list = eventWaiters.get(method)
      if (list) {
        const next = list.filter(item => item !== fn)
        if (next.length) eventWaiters.set(method, next)
        else eventWaiters.delete(method)
      }
      resolve(null)
    }, timeoutMs)
    const list = eventWaiters.get(method) || []
    list.push(fn)
    eventWaiters.set(method, list)
  })
  const navigateAndWait = async (url) => {
    const loaded = waitForEvent('Page.loadEventFired', 10000)
    await send('Page.navigate', { url })
    await loaded
    await send('Runtime.evaluate', {
      awaitPromise: true,
      expression: 'new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); })',
    }, 5000)
  }
  const close = async () => {
    clearAllPending(new Error('CDP closing'))
    try { ws.close() } catch {}
    if (proc.exitCode === null) {
      const exited = new Promise(resolve => proc.once('exit', resolve))
      try { proc.kill('SIGTERM') } catch {}
      const timer = setTimeout(() => {
        if (proc.exitCode === null) {
          try { proc.kill('SIGKILL') } catch {}
        }
        try { proc.unref?.() } catch {}
      }, 300)
      await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 350))])
      clearTimeout(timer)
    }
    try { proc.unref?.() } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }
  return { send, navigateAndWait, close }
}

async function launchCdp(browserPath) {
  let lastErr = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await launchCdpOnce(browserPath)
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr
}

test('Poteto Blink DOM Geometry Gate: 5 themes, 358px narrow & 1680px Full-Page zero overflow/wrapping/clipping', async (t) => {
  const browser = findBrowser()
  if (!browser) {
    t.skip('No local Chromium/Edge executable available')
    return
  }

  const now = Date.now()
  const longTasks = [
    { id: 't1', status: 'done', title: '编写内联 CSS/SVG 四色风车动画页面', createdAt: now - 300_000, updatedAt: now - 260_000 },
    { id: 't2', status: 'done', title: '浏览器实测旋转与响应式布局', createdAt: now - 260_000, updatedAt: now - 220_000 },
    { id: 't3', status: 'done', title: '回读落盘并清理临时测试文件', createdAt: now - 220_000, updatedAt: now - 180_000 },
    { id: 't4', status: 'done', title: '制作并实测 _chief_away_qa.html 蓝色菱形', createdAt: now - 180_000, updatedAt: now - 20_000 },
  ]
  const delivered = [{ relPath: '_chief_away_qa.html', name: '_chief_away_qa.html', kind: 'web', size: 5676, mtimeMs: now }]
  const activeView = {
    sessionId: 'sess-geo',
    chiefMeta: {
      sessionEnabled: true,
      permissionMode: 'strategist',
      runMode: 'patrol',
      advisorEnabled: true,
      advisorDisabled: false,
      tacticalModes: { advisorReviewEnabled: true },
      liveToolActivity: { running: false },
    },
    secView: {
      chat: [{ id: 'u1', role: 'user', text: '测试', at: now - 300_000 }],
      deliveredFiles: delivered,
      bubble: { enrolledHarnesses: [], availableHarnesses: [] },
      otherSessions: [],
      cluster: [],
    },
  }
  const welcomeView = {
    ...activeView,
    secView: { chat: [], deliveredFiles: [], bubble: { enrolledHarnesses: [], availableHarnesses: [] }, otherSessions: [], cluster: [] },
  }
  const awayView = {
    ...activeView,
    chiefMeta: { ...activeView.chiefMeta, permissionMode: 'chief', runMode: 'managed', tacticalModes: { intervention: true } },
  }

  let currentHtml = ''
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(currentHtml)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/`

  const cdp = await launchCdp(browser)
  try {
    await cdp.send('Page.enable')
    const evalDoc = async (html, width, height, expandProcess = false) => {
      currentHtml = html
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await cdp.navigateAndWait(url)
      if (expandProcess) {
        const initial = await cdp.send('Runtime.evaluate', {
          expression: "document.querySelector('.c4-process > summary').focus(); document.querySelector('.c4-process').open",
          returnByValue: true,
        })
        assert.equal(initial.result.value, false, 'completed steps start collapsed')
        for (const type of ['keyDown', 'keyUp']) {
          await cdp.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
        }
        const opened = await cdp.send('Runtime.evaluate', { expression: "document.querySelector('.c4-process').open", returnByValue: true })
        assert.equal(opened.result.value, true, 'Space expands the process details')
      }
      const res = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const rect = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: r.width, h: r.height, sw: el.scrollWidth, cw: el.clientWidth, top: r.top, bottom: r.bottom, font: cs.fontFamily, fill: cs.fill, pe: cs.pointerEvents }; };
          const durLabels = [...document.querySelectorAll('.c4-dur-label')].map(el => ({ text: el.textContent, h: el.getBoundingClientRect().height }));
          return {
            gauges: [...document.querySelectorAll('.tel-test :is(.chief-prices,.chief-price-grid,.chief-price-columns,.chief-price-line,.c4-tel-kpi small,.chief-price-actions,.c4-tel-cost-chip,.c4-tel-controls,.cui-tel-controls,.c4-tel-billing-head,.cui-tel-billing-head,.c4-tel-bar,.c4-tel-billing,.cui-tel-billing,.c4-tel-mix-track,.cui-tel-mix-track,.c4-tel-kpi-v,.cui-tel-kpi-v)')].map(el => [el.className, el.clientWidth, el.scrollWidth, el.getBoundingClientRect().width]),
            root: rect('.c4-root'),
            head: rect('.c4-head'),
            chat: rect('.c4-page-chat'),
            stage: rect('.c4-page-stage'),
            deliver: rect('.c4-deliver-card') || rect('.c4-deliver-empty'),
            ticks: rect('.c4-metrics-ring .cui-dial-ticks'),
            hubOpaque: rect('.c4-topo-hub-opaque'),
            topoNode: rect('.c4-topo-node.is-clickable'),
            stageH2: rect('.c4-stage-head-copy h2'),
            focusedSec: rect('.c4-collab-sec[data-focused="1"]'),
            awayModal: rect('.dnb-modal-card'),
            tiers: [...document.querySelectorAll('.c4-tier-card')].map(el => ({ top: el.getBoundingClientRect().top, w: el.getBoundingClientRect().width })),
            durLabels,
          };
        })()`,
      })
      return res.result.value
    }

    for (const theme of ['class', 'slate', 'linen', 'glass', 'prism']) {
      const working = { ...activeView, chiefMeta: { ...activeView.chiefMeta, liveToolActivity: { running: true, leadRunning: true } } }
      const runningTasks = longTasks.slice(0, 3).map((task, i) => i === 2 ? { ...task, status: 'doing' } : task)
      await evalDoc(buildHtmlDoc({ theme, isPage: true, view: working, board: { tasks: runningTasks }, deliveredFiles: delivered }), 1280, 840)
      const activity = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const process = document.querySelector('.c4-process')
          const grid = process.querySelector('.c4-instruments')
          const ready = process.open && grid.scrollWidth <= grid.clientWidth + 1 &&
            grid.children[0].getBoundingClientRect().right <= grid.children[1].getBoundingClientRect().left
          process.querySelector('summary').click()
          return ready && !process.open && process.querySelector('.c4-process-count').innerText.includes('2/3')
        })()`,
      })
      assert.equal(activity.result.value, true, theme + ' working overview should fit side by side and collapse to a count')
      // 1) 1680x1050 Full-Page active + open drawer focused on advisor
      const fullMetrics = await evalDoc(
        buildHtmlDoc({ theme, isPage: true, view: activeView, board: { tasks: longTasks }, deliveredFiles: delivered, drawerOpen: true, focusSection: 'advisor' }),
        1680,
        1050,
      )
      assert.ok(fullMetrics.root.sw <= fullMetrics.root.cw + 1, `${theme} 1680px .c4-root overflowed: ${fullMetrics.root.sw} > ${fullMetrics.root.cw}`)
      assert.ok(fullMetrics.stage.sw <= fullMetrics.stage.cw + 1, `${theme} 1680px .c4-page-stage overflowed`)
      assert.equal(fullMetrics.durLabels.length, 4, `${theme} must render 4 duration rows`)
      for (const lbl of fullMetrics.durLabels) {
        assert.ok(lbl.h <= 24, `${theme} .c4-dur-label wrapped vertically (h=${lbl.h}): ${lbl.text}`)
      }
      assert.ok(fullMetrics.deliver && fullMetrics.deliver.h >= 80, `${theme} deliverables card missing/squashed`)
      assert.equal(fullMetrics.ticks.fill, 'none', 'dial ticks must not obscure the count')
      assert.ok(fullMetrics.hubOpaque && fullMetrics.hubOpaque.fill !== 'none', `${theme} opaque hub circle missing fill`)
      assert.ok(fullMetrics.topoNode && fullMetrics.topoNode.pe === 'all' && fullMetrics.topoNode.w > 50, `${theme} topology node not clickable`)
      assert.ok(fullMetrics.focusedSec && fullMetrics.focusedSec.h > 40, `${theme} focused drawer section missing`)
      if (theme === 'linen') {
        assert.match(fullMetrics.stageH2.font, /SimSun|NSimSun|STSong/i, `linen theme missing SimSun serif fallback: ${fullMetrics.stageH2.font}`)
      }

      const expanded = await evalDoc(
        buildHtmlDoc({ theme, isPage: true, view: activeView, board: { tasks: longTasks }, deliveredFiles: delivered }),
        1680, 1050, true,
      )
      assert.ok(expanded.topoNode.w > 50 && expanded.stage.sw <= expanded.stage.cw + 1)
      // 2) 358x840 Narrow rightbar active (Away mode)
      const narrowMetrics = await evalDoc(
        buildHtmlDoc({ theme, isPage: false, view: awayView, board: { tasks: [] }, deliveredFiles: delivered }),
        358,
        840,
      )
      assert.ok(narrowMetrics.root.sw <= narrowMetrics.root.cw + 1, `${theme} 358px .c4-root overflowed: ${narrowMetrics.root.sw} > ${narrowMetrics.root.cw}`)
      assert.ok(narrowMetrics.head.sw <= narrowMetrics.head.cw + 1, `${theme} 358px .c4-head overflowed: ${narrowMetrics.head.sw} > ${narrowMetrics.head.cw}`)

      const usage = { inputTokens: 19600000, cacheReadTokens: 129000000, outputTokens: 1200000 }
      for (const width of [358, 820]) {
        const ref = 'deepseek-official/deepseek-flash'
        const sheet = { ref, official: true, auto: true, syncedAt: Date.now(), current: { rates: [1,0.02,4], source: 'official', band: 'idle' } }
        const estimates = [{ ref, ...sheet.current, tokens: [19600000,129000000,1200000], costs: [19.6,2.58,4.8] }]
        const priceView = { ...activeView, chiefMeta: { ...activeView.chiefMeta, followModelRef: ref, liveTelemetry: {
          totals: { ...usage, estimatedCny: 26.98 }, pricing: sheet, estimates, context: { modelRef: ref, contextWindow: 128000, usedTokens: 32500, systemTokens: 4300, toolsTokens: 7800, messageTokens: 20400 },
          avg5: { count: 3, tps: 82, ttftMs: 446 }, latest: { tps: 78, ttftMs: 420 }, cache: { hitRate: 86.8, state: 'warm' }
        } } }
        const samples = [{ ...usage, costCny: 0.0001, planCostCny: 53.698 }, usage, {}].map(totals => {
          const view = { ...activeView, chiefMeta: { ...activeView.chiefMeta, liveTelemetry: { totals, context: { contextWindow: 128000, usedTokens: 93200 } } } }
          return renderToHtml([C4TelemetryPill({ view, isPage: width > 358 }), TelemetryCockpit({ view, variant: 'simple' }), TelemetryCockpit({ view, variant: 'expert' })])
        })
        const priceSample = renderToHtml([C4TelemetryPill({ view: priceView, isPage: width > 358 }),
          ...['simple', 'expert'].map(variant => TelemetryCockpit({ view: priceView, variant }))])
          .replaceAll('<details class="chief-prices"', '<details open class="chief-prices"')
        assert.ok(priceSample.includes('≈¥26.98') && priceSample.includes('预估 ¥26.98') && priceSample.includes('刷新价格'))
        assert.ok(priceSample.includes('DeepSeek Flash') && priceSample.includes('近3轮 446ms'))
        assert.ok(!priceSample.includes('class="chief-price-grid"'), 'single tariff appears only once')
        samples.push(priceSample)
        const doc = '<style>' + FULL_CSS + '</style><div class="dnb-panel cui-v3-host" data-cui-theme="' + theme + '"><div class="cui-root c4-root tel-test" data-cui-theme="' + theme + '" style="display:block;width:' + (width - 44) + 'px;container-type:inline-size">' + samples.join('') + '</div></div>'
        const { gauges } = await evalDoc(doc, width, 840)
        assert.equal(gauges.filter(([name]) => name === 'c4-tel-cost-chip').length, 2)
        assert.equal(gauges.filter(([name]) => name.endsWith('mix-track')).length, 6)
        assert.equal(gauges.filter(([name]) => name === 'c4-tel-bar').length, 4)
        assert.equal(gauges.filter(([name]) => name === 'chief-price-line').length, 6)
        for (const [name, cw, sw, w] of gauges) {
          assert.ok(cw > 0 && sw <= cw + 1 && w <= width - 43, [theme, width, name, cw, sw, w].join(' '))
        }
      }

      // 3) 358x840 Welcome tier cards stack cleanly
      const welcomeNarrow = await evalDoc(
        buildHtmlDoc({ theme, isPage: false, view: welcomeView, board: { tasks: [] }, deliveredFiles: null }),
        358,
        840,
      )
      assert.equal(welcomeNarrow.tiers.length, 2, `${theme} welcome must render 2 tier cards`)
      assert.ok(welcomeNarrow.tiers[1].top > welcomeNarrow.tiers[0].top + 20, `${theme} 358px welcome tier cards must stack vertically`)
    }

    // 4) AwayPresetConfirmModal compact width on 1680px
    const modalMetrics = await evalDoc(
      buildHtmlDoc({
        theme: 'prism',
        isPage: true,
        view: { ...activeView, awayPresetModalOpen: true, awayPresetAgreed: false },
        board: { tasks: [] },
        deliveredFiles: delivered,
        modal: AwayPresetConfirmModal({ view: { ...activeView, awayPresetModalOpen: true, awayPresetAgreed: false } }),
      }),
      1680,
      1050,
    )
    assert.ok(modalMetrics.awayModal && modalMetrics.awayModal.w <= 540, `AwayPresetConfirmModal too wide: ${modalMetrics.awayModal?.w}`)
  } finally {
    await cdp.close()
    server.closeAllConnections?.()
    server.close()
  }
})

test('Expert Mode Blink DOM Geometry Gate: 5 themes, 358px narrow & 1680px Full-Page pulse hero & compact model strip', async (t) => {
  const browser = findBrowser()
  if (!browser) {
    t.skip('No local Chromium/Edge executable available')
    return
  }

  const tasks = [
    { id: 'e1', status: 'done', title: '完成接口核验与数据采样' },
    { id: 'e2', status: 'doing', title: '升级专家模式实时态势视窗' },
    { id: 'e3', status: 'blocked', title: '等待实机多主题截屏确认' },
    { id: 'e4', status: 'todo', title: '同步正式目录并复跑门禁' },
  ]
  const expView = {
    sessionId: 'sess-exp-geo',
    uiExperienceMode: 'expert',
    chiefMeta: {
      sessionEnabled: true,
      permissionMode: 'strategist',
      runMode: 'patrol',
      advisorEnabled: true,
      advisorDisabled: false,
      liveToolActivity: { running: false },
    },
    subagents: [
      { name: 'lead', isLead: true, status: 'running' },
      { name: 'sub-qa', isLead: false, status: 'running' },
    ],
    secView: {
      deliveredFiles: [{ relPath: 'demo.html', name: 'demo.html', size: 2048, kind: 'web' }],
      llmLedger: { totalCalls: 4, totalTokens: 18400, managedRun: { maxCalls: 20 } },
    },
  }

  const buildExpertDoc = theme => {
    const pulse = CuiExpertPulseHero({
      view: expView,
      board: { tasks },
      sec: expView.secView,
      ledger: expView.secView.llmLedger,
      focusTask: tasks[1],
      onOpenModelSlot() {},
    })
    const modelBar = {
      type: 'div',
      props: {
        className: 'cui-home-model-grid',
        'data-cui-home-model-bar': '1',
        'data-compact': '1',
        children: [
          {
            type: 'button',
            props: {
              type: 'button',
              className: 'cui-home-model-tile',
              'data-cui-home-model-slot': 'chief',
              'data-role': 'chief',
              children: [
                { type: 'span', props: { className: 'cui-home-model-role', children: [{ type: 'span', props: { className: 'cui-home-model-dot' } }, '参谋'] } },
                { type: 'span', props: { className: 'cui-home-model-name', children: 'deepseek-v4.1-flash-1214' } },
              ],
            },
          },
          {
            type: 'button',
            props: {
              type: 'button',
              className: 'cui-home-model-tile',
              'data-cui-home-model-slot': 'advisor',
              'data-role': 'advisor',
              children: [
                { type: 'span', props: { className: 'cui-home-model-role', children: [{ type: 'span', props: { className: 'cui-home-model-dot' } }, '复核'] } },
                { type: 'span', props: { className: 'cui-home-model-name', children: 'deepseek-v4.1-flash-1214' } },
                { type: 'span', props: { className: 'cui-home-model-badge', children: '同日常' } },
              ],
            },
          },
        ],
      },
    }
    const body = renderToHtml({
      type: 'div',
      props: {
        className: 'dnb-panel cui-v3-host',
        'data-cui-theme': theme,
        style: { padding: '12px', boxSizing: 'border-box', overflowY: 'auto' },
        children: {
          type: 'div',
          props: {
            className: 'dnb-view cui-page-wrap',
            'data-cui-page': 'chief',
            'data-cui-expert-home': '1',
            'data-cui-theme': theme,
            children: [
              pulse,
              modelBar,
              {
                type: 'div',
                props: {
                  className: 'dnb-acc-card dnb-qa-section',
                  children: {
                    type: 'div',
                    props: {
                      className: 'dnb-qa-turn-box',
                      children: { type: 'div', props: { className: 'dnb-turn-reply-item', children: '已完成专家模式轻量化样式校验。' } },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    })
    return `<!doctype html><html lang="zh"><head><meta charset="utf-8"><style>${FULL_CSS}</style></head><body>${body}</body></html>`
  }

  let currentHtml = ''
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(currentHtml)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/`

  const cdp = await launchCdp(browser)
  try {
    await cdp.send('Page.enable')
    for (const theme of ['class', 'slate', 'linen', 'glass', 'prism']) {
      for (const vp of [{ width: 1680, height: 960, label: '1680px' }, { width: 358, height: 840, label: '358px' }]) {
        currentHtml = buildExpertDoc(theme)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: false })
        await cdp.navigateAndWait(url)
        const res = await cdp.send('Runtime.evaluate', {
          returnByValue: true,
          expression: `(() => {
            const rect = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, sw: el.scrollWidth, cw: el.clientWidth, top: r.top }; };
            const nodes = [...document.querySelectorAll('.cui-exp-topo-node')].map(el => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top }; });
            return {
              home: rect('[data-cui-expert-home="1"]'),
              pulse: rect('[data-cui-expert-pulse="1"]'),
              ring: rect('.cui-exp-ring-svg'),
              modelBar: rect('[data-cui-home-model-bar="1"]'),
              nodes,
            };
          })()`,
        })
        const m = res.result.value
        assert.ok(m.home.sw <= m.home.cw + 1, `${theme} ${vp.label} expert home overflowed: ${m.home.sw} > ${m.home.cw}`)
        assert.ok(m.pulse && m.pulse.sw <= m.pulse.cw + 1, `${theme} ${vp.label} pulse hero overflowed`)
        assert.ok(m.ring && m.ring.w >= 46 && m.ring.h >= 46, `${theme} ${vp.label} SVG progress ring missing/squashed`)
        assert.equal(m.nodes.length, 4, `${theme} ${vp.label} must render 4 topo nodes`)
        assert.ok(m.nodes.every(n => n.w > 50 && n.h >= 28 && n.h <= 56), `${theme} ${vp.label} topo node distorted: ${JSON.stringify(m.nodes)}`)
        assert.ok(m.modelBar && m.modelBar.h <= 52, `${theme} ${vp.label} compact model bar too tall: ${m.modelBar?.h}`)
      }
    }
  } finally {
    await cdp.close()
    server.closeAllConnections?.()
    server.close()
  }
})

test('Full-Page Modal Width Caps (1680px/2560px) & Linen Cross-Column Serif Computed Font', async (t) => {
  const browser = findBrowser()
  if (!browser) {
    t.skip('No local Chromium/Edge executable available')
    return
  }
  const makeDoc = (theme) => `<!doctype html><html lang="zh"><head><meta charset="utf-8"><style>${FULL_CSS}</style></head><body>
    <div class="dnb-panel dnb-main cui-v3-host" data-cui-theme="${theme}" data-cui-claude-font="official" style="position:relative;width:100vw;height:100vh;">
      <div class="cui-root c4-root" data-cui-theme="${theme}" data-c4-page="1" style="height:100%;">
        <header class="c4-head"><div class="c4-head-brand"><span class="c4-head-name">克劳德</span><span class="c4-head-ver">v4.0.0</span></div></header>
        <div class="cui-stage">
          <div class="c4-flow c4-flow-page" data-c4-page="1">
            <div class="c4-page-grid">
              <section class="c4-page-chat">
                <div class="c4-feed">
                  <div class="cui-simple-qa-q">请做一个居中简约时钟</div>
                  <div class="cui-simple-qa-a-body">已确认并交由后台开始执行。</div>
                </div>
                <div class="dnb-sec-bar">
                  <div class="dnb-sec-shell"><textarea class="dnb-sec-input" placeholder="输入需求…"></textarea></div>
                  <div class="dnb-tactical-pop">战术面板</div>
                  <div class="dnb-perm-pop">权限面板</div>
                </div>
              </section>
              <aside class="c4-page-stage">
                <div class="c4-stage-head-copy"><h2>实时进展与交付</h2></div>
              </aside>
            </div>
          </div>
        </div>
      </div>
      <div class="dnb-modal-backdrop"><div class="dnb-modal-card">请确认是否继续</div></div>
    </div>
  </body></html>`

  let currentHtml = ''
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(currentHtml)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/`

  const cdp = await launchCdp(browser)
  try {
    await cdp.send('Page.enable')
    for (const vp of [{ width: 1120, height: 760 }, { width: 1366, height: 768 }, { width: 1680, height: 960 }, { width: 1920, height: 1080 }, { width: 2560, height: 1400 }]) {
      currentHtml = makeDoc('linen')
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: false })
      await cdp.navigateAndWait(url)
      const res = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const w = sel => { const el = document.querySelector(sel); return el ? el.getBoundingClientRect().width : -1; };
          const ff = sel => { const el = document.querySelector(sel); return el ? getComputedStyle(el).fontFamily : ''; };
          const modal = document.querySelector('.dnb-modal-card').getBoundingClientRect();
          const flow = document.querySelector('.c4-flow-page').getBoundingClientRect();
          return {
            modalW: modal.width,
            modalCenterDelta: Math.abs((modal.left + modal.right) / 2 - window.innerWidth / 2),
            tacW: w('.dnb-tactical-pop'),
            permW: w('.dnb-perm-pop'),
            flowW: flow.width,
            flowCenterDelta: Math.abs((flow.left + flow.right) / 2 - window.innerWidth / 2),
            fonts: {
              headName: ff('.c4-head-name'),
              q: ff('.cui-simple-qa-q'),
              a: ff('.cui-simple-qa-a-body'),
              input: ff('.dnb-sec-input'),
              stageH2: ff('.c4-stage-head-copy h2'),
            },
          };
        })()`,
      })
      const m = res.result.value
      assert.ok(m.modalW > 0 && m.modalW <= 560, `${vp.width}px modal too wide: ${m.modalW}`)
      assert.ok(m.modalCenterDelta <= 4, `${vp.width}px modal not centered: delta=${m.modalCenterDelta}`)
      assert.ok(m.tacW > 0 && m.tacW <= 460, `${vp.width}px tactical pop too wide: ${m.tacW}`)
      assert.ok(m.permW > 0 && m.permW <= 500, `${vp.width}px perm pop too wide: ${m.permW}`)
      assert.ok(Math.abs(m.flowW - Math.min(1840, Math.max(1180, vp.width * .92), vp.width)) <= 1, `${vp.width}px unexpected c4-flow-page width: ${m.flowW}`)
      assert.ok(m.flowCenterDelta <= 4, `${vp.width}px c4-flow-page not centered: delta=${m.flowCenterDelta}`)
      for (const [k, fam] of Object.entries(m.fonts)) {
        assert.match(fam, /Georgia|Noto Serif|SimSun|STSong|Songti/i, `${vp.width}px linen ${k} must use serif font, got: ${fam}`)
      }
    }
    // Verify slate stays sans-serif so linen is visibly distinct
    currentHtml = makeDoc('slate')
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1680, height: 960, deviceScaleFactor: 1, mobile: false })
    await cdp.navigateAndWait(url)
    const slateRes = await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `getComputedStyle(document.querySelector('.cui-simple-qa-a-body')).fontFamily`,
    })
    assert.doesNotMatch(slateRes.result.value, /Noto Serif|SimSun|STSong|Georgia/i, `slate body must stay sans, got: ${slateRes.result.value}`)
  } finally {
    await cdp.close()
    server.closeAllConnections?.()
    server.close()
  }
})
