import fs from 'node:fs'
import path from 'node:path'
import { chiefDir } from './state-archive.js'
import { atomicWriteJson } from '../memory/archive-core.js'

const PRICE_URL = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'
const VERIFIED_AT = Date.parse('2026-12-30T07:44:00+08:00')
// Official schedule and holidays are checked against the sources linked in README.
const TTL = 6 * 3600000
const aliases = new Map([
  ['deepseek-official/deepseek-flash', 'deepseek-flash'],
  ['deepseek-official/deepseek-v4-flash', 'deepseek-flash'],
  ['deepseek-official/deepseek-v4-flash-vision-exp', 'deepseek-flash'],
  ['deepseek-official/deepseek-v4-pro', 'deepseek-v4-pro'],
])
// Yuan per million tokens, in cache miss / hit / output order.
const baseline = {
  'deepseek-flash': { idle: [1, 0.02, 4], peak: [2, 0.04, 8] },
  'deepseek-v4-pro': { idle: [4.5, 0.15, 13.5], peak: [9, 0.30, 27] },
}
const holidays = {
  2026: [[101,103],[215,223],[404,406],[501,505],[619,621],[925,927],[1001,1007]],
  2027: [[101,103],[205,213],[403,405],[501,505],[609,609],[915,915],[1001,1007]],
}

export function priceBand(timestamp) {
  const d = new Date(timestamp + 8 * 3600000)
  const hour = d.getUTCHours()
  if (![9,10,11,14,15,16,17].includes(hour) || [0,6].includes(d.getUTCDay())) return 'idle'
  const dates = holidays[d.getUTCFullYear()]
  if (!dates) return ''
  const day = (d.getUTCMonth() + 1) * 100 + d.getUTCDate()
  return dates.some(([start, end]) => day >= start && day <= end) ? 'idle' : 'peak'
}

function validRates(list) {
  return Array.isArray(list) && list.length === 3 && list.every(n => Number.isFinite(n) && n >= 0 && n <= 1000000)
}

export function parseDeepSeekPrices(html) {
  const table = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/i)?.[0] || ''
  const plain = s => s.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '').replace(/<[^>]+>|\s|&nbsp;/g, '')
  const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m =>
    [...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => plain(c[1])))
  const header = rows[0] || []
  if (header[0] !== '模型' || !plain(html).includes('北京时间周一至周五（不含中国法定节假日）9:00-12:00、14:00-18:00为高峰时段')) throw Error('schedule')
  const result = {}
  for (const id of Object.keys(baseline)) {
    const column = header.indexOf(id)
    if (column < 1 || column !== header.lastIndexOf(id)) throw Error('model')
    const read = (label, peak) => {
      const index = rows.findIndex(r => r.includes(label))
      const row = rows[index + Number(peak)]
      const offset = row?.indexOf(peak ? '高峰时段' : '空闲时段') ?? -1
      const value = row?.[offset + column]
      if (index < 0 || offset < 0 || row.length - offset !== header.length || !/^\d+(?:\.\d+)?元$/.test(value)) throw Error('price')
      return Number(value.slice(0, -1))
    }
    const prices = {}
    for (const band of ['idle', 'peak']) {
      const list = ['百万tokens输入（缓存未命中）','百万tokens输入（缓存命中）','百万tokens输出'].map(label => read(label, band === 'peak'))
      if (!validRates(list) || list.some(n => n <= 0)) throw Error('invalid prices')
      prices[band] = list
    }
    result[id] = prices
  }
  return result
}

async function download(fetchImpl) {
  const response = await fetchImpl(PRICE_URL, { signal: AbortSignal.timeout(8000), redirect: 'error', credentials: 'omit' })
  if (!response.ok || !response.body) throw Error('unavailable')
  const chunks = []
  let bytes = 0
  for await (const chunk of response.body) {
    bytes += chunk.byteLength
    if (bytes > 512 * 1024) throw Error('too large')
    chunks.push(chunk)
  }
  return parseDeepSeekPrices(Buffer.concat(chunks).toString('utf8'))
}

export function createPriceBook({ file = path.join(chiefDir(), 'model-prices.json'), clock = Date.now, fetchImpl = globalThis.fetch } = {}) {
  let state = { syncedAt: 0, official: [{ at: VERIFIED_AT, prices: baseline }], custom: [] }
  let failed = false
  let pending = null
  let retryAt = 0
  let readOnly = false
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(saved.custom) || !Array.isArray(saved.official) || !saved.official.length ||
        !saved.official.every(v => Number.isFinite(v.at) && Object.keys(baseline).every(id => validRates(v.prices[id]?.idle) && validRates(v.prices[id]?.peak))) ||
        !saved.custom.every(v => Number.isFinite(v.at) && typeof v.ref === 'string' && (v.rates === null || validRates(v.rates)))) throw Error('cache')
    state = saved
  } catch (err) {
    if (err.code !== 'ENOENT') readOnly = true
  }
  function save(next) {
    if (readOnly) throw Error('cache')
    atomicWriteJson(file, next)
    state = next
  }
  function quote(ref, at) {
    if (!Number.isFinite(at) || at <= 0) return null
    const custom = state.custom.findLast(v => v.ref === ref && v.at <= at)
    if (custom?.rates) return { rates: custom.rates, source: 'custom', at: custom.at }
    if (!custom && state.custom.some(v => v.ref === ref && v.trimmed)) return null
    const id = aliases.get(ref)
    const version = id && state.official.findLast(v => v.at <= at)
    const band = priceBand(at)
    const rates = version?.prices?.[id]?.[band]
    return rates ? { rates, source: 'official', at: version.at, band } : null
  }
  function describe(ref) {
    const now = clock()
    const official = aliases.has(ref)
    const current = quote(ref, now)
    return { ref, current, official, auto: state.auto !== false, revision: state.custom.findLast(v => v.ref === ref)?.at || 0, syncedAt: official ? state.syncedAt : 0, readOnly,
      stale: official && (failed || !state.syncedAt || now - state.syncedAt >= TTL), failed: official && failed }
  }
  function syncIfDue(info) {
    if (info?.official && info.stale && info.current?.source !== 'custom' && info.auto) void refresh()
  }
  function refresh(force = false) {
    if (pending) return pending
    if (readOnly || clock() < retryAt || (!force && state.syncedAt && clock() - state.syncedAt < TTL)) return Promise.resolve(!failed && !readOnly)
    pending = download(fetchImpl).then(prices => {
      const at = clock()
      const official = state.official.slice()
      if (JSON.stringify(official.at(-1).prices) !== JSON.stringify(prices)) official.push({ at, prices })
      save({ ...state, syncedAt: at, official: official.slice(-128) })
      failed = false
      retryAt = at + 30000
      return true
    }).catch(() => {
      failed = true
      retryAt = clock() + 60000
      return false
    }).finally(() => { pending = null })
    return pending
  }
  function setCustom(ref, rates) {
    if (typeof ref !== 'string' || ref.length > 200 || !/^[\w.-]+\/[\w./:+@-]+$/.test(ref) || (rates !== null && !validRates(rates))) throw Error('invalid rates')
    const history = state.custom.filter(v => v.ref === ref)
    if (JSON.stringify(history.at(-1)?.rates ?? null) === JSON.stringify(rates)) return
    if (!history.length && new Set(state.custom.map(v => v.ref)).size >= 128) throw Error('limit')
    const custom = state.custom.filter(v => v.ref !== ref)
    const retained = history.slice(-63)
    if (history.length > retained.length) retained[0] = { ...retained[0], trimmed: true }
    custom.push(...retained, { ref, rates, at: clock() })
    save({ ...state, custom })
  }
  function setAuto(enabled) {
    if (typeof enabled !== 'boolean') throw Error('auto')
    save({ ...state, auto: enabled })
  }
  return { quote, describe, refresh, setCustom, syncIfDue, setAuto }
}

export const priceBook = createPriceBook()
