/**
 * src/client/voice-phonetics.js — Zero-dependency full-Unicode Mandarin pinyin + 模糊音 & English fuzzy matcher.
 *
 * - Lazily maps all 3,755 GB2312 Level-1 characters via the 396 official GB2312-80 syllable boundaries
 *   using `new TextDecoder('gbk')` (zero large static dictionaries, zero npm dependencies).
 * - Falls back to ICU `Intl.Collator('zh-CN-u-co-pinyin')` binary search over sorted syllable anchors
 *   for GB2312 Level-2 / CJK Unified Ideographs, plus explicit overrides for common pet/cute characters.
 * - Strictly avoids touching window/navigator at module top level so Node ESM `import()` passes.
 */

const VP_GB2312_BOUNDARIES = [
  ['啊', 'a'], ['哎', 'ai'], ['鞍', 'an'], ['肮', 'ang'], ['凹', 'ao'],
  ['芭', 'ba'], ['白', 'bai'], ['斑', 'ban'], ['邦', 'bang'], ['苞', 'bao'],
  ['杯', 'bei'], ['奔', 'ben'], ['崩', 'beng'], ['逼', 'bi'], ['鞭', 'bian'],
  ['标', 'biao'], ['憋', 'bie'], ['宾', 'bin'], ['冰', 'bing'], ['玻', 'bo'],
  ['捕', 'bu'],
  ['擦', 'ca'], ['猜', 'cai'], ['餐', 'can'], ['苍', 'cang'], ['操', 'cao'],
  ['策', 'ce'], ['层', 'ceng'], ['插', 'cha'], ['拆', 'chai'], ['搀', 'chan'],
  ['昌', 'chang'], ['超', 'chao'], ['车', 'che'], ['郴', 'chen'], ['撑', 'cheng'],
  ['吃', 'chi'], ['充', 'chong'], ['抽', 'chou'], ['初', 'chu'], ['揣', 'chuai'],
  ['川', 'chuan'], ['疮', 'chuang'], ['吹', 'chui'], ['春', 'chun'], ['戳', 'chuo'],
  ['疵', 'ci'], ['聪', 'cong'], ['凑', 'cou'], ['粗', 'cu'], ['蹿', 'cuan'],
  ['催', 'cui'], ['村', 'cun'], ['搓', 'cuo'],
  ['搭', 'da'], ['呆', 'dai'], ['丹', 'dan'], ['当', 'dang'], ['刀', 'dao'],
  ['得', 'de'], ['灯', 'deng'], ['堤', 'di'], ['掂', 'dian'], ['刁', 'diao'],
  ['爹', 'die'], ['丁', 'ding'], ['丢', 'diu'], ['东', 'dong'], ['兜', 'dou'],
  ['都', 'du'], ['端', 'duan'], ['堆', 'dui'], ['敦', 'dun'], ['多', 'duo'],
  ['蛾', 'e'], ['恩', 'en'], ['儿', 'er'],
  ['发', 'fa'], ['帆', 'fan'], ['方', 'fang'], ['飞', 'fei'], ['分', 'fen'],
  ['丰', 'feng'], ['否', 'fou'], ['夫', 'fu'],
  ['噶', 'ga'], ['该', 'gai'], ['干', 'gan'], ['冈', 'gang'], ['篙', 'gao'],
  ['哥', 'ge'], ['给', 'gei'], ['根', 'gen'], ['更', 'geng'], ['工', 'gong'],
  ['勾', 'gou'], ['估', 'gu'], ['瓜', 'gua'], ['乖', 'guai'], ['关', 'guan'],
  ['光', 'guang'], ['规', 'gui'], ['辊', 'gun'], ['郭', 'guo'],
  ['哈', 'ha'], ['骸', 'hai'], ['酣', 'han'], ['夯', 'hang'], ['豪', 'hao'],
  ['呵', 'he'], ['黑', 'hei'], ['痕', 'hen'], ['亨', 'heng'], ['轰', 'hong'],
  ['侯', 'hou'], ['呼', 'hu'], ['花', 'hua'], ['怀', 'huai'], ['欢', 'huan'],
  ['荒', 'huang'], ['灰', 'hui'], ['昏', 'hun'], ['豁', 'huo'],
  ['击', 'ji'], ['家', 'jia'], ['煎', 'jian'], ['姜', 'jiang'], ['交', 'jiao'],
  ['揭', 'jie'], ['巾', 'jin'], ['荆', 'jing'], ['炯', 'jiong'], ['揪', 'jiu'],
  ['拘', 'ju'], ['娟', 'juan'], ['撅', 'jue'], ['均', 'jun'],
  ['喀', 'ka'], ['开', 'kai'], ['刊', 'kan'], ['康', 'kang'], ['考', 'kao'],
  ['坷', 'ke'], ['肯', 'ken'], ['坑', 'keng'], ['空', 'kong'], ['抠', 'kou'],
  ['枯', 'ku'], ['夸', 'kua'], ['块', 'kuai'], ['宽', 'kuan'], ['匡', 'kuang'],
  ['亏', 'kui'], ['坤', 'kun'], ['扩', 'kuo'],
  ['垃', 'la'], ['来', 'lai'], ['兰', 'lan'], ['郎', 'lang'], ['捞', 'lao'],
  ['勒', 'le'], ['雷', 'lei'], ['棱', 'leng'], ['厘', 'li'], ['俩', 'lia'],
  ['联', 'lian'], ['凉', 'liang'], ['撩', 'liao'], ['列', 'lie'], ['琳', 'lin'],
  ['伶', 'ling'], ['溜', 'liu'], ['龙', 'long'], ['娄', 'lou'], ['芦', 'lu'],
  ['驴', 'lv'], ['峦', 'luan'], ['掠', 'lue'], ['抡', 'lun'], ['萝', 'luo'],
  ['妈', 'ma'], ['埋', 'mai'], ['蛮', 'man'], ['芒', 'mang'], ['猫', 'mao'],
  ['么', 'me'], ['玫', 'mei'], ['门', 'men'], ['萌', 'meng'], ['眯', 'mi'],
  ['棉', 'mian'], ['苗', 'miao'], ['灭', 'mie'], ['民', 'min'], ['明', 'ming'],
  ['谬', 'miu'], ['摸', 'mo'], ['谋', 'mou'], ['母', 'mu'],
  ['拿', 'na'], ['乃', 'nai'], ['南', 'nan'], ['囊', 'nang'], ['挠', 'nao'],
  ['呢', 'ne'], ['内', 'nei'], ['嫩', 'nen'], ['能', 'neng'], ['妮', 'ni'],
  ['拈', 'nian'], ['娘', 'niang'], ['鸟', 'niao'], ['捏', 'nie'], ['您', 'nin'],
  ['柠', 'ning'], ['牛', 'niu'], ['农', 'nong'], ['奴', 'nu'], ['女', 'nv'],
  ['暖', 'nuan'], ['虐', 'nue'], ['挪', 'nuo'],
  ['哦', 'o'], ['欧', 'ou'],
  ['啪', 'pa'], ['拍', 'pai'], ['潘', 'pan'], ['乓', 'pang'], ['抛', 'pao'],
  ['胚', 'pei'], ['喷', 'pen'], ['烹', 'peng'], ['坯', 'pi'], ['篇', 'pian'],
  ['飘', 'piao'], ['撇', 'pie'], ['拼', 'pin'], ['乒', 'ping'], ['坡', 'po'],
  ['扑', 'pu'],
  ['期', 'qi'], ['掐', 'qia'], ['牵', 'qian'], ['枪', 'qiang'], ['橇', 'qiao'],
  ['切', 'qie'], ['钦', 'qin'], ['青', 'qing'], ['琼', 'qiong'], ['秋', 'qiu'],
  ['趋', 'qu'], ['圈', 'quan'], ['缺', 'que'], ['裙', 'qun'],
  ['然', 'ran'], ['让', 'rang'], ['饶', 'rao'], ['热', 're'], ['人', 'ren'],
  ['扔', 'reng'], ['日', 'ri'], ['戎', 'rong'], ['柔', 'rou'], ['如', 'ru'],
  ['软', 'ruan'], ['蕊', 'rui'], ['闰', 'run'], ['若', 'ruo'],
  ['撒', 'sa'], ['腮', 'sai'], ['三', 'san'], ['桑', 'sang'], ['搔', 'sao'],
  ['瑟', 'se'], ['森', 'sen'], ['僧', 'seng'], ['莎', 'sha'], ['筛', 'shai'],
  ['珊', 'shan'], ['伤', 'shang'], ['梢', 'shao'], ['奢', 'she'], ['砷', 'shen'],
  ['声', 'sheng'], ['施', 'shi'], ['收', 'shou'], ['舒', 'shu'], ['刷', 'shua'],
  ['衰', 'shuai'], ['栓', 'shuan'], ['霜', 'shuang'], ['谁', 'shui'], ['吮', 'shun'],
  ['说', 'shuo'], ['斯', 'si'], ['松', 'song'], ['搜', 'sou'], ['苏', 'su'],
  ['酸', 'suan'], ['虽', 'sui'], ['孙', 'sun'], ['唆', 'suo'],
  ['塌', 'ta'], ['胎', 'tai'], ['坍', 'tan'], ['汤', 'tang'], ['掏', 'tao'],
  ['特', 'te'], ['梯', 'ti'], ['天', 'tian'], ['挑', 'tiao'], ['贴', 'tie'],
  ['厅', 'ting'], ['通', 'tong'], ['偷', 'tou'], ['秃', 'tu'], ['湍', 'tuan'],
  ['推', 'tui'], ['吞', 'tun'], ['拖', 'tuo'],
  ['挖', 'wa'], ['歪', 'wai'], ['豌', 'wan'], ['汪', 'wang'], ['威', 'wei'],
  ['瘟', 'wen'], ['翁', 'weng'], ['窝', 'wo'], ['巫', 'wu'],
  ['西', 'xi'], ['虾', 'xia'], ['掀', 'xian'], ['箱', 'xiang'], ['消', 'xiao'],
  ['楔', 'xie'], ['芯', 'xin'], ['星', 'xing'], ['兄', 'xiong'], ['休', 'xiu'],
  ['墟', 'xu'], ['宣', 'xuan'], ['薛', 'xue'], ['勋', 'xun'],
  ['压', 'ya'], ['焉', 'yan'], ['殃', 'yang'], ['邀', 'yao'], ['椰', 'ye'],
  ['一', 'yi'], ['茵', 'yin'], ['英', 'ying'], ['哟', 'yo'], ['拥', 'yong'],
  ['幽', 'you'], ['迂', 'yu'], ['鸳', 'yuan'], ['曰', 'yue'], ['晕', 'yun'],
  ['匝', 'za'], ['栽', 'zai'], ['咱', 'zan'], ['赃', 'zang'], ['遭', 'zao'],
  ['则', 'ze'], ['贼', 'zei'], ['怎', 'zen'], ['增', 'zeng'], ['扎', 'zha'],
  ['摘', 'zhai'], ['瞻', 'zhan'], ['章', 'zhang'], ['招', 'zhao'], ['遮', 'zhe'],
  ['珍', 'zhen'], ['睁', 'zheng'], ['芝', 'zhi'], ['中', 'zhong'], ['州', 'zhou'],
  ['珠', 'zhu'], ['抓', 'zhua'], ['拽', 'zhuai'], ['专', 'zhuan'], ['庄', 'zhuang'],
  ['锥', 'zhui'], ['谆', 'zhun'], ['捉', 'zhuo'], ['兹', 'zi'], ['宗', 'zong'],
  ['邹', 'zou'], ['租', 'zu'], ['钻', 'zuan'], ['嘴', 'zui'], ['尊', 'zun'],
  ['昨', 'zuo'],
]

const VP_EXTRA_CJK_PINYIN = Object.freeze({
  橘: 'ju', 喵: 'miao', 咪: 'mi', 哒: 'da', 啵: 'bo', 啾: 'jiu',
  鲲: 'kun', 鹭: 'lu', 娅: 'ya', 琪: 'qi', 璇: 'xuan', 昊: 'hao',
  煜: 'yu', 歆: 'xin', 怡: 'yi', 沐: 'mu', 柚: 'you', 栀: 'zhi',
  柠: 'ning', 糯: 'nuo', 崽: 'zai', 莓: 'mei', 芙: 'fu', 黛: 'dai',
  瑾: 'jin', 宸: 'chen', 轩: 'xuan', 曜: 'yao', 翎: 'ling', 咩: 'mie',
  噜: 'lu', 哇: 'wa', 呀: 'ya', 咯: 'ge',
})

const VP_POLYPHONES = Object.freeze({
  长: ['chang', 'zhang'], 参: ['can', 'shen'], 奇: ['qi', 'ji'], 阿: ['a', 'e'],
  重: ['chong', 'zhong'], 行: ['xing', 'hang'], 乐: ['le', 'yue'], 和: ['he', 'huo'],
  差: ['cha', 'chai'], 调: ['diao', 'tiao'], 传: ['chuan', 'zhuan'], 得: ['de', 'dei'],
  还: ['hai', 'huan'], 觉: ['jue', 'jiao'], 着: ['zhe', 'zhao'], 朝: ['chao', 'zhao'],
  卡: ['ka', 'qia'], 露: ['lu', 'lou'], 秘: ['mi', 'bi'], 模: ['mo', 'mu'],
  哪: ['na', 'nei'], 系: ['xi', 'ji'], 解: ['jie', 'xie'], 藏: ['cang', 'zang'],
  曾: ['ceng', 'zeng'], 薄: ['bao', 'bo'], 给: ['gei', 'ji'], 单: ['dan', 'shan'],
  校: ['xiao', 'jiao'], 降: ['jiang', 'xiang'], 说: ['shuo', 'shui'], 血: ['xue', 'xie'],
  率: ['lv', 'shuai'], 宁: ['ning'],
})

let vpTablesReady = false
let vpL1Map = null
let vpIcuCollator = null
let vpIcuAnchors = null
const vpCharCache = new Map()

function vpEnsureTables() {
  if (vpTablesReady) return
  vpTablesReady = true
  vpL1Map = new Map()
  try {
    const dec = new TextDecoder('gbk')
    const l1Chars = []
    for (let hi = 0xB0; hi <= 0xD7; hi += 1) {
      for (let lo = 0xA1; lo <= 0xFE; lo += 1) {
        if (hi === 0xD7 && lo >= 0xFA) break
        l1Chars.push(dec.decode(new Uint8Array([hi, lo])))
      }
    }
    const l1Str = l1Chars.join('')
    const resolved = []
    for (const [anchor, py] of VP_GB2312_BOUNDARIES) {
      const idx = l1Str.indexOf(anchor)
      if (idx >= 0) resolved.push([idx, py])
    }
    resolved.sort((a, b) => a[0] - b[0])
    if (resolved.length > 0) {
      let cur = 0
      for (let i = 0; i < l1Chars.length; i += 1) {
        while (cur + 1 < resolved.length && resolved[cur + 1][0] <= i) cur += 1
        vpL1Map.set(l1Chars[i], resolved[cur][1])
      }
    }
  } catch {
    vpL1Map = new Map()
  }
  try {
    vpIcuCollator = new Intl.Collator('zh-CN-u-co-pinyin')
    const minByPy = new Map()
    for (const [ch, py] of vpL1Map.entries()) {
      const prev = minByPy.get(py)
      if (!prev || vpIcuCollator.compare(ch, prev) < 0) minByPy.set(py, ch)
    }
    vpIcuAnchors = Array.from(minByPy.entries())
      .map(([py, ch]) => ({ ch, py }))
      .sort((a, b) => vpIcuCollator.compare(a.ch, b.ch))
  } catch {
    vpIcuCollator = null
    vpIcuAnchors = null
  }
}

function vpIcuLookupPinyin(ch) {
  if (!vpIcuCollator || !vpIcuAnchors || !vpIcuAnchors.length) return ''
  let lo = 0
  let hi = vpIcuAnchors.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (vpIcuCollator.compare(vpIcuAnchors[mid].ch, ch) <= 0) {
      ans = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return ans >= 0 ? vpIcuAnchors[ans].py : ''
}

export function vpCharToPinyins(ch) {
  if (!ch || !/^[\u4e00-\u9fff]$/.test(ch)) return []
  const cached = vpCharCache.get(ch)
  if (cached) return cached
  vpEnsureTables()
  const out = []
  const poly = VP_POLYPHONES[ch]
  if (poly) {
    for (const p of poly) if (!out.includes(p)) out.push(p)
  }
  const extra = VP_EXTRA_CJK_PINYIN[ch]
  if (extra && !out.includes(extra)) out.push(extra)
  const l1 = vpL1Map ? vpL1Map.get(ch) : ''
  if (l1 && !out.includes(l1)) out.push(l1)
  if (!out.length) {
    const icu = vpIcuLookupPinyin(ch)
    if (icu) out.push(icu)
  }
  vpCharCache.set(ch, out)
  return out
}

const VP_INITIAL_GROUPS = [
  ['b', 'p'],
  ['d', 't'],
  ['g', 'k'],
  ['j', 'q', 'x'],
  ['z', 'c', 's'],
  ['n', 'l', 'r'],
  ['f', 'h'],
  ['m', 'n'],
  ['y', ''],
  ['w', ''],
]

const VP_FINAL_GROUPS = [
  ['ao', 'ou', 'o'],
  ['ai', 'ei', 'e'],
  ['an', 'en', 'in'],
  ['a', 'ia', 'ua'],
  ['i', 'ie', 'ei'],
  ['u', 'ou', 'o'],
  ['un', 'ong', 'en'],
  ['ui', 'ei', 'i'],
  ['iu', 'ou', 'u'],
]

export function vpSplitSyllable(py) {
  const s = String(py || '').toLowerCase()
  if (/^(?:zh|ch|sh)/.test(s)) return { initial: s.slice(0, 2), final: s.slice(2) }
  if (/^[bpmfdtnlgkhjqxrzcsyw]/.test(s)) return { initial: s[0], final: s.slice(1) }
  return { initial: '', final: s }
}

export function vpNormalizeFuzzyPinyin(py) {
  const { initial, final } = vpSplitSyllable(py)
  let fi = initial
  if (fi === 'zh') fi = 'z'
  else if (fi === 'ch') fi = 'c'
  else if (fi === 'sh') fi = 's'
  else if (fi === 'l' || fi === 'r') fi = 'n'
  else if (fi === 'f') fi = 'h'

  let ff = final
    .replace(/ve/g, 'ue')
    .replace(/v/g, 'u')
  if (ff === 'ang') ff = 'an'
  else if (ff === 'eng') ff = 'en'
  else if (ff === 'ing') ff = 'in'
  else if (ff === 'iang') ff = 'ian'
  else if (ff === 'uang') ff = 'uan'
  else if (ff === 'iong') ff = 'un'
  else if (ff === 'uo') ff = 'o'
  return fi + ff
}

function vpSameGroup(a, b, groups) {
  if (a === b) return true
  for (const grp of groups) {
    if (grp.includes(a) && grp.includes(b)) return true
  }
  return false
}

const VP_JQ_SHORT_I_FINALS = new Set(['i', 'ie'])

const VP_FH_CONFUSABLE = new Set([
  'fa|hua', 'hua|fa',
  'fan|huan', 'huan|fan',
  'fang|huang', 'huang|fang',
  'fei|hui', 'hui|fei',
  'fen|hun', 'hun|fen',
  'feng|hong', 'hong|feng',
  'fo|huo', 'huo|fo',
])

function vpPairNearScore(pa, pb) {
  if (!pa || !pb) return 0
  if (vpNormalizeFuzzyPinyin(pa) === vpNormalizeFuzzyPinyin(pb)) return 2
  if (VP_FH_CONFUSABLE.has(`${pa}|${pb}`)) return 2
  const sa = vpSplitSyllable(pa)
  const sb = vpSplitSyllable(pb)
  const fa = vpNormalizeFuzzyPinyin(pa)
  const fb = vpNormalizeFuzzyPinyin(pb)
  const fsa = vpSplitSyllable(fa)
  const fsb = vpSplitSyllable(fb)
  if (fsa.final === fsb.final && vpSameGroup(sa.initial, sb.initial, VP_INITIAL_GROUPS)) return 1
  if (fsa.initial === fsb.initial && vpSameGroup(fsa.final, fsb.final, VP_FINAL_GROUPS)) return 1
  if (
    ['j', 'q', 'x'].includes(sa.initial)
    && ['j', 'q', 'x'].includes(sb.initial)
    && VP_JQ_SHORT_I_FINALS.has(sa.final)
    && VP_JQ_SHORT_I_FINALS.has(sb.final)
  ) {
    return 1
  }
  return 0
}

export function vpAcousticCharScore(a, b) {
  if (a === b) return 2
  const pya = vpCharToPinyins(a)
  const pyb = vpCharToPinyins(b)
  if (!pya.length || !pyb.length) return 0
  let best = 0
  for (const pa of pya) {
    for (const pb of pyb) {
      const sc = vpPairNearScore(pa, pb)
      if (sc === 2) return 2
      if (sc > best) best = sc
    }
  }
  return best
}

export function vpMatchCjkSliceFuzzy(cand, slice, extraStrictFn = null) {
  if (!cand || !slice || cand.length !== slice.length || cand.length < 2) return false
  if (!/^[\u4e00-\u9fff]+$/.test(slice)) return false
  const len = cand.length
  let strictCount = 0
  for (let i = 0; i < len; i += 1) {
    let sc = vpAcousticCharScore(cand[i], slice[i])
    if (sc < 2 && typeof extraStrictFn === 'function' && extraStrictFn(cand[i], slice[i])) {
      sc = 2
    }
    if (sc === 0) return false
    if (sc >= 2) strictCount += 1
  }
  if (len <= 2) return strictCount === len
  return strictCount >= len - 1
}

export function vpBuildLeadPinyinPrefixes(firstChar) {
  const pys = vpCharToPinyins(firstChar)
  if (!pys.length) return []
  const set = new Set()
  for (const py of pys) {
    set.add(py)
    const fuzzy = vpNormalizeFuzzyPinyin(py)
    if (fuzzy) set.add(fuzzy)
    const { initial } = vpSplitSyllable(py)
    if (initial) set.add(initial)
    const { initial: fi } = vpSplitSyllable(fuzzy)
    if (fi) set.add(fi)
    set.add(py[0])
    if (fuzzy[0]) set.add(fuzzy[0])
    // Common fuzzy initial alternatives for lead char (e.g. z<->zh, s<->sh, c<->ch, l<->n)
    if (initial === 'z') set.add('zh')
    else if (initial === 'c') set.add('ch')
    else if (initial === 's') set.add('sh')
    else if (initial === 'n') set.add('l')
    else if (initial === 'l') set.add('n')
  }
  return Array.from(set).filter(Boolean).sort((a, b) => b.length - a.length)
}

function vpNormalizeAsciiKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1')
}

function vpAsciiFirstGroupMatch(a, b) {
  if (!a || !b) return false
  if (a === b) return true
  const groups = [['c', 'k', 's'], ['j', 'g'], ['f', 'p']]
  return groups.some(g => g.includes(a) && g.includes(b))
}

function vpLevenshtein(a, b) {
  const m = a.length
  const n = b.length
  const prev = new Array(n + 1)
  const cur = new Array(n + 1)
  for (let j = 0; j <= n; j += 1) prev[j] = j
  for (let i = 1; i <= m; i += 1) {
    cur[0] = i
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    for (let j = 0; j <= n; j += 1) prev[j] = cur[j]
  }
  return prev[n]
}

export function vpFuzzyAsciiMatch(candAscii, tokenAscii) {
  const c = String(candAscii || '').toLowerCase()
  const t = String(tokenAscii || '').toLowerCase()
  if (c.length < 4 || t.length < 3) return false
  if (Math.abs(c.length - t.length) > 2) return false
  if (!vpAsciiFirstGroupMatch(c[0], t[0])) return false
  const kc = vpNormalizeAsciiKey(c)
  const kt = vpNormalizeAsciiKey(t)
  if (kc === kt) return true
  if (Math.abs(kc.length - kt.length) > 1) return false
  return vpLevenshtein(kc, kt) <= 1
}
