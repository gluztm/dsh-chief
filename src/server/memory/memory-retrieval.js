/**
 * memory-retrieval.js
 *
 * Truth vs. rebuildable derived index separation, standalone raw source evidence slices,
 * min-max score-level fusion with cross-channel agreement bonus, minimum score gate,
 * and lightweight MMR diversity reranking (100% pure Node ESM, zero external deps).
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export function tokenizeRetrievalText(text) {
  if (typeof text !== 'string' || !text) return []
  const lower = text.toLowerCase()
  const tokens = []
  const latinMatches = lower.match(/[a-z0-9][a-z0-9._-]*/g)
  if (latinMatches) {
    for (const w of latinMatches) {
      if (w.length <= 64) tokens.push(w)
    }
  }
  const cjkSeqs = lower.match(/[\u4e00-\u9fff]+/g)
  if (cjkSeqs) {
    for (const seqStr of cjkSeqs) {
      if (seqStr.length === 1) {
        tokens.push(seqStr)
        continue
      }
      if (seqStr.length <= 4) tokens.push(seqStr)
      for (let i = 0; i < seqStr.length - 1; i += 1) {
        tokens.push(seqStr.slice(i, i + 2))
      }
    }
  }
  return tokens
}

export function tokenJaccardSimilarity(tokensA, tokensB) {
  const setA = tokensA instanceof Set ? tokensA : new Set(Array.isArray(tokensA) ? tokensA : [])
  const setB = tokensB instanceof Set ? tokensB : new Set(Array.isArray(tokensB) ? tokensB : [])
  if (!setA.size || !setB.size) return 0
  let inter = 0
  for (const t of setA) {
    if (setB.has(t)) inter += 1
  }
  const union = setA.size + setB.size - inter
  return union > 0 ? inter / union : 0
}

function atomicWriteJsonFile(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

/* ------------------------------------------- Raw Source Evidence Isolation */

export function evidenceSourcesDir(baseDir = '') {
  return path.join(baseDir, 'sources')
}

function safeSourceFileName(sourceRef = '') {
  const clean = String(sourceRef || '').trim().replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 72)
  return clean && clean !== '.' && clean !== '..' ? clean : ''
}

export function writeSourceEvidence(baseDir = '', rawText = '', { id = '', label = '', scrubFn = null } = {}) {
  const rawStr = typeof rawText === 'string' ? rawText : String(rawText ?? '')
  const cleaned = typeof scrubFn === 'function' ? scrubFn(rawStr) : rawStr
  const trimmed = String(cleaned || '').replace(/\r\n/g, '\n').trim().slice(0, 48000)
  if (!trimmed) return { ok: false, error: '证据原文不能为空' }
  const refId = safeSourceFileName(id) || `src-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`
  const dir = evidenceSourcesDir(baseDir)
  const file = path.join(dir, `${refId}.json`)
  const payload = {
    version: 1,
    id: refId,
    label: String(label || '').trim().slice(0, 120),
    sha1: crypto.createHash('sha1').update(trimmed).digest('hex'),
    byteLength: Buffer.byteLength(trimmed, 'utf8'),
    content: trimmed,
    createdAt: Date.now(),
  }
  atomicWriteJsonFile(file, payload)
  return { ok: true, sourceRef: refId, file, byteLength: payload.byteLength }
}

export function readSourceEvidence(baseDir = '', sourceRef = '') {
  const ref = safeSourceFileName(sourceRef)
  if (!ref) return { ok: false, error: '无效的证据切片引用 ID' }
  const file = path.join(evidenceSourcesDir(baseDir), `${ref}.json`)
  if (!fs.existsSync(file)) return { ok: false, error: `未找到证据切片：${ref}` }
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!data || typeof data !== 'object' || typeof data.content !== 'string') {
      return { ok: false, error: '证据切片格式损坏' }
    }
    return {
      ok: true,
      id: data.id || ref,
      label: data.label || '',
      content: data.content,
      sha1: data.sha1 || '',
      byteLength: Number(data.byteLength) || Buffer.byteLength(data.content, 'utf8'),
      createdAt: Number(data.createdAt) || 0,
    }
  } catch (err) {
    return { ok: false, error: (err && err.message) || '读取证据切片失败' }
  }
}

/* ------------------------------------------- Rebuildable Derived Index */

export function computeTruthFingerprint(items = []) {
  const h = crypto.createHash('sha1')
  const list = Array.isArray(items) ? items : []
  for (const it of list) {
    if (!it) continue
    h.update(String(it.id || ''))
    h.update('|')
    h.update(String(it.status || 'active'))
    h.update('|')
    h.update(String(it.supersededBy || ''))
    h.update('|')
    h.update(String(it.updatedAt || it.lastActive || it.date || ''))
    h.update('|')
    h.update(String(it.contentHash || it.text || it.title || '').slice(0, 80))
    h.update('\n')
  }
  return h.digest('hex').slice(0, 16)
}

function defaultGetTextFields(it) {
  const pointsText = Array.isArray(it.points)
    ? it.points.map(p => `${p?.title || ''} ${p?.cue || ''} ${p?.detail || ''}`).join(' ')
    : ''
  return {
    title: String(it.title || ''),
    tags: [...(Array.isArray(it.tags) ? it.tags : []), ...(Array.isArray(it.keywords) ? it.keywords : [])].join(' '),
    summary: String(it.summary || it.preview || ''),
    points: pointsText,
    body: String(it.body || it.text || ''),
    links: Array.isArray(it.links) ? it.links.join(' ') : '',
  }
}

export function buildDerivedSearchIndex(items = [], { getTextFields = defaultGetTextFields } = {}) {
  const list = Array.isArray(items) ? items : []
  const docs = {}
  const activeItems = []
  for (const it of list) {
    if (!it || !it.id) continue
    if (it.status === 'archived' || it.expired === true || it.supersededBy) continue
    activeItems.push(it)
    const fields = getTextFields(it)
    const titleT = tokenizeRetrievalText(fields.title || '')
    const tagT = tokenizeRetrievalText(fields.tags || '')
    const sumT = tokenizeRetrievalText(fields.summary || '')
    const ptsT = tokenizeRetrievalText(fields.points || '')
    const bodyT = tokenizeRetrievalText(fields.body || '')
    const linkT = tokenizeRetrievalText(fields.links || '')

    const bm25Tf = {}
    const addTf = (toks, w) => {
      for (const t of toks) {
        bm25Tf[t] = (bm25Tf[t] || 0) + w
      }
    }
    addTf(titleT, 3.4)
    addTf(tagT, 2.4)
    addTf(sumT, 1.9)
    addTf(ptsT, 1.4)
    addTf(bodyT, 1.0)

    const docLen = Math.max(
      1,
      titleT.length * 3.4 + tagT.length * 2.4 + sumT.length * 1.9 + ptsT.length * 1.4 + bodyT.length,
    )

    // Graph / phrase co-occurrence terms from tags, links, title & consecutive token pairs
    const graphSet = new Set([...tagT, ...linkT])
    const phraseSrc = [...titleT.slice(0, 12), ...tagT.slice(0, 10)]
    for (let i = 0; i < phraseSrc.length - 1; i += 1) {
      graphSet.add(`${phraseSrc[i]}_${phraseSrc[i + 1]}`)
    }
    for (const t of titleT) graphSet.add(t)

    const mmrTokens = [...new Set([...titleT, ...tagT, ...sumT, ...bodyT.slice(0, 40)])].slice(0, 64)

    docs[it.id] = {
      bm25Tf,
      docLen,
      graphTerms: [...graphSet].slice(0, 64),
      mmrTokens,
    }
  }
  return {
    version: 1,
    dirty: false,
    builtAt: Date.now(),
    fingerprint: computeTruthFingerprint(items),
    docCount: activeItems.length,
    docs,
  }
}

export function markDerivedIndexDirty(indexFilePath) {
  if (!indexFilePath) return
  try {
    if (fs.existsSync(indexFilePath)) {
      atomicWriteJsonFile(indexFilePath, { version: 1, dirty: true, markedAt: Date.now(), docs: {} })
    }
  } catch {}
}

export function loadOrRebuildDerivedIndex(indexFilePath, items = [], opts = {}) {
  const currentFp = computeTruthFingerprint(items)
  if (indexFilePath && fs.existsSync(indexFilePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(indexFilePath, 'utf8'))
      if (
        parsed
        && parsed.version === 1
        && parsed.dirty !== true
        && parsed.fingerprint === currentFp
        && parsed.docs
        && typeof parsed.docs === 'object'
      ) {
        return { index: parsed, rebuilt: false }
      }
    } catch {}
  }
  const built = buildDerivedSearchIndex(items, opts)
  if (indexFilePath) {
    try {
      atomicWriteJsonFile(indexFilePath, built)
    } catch {}
  }
  return { index: built, rebuilt: true }
}

/* ------------------------------------------- Min-Max Fusion, Gate & MMR */

export function minMaxNormalizeScores(rawMap, { zeroFloor = true } = {}) {
  const out = new Map()
  if (!(rawMap instanceof Map) || !rawMap.size) return out
  let min = Infinity
  let max = -Infinity
  for (const val of rawMap.values()) {
    const n = Number(val) || 0
    if (n < min) min = n
    if (n > max) max = n
  }
  if (max <= 0) {
    for (const k of rawMap.keys()) out.set(k, 0)
    return out
  }
  const effectiveMin = zeroFloor && min > 0 ? 0 : min
  const span = max - effectiveMin
  for (const [k, rawVal] of rawMap.entries()) {
    const n = Math.max(0, Number(rawVal) || 0)
    if (n <= 0) {
      out.set(k, 0)
    } else if (span <= 1e-9) {
      out.set(k, 1)
    } else {
      out.set(k, (n - effectiveMin) / span)
    }
  }
  return out
}

/**
 * Pure JS multi-channel retrieval fusion + cross-channel agreement bonus + minimum score gate + MMR rerank.
 */
export function fuseAndRerankCandidates(candidates = [], query = '', opts = {}) {
  const list = Array.isArray(candidates) ? candidates.filter(Boolean) : []
  if (!list.length) return []

  const topK = Math.max(1, Math.min(250, Number(opts.topK) || 8))
  const minScore = Number.isFinite(Number(opts.minScore)) ? Number(opts.minScore) : 0.22
  const mmrLambda = Number.isFinite(Number(opts.mmrLambda)) ? Math.max(0.1, Math.min(1, Number(opts.mmrLambda))) : 0.72
  const enableMmr = opts.enableMmr !== false
  const agreementBonus = Number.isFinite(Number(opts.agreementBonus)) ? Number(opts.agreementBonus) : 0.15
  const includeAllOnMiss = Boolean(opts.includeAllOnMiss)
  const vectorScores = opts.vectorScores instanceof Map ? opts.vectorScores : null
  const lexWeight = Number.isFinite(Number(opts.lexWeight)) ? Number(opts.lexWeight) : 0.65
  const graphWeight = Number.isFinite(Number(opts.graphWeight)) ? Number(opts.graphWeight) : 0.35
  const vecWeight = Number.isFinite(Number(opts.vecWeight)) ? Number(opts.vecWeight) : 0.55
  const derivedDocs = (opts.derivedIndex && opts.derivedIndex.docs) || null
  const getTextFields = typeof opts.getTextFields === 'function' ? opts.getTextFields : defaultGetTextFields

  const rawQ = String(query || '').trim()
  if (!rawQ) {
    return list.slice(0, topK).map(it => ({
      item: it,
      score: Number(it.score) || 1,
      lexScore: 0,
      graphScore: 0,
      vectorScore: 0,
      agreementHit: false,
      mmrApplied: false,
    }))
  }

  const qTokens = [...new Set(tokenizeRetrievalText(rawQ))]
  const qLower = rawQ.toLowerCase()
  const rawTerms = qLower
    .replace(/[？?！!。，,、：:“”"'()（）[\]【】]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  // Query bigram phrases for graph channel
  const qGraphSet = new Set(qTokens)
  for (let i = 0; i < qTokens.length - 1; i += 1) {
    qGraphSet.add(`${qTokens[i]}_${qTokens[i + 1]}`)
  }

  // Ensure per-doc index entries exist
  const docEntries = list.map((it, idx) => {
    const key = String(it.id || `cand-${idx}`)
    const cached = derivedDocs && derivedDocs[key]
    if (cached) return { key, it, doc: cached, fields: getTextFields(it) }
    const built = buildDerivedSearchIndex([it], { getTextFields }).docs[it.id || key]
    return {
      key,
      it,
      doc: built || { bm25Tf: {}, docLen: 1, graphTerms: [], mmrTokens: tokenizeRetrievalText(it.text || it.title || '') },
      fields: getTextFields(it),
    }
  })

  const docCount = docEntries.length || 1
  const avgDl = docEntries.reduce((s, d) => s + (d.doc.docLen || 1), 0) / docCount || 1
  const df = new Map()
  for (const qt of qTokens) {
    let c = 0
    for (const d of docEntries) {
      if ((d.doc.bm25Tf[qt] || 0) > 0) c += 1
    }
    df.set(qt, c)
  }

  const rawLexMap = new Map()
  const rawGraphMap = new Map()
  const rawVecMap = new Map()

  const k1 = 1.35
  const b = 0.6

  for (const d of docEntries) {
    let lex = 0
    for (const qt of qTokens) {
      const tf = d.doc.bm25Tf[qt] || 0
      if (tf <= 0) continue
      const n = df.get(qt) || 0
      const idf = Math.log(1 + (docCount - n + 0.5) / (n + 0.5))
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.doc.docLen) / avgDl))
      const lenBoost = qt.length >= 2 ? 1.25 : 0.65
      lex += idf * tfNorm * lenBoost
    }
    const titleLow = (d.fields.title || '').toLowerCase()
    const sumLow = (d.fields.summary || '').toLowerCase()
    const bodyLow = (d.fields.body || '').toLowerCase()
    if (titleLow && titleLow.includes(qLower)) lex += 3.0
    else if (sumLow && sumLow.includes(qLower)) lex += 1.6
    else if (bodyLow && bodyLow.includes(qLower)) lex += 0.9
    for (const term of rawTerms) {
      if (term.length >= 2 && titleLow.includes(term)) lex += 1.2
    }
    rawLexMap.set(d.key, lex)

    // Channel 2: Graph / tag / wiki-link / phrase co-occurrence channel
    let graph = 0
    const gTerms = Array.isArray(d.doc.graphTerms) ? d.doc.graphTerms : []
    const gSet = new Set(gTerms)
    for (const qg of qGraphSet) {
      if (gSet.has(qg)) {
        graph += qg.includes('_') ? 2.2 : 1.1
      }
    }
    const tagLow = (d.fields.tags || '').toLowerCase()
    const linkLow = (d.fields.links || '').toLowerCase()
    for (const term of rawTerms) {
      if (term.length < 2) continue
      if (tagLow.includes(term)) graph += 1.5
      if (linkLow.includes(term)) graph += 1.3
    }
    rawGraphMap.set(d.key, graph)

    if (vectorScores) {
      const vs = Math.max(0, Number(vectorScores.get(d.key)) || 0)
      rawVecMap.set(d.key, vs)
    }
  }

  const normLex = minMaxNormalizeScores(rawLexMap)
  const normGraph = minMaxNormalizeScores(rawGraphMap)
  const normVec = vectorScores ? minMaxNormalizeScores(rawVecMap) : null

  const hasLex = [...rawLexMap.values()].some(v => v > 0)
  const hasGraph = [...rawGraphMap.values()].some(v => v > 0)
  const hasVec = Boolean(normVec && [...rawVecMap.values()].some(v => v > 0))

  const weightDenom = (hasLex ? lexWeight : 0) + (hasGraph ? graphWeight : 0) + (hasVec ? vecWeight : 0) || 1

  const scoredPool = []
  for (const d of docEntries) {
    const rLex = rawLexMap.get(d.key) || 0
    const rGraph = rawGraphMap.get(d.key) || 0
    const rVec = rawVecMap.get(d.key) || 0

    const nLex = normLex.get(d.key) || 0
    const nGraph = normGraph.get(d.key) || 0
    const nVec = normVec ? (normVec.get(d.key) || 0) : 0

    const relevance = (
      (hasLex ? nLex * lexWeight : 0)
      + (hasGraph ? nGraph * graphWeight : 0)
      + (hasVec ? nVec * vecWeight : 0)
    ) / weightDenom

    let activeChannels = 0
    if (rLex > 0 && nLex >= 0.15) activeChannels += 1
    if (rGraph > 0 && nGraph >= 0.15) activeChannels += 1
    if (hasVec && rVec >= 0.28 && nVec >= 0.15) activeChannels += 1

    const agreementHit = activeChannels >= 2
    const bonus = agreementHit ? agreementBonus : 0

    // Minimum score gate: reject pure noise when query is non-empty
    const rawMatchedAny = rLex > 0.05 || rGraph > 0.05 || (hasVec && rVec >= 0.35)
    const semanticScore = relevance + bonus
    if (!includeAllOnMiss && (!rawMatchedAny || semanticScore < minScore)) {
      continue
    }

    // Mild structural prior (never dominates relevance or passes gate alone)
    let prior = 0
    if (d.it.pinned || d.it.paperclip === 'gold') prior += 0.06
    else if (d.it.paperclip === 'copper') prior -= 0.08
    if (d.it.scope === 'workspace') prior += 0.03
    if (Number.isFinite(Number(d.it.vitality))) {
      prior += ((Number(d.it.vitality) || 50) / 100) * 0.04
    }
    let total = Math.max(0, semanticScore + prior)
    if (d.it.origin === 'ai' && d.it.evidence !== 'verified') {
      total *= 0.9
    }
    if (d.it.supersededBy) {
      total *= 0.35
    } else if (opts.preferTopicWiki && d.it.dossierKind === 'wiki' && d.it.status !== 'archived') {
      total *= 1.15
    }

    scoredPool.push({
      key: d.key,
      item: d.it,
      score: Number(total.toFixed(4)),
      semanticScore: Number(semanticScore.toFixed(4)),
      lexScore: Number(rLex.toFixed(3)),
      graphScore: Number(rGraph.toFixed(3)),
      vectorScore: Number(rVec.toFixed(3)),
      agreementHit,
      mmrTokenSet: new Set(d.doc.mmrTokens || []),
    })
  }

  scoredPool.sort((a, b) => b.score - a.score || (b.item.updatedAt || 0) - (a.item.updatedAt || 0))

  if (!enableMmr || scoredPool.length <= 1) {
    return scoredPool.slice(0, topK).map(entry => ({
      item: entry.item,
      score: entry.score,
      lexScore: entry.lexScore,
      graphScore: entry.graphScore,
      vectorScore: entry.vectorScore,
      agreementHit: entry.agreementHit,
      mmrApplied: false,
    }))
  }

  // Lightweight MMR diversity rerank
  const maxRel = Math.max(...scoredPool.map(x => x.score), 1e-6)
  const selected = []
  const remaining = scoredPool.slice()

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0
    let bestMmr = -Infinity
    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]
      const normRel = cand.score / maxRel
      let maxSim = 0
      for (const picked of selected) {
        const sim = tokenJaccardSimilarity(cand.mmrTokenSet, picked.mmrTokenSet)
        if (sim > maxSim) maxSim = sim
      }
      const mmrVal = selected.length === 0
        ? normRel
        : (mmrLambda * normRel - (1 - mmrLambda) * maxSim)
      if (mmrVal > bestMmr) {
        bestMmr = mmrVal
        bestIdx = i
      }
    }
    const [chosen] = remaining.splice(bestIdx, 1)
    selected.push(chosen)
  }

  return selected.map(entry => ({
    item: entry.item,
    score: entry.score,
    lexScore: entry.lexScore,
    graphScore: entry.graphScore,
    vectorScore: entry.vectorScore,
    agreementHit: entry.agreementHit,
    mmrApplied: true,
  }))
}
