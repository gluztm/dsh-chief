// @ts-check
/**
 * Simple-mode dedicated backend router (`chief_router` single outward voice).
 *
 * Strictly scoped to `interactiveResult === true` requests from the V4 simple
 * conversation UI. Expert mode and classic mode never enter this module.
 *
 * Zero external deps, zero child_process, zero circular imports: callers pass
 * `askOrCommandChief`, `callChiefLlm`, and `getChiefView` into `routeSimpleChiefAsk`.
 */
import { auditChecks } from './team-constraints.js'
import { confirmedDecisions } from './result-intent.js'
import {
  localAllocation,
  teamRules,
  verifyTeam,
  scheduleBrief,
  infeasibleBrief,
  applyLocalPresentation,
} from './team-checks.js'
import { nativeExecutor } from './native-team.js'
import { controlTeam } from './team-run.js'
import { resultLibrary } from './result-library.js'
import {
  loadChiefState,
  mutateChiefState,
  ensureWorkspace,
  ensureMissionWorkspace,
  isChiefSessionEnabled,
  CHAT_CAP,
  nextId,
} from './chief-state.js'

const EXPLICIT_COLLAB_PREFIX_RE = /^(?:请|帮我|请帮我)?(?:(?:多智能体协作|协作制作|团队协作|并行协作|多智能体并行|分工协作)[：:，,\s]+|(?:让|用|安排)(?:多个智能体|多智能体|几个智能体|团队)(?:一起|并行|分工)?协作(?:帮我)?[：:，,\s]*)/u
const EXPLICIT_COLLAB_BLOCK_RE = /^(?:[@/])|解释|为什么|什么是|怎么|如何|教程|示例|[?？]$/

const STRONG_BUILD_CODE_RE = /\bsvg\b|\bcanvas\b|\bwebgl\b|\bthree\.?js\b|小游戏|动画|动效|插画|绘图|画一个|画一只|画个|绘制|脚本|源码|代码|重构|改(?:一下|个)?代码|修(?:复)?(?:这个)?(?:bug|报错|代码)|写(?:个|一个)?(?:程序|组件|插件|工具|脚本|页面|网页|html)|(?:创建|新建|生成|保存|写入|修改).{0,16}(?:文件|\.(?:html?|svg|css|jsx?|tsx?|py|sh|json|go|rs|java|vue|svelte)\b)|跑(?:一下|下|个)?(?:测试|构建|命令)|运行(?:测试|构建|命令)/i
const WORKSPACE_ANALYSIS_CLEANUP_RE = /(?:清理|清除|删除|删掉|排查|扫描|盘点|检查|核查|分析|审计|整理|统计|查找|找一下|查一下).{0,28}(?:死产物|中间产物|无用产物|过时产物|产物|残留|缓存|临时文件|目录|文件夹|工作区|本地|磁盘|代码库|仓库|源码|项目(?:里|中|下|目录|文件)|日志|配置|[A-Za-z0-9_.-]+-(?:Data|Repo|App|Hub|Pkg)|[A-Za-z]:\\)/i
const EXPLICIT_LOCAL_PATH_ACTION_RE = /(?:[A-Za-z]:\\|\/[a-z0-9._-]+\/[a-z0-9._-]+|\b(?:DSH-Data|WorkSpace|src\/|pkg\/)\b).{0,24}(?:清理|清除|删除|删掉|排查|扫描|盘点|检查|分析|整理|修改|改|看|查)/i
const GENERAL_BUILD_CODE_RE = /(?:画|绘制|写|编写|制作|做|生成|创建|新建|搭|搭建|实现|开发|修改|修复|重构).{0,24}(?:svg|html|canvas|css|javascript|typescript|python|网页|网站|页面|主页|首页|官网|落地页|小游戏|动画|脚本|代码|程序|组件|应用|插件|文件|\.(?:html?|svg|css|jsx?|tsx?|py|sh|go|rs|vue)\b)/i
const STRUCTURED_ARTIFACT_RE = /(?:表格|对比表|清单|排班表?|预算(?:表|分配)?|汇总表?|统计表?|看板|日程表?|行程表?|计划表?|评分表?|核算表?|台账|明细表?|csv\b|markdown\b)/i
const NON_TABLE_BUILD_RE = /画|绘制|动画|动效|插画|小游戏|svg|canvas|webgl|three\.?js|脚本|代码|源码|程序|组件|插件|修改|修复|重构/i
const PURE_EXPLAIN_START_RE = /^(?:解释|为什么|什么是|怎么|如何|区别|请问什么是|介绍一下|科普一下|帮我解释)/
const EXPLICIT_DO_VERB_RE = /(?:帮我|请|给我|能不能帮我).{0,6}(?:画|绘制|写|做|生成|创建|改|修|搭建|实现|跑|运行|清理|排查|盘点|分析|扫描)/
const RAW_CODE_FENCE_RE = /```(?:html?|svg|xml|css|jsx?|tsx?|javascript|typescript|python|py|vue|svelte|sh|bash|go|rust|java|c|cpp)\b/i
const RAW_HTML_DOC_RE = /<!doctype\s+html\b/i
const RAW_TAG_BLOCK_RE = /<(?:html|svg)\b[^>]*>(?:[\s\S]*<(?:head|body|style|script|defs|rect|circle|ellipse|path|polygon|g|text|line)\b|[\s\S]{80,})/i

export function isWorkspaceAnalysisOrCleanupRequest(text) {
  const s = String(text || '').trim()
  if (!s || s.length > 1800) return false
  if (/^[@/]/.test(s)) return false
  if (PURE_EXPLAIN_START_RE.test(s)) return false
  if (/[?？]$/.test(s) && !EXPLICIT_DO_VERB_RE.test(s)) return false
  return WORKSPACE_ANALYSIS_CLEANUP_RE.test(s) || EXPLICIT_LOCAL_PATH_ACTION_RE.test(s)
}

export function isWorkspaceBuildOrCodeRequest(text) {
  const s = String(text || '').trim()
  if (!s || s.length > 1800) return false
  if (/^[@/]/.test(s)) return false
  if (PURE_EXPLAIN_START_RE.test(s)) return false
  if (/[?？]$/.test(s) && !EXPLICIT_DO_VERB_RE.test(s)) return false
  if (STRONG_BUILD_CODE_RE.test(s)) return true
  if (isWorkspaceAnalysisOrCleanupRequest(s)) return true
  if (GENERAL_BUILD_CODE_RE.test(s)) {
    if (STRUCTURED_ARTIFACT_RE.test(s) && !NON_TABLE_BUILD_RE.test(s)) return false
    return true
  }
  return false
}

export function containsRawCodeDeliverable(text) {
  const s = String(text || '')
  if (!s) return false
  return RAW_CODE_FENCE_RE.test(s) || RAW_HTML_DOC_RE.test(s) || RAW_TAG_BLOCK_RE.test(s)
}

export function buildLeadDelegationRelay(rawInput, { cleanIntermediateArtifacts = false, advisorReviewEnabled = false } = {}) {
  const clean = String(rawInput || '').trim()
  const brief = clean.length > 1200 ? clean.slice(0, 1200) : clean
  const isAnalysisOrCleanup = isWorkspaceAnalysisOrCleanupRequest(clean)
  const subject = '精简模式任务发包：' + (brief.replace(/\s+/g, ' ').slice(0, 32) || (isAnalysisOrCleanup ? '工作区排查清理' : '制作成品'))
  const lines = isAnalysisOrCleanup
    ? [
        '请主会话在当前工作区实地勘探分析并处理以下需求：',
        brief,
        '',
        '执行要求：',
        '1) 由主会话亲自读取目录、排查核对并给出完整准确的结果（涉及分析、盘点、清理候选均不要截断明细）；',
        '2) 若属于删除/清理操作且用户尚未拍板具体明细，先回报完整准确清单请求确认；若用户已明确授权清单，则逐项执行并核对磁盘结果，严禁误删用户既有源码/配置/正式资产；',
        '3) 完成后汇报精确路径、数量变化与核对结论。',
      ]
    : [
        '请主会话在当前工作区直接动手完成以下需求，并交付完整成品：',
        brief,
        '',
        '执行要求：',
        '1) 直接创建或修改工作区文件，保存为完整、可直接打开/运行的成品（严禁截断或只在回复里贴半截代码片段）；',
        '2) 若为 HTML/SVG/网页/小游戏，请写成自包含的单文件（或结构清晰的完整目录）并确认标签闭合、无明显语法错误；',
        '3) 完成后汇报成品文件的准确路径与简要说明，如有验证命令请一并运行说明结果。',
      ]
  let nextStep = 4
  if (advisorReviewEnabled && !isAnalysisOrCleanup) {
    lines.push(`${nextStep}) 【顾问把关】成品实测完成、最终交付（及清场）前，请调用 chief_advisor({ stage: "before_done", question: "请复核本次成品与验证结果" }) 请独立顾问做一次最终把关（如有验收截图请一并附带或摘要）；若顾问指出实质问题请当场修完再交卷，若顾问暂不可用则按实证照常交付。`)
    nextStep += 1
  }
  if (cleanIntermediateArtifacts) {
    lines.push(`${nextStep}) 【交付清场】最终成品验证通过并交付前，请务必清理本次任务自行生成的临时/中间产物（如临时验证脚本、临时截图、无头浏览器配置目录、验证草稿与临时缓存等），仅保留最终交付成品与用户原有文件，切勿误删用户既有项目代码。`)
  }
  return {
    target: 'lead',
    mode: 'followup',
    subject,
    text: lines.join('\n'),
  }
}

const SIDE_EFFECT_ARRAY_KEYS = [
  'relays',
  'boardOps',
  'archiveOps',
  'networkOps',
  'memoryChanges',
  'wallProposals',
  'wallRemovalProposals',
  'boundProposals',
  'inquiries',
  'toolCalls',
  'sessionArchives',
]

function hasNonEmptyValue(val) {
  if (val == null) return false
  if (Array.isArray(val)) return val.length > 0
  if (typeof val === 'object') return Object.keys(val).length > 0
  if (typeof val === 'string') return val.trim().length > 0
  return Boolean(val)
}

export function extractExplicitCollabBrief(text) {
  const s = String(text || '').trim()
  if (!s || s.length > 1800) return ''
  if (!EXPLICIT_COLLAB_PREFIX_RE.test(s)) return ''
  if (EXPLICIT_COLLAB_BLOCK_RE.test(s)) return ''
  const rest = s.replace(EXPLICIT_COLLAB_PREFIX_RE, '').trim()
  if (!rest || rest.length > 1800) return ''
  return rest
}

export function matchDecisionChoice(text, choices) {
  const raw = String(text || '').trim()
  if (!raw || !Array.isArray(choices) || !choices.length) return ''
  const list = choices.filter(c => typeof c === 'string' && c.trim())
  if (!list.length) return ''
  const cleaned = raw.replace(/[。！!？?]+$/g, '').trim()
  const exact = list.find(c => c.trim() === cleaned)
  if (exact) return exact

  const pickMatch = /^(?:我选|选择|选|就选|用|采用)\s*(.+)$/.exec(cleaned)
  if (pickMatch) {
    const candidate = pickMatch[1].trim()
    const byName = list.find(c => c.trim() === candidate)
    if (byName) return byName
  }

  const indexMatch = /^(?:我选|选择|选|就选)?\s*第?\s*([1-4一二三四])\s*(?:个|项|张|版|方案)?$/.exec(cleaned)
  if (indexMatch) {
    const tok = indexMatch[1]
    const idx = Number(tok) || ('一二三四'.indexOf(tok) + 1)
    if (idx >= 1 && idx <= list.length) return list[idx - 1]
  }
  return ''
}

export function isSimpleDelegationValid(parsed, loopToolRecords = []) {
  if (Array.isArray(loopToolRecords) && loopToolRecords.length > 0) return false
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false
  const tasks = parsed.delegation?.tasks
  if (!Array.isArray(tasks) || tasks.length < 2 || tasks.length > 3) return false
  const tasksOk = tasks.every(
    t => t && typeof t === 'object' && typeof t.role === 'string' && t.role.trim() && typeof t.goal === 'string' && t.goal.trim(),
  )
  if (!tasksOk) return false
  for (const key of SIDE_EFFECT_ARRAY_KEYS) {
    if (hasNonEmptyValue(parsed[key])) return false
  }
  if (hasNonEmptyValue(parsed.elevationRequest)) return false
  if (hasNonEmptyValue(parsed.artifact)) return false
  return true
}

export function persistSimpleTurn(rootId, userText, chiefReply, { actions = [], delivered = null } = {}) {
  if (!rootId || rootId === 'global') return null
  if (!isChiefSessionEnabled(loadChiefState(), rootId)) return null
  const cleanUser = String(userText || '').trim()
  const cleanReply = String(chiefReply || '').trim()
  if (!cleanReply) return null
  const now = Date.now()
  let chiefMsg = null
  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const rws = ensureMissionWorkspace(s, rootId) || ws
    if (!Array.isArray(rws.chat)) rws.chat = []
    if (cleanUser) {
      rws.chat.push({
        id: nextId('chat'),
        role: 'user',
        text: cleanUser,
        actions: [],
        at: now,
      })
    }
    chiefMsg = {
      id: nextId('chat'),
      role: 'chief',
      kind: delivered ? 'receipt' : 'qa',
      text: cleanReply,
      actions: Array.isArray(actions) ? actions.filter(Boolean).slice(0, 8) : [],
      ...(delivered ? { delivered } : {}),
      at: now + 1,
    }
    rws.chat.push(chiefMsg)
    if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
  })
  return chiefMsg
}

export function attachDeliveredMetaToLatestChat(rootId, delivered, viewObj = null, targetChatId = '') {
  if (!rootId || rootId === 'global' || !delivered?.id) return
  if (!isChiefSessionEnabled(loadChiefState(), rootId)) return
  const payload = {
    id: delivered.id,
    version: Number(delivered.version) || 1,
    title: String(delivered.title || '').slice(0, 80),
  }
  let resolvedId = ''
  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const rws = ensureMissionWorkspace(s, rootId) || ws
    if (!Array.isArray(rws.chat)) return
    const existing = rws.chat.find(
      m => m && m.role === 'chief' && m.delivered?.id === payload.id && Number(m.delivered?.version) === payload.version,
    )
    if (existing) {
      resolvedId = existing.id
      return
    }
    if (targetChatId) {
      const exact = rws.chat.find(m => m && m.id === targetChatId && m.role === 'chief')
      if (exact) {
        exact.delivered = payload
        resolvedId = exact.id
        return
      }
    }
    for (let i = rws.chat.length - 1; i >= 0; i--) {
      const msg = rws.chat[i]
      if (msg && msg.role === 'chief' && msg.kind !== 'consult' && msg.kind !== 'chatter') {
        msg.delivered = payload
        resolvedId = msg.id
        break
      }
    }
  })
  if (viewObj && Array.isArray(viewObj.chat)) {
    const match = resolvedId
      ? viewObj.chat.find(c => c && c.id === resolvedId)
      : (targetChatId
          ? viewObj.chat.find(c => c && c.id === targetChatId && c.role === 'chief')
          : [...viewObj.chat].reverse().find(c => c && c.role === 'chief' && c.kind !== 'consult' && c.kind !== 'chatter'))
    if (match) match.delivered = payload
  }
}

/**
 * @param {{ ctx?: any, chiefDeps?: any, sessionId?: string, rawText?: string, body?: Record<string, any>, quickAction?: string, canRun?: () => boolean, askOrCommandChief?: any, callChiefLlm?: any, getChiefView?: any }} params
 */
export async function routeSimpleChiefAsk({
  ctx,
  chiefDeps,
  sessionId,
  rawText,
  body = {},
  quickAction = '',
  canRun,
  askOrCommandChief,
  callChiefLlm,
  getChiefView,
}) {
  const rootId = (typeof ctx?.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId
  if (!sessionId || sessionId === 'global' || rootId !== sessionId || !isChiefSessionEnabled(loadChiefState(), sessionId)) {
    return {
      httpStatus: 403,
      payload: { ok: false, speaker: 'chief_router', error: '请先启用当前对话中的参谋长。' },
    }
  }

  /** @type {Record<string, any> | null} */
  let base = null
  if (body.resultBase) {
    base = resultLibrary(sessionId, { ...body.resultBase, action: 'open' })
    if (base.book.revision !== body.resultBase.revision) {
      return {
        httpStatus: 400,
        payload: { ok: false, speaker: 'chief_router', error: '作品已更新，请重新打开' },
      }
    }
  }

  const generate = opts => callChiefLlm(chiefDeps, opts)
  const fresh = !base && !body.previousResult && !quickAction && !body.voiceChat &&
    !body.images?.length && (!body.target || body.target === 'auto') && rawText.length <= 1800

  let existingRun = null
  try {
    existingRun = controlTeam(sessionId, { action: 'read' }, generate, canRun).run
  } catch {}
  const hasActiveTeam = Boolean(existingRun && ['running', 'decision'].includes(existingRun.status))
  const runAllowed = Boolean(canRun())
  const native = fresh && runAllowed ? nativeExecutor(chiefDeps, sessionId) : null
  const canAutoTeam = Boolean(fresh && runAllowed && !hasActiveTeam)
  const started = Date.now()
  const readView = () => getChiefView(chiefDeps, sessionId, { autoSummarize: false, chatTriggered: false }).catch(() => null)

  // 1) Natural-language answer to a pending decision
  if (fresh && runAllowed && existingRun?.status === 'decision') {
    const matched = matchDecisionChoice(rawText, existingRun.decision?.choices)
    if (matched) {
      let answerChatId = ''
      const answered = controlTeam(
        sessionId,
        { action: 'answer', id: existingRun.id, answer: matched },
        generate,
        canRun,
        undefined,
        native || null,
        null,
        started,
        res => attachDeliveredMetaToLatestChat(sessionId, res, null, answerChatId),
      )
      const reply = '已按你的选择「' + matched + '」继续处理，完成后会直接交付给你。'
      const savedTurn = persistSimpleTurn(sessionId, rawText, reply)
      answerChatId = savedTurn?.id || ''
      const view = await readView()
      return {
        httpStatus: 200,
        payload: {
          ok: true,
          speaker: 'chief_router',
          route: 'decision_answer',
          reply,
          teamRun: answered.run,
          ...(view ? { view } : {}),
        },
      }
    }
  }

  // 2) Explicit collaboration brief OR multi-constraint scheduleBrief
  const collabBrief = fresh ? extractExplicitCollabBrief(rawText) : ''
  const candidateBrief = collabBrief || rawText
  const wantsCollab = Boolean(fresh && (collabBrief || scheduleBrief(rawText)))
  if (wantsCollab) {
    const conflict = infeasibleBrief(teamRules(candidateBrief))
    if (conflict) {
      persistSimpleTurn(sessionId, rawText, conflict, { actions: ['已核对约束'] })
      const view = await readView()
      return {
        httpStatus: 200,
        payload: {
          ok: true,
          speaker: 'chief_router',
          route: 'conflict',
          reply: conflict,
          actionBadges: ['已核对约束'],
          ...(view ? { view } : {}),
        },
      }
    }
    if (canAutoTeam) {
      let collabChatId = ''
      const startedRun = controlTeam(
        sessionId,
        { action: 'start', text: candidateBrief },
        generate,
        canRun,
        undefined,
        native || null,
        null,
        started,
        res => attachDeliveredMetaToLatestChat(sessionId, res, null, collabChatId),
      )
      const reply = '已收到，正在处理，完成后会直接交付给你。'
      const savedTurn = persistSimpleTurn(sessionId, rawText, reply)
      collabChatId = savedTurn?.id || ''
      const view = await readView()
      return {
        httpStatus: 200,
        payload: {
          ok: true,
          speaker: 'chief_router',
          route: collabBrief ? 'team_collab' : 'team_auto',
          reply,
          teamRun: startedRun.run,
          ...(view ? { view } : {}),
        },
      }
    }
  }

  // 3) Deterministic zero-cost allocation shortcut
  if (fresh && runAllowed) {
    const alloc = localAllocation(rawText)
    if (alloc && alloc.artifact) {
      let resultMeta = null
      let delivered = null
      let artifactError = ''
      try {
        if (!isChiefSessionEnabled(loadChiefState(), sessionId)) throw Error('会话已停用')
        const saved = /** @type {Record<string, any>} */ (resultLibrary(sessionId, { action: 'save', intent: { rules: teamRules(rawText), decisions: confirmedDecisions(rawText), checks: [], locks: [] } }, alloc.artifact))
        resultMeta = { book: saved.book, version: saved.version, focus: saved.intent?.focus }
        delivered = { id: saved.book.id, version: saved.version, title: alloc.artifact.title }
      } catch {
        artifactError = '未写入作品库，可能存在版本冲突或存储不足。请先导出本次结果，再重新打开作品。'
      }
      persistSimpleTurn(sessionId, rawText, alloc.reply, { actions: alloc.actionBadges || [], delivered })
      const view = await readView()
      return {
        httpStatus: 200,
        payload: {
          ...alloc,
          speaker: 'chief_router',
          route: 'local_allocation',
          ...(resultMeta ? { resultMeta } : {}),
          ...(artifactError ? { artifactError } : {}),
          ...(view ? { view } : {}),
        },
      }
    }
  }

  // 4) General Chief router (always forcedTarget: 'auto' for single outward voice)
  const out = await askOrCommandChief(chiefDeps, {
    autoTeam: canAutoTeam,
    interactiveResult: true,
    previousResult: base?.spec || body.previousResult,
    sessionId,
    text: typeof body.text === 'string' ? body.text : '',
    forcedTarget: 'auto',
    forcedMode: typeof body.mode === 'string' ? body.mode : 'steer',
    quickAction: typeof body.quickAction === 'string' ? body.quickAction.trim().slice(0, 40) : '',
    images: Array.isArray(body.images) ? body.images : [],
    voiceChat: Boolean(body.voiceChat),
    voiceTranscriptId: typeof body.voiceTranscriptId === 'string' ? body.voiceTranscriptId.trim() : '',
  })

  if (!out || typeof out !== 'object') {
    return { httpStatus: 400, payload: { ok: false, speaker: 'chief_router', error: '未能完成处理，请重试。' } }
  }

  out.speaker = 'chief_router'

  if (out.ok && out.delegation && canAutoTeam) {
    const delegatedChatId = out.view?.chat?.at(-1)?.id || ''
    out.teamRun = controlTeam(
      sessionId,
      { action: 'start', text: rawText },
      generate,
      canRun,
      undefined,
      native || null,
      out.delegation,
      started,
      res => attachDeliveredMetaToLatestChat(sessionId, res, null, delegatedChatId),
    ).run
    delete out.delegation
    out.route = 'team_delegated'
  }

  let resultIntent
  if (fresh && out.ok && out.artifact) {
    const rules = teamRules(rawText)
    applyLocalPresentation(out.artifact, rules)
    const { errors, passed } = verifyTeam(out.artifact, rules)
    const extra = auditChecks(out.artifact, out.checks)
    errors.push(...extra.errors)
    passed.push(...extra.passed)
    const constraints = out.checks || []
    resultIntent = { rules, decisions: confirmedDecisions(rawText), checks: constraints, locks: [] }
    delete out.checks
    if (errors.length && canAutoTeam && extra.targets.length) {
      const repairChatId = out.view?.chat?.at(-1)?.id || ''
      out.teamRun = controlTeam(
        sessionId,
        { action: 'start', text: rawText },
        generate,
        canRun,
        undefined,
        native || null,
        { candidate: out.artifact, constraints },
        started,
        res => attachDeliveredMetaToLatestChat(sessionId, res, null, repairChatId),
      ).run
      delete out.artifact
      out.reply = '已保留候选结果，正在修正细节问题。'
      out.route = 'team_repair'
    } else if (errors.length) {
      delete out.artifact
      out.reply = out.artifactError = '未能交付，内容核对未通过：' + errors.join('；')
      out.route = 'validation_failed'
    } else if (passed.length) {
      out.actionBadges = [...(out.actionBadges || []), '已核对 ' + passed.length + ' 项']
    }
  }

  if (out.ok && out.artifact) {
    try {
      if (!isChiefSessionEnabled(loadChiefState(), sessionId)) throw Error('会话已停用')
      const saved = /** @type {Record<string, any>} */ (resultLibrary(
        sessionId,
        base ? { id: base.book.id, version: base.version, revision: base.book.revision, action: 'save' } : { action: 'save', intent: resultIntent },
        out.artifact,
      ))
      out.resultMeta = { book: saved.book, version: saved.version, focus: saved.intent?.focus }
      attachDeliveredMetaToLatestChat(
        sessionId,
        { id: saved.book.id, version: saved.version, title: out.artifact.title },
        out.view || null,
      )
      out.route = 'artifact'
    } catch (error) {
      if (base && /^(与保留条件冲突|已锁定|行结构已变化)/.test(error.message)) {
        delete out.artifact
        out.reply = out.artifactError = error.message
        out.route = 'validation_failed'
      } else {
        out.artifactError = '未写入作品库，可能存在版本冲突或存储不足。请先导出本次结果，再重新打开作品。'
      }
    }
  }

  if (!out.route) {
    out.route = (Array.isArray(out.pendingApprovals) && out.pendingApprovals.length > 0) || out.elevationRequested
      ? 'approval'
      : ((Array.isArray(out.relays) && out.relays.some(r => r && r.ok)) ? 'lead_dispatch' : 'reply')
  }

  return {
    httpStatus: out.ok ? 200 : 400,
    payload: out,
  }
}
