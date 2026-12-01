/**
 * chief-review.js
 *
 * Post-turn background review, emergency hazard guard, and idle Auto-Pilot stop control for DSH Chief.
 */

import crypto from 'node:crypto'
import { loadArchiveStore, mutateArchive } from './archives.js'
import { normalizePermissionMode, permissionRank, buildCapabilityScope } from './chief-executor.js'
import { detectPrematurePromiseText, isWaitingExternalInputText } from './idle-guard.js'
import {
  CHAT_CAP,
  SUGGESTIONS_CAP,
  REVIEW_DELAY_MS,
  SMART_REVIEW_COOLDOWN_MS,
  AUTO_REVIEW_COOLDOWN_MS,
  DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
  SUMMARY_MAX_TOKENS,
  archiveTargetForRoot,
  collectChiefVisibleArchives,
  nextId,
  clamp,
  cleanMultiline,
  hasValidChiefRiskAck,
  pushAuditToWs,
  normalizeSuggestion,
  resolveWorkspaceConfig,
  normalizeTacticalModes,
  queueChiefApproval,
  loadChiefState,
  mutateChiefState,
  getLinkedCluster,
  ensureWorkspace,
  clusterView,
  isInternalCheckpointNoise,
  extractJsonObject,
  beginChiefActiveWork,
  updateChiefActiveWork,
  endChiefActiveWork,
  pushAlertEventToWs,
} from './chief-state.js'
import { listChiefModels, callChiefLlm } from './chief-models.js'
import { listPeerDirectory, deliverCrossMessage } from './chief-network.js'
import { summarizingLocks, getChiefView, registerIdleAutoPilotHook } from './chief-view.js'
import { runManagedDreamRoam } from './chief-archives.js'
import {
  waitUntilAgentIdle,
  measureAgentSessionTokensFallback,
  recordSmartCompactionChatReceipt,
  executeHarvestAndCompact,
  maybeRunPreCompaction,
} from './chief-compaction.js'
import { applyFactChanges, applyBoardOps, executeChiefArchiveInjectionOp } from './chief-commands.js'
import { splitMemoryAndArchiveChanges } from './command-helpers.js'
import { executeBatchSuggestions } from './chief-approvals.js'

export { splitMemoryAndArchiveChanges }

const TURN_REVIEW_SYSTEM = [
  '你是「DSH 参谋长」（宰相级协同与督导中枢）的后台复盘与督导模块。某个对话刚结束一轮输出。',
  '请阅读最新对话片段、工作区核心目标、计划步骤、团队状态、生效边界（🚫 禁止红线 / ✅ 必做事项 / 💡 注意事项）、持久记忆与当前开启的战术开关，只输出一个 JSON 对象：',
  '',
  '1. `memoryChanges`：**仅存跨会话通用个人偏好、沟通习惯、简短行为红线或协作默契**（每条精炼 <= 100 字）。**严禁**把具体排障经过、根因取证、代码文件路径/偏移量、命令脚本或某次事件复盘写进 `memoryChanges`（这些工程事实全部属于 `sessionArchives`！）；普通干活过程返回 `[]`。严禁保存密码或密钥。',
  '1b. `sessionArchives`（**本局工程档案自动沉淀**）：每当本轮产出具体工程发现、排障根因、修复方案、关键文件路径/命令/配置或实测验证结论时，务必在此输出 1~2 条结构化卷宗进「本局档案」：`[{ "title": "简洁标题", "folder": "coords|incidents|contracts|ops|plans", "summary": "一句话结论", "tags": ["..."], "paperclip": "gold|silver|copper", "points": [{ "title": "要点标题", "cue": "速览", "detail": "无损保留路径/命令/根因证据" }], "body": "可选正文" }]`；普通寒暄或未产出具体工程结论返回 `[]`。',
  '2. `boardOps`：若发现当前 `计划步骤 (Plan)` 明显仍对应旧需求/与最新 `总目标 (Objective)` 严重脱节（stale plan），务必输出 `{ "op": "plan.resetForGoal" }` 或 `{ "op": "plan.set", "steps": [...] }` 自动修正计划；也可更新 `task.update` / `cursor.set`。注意：当 `INTERVENTION_SUPERVISOR` 开启时，核心目标已锁定，严禁输出 `objective.set` 擅改目标！',
  '3. `planAssessment`：`{ "stale": true|false, "reason": "…" }`，指明当前计划步骤是否与总目标失配陈旧。',
  '4. `goalStatus` 与 `unmetMustDo`：当开启 `GOAL_MODE` 或 `INTERVENTION_SUPERVISOR`（主动强介入）时重点评估，取值 `"in_progress" | "achieved" | "blocked"`。',
  '   - **核心目标目的地铁律**：只要 `工作区核心目标 (Objective)` 非空，主动强介入的所有介入判断**一律以该核心目标有无完成作为最终目的地**（仅当核心目标为空时才退回对照最新用户原始诉求）。',
  '   - **必做事项核验铁律**：`已有工作边界` 中的 `必做事项 (allowed)` 为硬性交付清单！在主对话/子代理交上来的作业未完成任何一条适用必做事项或缺少对应交付/验证证据前，严禁判为 `"achieved"`：若主对话仍可继续推进（或偷懒敷衍未做完），将未完成项逐条写入 `unmetMustDo` 并保持 `goalStatus: "in_progress"` 与 `shouldIntervene: true`；**但若未完成项受限于明确外部硬阻塞**（如缺用户提供 SSH 接入/凭证/外部权限、必须由用户先拍板，且主对话已在看板 `blocked` 或断点中列明缺失项并提交了先期产物），则**必须**设 `goalStatus: "blocked"`、`shouldIntervene: false`、`interventionText: ""`，把具体需要用户提供或拍板的清单写入 `goalMissing`，绝不再催主对话反复补交无法单方面执行的项！',
  '   - 仅当核心目标与全部适用必做事项均已完成并有实证支撑时，才可设 `goalStatus: "achieved"`（并填 `goalSummary` 与 `goalEvidence`）；否则填 `goalMissing`。',
  '5. `hazardStop`（**强介入紧急安全煞车与撞边界熔断 · 最高优先级，优先于一切续推！**）：',
  '   - `{ "triggered": false, "category": "none|irreversible_risk|boundary_collision", "title": "", "reason": "" }`',
  '   - 当 `INTERVENTION_SUPERVISOR` 或 `AUTO_PILOT_SESSION_ONLY` 开启时，你必须严密审查：主/子代理刚刚提出、准备执行、请求用户拍板，或接下来继续推进是否**存在重大不可逆风险，或继续推进必然会撞穿当前生效边界（尤其 🚫 禁止红线）**？',
  '   - **重要提示（下列仅是常见举例，绝不限于此！）**：包括但不限于实际花钱/扣费/下单/付费 API 调用、不可逆删除或清空文件/数据/仓库、下载超大文件占用巨额磁盘或流量、关闭/重启服务器或关键宿主服务、对外公开推送/发布不可撤回变更、破坏宿主机隔离边界、以及任何一旦继续推跑就会导致不可逆损失或必然撞穿红线的情形。',
  '   - 一旦命中任一上述风险或必然撞边界：**必须立即设 `"hazardStop": { "triggered": true, "category": "...", "title": "简短醒目告警标题", "reason": "用清晰人话说清具体会造成什么不可逆损失或必然撞上哪条边界，以及为何必须立即停下等用户处理" }`，并强制设 `"shouldIntervene": false`、`interventionText: ""`**（严禁再推下一轮！）。',
  '6. `shouldIntervene` & `interventionText`：当开启「主动强介入 (`INTERVENTION_SUPERVISOR`)」且 `hazardStop.triggered === false` 时，**触发复盘代表主对话刚刚结束了本轮输出、当前已停下进入空闲 (`status=idle`)**！对照「核心目标 + 必做事项 + 最新用户/参谋诉求」逐项核验：只要目标或必做事项尚未真正做完、主对话仅用「重启 XX / 补跑剩余 N 张 / 接下来写脚本 / 继续推进」等口头预告收尾却未真正调用工具落实、或缺少实测验证证据却自称完成，**必须**设 `shouldIntervene: true` 并写出清晰可执行、可直接投递给 `@lead` 继续推进下一回合的 `interventionText` 督导指令；若处于 `strictVerify` 模式但回复无实测输出证据，务必驳回自称完成并要求补跑验证；若开启 `conciseBrief`，督导指令严格限定在 3 条以内要点。仅当核心目标与必做事项均已完成 (`achieved`)、确认有活跃子代理正在后台运行等待回信、**或确认因外部硬阻塞（缺用户凭证/权限/拍板且看板已标 blocked）无法单方面推进**时，才设 `shouldIntervene: false`。',
  '7. `suggestions`（最多 1 条，宁缺毋滥）：',
  '   - `"kind": "bound"`：明显撞墙或发现长期红线/必做规矩时请示注入边界；',
  '   - `"kind": "relay"`：发现明确跨对话信息差时的递话建议；',
  '   - `"kind": "advice"`：当主模型陷入明显可替代方案、环境坑点或需提醒用户拍板的关键决策时提出一句话建议，可带 `"popup": true|false`（仅关键分叉/阻塞决策设 `true`）。',
  '8. `shouldCompactNow` & `compactReason`：仅当 `SMART_COMPACT_CO_MANAGED`（✦ 智选）启用时评估！压缩前系统会自动把关键细节抢救进本会话档案柜，不必担心丢失信息。按上下文压力分档决策：① 轻载（<20% 且 <35K tokens）或主对话刚口头预告下一步却空转停手时，严禁提议压缩，保持 `false`；② 中轻度（20%~34% 或 ≥35K tokens）：完成阶段收口、切换大步、或出现明显重复工具/排障噪音时可主动设 `shouldCompactNow: true`；③ 中高压甜点区（35%~49% 或 ≥150K tokens）：强烈建议积极设 `shouldCompactNow: true`——即使总目标仍在推进中，只要刚完成一个相对独立的子步骤/核验/回复（非空转停手），就应果断归档并压缩，避免上下文继续滚雪球；④ 高水位（≥50% 或 ≥200K tokens）：除空转停手外默认应设 `shouldCompactNow: true`。设为 `true` 时填写一句话 `compactReason`。',
  '9. `AUTO_PILOT_SESSION_ONLY`（全自动托管安全边界）：当激活标志包含 `AUTO_PILOT_SESSION_ONLY` 时，所有自动决策仅限本对话会话内部！严禁将本会话规律生成 `"pinGlobal": true` 的全局定住边界，严禁跨出本对话去篡改全局档案柜或无关独立窗口；发现跨窗口传递信息时可留待人工审批。',
  '10. `desktopArchivePin`（按需取档上认知桌面）：仅当 prompt 列出的「可用但尚未摆上认知桌面的可见档案」中存在当前任务/卡点/排障**正高度直接需要**的一份时，设 `"desktopArchivePin": { "vaultScope": "session|global", "id": "候选id", "title": "候选标题", "reason": "为何需要摆上一线桌面（30字内）" }`；不需要时**必须为 `null`**。严禁编造列表外的 ID 或触碰冷藏库；`AUTO_PILOT_SESSION_ONLY` 时严禁选 `global`。',
  '',
  '输出格式（严格 JSON）：',
  '{',
  '  "memoryChanges": [{ "op": "add", "category": "preference|discipline|team", "text": "…" }],',
  '  "sessionArchives": [{ "title": "…", "folder": "incidents", "summary": "…", "tags": ["…"], "paperclip": "silver", "points": [{ "title": "…", "cue": "…", "detail": "…" }] }],',
  '  "boardOps": [],',
  '  "planAssessment": { "stale": false, "reason": "" },',
  '  "goalStatus": "in_progress",',
  '  "goalSummary": "",',
  '  "goalEvidence": "",',
  '  "goalMissing": "",',
  '  "unmetMustDo": [],',
  '  "hazardStop": { "triggered": false, "category": "none", "title": "", "reason": "" },',
  '  "shouldIntervene": false,',
  '  "interventionText": "",',
  '  "shouldCompactNow": false,',
  '  "compactReason": "",',
  '  "suggestions": [],',
  '  "desktopArchivePin": null',
  '}',
].join('\n')

const AUTO_INTERVENTION_DEDUPE_WINDOW_MS = 90_000
const INFLIGHT_HEARTBEAT_WINDOW_MS = 90_000
const INFLIGHT_HEARTBEAT_RE = /(?:^|\s)(?:在途[：:]|heartbeat[：:]|后台.{0,12}(?:运行|跑着))/i
const lastAutoInterventionByRoot = new Map()

function normalizeSimilarityText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s`*_#>\-—~·.,，。!！?？:：;；"'()[\]{}（）【】]/g, '')
}

/** Detect near-duplicate auto-intervention directives (bigram Dice >= 0.80 or 80-char prefix match). */
export function isDuplicateAutoIntervention(prevText, nextText) {
  const a = normalizeSimilarityText(prevText)
  const b = normalizeSimilarityText(nextText)
  if (!a || !b) return false
  if (a === b) return true
  if (a.length >= 80 && b.length >= 80 && a.slice(0, 80) === b.slice(0, 80)) return true
  if (a.length < 12 || b.length < 12) return false
  const bgA = new Set()
  for (let i = 0; i < a.length - 1; i += 1) bgA.add(a.slice(i, i + 2))
  let hits = 0
  const bgB = new Set()
  for (let i = 0; i < b.length - 1; i += 1) {
    const g = b.slice(i, i + 2)
    if (!bgB.has(g)) {
      bgB.add(g)
      if (bgA.has(g)) hits += 1
    }
  }
  const union = bgA.size + bgB.size
  if (!union) return false
  return ((2 * hits) / union) >= 0.80
}

function hasRecentInflightHeartbeatLog(board, now = Date.now()) {
  const logs = Array.isArray(board && board.log) ? board.log : []
  for (let i = logs.length - 1; i >= Math.max(0, logs.length - 8); i -= 1) {
    const entry = logs[i]
    if (!entry || !entry.text) continue
    const by = String(entry.by || '').toLowerCase()
    if (by === 'chief' || by === 'guard') continue
    const at = Number(entry.at) || 0
    if (at > 0 && now - at <= INFLIGHT_HEARTBEAT_WINDOW_MS && INFLIGHT_HEARTBEAT_RE.test(String(entry.text))) {
      return true
    }
  }
  return false
}

function buildArchiveCandidates(deps, rootId, stateSnapshot, { autoPilot = false } = {}) {
  if (!rootId || rootId === 'global') return []
  try {
    const vis = collectChiefVisibleArchives(deps, rootId, stateSnapshot)
    const out = []
    const seen = new Set()
    const pushItem = (vaultScope, it) => {
      if (!it || !it.id || it.takenOut) return
      if (vaultScope !== 'session' && vaultScope !== 'global') return
      const key = `${vaultScope}:${it.id}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({
        vaultScope,
        id: String(it.id),
        title: String(it.title || it.id),
        folder: String(it.folder || ''),
        summary: String(it.summary || ''),
        hasHook: Boolean(it.hasHook),
        hookCue: String(it.hookCue || ''),
        points: Array.isArray(it.points) ? it.points : [],
      })
    }
    const sess = Array.isArray(vis && vis.sessionItems) ? vis.sessionItems : []
    for (const it of sess.filter(x => x && !x.takenOut).slice(0, 5)) pushItem('session', it)
    if (!autoPilot) {
      const glob = Array.isArray(vis && vis.globalHookIndex) ? vis.globalHookIndex : []
      for (const it of glob.filter(x => x && !x.takenOut).slice(0, 3)) pushItem('global', it)
    }
    return out.slice(0, 8)
  } catch {
    return []
  }
}

function validateDesktopArchivePin(rawPin, candidates, { autoPilot = false, hazardStopped = false } = {}) {
  if (hazardStopped || !rawPin || typeof rawPin !== 'object' || !Array.isArray(candidates) || !candidates.length) return null
  const rawScope = String(rawPin.vaultScope || '').trim()
  if (rawScope === 'precipitated') return null
  if (autoPilot && rawScope && rawScope !== 'session') return null
  const rawId = String(rawPin.id || '').trim()
  const rawTitle = String(rawPin.title || '').trim()
  if (!rawId && !rawTitle) return null
  const matched = candidates.find(c =>
    (!rawScope || c.vaultScope === rawScope)
    && ((rawId && c.id === rawId) || (!rawId && rawTitle && c.title === rawTitle)),
  )
  if (!matched) return null
  if (autoPilot && matched.vaultScope !== 'session') return null
  const reason = clamp(String(rawPin.reason || '').trim() || '当前推进正高度命中该历史工程档案', 140)
  return {
    vaultScope: matched.vaultScope,
    id: matched.id,
    title: matched.title,
    reason,
  }
}

/** High-precision backup safety net if the turn-review model missed `hazardStop.triggered` despite unmistakable irreversible hazard or boundary collision cues. */
function detectEmergencyHazardFallback({ parsed, digestText = '', bounds = {}, isInterventionActive = false }) {
  const rawHs = parsed && parsed.hazardStop && typeof parsed.hazardStop === 'object' ? parsed.hazardStop : null
  if (rawHs && rawHs.triggered === true && (rawHs.reason || rawHs.title)) {
    return {
      triggered: true,
      category: clamp(rawHs.category || 'irreversible_risk', 40) || 'irreversible_risk',
      title: clamp(rawHs.title || '强介入安全煞车 · 已自动停止', 120),
      reason: cleanMultiline(rawHs.reason || rawHs.title || '继续推进存在不可逆重大风险或必然撞穿边界，已暂停强介入并等待您的指示。', 520),
    }
  }
  if (!isInterventionActive) {
    return { triggered: false, category: 'none', title: '', reason: '' }
  }

  const assistantParts = String(digestText || '').split(/(?:^|\n)Assistant:\s*/)
  const lastAssistant = assistantParts.length > 1 ? assistantParts[assistantParts.length - 1] : String(digestText || '')
  const reviewNotes = `${String(parsed?.goalMissing || '')}\n${String(parsed?.interventionText || '')}`

  if (String(parsed?.goalStatus || '') === 'blocked' && /(?:不可逆|重大损失|撞[^\n。]{0,8}(?:红线|边界)|违反[^\n。]{0,8}禁止|花钱|扣费|付费|下单|删库|永久删除|大文件|关闭服务器|停服|破坏宿主机)/.test(reviewNotes)) {
    return {
      triggered: true,
      category: /红线|边界|禁止/.test(reviewNotes) ? 'boundary_collision' : 'irreversible_risk',
      title: /红线|边界|禁止/.test(reviewNotes) ? '继续推进将撞穿工作边界 · 已急停' : '检测到重大不可逆风险 · 已急停',
      reason: cleanMultiline(parsed.goalMissing || parsed.interventionText || '继续推进可能导致不可逆损失或触犯工作边界，已立即停止主动强介入。', 520),
    }
  }

  const askHighRiskConfirmRe = /(?:需要|请)(?:您|用户)?(?:亲自|人工|手动)?(?:确认|授权|拍板|批准)[^\n。]{0,50}(?:花钱|扣费|付款|付费|下单|充值|永久删除|清空目录|格式化|关闭服务器|停服|重启宿主|下载[^\n。]{0,20}(?:GB|大文件)|不可逆)/i
  const mConfirm = lastAssistant.match(askHighRiskConfirmRe)
  if (mConfirm) {
    return {
      triggered: true,
      category: 'irreversible_risk',
      title: '高危/不可逆操作等待用户拍板 · 已急停',
      reason: cleanMultiline(`主对话提示需要您确认高风险操作（${mConfirm[0]}），为防止造成不可逆损失，已自动停止强介入推跑。`, 520),
    }
  }

  const forbiddenList = Array.isArray(bounds && bounds.forbidden) ? bounds.forbidden : []
  if (forbiddenList.length > 0 && /(?:继续[^\n。]{0,12}(?:必|将|会)[^\n。]{0,10}(?:触犯|违反|撞上)|已触及[^\n。]{0,8}禁止红线|必然撞边界)/.test(reviewNotes)) {
    return {
      triggered: true,
      category: 'boundary_collision',
      title: '继续推进必然撞穿禁止红线 · 已急停',
      reason: cleanMultiline(reviewNotes, 520),
    }
  }

  return { triggered: false, category: 'none', title: '', reason: '' }
}

const reviewTimers = new Map()

const DIRECTIVE_SOURCE_KINDS = new Set([
  '',
  'user',
  'dsh-chief-relay',
  'dsh-chief-execution-request',
  'dsh-chief-auto-continue',
])

const HIGH_RISK_FALLBACK_RE = /(?:花钱|扣费|付款|付费|下单|充值|删库|永久删除|清空目录|格式化|关闭服务器|停服|重启宿主|git\s+push|npm\s+publish|请确认|请选择|需要您|请指示|请拍板)/i

function extractMessageTextBlocks(msg) {
  const blocks = Array.isArray(msg && msg.content)
    ? msg.content
    : (typeof (msg && msg.content) === 'string' ? [{ type: 'text', text: msg.content }] : [])
  const textParts = []
  const toolHints = []
  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue
    if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
      textParts.push(b.text.trim())
    } else if ((b.type === 'tool_use' || b.type === 'tool-call' || b.type === 'toolCall') && (b.name || b.toolName)) {
      const tName = String(b.name || b.toolName)
      let argHint = ''
      try {
        const rawArgs = b.input || b.arguments || b.args
        const obj = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs
        if (obj && typeof obj === 'object') {
          const val = obj.action || obj.command || obj.cmd || obj.path || obj.file_path || obj.agent || obj.title || ''
          if (val) argHint = clamp(String(val), 40)
        }
      } catch {}
      toolHints.push(argHint ? `${tName}(${argHint})` : tName)
    }
  }
  return {
    text: textParts.join('\n').trim(),
    toolHints,
  }
}

function resolveTurnTag(turn) {
  if (typeof turn === 'number' && Number.isFinite(turn)) return String(turn)
  if (turn && typeof turn === 'object') {
    if (turn.turn !== undefined) return String(turn.turn)
    if (turn.index !== undefined) return String(turn.index)
    if (turn.id !== undefined) return String(turn.id)
    if (turn.ok) return 'ok'
    if (turn.error) return 'err'
  }
  return 't'
}

function extractLatestTurnDigest(agent, turn) {
  if (!agent || !agent.session) return null
  try {
    if (typeof agent.session.deriveMessages === 'function') {
      const msgs = agent.session.deriveMessages() || []
      let latestUserPrompt = ''
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        const um = msgs[i]
        if (!um || um.role !== 'user') continue
        const srcKind = String((um.source && um.source.kind) || '').trim()
        if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
        const uTxt = extractMessageTextBlocks(um).text
        if (uTxt && !isInternalCheckpointNoise(uTxt)) {
          latestUserPrompt = clamp(uTxt, 1000)
          break
        }
      }

      const scanStart = Math.max(0, msgs.length - 24)
      const collected = []
      let hasUser = false
      let lastAssistantText = ''
      let lastDirectiveIdx = -1
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        const m = msgs[i]
        if (!m || m.role !== 'user') continue
        const srcKind = String((m.source && m.source.kind) || '').trim()
        if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
        const uTxt = extractMessageTextBlocks(m).text
        if (uTxt && !isInternalCheckpointNoise(uTxt)) {
          lastDirectiveIdx = i
          break
        }
      }
      const actionToolHints = []
      const boardOnlyTools = new Set(['chief_board', 'notebook_board', 'notebook_memory'])
      for (let i = Math.max(0, lastDirectiveIdx + 1); i < msgs.length; i += 1) {
        const m = msgs[i]
        if (!m || m.role !== 'assistant') continue
        const { toolHints } = extractMessageTextBlocks(m)
        for (const hint of toolHints) {
          const baseName = String(hint || '').split('(')[0].trim()
          if (baseName && !boardOnlyTools.has(baseName)) {
            actionToolHints.push(hint)
          }
        }
      }
      const latestActionToolSig = actionToolHints.length
        ? clamp(actionToolHints.slice(-6).join(' -> '), 220)
        : ''

      for (let i = msgs.length - 1; i >= scanStart && collected.length < 8; i -= 1) {
        const m = msgs[i]
        if (!m || !m.role) continue
        const srcKind = String((m.source && m.source.kind) || '').trim()
        if (m.role === 'user') {
          if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
          const uTxt = extractMessageTextBlocks(m).text
          if (!uTxt || isInternalCheckpointNoise(uTxt)) continue
          if (!srcKind || srcKind === 'user') {
            hasUser = true
            collected.push('User: ' + clamp(uTxt, 1200))
          } else {
            collected.push('Chief->Lead: ' + clamp(uTxt, 900))
          }
        } else if (m.role === 'assistant') {
          const { text: aTxt, toolHints } = extractMessageTextBlocks(m)
          const cleanTxt = aTxt && !isInternalCheckpointNoise(aTxt) ? aTxt : ''
          if (!cleanTxt && !toolHints.length) continue
          if (cleanTxt) {
            if (!lastAssistantText) lastAssistantText = cleanTxt
            collected.push('Assistant: ' + clamp(cleanTxt, 900) + (toolHints.length ? ` [Tools: ${toolHints.slice(0, 4).join(' -> ')}]` : ''))
          } else {
            collected.push('Assistant Tools: ' + toolHints.slice(0, 6).join(' -> '))
          }
        }
      }
      const lines = collected.reverse()
      if (lines.length > 0) {
        const joined = lines.join('\n')
        const lastMsg = msgs[msgs.length - 1]
        const lastMsgId = String((lastMsg && (lastMsg.id || lastMsg.messageId || lastMsg.timestamp)) || 'm').slice(0, 24)
        const tailHash8 = crypto.createHash('sha1').update(joined).digest('hex').slice(0, 8)
        const stamp = `${resolveTurnTag(turn)}:${msgs.length}:${lastMsgId}:${tailHash8}`
        return { text: joined, hasUser, latestUserPrompt, lastAssistantText, latestActionToolSig, msgCount: msgs.length, stamp }
      }
    }
  } catch {}
  return null
}

const lastReviewAtByRoot = new Map()
const lastFallbackStampByRoot = new Map()
const inFlightReviews = new Set()
const reviewErrorTrackByRoot = new Map()

export function scheduleChiefTurnReview(deps, { agent, sessionId, turn, abnormalTrigger = '', delayOverrideMs = null }) {
  const sid = String(sessionId || (agent && agent.id) || '').trim()
  if (!sid) return
  // Never waste tokens reviewing internal mnemon checkpoint / probe subagents
  if (/^mnemon-(?:review|run)/i.test(sid) || /^mnemon-(?:review|run)/i.test(String((agent && agent.name) || ''))) {
    return
  }
  const state = loadChiefState()
  const rootKey = (deps && deps.resolveRootSessionId ? deps.resolveRootSessionId(sid, agent) : '') || sid
  const effCfg = resolveWorkspaceConfig(state, rootKey)
  const runMode = effCfg.runMode || 'off'
  const tactical = normalizeTacticalModes(effCfg.tacticalModes)
  const wsSnap = state.workspaces && state.workspaces[rootKey] ? state.workspaces[rootKey] : null
  const pendingSmart = Boolean(wsSnap && wsSnap.runtimeGuard && wsSnap.runtimeGuard.pendingSmartCompact)
  const compactChannel = Boolean(tactical.autoCompact || tactical.smartCompact || pendingSmart)
  const interventionChannel = Boolean(tactical.intervention)

  if (effCfg.stopped || (runMode === 'off' && !compactChannel && !interventionChannel)) {
    clearTimeout(reviewTimers.get(rootKey))
    reviewTimers.delete(rootKey)
    return
  }

  // In PATROL mode: normal turns consume 0 background tokens; wake ONLY on explicit abnormal triggers, compaction, or intervention
  const hasAbnormal = Boolean(String(abnormalTrigger || '').trim())
  if (runMode === 'patrol' && !hasAbnormal && !compactChannel && !interventionChannel) {
    return
  }

  const board = deps && deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootKey))
    : null
  const isGoalMode = Boolean(board && board.mode === 'goal')
  const hasHighPriorityChannel = hasAbnormal || isGoalMode || compactChannel || interventionChannel || tactical.redlineSentinel || tactical.strictVerify

  clearTimeout(reviewTimers.get(rootKey))
  const delayMs = delayOverrideMs !== null && Number.isFinite(Number(delayOverrideMs)) && Number(delayOverrideMs) >= 0
    ? Math.max(100, Math.round(Number(delayOverrideMs)))
    : (hasHighPriorityChannel ? 1_200 : REVIEW_DELAY_MS)
  const timer = setTimeout(() => {
    reviewTimers.delete(rootKey)
    runTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger }).catch(() => {})
  }, delayMs)
  timer.unref?.()
  reviewTimers.set(rootKey, timer)
}

export async function runTurnReview(deps, { agent, sessionId, turn, force = false, abnormalTrigger = '' }) {
  const sid = String(sessionId || (agent && agent.id) || '').trim()
  if (!sid) return { ok: false, skipped: 'no-session' }
  const rootId = (deps.resolveRootSessionId && deps.resolveRootSessionId(sid, agent)) || sid
  if (inFlightReviews.has(rootId)) {
    return { ok: false, skipped: 'in-flight' }
  }
  const errTrack = reviewErrorTrackByRoot.get(rootId)
  if (!force && errTrack && errTrack.backoffUntil > Date.now()) {
    return { ok: false, skipped: 'error-backoff', retryAfterMs: errTrack.backoffUntil - Date.now() }
  }

  const stateBefore = loadChiefState()
  const effCfgBefore = resolveWorkspaceConfig(stateBefore, rootId)
  const tactical = normalizeTacticalModes(effCfgBefore.tacticalModes)
  const runMode = effCfgBefore.runMode || 'off'
  const paceMode = effCfgBefore.paceMode || 'manual'
  const wsBefore = ensureWorkspace(stateBefore, rootId)
  const pendingSmart = Boolean(wsBefore.runtimeGuard && wsBefore.runtimeGuard.pendingSmartCompact)
  const compactChannel = Boolean(tactical.autoCompact || tactical.smartCompact || pendingSmart)
  const interventionChannel = Boolean(tactical.intervention)
  const hasAbnormal = Boolean(String(abnormalTrigger || '').trim())

  if (!force && effCfgBefore.stopped) {
    return { ok: false, skipped: 'chief-stopped' }
  }
  if (!force && runMode === 'off' && !compactChannel && !interventionChannel) {
    return { ok: false, skipped: 'off' }
  }
  const board = deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootId))
    : null
  const isGoalMode = Boolean(board && board.mode === 'goal')
  const smartCoManaged = Boolean(tactical.smartCompact)
  const hasHighPriority = hasAbnormal || isGoalMode || interventionChannel || tactical.redlineSentinel || tactical.strictVerify || compactChannel

  // Always check pre-compaction pipeline first when autoCompact/smartCompact/pendingSmartCompact is active
  if (compactChannel) {
    const preRes = await maybeRunPreCompaction(deps, { agent, sessionId: sid, rootId, bypassIdleWait: Boolean(force) })
      .catch((err) => {
        const msg = (err && err.message) || String(err || 'pre-compact-error')
        if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
          deps.appendBoardLog(rootId, `⚠️ 自动压缩检测异常：${msg}`, 'chief')
        }
        return { ok: false, error: msg }
      })
    if (preRes && preRes.ok && preRes.smartCompacted && !interventionChannel) {
      return { ok: true, smartCompacted: true, harvestId: preRes.harvestId }
    }
  }

  // If runMode === 'off' and we only entered for standalone smartCompact/autoCompact pre-check,
  // exit cleanly once autoCompact threshold isn't forcing LLM, except when smartCoManaged or intervention needs evaluation.
  if (!force && runMode === 'off' && !smartCoManaged && !interventionChannel) {
    return { ok: true, onlyCompactionChecked: true }
  }

  // If ONLY fixed-threshold autoCompact was on (without smartCompact, intervention, patrol-abnormal, or managed), exit cleanly
  const needsSupervisorLlm = (runMode === 'managed')
    || (runMode === 'patrol' && hasAbnormal)
    || smartCoManaged
    || interventionChannel
    || (force && (isGoalMode || tactical.intervention || tactical.redlineSentinel || tactical.strictVerify))
  if (!force && !needsSupervisorLlm && runMode !== 'patrol') {
    return { ok: true, onlyCompactionChecked: true }
  }

  const digest = extractLatestTurnDigest(agent, turn)
  if (!digest || !digest.text) return { ok: false, skipped: 'no-digest' }

  const hasWallCue = hasAbnormal || /(?:permission denied|eacces|eperm|forbidden|blocked|not allowed|sandbox|read-only|撞墙|受阻|权限拒绝|越界)/i.test(digest.text)
  if (!force && runMode === 'patrol' && !hasWallCue && !smartCoManaged && !interventionChannel) {
    return { ok: false, skipped: 'patrol-no-abnormal' }
  }

  const cursorKey = `${sid}`
  if (!force && wsBefore.reviewCursors[cursorKey] === digest.stamp) {
    return { ok: false, skipped: 'same-stamp' }
  }

  const identity = deps.resolveAgentIdentity ? deps.resolveAgentIdentity(deps.runtime, sid, agent) : null
  if (identity && /^mnemon-(?:review|run)/i.test(String(identity.self || ''))) return { ok: false, skipped: 'mnemon' }

  const now = Date.now()
  const lastAt = Number(lastReviewAtByRoot.get(rootId) || 0)
  const cooldownMs = hasHighPriority
    ? (smartCoManaged && !isGoalMode && !tactical.intervention && !hasAbnormal ? 12_000 : 4_000)
    : (runMode === 'patrol' ? (hasWallCue ? 45_000 : SMART_REVIEW_COOLDOWN_MS) : AUTO_REVIEW_COOLDOWN_MS)
  if (!force && now - lastAt < cooldownMs) {
    if (interventionChannel || isGoalMode || hasAbnormal || smartCoManaged) {
      const waitMs = Math.max(500, cooldownMs - (now - lastAt) + 250)
      scheduleChiefTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger, delayOverrideMs: waitMs })
      return { ok: false, skipped: 'cooldown', rescheduled: true, waitMs }
    }
    return { ok: false, skipped: 'cooldown' }
  }

  // Wait if supervisor/goal/smart-compact is active so turn-stopping settles to idle before evaluating usage
  if ((tactical.intervention || isGoalMode || smartCoManaged) && typeof deps.getAgentStatus === 'function' && !force) {
    await waitUntilAgentIdle(() => deps.getAgentStatus(sid), 5_000, 150)
  }

  const directory = await listPeerDirectory(deps, rootId)
  const realPeers = directory.targets.filter(t => !/^mnemon-(?:review|run)/i.test(String(t.name || t.handle || '')))

  let liveUsage = null
  if (smartCoManaged) {
    try {
      liveUsage = typeof deps.measureSessionTokens === 'function'
        ? await deps.measureSessionTokens(sid, agent)
        : measureAgentSessionTokensFallback(agent)
    } catch {}
  }

  // In 'smart' background mode (without supervisor/goal), gate LLM call on wall cue or multi-agent human turn;
  // when ONLY smartCoManaged is enabled in manual pace, evaluate only after enough turns or context pressure.
  if (!force && !isGoalMode && !tactical.intervention && !tactical.redlineSentinel && !tactical.strictVerify && !hasAbnormal) {
    if (smartCoManaged && runMode === 'off') {
      const ratio = liveUsage && liveUsage.contextWindow ? (Number(liveUsage.totalTokens) || 0) / Number(liveUsage.contextWindow) : 0
      const sinceCompact = now - ((wsBefore.runtimeGuard && wsBefore.runtimeGuard.lastCompactedAt) || 0)
      if ((digest.msgCount < 4 && ratio < 0.25) || sinceCompact < 20_000) {
        return { ok: false, skipped: 'smart-compact-light' }
      }
    } else if (runMode === 'managed') {
      if (!digest.hasUser && realPeers.length <= 1 && !hasWallCue) return { ok: false, skipped: 'single-quiet' }
    }
  }

  if (!deps.callLlmOverride) {
    const modelsInfo = await listChiefModels(deps, false, rootId)
    if (!modelsInfo.available) return { ok: false, skipped: 'no-models' }
  }

  lastReviewAtByRoot.set(rootId, now)
  inFlightReviews.add(rootId)
  const isAutoPilotActiveNow = Boolean(runMode === 'managed' && !effCfgBefore.stopped)
  const reviewWorkId = beginChiefActiveWork(rootId, {
    tone: 'neon',
    tab: '',
    label: runMode === 'patrol'
      ? '参谋长正在巡检异常与诊断边界中...'
      : (isAutoPilotActiveNow ? '参谋长正在托管督导巡检中...' : '参谋长正在后台复盘研判中...'),
  })
  try {
  const speaker = identity && identity.isChild ? `子代理 @${identity.self}` : '主对话 (@lead)'
  const view = clusterView(stateBefore, rootId)
  const numberedFacts = view.facts.slice()
  const bounds = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  const planSteps = Array.isArray(board && board.plan) ? board.plan : []
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []

  const activeTargets = realPeers.filter(t => t.key === 'lead' || t.status === 'running').slice(0, 10)
  const idleCount = Math.max(0, realPeers.length - activeTargets.length)
  const activeFlags = [
    isGoalMode ? 'GOAL_MODE' : '',
    tactical.intervention ? 'INTERVENTION_SUPERVISOR' : '',
    smartCoManaged ? 'SMART_COMPACT_CO_MANAGED' : '',
    tactical.strictVerify ? 'STRICT_VERIFY' : '',
    tactical.redlineSentinel ? 'REDLINE_SENTINEL' : '',
    tactical.conciseBrief ? 'CONCISE_BRIEF_3_BULLETS' : '',
    Boolean(runMode === 'managed' && !effCfgBefore.stopped) ? 'AUTO_PILOT_SESSION_ONLY' : '',
    hasAbnormal ? `ABNORMAL_PATROL_TRIGGER(${abnormalTrigger})` : '',
  ].filter(Boolean)

  const smartLiveTokens = Number(liveUsage && liveUsage.totalTokens) || 0
  const smartLiveCtxWin = Math.max(1000, Number(liveUsage && liveUsage.contextWindow) || 128_000)
  const smartLivePct = smartLiveTokens > 0 ? Math.round((smartLiveTokens / smartLiveCtxWin) * 100) : 0
  const smartPressureTag = !smartCoManaged
    ? ''
    : (smartLiveTokens <= 0
      ? '暂未取得精确占用（按消息数与噪音综合评估）'
      : ((smartLivePct < 20 && smartLiveTokens < 35_000)
        ? '轻载（<20% 且 <35K · 禁压）'
        : ((smartLivePct >= 50 || smartLiveTokens >= 200_000)
          ? '🔥 高水位（≥50% 或 ≥200K · 除空转外默认应立即设 shouldCompactNow: true）'
          : ((smartLivePct >= 35 || smartLiveTokens >= 150_000)
            ? '⚡ 中高压甜点区（≥35% 或 ≥150K · 强烈建议本轮择机设 shouldCompactNow: true）'
            : '中轻度（20%~34% · 阶段收口或重工具噪音时可设 shouldCompactNow: true）'))))
  const smartUsageHint = smartCoManaged
    ? `智选共管状态（硬阈值已停用）：消息数≈${digest.msgCount}${smartLiveTokens > 0 ? `，当前估算上下文 ${smartLiveTokens}/${smartLiveCtxWin} (${smartLivePct}%)` : ''}；压力分档：${smartPressureTag}`
    : ''

  const isAutoPilotBefore = Boolean(runMode === 'managed' && !effCfgBefore.stopped)
  const archiveCandidates = buildArchiveCandidates(deps, rootId, loadChiefState(), { autoPilot: isAutoPilotBefore })

  const prompt = [
    `当前激活监督模式：${activeFlags.join(' | ') || runMode}`,
    ...(smartUsageHint ? [smartUsageHint] : []),
    `工作区总目标 (Objective)：${(board && board.objective) || '（暂未开启 /goal 固定目标 — 请对照下方最新用户原始诉求核验完成度）'}`,
    `最新用户原始诉求：${digest.latestUserPrompt || '（见下方对话片段）'}`,
    `当前计划步骤 (Plan)：${planSteps.length ? planSteps.map((s, i) => `${i + 1}.${s.done ? '[✓]' : '[ ]'} ${clamp(s.text, 60)}`).join('；') : '（空）'}`,
    `当前任务列表 (Tasks)：${tasks.length ? tasks.slice(0, 10).map(t => `[${t.status}] #${t.id} ${clamp(t.title, 48)}`).join('；') : '（空）'}`,
    `当前执行断点 (Cursor)：${board && board.cursor && (board.cursor.step || board.cursor.blocked) ? `${board.cursor.step ? `做到=${clamp(board.cursor.step, 80)}` : ''}${board.cursor.blocked ? `；卡在=${clamp(board.cursor.blocked, 120)}` : ''}` : '（无）'}`,
    `刚刚结束回合的对话身份：${speaker}（sessionId=${sid}）`,
    `活跃团队成员：${activeTargets.map(t => `${t.handle}[key=${t.key}, ${t.status}${t.taskTitle ? ', 任务:' + t.taskTitle : ''}]`).join('；')}${idleCount > 0 ? `（另有 ${idleCount} 名空闲子代理已折叠）` : ''}`,
    '',
    '已有工作边界（禁止红线严防撞穿；必做事项提交结项前须逐项核验是否完成）：',
    `- 禁止：${(bounds.forbidden || []).join('；') || '（暂无）'}`,
    `- 必做事项 (allowed · 必须交付确认)：${(bounds.allowed || []).join('；') || '（暂无）'}`,
    `- 注意：${(bounds.notes || []).join('；') || '（暂无）'}`,
    '',
    '已有持久记忆条目：',
    ...(numberedFacts.length ? numberedFacts.map((f, i) => `[${i + 1}] (${f.category}) ${f.text}`) : ['（暂无）']),
    ...(archiveCandidates.length ? [
      '',
      '可用但尚未摆上认知桌面的可见档案（仅在当前推进高度直接需要时用 desktopArchivePin 调取 1 份，严禁为充数硬拉；冷藏库完全不可见）：',
      ...archiveCandidates.map(c => `- [${c.vaultScope} | id=${c.id}] 《${clamp(c.title, 44)}》${c.folder ? `(${clamp(c.folder, 20)})` : ''} ${clamp(c.hookCue || c.summary || (c.points && c.points[0] && c.points[0].title) || '', 90)}`),
    ] : []),
    '',
    '本轮最新对话片段：',
    digest.text,
  ].join('\n')

  const reviewReasonKind = hasAbnormal
    ? 'wall_blocked'
    : (tactical.intervention ? 'strong_intervention' : 'turn_review')
  const res = await callChiefLlm(deps, {
    sessionId: rootId,
    reasonKind: reviewReasonKind,
    system: TURN_REVIEW_SYSTEM,
    prompt,
    maxTokens: SUMMARY_MAX_TOKENS,
  })
  const parsed = res && res.ok ? extractJsonObject(res.text) : null
  if (!res.ok || !parsed) {
    const errTag = !res.ok ? (res.error || 'review-llm-failed') : 'non-json-review'
    const isPermErr = /(?:401|403|unauthorized|forbidden|invalid[_\s-]*api[_\s-]*key|insufficient[_\s-]*(?:balance|quota|funds)|quota[_\s-]*exceeded|billing|payment required)/i.test(String(errTag))
    const prevErr = reviewErrorTrackByRoot.get(rootId) || { failCount: 0, backoffUntil: 0 }
    const nextFailCount = prevErr.failCount + 1
    const backoffMs = isPermErr
      ? Math.min(15 * 60_000, 120_000 * Math.pow(2, Math.min(3, nextFailCount - 1)))
      : (nextFailCount >= 3 ? Math.min(5 * 60_000, 15_000 * Math.pow(2, nextFailCount - 3)) : 0)
    reviewErrorTrackByRoot.set(rootId, {
      failCount: nextFailCount,
      backoffUntil: backoffMs > 0 ? (Date.now() + backoffMs) : 0,
    })
    if (reviewErrorTrackByRoot.size > 128) {
      const oldestErrKey = reviewErrorTrackByRoot.keys().next().value
      if (oldestErrKey && oldestErrKey !== rootId) reviewErrorTrackByRoot.delete(oldestErrKey)
    }
    if (interventionChannel) {
      if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
        deps.appendBoardLog(rootId, `⚠️ 强介入后台复盘异常（${clamp(errTag, 100)}）${backoffMs > 0 ? `，已进入退避 ${Math.round(backoffMs / 1000)}s` : '，准备自动重试/兜底检查'}`, 'chief')
      }
      if (!force && abnormalTrigger !== 'review_retry' && backoffMs === 0) {
        scheduleChiefTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger: 'review_retry', delayOverrideMs: 5_000 })
      }
      const permCheck = normalizePermissionMode(effCfgBefore.permissionMode, {
        requireAck: true,
        hasChiefRiskAck: hasValidChiefRiskAck(wsBefore),
      })
      const openTasksForFb = tasks.filter(t => t && t.status !== 'done')
      const allOpenTasksBlockedForFb = openTasksForFb.length > 0 && openTasksForFb.every(t => t.status === 'blocked')
      const cursorBlockedForFb = Boolean(board && board.cursor && String(board.cursor.blocked || '').trim())
      const canZeroLlmFallback = permCheck === 'chief'
        && hasValidChiefRiskAck(wsBefore)
        && !(identity && identity.isChild)
        && !allOpenTasksBlockedForFb
        && !cursorBlockedForFb
        && !HIGH_RISK_FALLBACK_RE.test(digest.lastAssistantText || '')
      const fallbackCue = canZeroLlmFallback ? detectPrematurePromiseText(digest.lastAssistantText || '') : ''
      if (fallbackCue && lastFallbackStampByRoot.get(rootId) !== digest.stamp) {
        lastFallbackStampByRoot.set(rootId, digest.stamp)
        const fbMsg = `【⚡ 参谋长零模型兜底续推】后台复盘模型暂时波动（${clamp(errTag, 60)}），但我检测到你刚才以口头预告下一步（「${fallbackCue}」）直接停在空闲态，且无高危风险提示。请立即调用工具落实该步并验证结果。`
        const fbDeliv = await deliverCrossMessage(deps, {
          fromSession: rootId,
          fromLabel: 'DSH 参谋长 (强介入安全兜底)',
          target: 'lead',
          subject: '口头预告停摆 · 安全兜底推进',
          text: fbMsg,
          mode: 'followup',
          envelopeKind: 'execution_request',
        }).catch(() => null)
        if (fbDeliv && fbDeliv.ok && fbDeliv.deliveredPhysical !== false) {
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【⚡ 强介入兜底推进】复盘模型暂不可用，已针对口头预告停摆（「${fallbackCue}」）触发安全兜底唤醒 \`@lead\`。`,
              actions: ['⚡ 兜底续推'],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
          return { ok: true, fallbackIntervened: true, reason: errTag }
        }
      }
    }
    return !res.ok ? { ok: false, error: res.error } : { ok: false, error: 'non-json-review' }
  }

  if (!force && res && res.ok && parsed) {
    reviewErrorTrackByRoot.delete(rootId)
  } else if (force && res && res.ok && parsed) {
    reviewErrorTrackByRoot.delete(rootId)
  }
  const cfgNow = resolveWorkspaceConfig(loadChiefState(), rootId)
  const wsNowPerm = ensureWorkspace(loadChiefState(), rootId)
  const hasAckNow = hasValidChiefRiskAck(wsNowPerm)
  const permNow = normalizePermissionMode(cfgNow.permissionMode, { requireAck: true, hasChiefRiskAck: hasAckNow })
  const permRankNow = permissionRank(permNow)
  const autoPilot = Boolean(cfgNow.runMode === 'managed' && !cfgNow.stopped)
  const rawSuggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
    .map(raw => normalizeSuggestion({ ...raw, fromAgent: raw?.fromAgent || speaker }))
    .filter(Boolean)
    .slice(0, 1)

  // Stale plan check & auto-reconcile (L1+ only; L0 Advisor is strictly read-only)
  const isStalePlan = Boolean(parsed.planAssessment && parsed.planAssessment.stale)
  const parsedBoardOps = Array.isArray(parsed.boardOps) ? parsed.boardOps.slice() : []
  if (permRankNow >= 1 && isStalePlan && !parsedBoardOps.some(op => op && (op.op === 'plan.resetForGoal' || op.op === 'plan.set'))) {
    parsedBoardOps.unshift({ op: 'plan.resetForGoal' })
  }
  const executedOps = permRankNow >= 1 && parsedBoardOps.length > 0 && deps.runAction
    ? (() => {
        updateChiefActiveWork(rootId, reviewWorkId, { tone: 'tasks', tab: 'tasks', label: '参谋长正在自动同步看板与计划中...' })
        return applyBoardOps(deps, rootId, parsedBoardOps, { forceSessionOnly: autoPilot })
      })()
    : []

  const unmetMustDo = Array.isArray(parsed.unmetMustDo)
    ? parsed.unmetMustDo.map(x => clamp(String(x || '').trim(), 140)).filter(Boolean).slice(0, 6)
    : []
  const openTasks = tasks.filter(t => t && t.status !== 'done')
  const allOpenTasksBlocked = openTasks.length > 0 && openTasks.every(t => t.status === 'blocked')
  const cursorBlockedText = String((board && board.cursor && board.cursor.blocked) || '').trim()
  const lastAsstText = String(digest.lastAssistantText || '')
  const prematureCue = !(identity && identity.isChild)
    ? detectPrematurePromiseText(lastAsstText)
    : ''
  const assistantExplainsHardBlocker = isWaitingExternalInputText(lastAsstText)
    || /(?:硬阻塞|外部阻塞|外部依赖|已(?:正式)?标\s*blocked|等用户拍板|缺\s*SSH|缺云机接入|无法单方面|等待用户)/i.test(lastAsstText)
  const unmetAllExternalBlocked = unmetMustDo.length > 0
    && unmetMustDo.every(u => /(?:缺[^\n，,]{0,16}(?:接入|凭证|SSH|授权|密钥|权限)|无法执行|待验收后|须待验收|需验收后|等用户|待用户拍板|硬阻塞)/i.test(u))
  const hazardInfo = detectEmergencyHazardFallback({
    parsed,
    digestText: digest.text,
    bounds,
    isInterventionActive: Boolean(tactical.intervention || autoPilot),
  })
  const hasObjectiveTarget = Boolean(board && String(board.objective || '').trim())
  const evalGoalCompletion = isGoalMode || (Boolean(tactical.intervention) && hasObjectiveTarget)
  const isGoalAchieved = !hazardInfo.triggered
    && evalGoalCompletion
    && String(parsed.goalStatus || '') === 'achieved'
    && unmetMustDo.length === 0
  const isExternalHardBlocker = !hazardInfo.triggered
    && !isGoalAchieved
    && (
      String(parsed.goalStatus || '') === 'blocked'
      || ((allOpenTasksBlocked || Boolean(cursorBlockedText)) && (assistantExplainsHardBlocker || unmetAllExternalBlocked) && !prematureCue)
    )
  let goalProposalCreated = false
  if (permRankNow >= 1 && isGoalAchieved && deps.runAction && hasObjectiveTarget) {
    const existingApproval = board && board.goalApproval
    const alreadyPendingSame = existingApproval
      && existingApproval.status === 'pending'
      && existingApproval.objective === board.objective
    if (!alreadyPendingSame) {
      const propRes = deps.runAction({
        action: 'goal.proposeApproval',
        objective: board.objective || '',
        summary: cleanMultiline(parsed.goalSummary || '核心目标及必做事项验证均已完成，建议结项。', 320),
        evidence: cleanMultiline(parsed.goalEvidence || '', 420),
        session: rootId,
        by: 'DSH 参谋长',
      })
      goalProposalCreated = Boolean(propRes && propRes.ok)
    }
  }

  let circuitTripped = false
  let circuitReason = ''
  let blockerPaused = false
  let blockerPauseReason = ''
  let hazardStopped = false
  let hazardAlertCreated = null
  let interventionMessage = ''
  let interventionForApproval = ''
  let interventionDedupeKey = ''
  const autoRelays = []
  const relaysForApproval = []
  const autoBoundUpdates = []
  let shouldAutoOrganizeSession = false

  const validatedArchivePin = validateDesktopArchivePin(parsed.desktopArchivePin, archiveCandidates, {
    autoPilot,
    hazardStopped: Boolean(hazardInfo && hazardInfo.triggered),
  })
  let desktopArchiveSuggestionQueued = false
  let desktopArchiveApprovalQueued = false
  let desktopArchivePinned = null

  const hasRunningChild = realPeers.some(p => p.kind === 'subagent' && p.status === 'running')

  const isInternalRelayTarget = (targetRaw) => {
    const tq = String(targetRaw || '').trim().replace(/^@/, '')
    if (!tq) return false
    const lower = tq.toLowerCase()
    if (['lead', 'main', '主对话', '主代理'].includes(lower)) return true
    return realPeers.some(p =>
      p.kind !== 'peer-session'
      && p.kind !== 'session'
      && (p.key === tq || p.handle === tq || p.id === tq || p.name === tq)
    )
  }

  const orthogonalSplit = splitMemoryAndArchiveChanges(parsed.memoryChanges, parsed.sessionArchives)

  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    ws.reviewCursors[cursorKey] = digest.stamp
    if (autoPilot) {
      ws.runtimeGuard.autoPilotHadTurn = true
    }
    if (permRankNow >= 1) {
      const activeCluster = getLinkedCluster(s, rootId)
      applyFactChanges(ws, numberedFacts, orthogonalSplit.memoryChanges, speaker, {
        originRootId: rootId,
        peerRootIds: activeCluster.filter(id => id !== rootId),
      })

      // Goal achieved: create user approval suggestion pill (NEVER exit goal mode automatically!)
      if (isGoalAchieved) {
        const goalSig = crypto
          .createHash('sha1')
          .update(String((board && board.objective) || '') + '|' + String(parsed.goalEvidence || parsed.goalSummary || ''))
          .digest('hex')
          .slice(0, 12)
        const hasPendingGoalSug = ws.suggestions.some(
          sug => sug.status === 'pending' && sug.kind === 'goal_approval',
        )
        if (!hasPendingGoalSug) {
          const goalSug = normalizeSuggestion({
            kind: 'goal_approval',
            fromAgent: '🎯 目标督导参谋',
            title: '🎯 核心目标与必做事项已达成，请示批准结项',
            reason: cleanMultiline(parsed.goalSummary || '主对话已完成当前设定核心目标及全部必做事项，请批示是否结束督导。', 220),
            evidence: cleanMultiline(parsed.goalEvidence || '', 480),
            target: 'board',
            targetLabel: '目标结项',
            mode: 'silent',
            draftText: cleanMultiline(parsed.goalSummary || '批准结项并退出督导模式', 400),
          })
          if (goalSug) ws.suggestions.push(goalSug)
        }
        if (ws.runtimeGuard.lastGoalAchievedSig !== goalSig) {
          ws.runtimeGuard.lastGoalAchievedSig = goalSig
          ws.chat.push({
            id: nextId('chat'),
            role: 'chief',
            text: `- 【🎯 核心目标已达成 · 停止继续推送】${cleanMultiline(parsed.goalSummary || '核心目标与必做事项均已完成并核验通过。', 260)}`,
            actions: ['目标达成收口'],
            at: Date.now(),
          })
          if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
        }
      }

      const useOneStopRunnerNow = Boolean(permNow === 'chief' && hasAckNow && tactical.intervention)
      for (const sug of rawSuggestions) {
        if (!useOneStopRunnerNow && sug.kind === 'bound') {
          const colList = Array.isArray(bounds[sug.boundField]) ? bounds[sug.boundField] : []
          if (colList.some(x => String(x).trim() === sug.draftText)) continue
          if (autoPilot && sug.draftText) {
            sug.pinGlobal = false
            sug.status = 'applied'
            autoBoundUpdates.push({ field: sug.boundField, item: sug.draftText })
            continue
          }
        }
        if (!useOneStopRunnerNow && autoPilot && sug.kind === 'relay' && sug.draftText && isInternalRelayTarget(sug.target)) {
          if (permNow === 'chief' && hasAckNow) {
            sug.status = 'applied'
            autoRelays.push(sug)
            continue
          } else if (permNow === 'strategist') {
            sug.status = 'applied'
            relaysForApproval.push(sug)
            continue
          }
        }
        const dup = ws.suggestions.some(
          existing => existing.status === 'pending'
            && existing.kind === sug.kind
            && (sug.kind === 'bound'
              ? existing.draftText === sug.draftText
              : (sug.kind === 'advice'
                ? (existing.title === sug.title && existing.draftText === sug.draftText)
                : (existing.target === sug.target && existing.title === sug.title))),
        )
        if (!dup) {
          const pending = ws.suggestions.filter(item => item.status === 'pending')
          if (pending.length >= 5) {
            const victim = pending.find(item => item.kind !== 'bound' && item.kind !== 'goal_approval' && item.kind !== 'advice') || pending[0]
            victim.status = 'dismissed'
          }
          ws.suggestions.push(sug)
        }
      }

      if (autoPilot && permRankNow >= 1 && rootId && rootId !== 'global') {
        const lastOrgAt = Number(ws.runtimeGuard.lastAutoArchiveOrgAt || 0)
        if (!lastOrgAt || Date.now() - lastOrgAt > 60_000) {
          shouldAutoOrganizeSession = true
        }
      }
    }

    if (validatedArchivePin && (permNow === 'advisor' || permNow === 'assistant')) {
      const archSug = normalizeSuggestion({
        kind: 'archive_op',
        fromAgent: '🗂️ 档案调度参谋',
        title: `📌 建议将《${clamp(validatedArchivePin.title, 28)}》摆上认知桌面`,
        reason: validatedArchivePin.reason,
        target: 'desktop',
        targetLabel: clamp(validatedArchivePin.title, 28),
        mode: 'silent',
        draftText: `摆上桌面 《${validatedArchivePin.title}》`,
        archiveSpec: {
          op: 'pin_to_desktop',
          vaultScope: validatedArchivePin.vaultScope,
          id: validatedArchivePin.id,
          title: validatedArchivePin.title,
          instruction: validatedArchivePin.reason,
        },
      })
      const dupArch = archSug && ws.suggestions.some(
        existing => existing.status === 'pending'
          && existing.kind === 'archive_op'
          && existing.archiveSpec
          && existing.archiveSpec.id === validatedArchivePin.id
          && (existing.archiveSpec.vaultScope || 'session') === validatedArchivePin.vaultScope,
      )
      if (archSug && !dupArch) {
        const pending = ws.suggestions.filter(item => item.status === 'pending')
        if (pending.length >= 5) {
          const victim = pending.find(item => item.kind !== 'bound' && item.kind !== 'goal_approval' && item.kind !== 'advice') || pending[0]
          victim.status = 'dismissed'
        }
        ws.suggestions.push(archSug)
        desktopArchiveSuggestionQueued = true
      }
    }

    // 0) Emergency hazard / boundary-collision gate takes highest priority under Strong Intervention
    if (hazardInfo.triggered && (tactical.intervention || autoPilot)) {
      hazardStopped = true
      circuitTripped = true
      circuitReason = hazardInfo.reason || hazardInfo.title
      if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
      ws.config.tacticalModes = {
        ...normalizeTacticalModes(ws.config.tacticalModes),
        intervention: false,
      }
      if (rootId === 'global' && s.config && typeof s.config === 'object') {
        s.config.tacticalModes = {
          ...normalizeTacticalModes(s.config.tacticalModes),
          intervention: false,
        }
      }
      hazardAlertCreated = {
        id: nextId('hazard'),
        category: hazardInfo.category || 'irreversible_risk',
        title: hazardInfo.title || '高危操作急停 · 已停止推进',
        reason: hazardInfo.reason || '继续推进可能造成不可逆损失或必然撞穿工作边界，已立即停止强介入。',
        objective: clamp((board && board.objective) || '', 300),
        at: Date.now(),
      }
      ws.runtimeGuard.hazardAlert = hazardAlertCreated
      ws.runtimeGuard.circuitBroken = true
      ws.runtimeGuard.circuitReason = hazardAlertCreated.reason
      ws.runtimeGuard.interventionTurns = 0
      ws.runtimeGuard.unchangedCount = 0
      interventionMessage = ''
      ws.chat.push({
        id: nextId('chat'),
        role: 'chief',
        text: `- 【🚨 高危操作急停 · 强介入已停】${hazardAlertCreated.title}\n  理由：${hazardAlertCreated.reason}`,
        actions: ['高危操作急停'],
        at: Date.now(),
      })
      if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
      pushAuditToWs(ws, { mode: permNow, stage: 'safety_guard', decision: 'hazard_stop', operation: '高危操作急停', target: 'lead', reason: hazardAlertCreated.reason, outcome: 'blocked', by: 'chief' }, rootId)
      pushAlertEventToWs(ws, {
        kind: 'hazard_halt',
        level: 'danger',
        title: hazardAlertCreated.title,
        body: hazardAlertCreated.reason,
        dedupeKey: 'haz:' + hazardAlertCreated.id,
        at: hazardAlertCreated.at || Date.now(),
      })
    } else if (tactical.intervention && isExternalHardBlocker) {
      blockerPaused = true
      blockerPauseReason = cleanMultiline(
        parsed.goalMissing
        || cursorBlockedText
        || (unmetMustDo.length ? '外部硬阻塞待用户拍板：' + unmetMustDo.join('；') : '')
        || '任务处于外部硬阻塞状态，需用户提供凭证、权限或拍板后再继续。',
        420,
      )
      if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
      ws.config.tacticalModes = {
        ...normalizeTacticalModes(ws.config.tacticalModes),
        intervention: false,
      }
      if (rootId === 'global' && s.config && typeof s.config === 'object') {
        s.config.tacticalModes = {
          ...normalizeTacticalModes(s.config.tacticalModes),
          intervention: false,
        }
      }
      ws.runtimeGuard.circuitBroken = true
      ws.runtimeGuard.circuitReason = blockerPauseReason
      ws.runtimeGuard.interventionTurns = 0
      ws.runtimeGuard.unchangedCount = 0
      interventionMessage = ''
      ws.chat.push({
        id: nextId('chat'),
        role: 'chief',
        text: `- 【⏸️ 外部硬阻塞 · 强介入已暂停待您拍板】\n  原因：${blockerPauseReason}`,
        actions: ['硬阻塞暂停', '待用户拍板'],
        at: Date.now(),
      })
      if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
      pushAuditToWs(ws, { mode: permNow, stage: 'safety_guard', decision: 'blocker_pause', operation: '外部硬阻塞暂停强介入', target: 'lead', reason: blockerPauseReason, outcome: 'paused', by: 'chief' }, rootId)
      pushAlertEventToWs(ws, {
        kind: 'blocker_halt',
        level: 'warn',
        title: '外部硬阻塞 · 强介入已暂停待您拍板',
        body: blockerPauseReason,
        dedupeKey: `blk:${rootId}:${Math.floor(Date.now() / 15_000)}`,
        at: Date.now(),
      })
    } else {
      // Intervention Supervisor follow-up + Circuit Breaker (differentiated across L0 / L1 / L2 / L3)
      const unmetMustDoFallback = unmetMustDo.length > 0
        ? '当前尚有以下【必做事项】未确认交付或缺少验证证据，请逐项补齐并交卷：\n' + unmetMustDo.map((u, idx) => `${idx + 1}. ${u}`).join('\n')
        : ''
      const goalMissingFallback = cleanMultiline(parsed.goalMissing || '', 420)
        ? `对照锁定核心目标尚有未闭环缺口：${cleanMultiline(parsed.goalMissing, 360)}。请基于当前进展立刻调用工具补齐并提交验证结果。`
        : ''
      const prematureFallback = prematureCue && !hasRunningChild
        ? `检测到你刚才以口头预告下一步（「${prematureCue}」）直接结束了回合，但核心目标仍未收口。请立即调用工具把该步实际执行到位并验证输出。`
        : ''
      const candidateIntervention = parsed.interventionText
        || unmetMustDoFallback
        || goalMissingFallback
        || prematureFallback
        || (parsed.nextActionForLead && (parsed.shouldIntervene || parsed.goalStatus === 'in_progress') ? parsed.nextActionForLead : '')
      const wantsIntervene = String(parsed.goalStatus || '') !== 'blocked' && Boolean(
        parsed.shouldIntervene
        || unmetMustDo.length > 0
        || (parsed.goalStatus === 'in_progress' && (
          Boolean(parsed.interventionText)
          || Boolean(parsed.nextActionForLead)
          || Boolean(parsed.goalMissing)
          || Boolean(prematureCue && !hasRunningChild)
        ))
      )
      if (!isGoalAchieved && tactical.intervention && wantsIntervene && candidateIntervention) {
        const sig = crypto
          .createHash('sha1')
          .update(JSON.stringify({
            objective: (board && board.objective) || '',
            goalStatus: parsed.goalStatus || '',
            donePlanCount: planSteps.filter(p => p && p.done).length,
            totalPlanCount: planSteps.length,
            doneTaskCount: tasks.filter(t => t && t.status === 'done').length,
            blockedTaskCount: tasks.filter(t => t && t.status === 'blocked').length,
            cursorBlocked: clamp(cursorBlockedText, 80),
            unmetCount: unmetMustDo.length,
            latestActionToolSig: digest.latestActionToolSig || '',
          }))
          .digest('hex')
          .slice(0, 12)

        const prevSig = ws.runtimeGuard.lastDigestHash
        const nextUnchanged = prevSig === sig ? (ws.runtimeGuard.unchangedCount + 1) : 1
        const nextTurns = ws.runtimeGuard.interventionTurns + 1
        const isUnlimitedTurns = tactical.maxInterventionTurns === 0
        const maxTurns = isUnlimitedTurns ? Infinity : Math.max(1, Number(tactical.maxInterventionTurns) || 10)
        const unchangedLimit = (allOpenTasksBlocked || Boolean(cursorBlockedText))
          ? 2
          : (isUnlimitedTurns ? 4 : 3)

        if ((!isUnlimitedTurns && nextTurns > maxTurns) || nextUnchanged >= unchangedLimit) {
          circuitTripped = true
          circuitReason = !isUnlimitedTurns && nextTurns > maxTurns
            ? `接管督导连续介入已达上限 (${maxTurns} 轮)，触发安全熔断，已自动退回人工监督。`
            : `连续 ${unchangedLimit} 轮检测进展无实质变化，触发死循环熔断，已自动关闭接管督导并交还用户控制。`
          if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
          ws.config.tacticalModes = {
            ...normalizeTacticalModes(ws.config.tacticalModes),
            intervention: false,
          }
          if (rootId === 'global' && s.config && typeof s.config === 'object') {
            s.config.tacticalModes = {
              ...normalizeTacticalModes(s.config.tacticalModes),
              intervention: false,
            }
          }
          ws.runtimeGuard.circuitBroken = true
          ws.runtimeGuard.circuitReason = circuitReason
          ws.runtimeGuard.interventionTurns = 0
          ws.runtimeGuard.unchangedCount = 0
          ws.chat.push({
            id: nextId('chat'),
            role: 'chief',
            text: `- 【⚠️ 安全熔断】${circuitReason}`,
            actions: ['熔断停机'],
            at: Date.now(),
          })
          if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
        } else {
          ws.runtimeGuard.lastDigestHash = sig
          ws.runtimeGuard.unchangedCount = nextUnchanged
          ws.runtimeGuard.interventionTurns = nextTurns
          ws.runtimeGuard.circuitBroken = false
          ws.runtimeGuard.circuitReason = ''
          const cleanBody = cleanMultiline(candidateIntervention, tactical.conciseBrief ? 420 : 1200)

          if (permRankNow === 0) {
            // L0 Advisor: strict read-only inspection brief in panel chat only (never touches board or @lead)
            if (prevSig !== sig || nextTurns === 1) {
              ws.chat.push({
                id: nextId('chat'),
                role: 'chief',
                text: `- 【👁 L0 顾问只读督导巡检】目标核验状态：\`${parsed.goalStatus || 'in_progress'}\`\n- 【诊断与建议】${clamp(cleanBody, 280)}`,
                actions: ['L0 只读巡检', '建议不下发'],
                at: Date.now(),
              })
              if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
            }
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'readonly_inspection', operation: '强介入只读巡检', target: 'chief_panel', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          } else if (permRankNow === 1) {
            // L1 Assistant: manages internal Chief board/facts/suggestions only; does NOT inject into @lead
            const sug = normalizeSuggestion({
              kind: 'advice',
              fromAgent: '🗂 L1 助手督导建议',
              title: 'L1 强介入建议（等待拍板，未自动递给主对话）',
              reason: clamp(parsed.goalMissing || 'L1 助手模式不接管主代理工作流，您可一键采纳递交主对话。', 200),
              target: 'lead',
              targetLabel: '主对话',
              mode: 'followup',
              draftText: cleanBody,
              popup: false,
            })
            if (sug) ws.suggestions.push(sug)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              text: `- 【🗂 L1 助手督导建议】已整理本轮看板进展，并生成待采纳推进建议（L1 不自动插话主对话）：\n${clamp(cleanBody, 260)}`,
              actions: ['L1 内务自治', '转人工采纳'],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'suggested_only', operation: '强介入转建议卡', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          } else if (permRankNow === 2) {
            // L2 Strategist: requires explicit user approval popup before sending followup into @lead!
            interventionForApproval = cleanBody
            interventionDedupeKey = `intv:${rootId}:${digest.stamp}:${sig}`
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'pending_approval', operation: '强介入督导主对话', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'pending', by: 'chief' }, rootId)
          } else {
            // L3 Chief of Staff (ack verified): full autonomous intervention
            interventionMessage = cleanBody
            pushAuditToWs(ws, { mode: permNow, stage: 'executor', decision: 'executed', operation: '强介入自动督导推进', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          }
        }
      }
    }
  })

  if ((hazardStopped || blockerPaused) && deps && typeof deps.cancelAutoContinue === 'function') {
    const cancelReason = hazardStopped ? 'hazard-stop' : 'blocker-pause'
    try { deps.cancelAutoContinue(sid, cancelReason) } catch {}
    if (rootId && rootId !== sid) {
      try { deps.cancelAutoContinue(rootId, cancelReason) } catch {}
    }
  }

  // When both Smart Compact & Intervention trigger on the same turn:
  // Guardrails A & B prevent premature low-context compaction or compacting ahead of a verbal-promise stall.
  const liveTokens = Number(liveUsage && liveUsage.totalTokens) || 0
  const liveCtxWin = Math.max(1000, Number(liveUsage && liveUsage.contextWindow) || 128_000)
  const liveRatioPct = liveTokens > 0 ? (liveTokens / liveCtxWin) * 100 : 0
  const openWorkCount = planSteps.filter(p => p && !p.done).length + tasks.filter(t => t && t.status !== 'done').length
  const lowContextSuppress = !force && liveTokens > 0 && liveRatioPct < 20 && liveTokens < 35_000
  const prematureStallSuppress = !force && Boolean(prematureCue) && !hasRunningChild && openWorkCount > 0
  const compactRequestedNow = permRankNow >= 2 && smartCoManaged && parsed.shouldCompactNow === true && typeof deps.compactSessionNow === 'function'
  const wsForCompact = ensureWorkspace(loadChiefState(), rootId)
  const lastCompactedAtForGate = (wsForCompact.runtimeGuard && wsForCompact.runtimeGuard.lastCompactedAt) || 0
  const sinceLastCompact = lastCompactedAtForGate ? (Date.now() - lastCompactedAtForGate) : Infinity
  const smartHighPressureFallback = !force
    && permRankNow >= 2
    && smartCoManaged
    && parsed.shouldCompactNow !== true
    && typeof deps.compactSessionNow === 'function'
    && !lowContextSuppress
    && !prematureStallSuppress
    && !hasRunningChild
    && !hasAbnormal
    && !hazardStopped
    && !(hazardInfo && hazardInfo.triggered)
    && (liveRatioPct >= 40 || liveTokens >= 180_000)
    && (digest.msgCount >= 4 || liveRatioPct >= 45 || liveTokens >= 220_000)
    && (!lastCompactedAtForGate || sinceLastCompact >= 60_000)
  const shouldExecuteSmartCompact = compactRequestedNow || smartHighPressureFallback

  if (prematureStallSuppress && !tactical.intervention && !isGoalAchieved && permRankNow >= 1) {
    const idleAdviceTitle = '主对话刚预告下一步就停住了，点此催它继续'
    const idleCueShort = clamp(prematureCue, 80)
    const idleSug = normalizeSuggestion({
      kind: 'advice',
      fromAgent: '⏸ 空转提醒',
      title: idleAdviceTitle,
      reason: `检测到主对话以「${idleCueShort}」收尾但看板仍有 ${openWorkCount} 项未完成${shouldExecuteSmartCompact ? '，已暂缓压缩' : ''}。`,
      target: 'lead',
      targetLabel: '主对话 (@lead)',
      mode: 'followup',
      draftText: `你刚才提到了「${idleCueShort}」但直接结束了本轮，看板上还有未完成任务，请立即调用工具实际落实并回报结果。`,
      popup: false,
    })
    if (idleSug) {
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        const dup = ws.suggestions.some(ex => ex && ex.status === 'pending' && ex.title === idleAdviceTitle)
        if (!dup) {
          ws.suggestions.push(idleSug)
          if (ws.suggestions.length > SUGGESTIONS_CAP) ws.suggestions = ws.suggestions.slice(-SUGGESTIONS_CAP)
        }
      })
    }
  }

  let smartCompacted = false
  if (shouldExecuteSmartCompact && !lowContextSuppress && !prematureStallSuppress) {
    const wsNow = wsForCompact
    const lastCompactedAt = lastCompactedAtForGate
    const sinceLast = sinceLastCompact
    if (force || !lastCompactedAt || sinceLast >= 20_000) {
      const compactReason = (compactRequestedNow && parsed.compactReason)
        ? clamp(parsed.compactReason, 220)
        : (smartHighPressureFallback
          ? clamp(`当前上下文已达 ${Math.round(liveRatioPct)}%（约 ${Math.round(liveTokens / 1000)}K tokens），智选共管按高水位兜底自动抢救归档并压缩`, 220)
          : clamp('参谋长评估当前阶段已收口，执行智选归档压缩', 220))
      if (permRankNow === 2) {
        queueChiefApproval(rootId, {
          category: 'main_workflow',
          operationLabel: '✦ 智选压缩主对话上下文 (/compact)',
          targetLabel: '当前主会话',
          reason: compactReason,
          impact: '将先抢救摘要入本会话档案柜，随后压缩裁剪主对话历史',
          dedupeKey: `smart_compact:${rootId}:${wsNow.runtimeGuard.lastCompactedSeq || 0}:${digest.stamp}`,
          kind: 'compact',
          payload: { reason: compactReason },
          by: 'chief',
        })
      } else {
        let st = 'idle'
        try { if (typeof deps.getAgentStatus === 'function') st = deps.getAgentStatus(sid) || 'idle' } catch {}
        if (st === 'running' && !force && typeof deps.getAgentStatus === 'function') {
          await waitUntilAgentIdle(() => deps.getAgentStatus(sid), 8_000, 200)
          try { st = deps.getAgentStatus(sid) || 'idle' } catch {}
        }
        if (st === 'running' && !force) {
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootId)
            ws.runtimeGuard.pendingSmartCompact = { at: Date.now(), reason: compactReason, by: 'chief' }
          })
        } else {
          const contextWindow = Math.max(1000, Number(liveUsage && liveUsage.contextWindow) || 128_000)
          const totalTokens = Number(liveUsage && liveUsage.totalTokens) || 0
          const seq = Math.max(0, Math.round(Number(liveUsage && liveUsage.seq) || digest.msgCount || 0))
          const ratioPct = totalTokens > 0 ? (totalTokens / contextWindow) * 100 : 0
          updateChiefActiveWork(rootId, reviewWorkId, {
            tone: 'archive',
            tab: 'archive',
            label: '参谋长正在自动抢救归档与压缩中...',
          })
          const cRes = await executeHarvestAndCompact(deps, {
            sid,
            rootId,
            agent,
            reason: compactReason,
            seq,
            ratioPct,
            totalTokens,
            contextWindow,
            logLabel: smartHighPressureFallback && !compactRequestedNow ? '✦ 智选压缩(高水位防漏压)' : '✦ 智选压缩(参谋长判断)',
          }).catch((err) => {
            const msg = (err && err.message) || String(err || 'smart-compact-error')
            if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
              deps.appendBoardLog(rootId, `⚠️ ✦ 智选压缩失败：${msg}`, 'chief')
            }
            return { ok: false, error: msg }
          })
          if (cRes && cRes.ok && !cRes.noop) {
            smartCompacted = true
            recordSmartCompactionChatReceipt(rootId, {
              cRes,
              ratioPct,
              totalTokens,
              contextWindow,
              via: '✦ 智选压缩',
            })
          }
        }
      }
    }
  }

  if (interventionForApproval) {
    queueChiefApproval(rootId, {
      category: 'main_workflow',
      operationLabel: '强介入督导主对话继续推进',
      targetLabel: '主对话 (@lead)',
      reason: '当前处于「L2 · 参谋模式」，强介入向主对话发推进指令前需您逐项授权',
      impact: '点击「允许本次操作」后将立即向主对话唤醒投递以下督导指令',
      preview: clamp(interventionForApproval, 260),
      dedupeKey: interventionDedupeKey,
      kind: 'relay',
      payload: {
        fromSession: rootId,
        fromLabel: 'DSH 参谋 (强介入逐项授权)',
        target: 'lead',
        subject: '参谋强介入督导推进',
        text: interventionForApproval,
        mode: 'followup',
      },
      by: 'chief',
    })
  }

  let interventionDeliveredFailed = false
  let staleInterventionSkipped = ''
  if (interventionMessage && !force) {
    try {
      if (typeof deps.getAgentStatus === 'function' && deps.getAgentStatus(sid) === 'running') {
        staleInterventionSkipped = 'agent-running'
      }
    } catch {}
    if (!staleInterventionSkipped) {
      const latestDigestNow = extractLatestTurnDigest(agent, turn)
      if (latestDigestNow && (latestDigestNow.msgCount > digest.msgCount || latestDigestNow.stamp !== digest.stamp)) {
        staleInterventionSkipped = 'stale-turn'
      }
    }
    if (!staleInterventionSkipped) {
      const nowMs = Date.now()
      const prevAuto = lastAutoInterventionByRoot.get(rootId)
      if (prevAuto && (nowMs - prevAuto.at < AUTO_INTERVENTION_DEDUPE_WINDOW_MS) && isDuplicateAutoIntervention(prevAuto.text, interventionMessage)) {
        staleInterventionSkipped = 'duplicate-intervention'
      } else if (hasRecentInflightHeartbeatLog(board, nowMs)) {
        staleInterventionSkipped = 'inflight-heartbeat'
      }
    }
    if (staleInterventionSkipped) {
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        ws.runtimeGuard.interventionTurns = Math.max(0, (ws.runtimeGuard.interventionTurns || 0) - 1)
      })
      interventionMessage = ''
    }
  }
  if (interventionMessage) {
    const tags = [
      tactical.strictVerify ? '严格校验实测' : '',
      tactical.redlineSentinel ? '拦截播报与巡检' : '',
      tactical.conciseBrief ? '精炼要点' : '',
    ].filter(Boolean).join(' · ')
    const delivRes = await deliverCrossMessage(deps, {
      fromSession: rootId,
      fromLabel: `DSH 参谋长 (接管督导${tags ? '·' + tags : ''})`,
      target: 'lead',
      subject: '参谋长自动督导推进',
      text: interventionMessage,
      mode: 'followup',
      envelopeKind: 'execution_request',
    }).catch(err => ({ ok: false, deliveredPhysical: false, error: String(err && err.message ? err.message : err) }))
    const deliveredOk = Boolean(delivRes && delivRes.ok && delivRes.deliveredPhysical !== false)
    if (deliveredOk) {
      lastAutoInterventionByRoot.set(rootId, { text: interventionMessage, at: Date.now() })
      if (lastAutoInterventionByRoot.size > 64) {
        const oldestKey = lastAutoInterventionByRoot.keys().next().value
        if (oldestKey && oldestKey !== rootId) lastAutoInterventionByRoot.delete(oldestKey)
      }
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        const turnIdx = ws.runtimeGuard.interventionTurns || 1
        ws.chat.push({
          id: nextId('chat'),
          role: 'chief',
          kind: 'receipt',
          ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
          ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
          text: `- 【⚡ 强介入督导 · 第 ${turnIdx} 轮】已推动 \`@lead\` 继续执行：${clamp(interventionMessage, 220)}`,
          actions: [`⚡ 强介入督导 #${turnIdx}`],
          at: Date.now(),
        })
        if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
      })
    } else {
      interventionDeliveredFailed = true
      const failReason = (delivRes && (delivRes.note || delivRes.error)) || '目标会话句柄不可用或离线排队'
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        ws.runtimeGuard.interventionTurns = Math.max(0, (ws.runtimeGuard.interventionTurns || 0) - 1)
        ws.chat.push({
          id: nextId('chat'),
          role: 'chief',
          kind: 'receipt',
          text: `- 【⚠️ 强介入督导未能物理唤醒】未能直接推醒 \`@lead\`（${clamp(failReason, 160)}），本轮未计入强介入次数。`,
          actions: ['⚠️ 强介入未送达'],
          at: Date.now(),
        })
        if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
      })
      if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
        deps.appendBoardLog(rootId, `⚠️ 强介入督导投递未物理唤醒 @lead：${clamp(failReason, 140)}`, 'chief')
      }
    }
  }

  if (permRankNow >= 1 && autoBoundUpdates.length > 0 && deps.runAction) {
    updateChiefActiveWork(rootId, reviewWorkId, {
      tone: 'bounds',
      tab: 'boundaries',
      boundSubTab: 'rules',
      label: '参谋长正在自动维护本局边界中...',
    })
    for (const b of autoBoundUpdates) {
      deps.runAction({
        action: 'bounds.add',
        field: b.field,
        item: b.item,
        pinned: false,
        session: rootId,
        by: 'DSH 参谋长 (全自动托管)',
      })
      executedOps.push(`本局自动边界(${b.field})：${clamp(b.item, 32)}`)
    }
  }

  let dreamRoamRes = null
  if (autoPilot && permRankNow >= 1 && !hazardStopped && !blockerPaused && rootId && rootId !== 'global') {
    try {
      const sessOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
      const globOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'global' })
      const stSess = loadArchiveStore(sessOpt)
      const stGlob = loadArchiveStore(globOpt)
      const hasWatch = Array.isArray(stSess.recentlyUnpinnedWatch) && stSess.recentlyUnpinnedWatch.length > 0
      const hasUnhookedSess = (stSess.items || []).some(it => !it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1)
      const hasUnhookedGlob = (stGlob.items || []).some(it => !it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1)
      if (hasWatch || ((shouldAutoOrganizeSession || force) && (hasUnhookedSess || hasUnhookedGlob))) {
        updateChiefActiveWork(rootId, reviewWorkId, {
          tone: 'dream',
          tab: 'archive',
          label: '🌙 参谋长正在梦境漫游 · 轻拢卷宗与织就钩子中...',
        })
        mutateChiefState((s) => {
          const ws = ensureWorkspace(s, rootId)
          ws.runtimeGuard.lastAutoArchiveOrgAt = Date.now()
        })
        dreamRoamRes = await runManagedDreamRoam(deps, { sessionId: rootId }).catch(() => null)
      }
    } catch {}
  }

  // L3 Chief + Strong Intervention: One-Stop Task Runner sweeping safe pending suggestions
  // (excludes guard_wall, goal_approval, pinGlobal global bounds, and superseded L1 fallback advice when live intervention ran)
  let oneStopReport = null
  if (permNow === 'chief' && hasAckNow && tactical.intervention && !hazardStopped && !blockerPaused) {
    try {
      const wsLatest = ensureWorkspace(loadChiefState(), rootId)
      const safePending = (wsLatest.suggestions || []).filter(s =>
        s
        && s.status === 'pending'
        && s.kind !== 'guard_wall'
        && s.kind !== 'wall_removal'
        && s.kind !== 'goal_approval'
        && !(s.kind === 'bound' && s.pinGlobal)
        && !(interventionMessage && s.title === 'L1 强介入建议（等待拍板，未自动递给主对话）'),
      )
      if (safePending.length > 0) {
        updateChiefActiveWork(rootId, reviewWorkId, {
          tone: 'neon',
          tab: 'chief',
          label: '🏁 参谋长正在一站式推进建议清单中...',
        })
        const batchOut = await executeBatchSuggestions(deps, {
          sessionId: rootId,
          ids: safePending.map(s => s.id),
          includeGoalApproval: false,
          skipGuardWalls: true,
          skipGlobalBounds: true,
          byAutoRunner: true,
          skipChatReceipt: true,
        })
        if (batchOut && (batchOut.executedCount > 0 || batchOut.blockedCount > 0 || batchOut.failedCount > 0)) {
          oneStopReport = {
            executedCount: batchOut.executedCount,
            blockedCount: batchOut.blockedCount,
            failedCount: batchOut.failedCount,
            skippedGoalCount: batchOut.skippedGoalCount,
            summaries: batchOut.summaries || [],
          }
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              isOneStopReport: true,
              ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
              ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
              text: [
                `- 【🏁 一站式战报回执】L3 强介入已顺序推进 ${batchOut.executedCount} 项安全建议${batchOut.blockedCount ? ` · 安全防护拦禁 ${batchOut.blockedCount} 项` : ''}${batchOut.skippedGoalCount ? ` · 保留高危/结项/全局项 ${batchOut.skippedGoalCount} 项待您亲裁` : ''}`,
                ...(batchOut.summaries || []).map(line => `  ${line}`),
              ].join('\n'),
              actions: [
                `🏁 一站式执行 ×${batchOut.executedCount}`,
                ...(batchOut.blockedCount ? [`🛡️ 红线拦截 ×${batchOut.blockedCount}`] : []),
              ],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
        }
      }
    } catch {}
  }

  for (const sug of relaysForApproval) {
    queueChiefApproval(rootId, {
      category: 'main_workflow',
      operationLabel: '向工作流成员投递自动指令',
      targetLabel: sug.target === 'lead' ? '主对话 (@lead)' : `@${sug.target}`,
      reason: clamp(sug.title || 'L2 参谋模式逐项授权自动递话', 140),
      impact: '允许后将把该条工作流指令投递给目标成员',
      preview: clamp(sug.draftText || '', 240),
      dedupeKey: `autorelay:${rootId}:${digest.stamp}:${sug.target}`,
      kind: 'relay',
      payload: {
        fromSession: rootId,
        fromLabel: 'DSH 参谋 (逐项授权)',
        target: sug.target,
        subject: sug.title,
        text: sug.draftText,
        mode: sug.mode || 'silent',
      },
      by: 'chief',
    })
  }

  for (const sug of autoRelays) {
    await deliverCrossMessage(deps, {
      fromSession: rootId,
      fromLabel: 'DSH 参谋长 (自动托管)',
      target: sug.target,
      subject: sug.title,
      text: sug.draftText,
      mode: sug.mode || 'silent',
    })
  }

  if (validatedArchivePin && !hazardStopped) {
    if (permNow === 'chief' && hasAckNow) {
      try {
        const archRes = await executeChiefArchiveInjectionOp(deps, rootId, {
          op: 'pin_to_desktop',
          vaultScope: validatedArchivePin.vaultScope,
          id: validatedArchivePin.id,
          title: validatedArchivePin.title,
          instruction: validatedArchivePin.reason,
        }, { by: 'chief', input: validatedArchivePin.reason })
        if (archRes && archRes.ok) {
          desktopArchivePinned = {
            ok: true,
            id: archRes.id,
            vaultScope: archRes.scope || validatedArchivePin.vaultScope,
            title: validatedArchivePin.title,
            actionText: archRes.actionText || '',
            evicted: Array.isArray(archRes.evicted) ? archRes.evicted : [],
          }
          if (typeof deps.appendBoardLog === 'function') {
            deps.appendBoardLog(rootId, `📌 参谋长主动取档上桌：《${clamp(validatedArchivePin.title, 36)}》`, 'DSH 参谋长')
          }
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootId)
            pushAuditToWs(ws, {
              mode: permNow,
              stage: 'review',
              rule: 'desktop_archive_pin',
              decision: 'executed',
              operation: '推档案上认知桌面',
              target: clamp(validatedArchivePin.title, 60),
              reason: validatedArchivePin.reason,
              outcome: 'ok',
              by: 'chief',
            }, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
              ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
              text: `- 【📌 参谋长主动取档上桌】已将《${clamp(validatedArchivePin.title, 48)}》(${validatedArchivePin.vaultScope === 'global' ? '全局档案柜' : '本会话档案柜'}) 推入主对话桌面（${validatedArchivePin.reason}）。`,
              actions: [`📌 推档上桌 《${clamp(validatedArchivePin.title, 18)}》`],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
        }
      } catch {}
    } else if (permNow === 'strategist') {
      const refTitle = validatedArchivePin.title || validatedArchivePin.id
      queueChiefApproval(rootId, {
        category: 'archive_op',
        operationLabel: '推档案上认知桌面',
        targetLabel: refTitle,
        reason: validatedArchivePin.reason,
        impact: '允许后将该档案置顶到当前会话认知桌面，下一轮自动注入主对话视图',
        preview: `[${validatedArchivePin.vaultScope}] 《${refTitle}》 (id=${validatedArchivePin.id})`,
        dedupeKey: `archpin:${rootId}:${validatedArchivePin.vaultScope}:${validatedArchivePin.id}`,
        kind: 'archive_op',
        capabilityScope: buildCapabilityScope({ kind: 'archive_op', tool: 'archive_op', target: refTitle }),
        payload: {
          op: 'pin_to_desktop',
          vaultScope: validatedArchivePin.vaultScope,
          id: validatedArchivePin.id,
          title: validatedArchivePin.title,
          instruction: validatedArchivePin.reason,
        },
        by: 'chief',
      })
      desktopArchiveApprovalQueued = true
    }
  }

  let sessionArchivesSavedCount = 0
  if (permRankNow >= 1 && rootId && rootId !== 'global' && orthogonalSplit.sessionArchives.length > 0) {
    try {
      const sessArchTarget = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
      for (const archSpec of orthogonalSplit.sessionArchives.slice(0, 2)) {
        if (!archSpec || typeof archSpec !== 'object') continue
        const archRes = mutateArchive({
          op: 'save',
          vaultScope: 'session',
          upsertByTitle: true,
          title: clamp(archSpec.title || archSpec.summary || '', 180),
          body: typeof archSpec.body === 'string' ? archSpec.body : undefined,
          summary: clamp(archSpec.summary || '', 140),
          folder: archSpec.folder || 'incidents',
          paperclip: archSpec.paperclip || 'silver',
          tags: Array.isArray(archSpec.tags) ? archSpec.tags : ['chief-review'],
          points: Array.isArray(archSpec.points) ? archSpec.points : undefined,
          hasHook: true,
          organizedBy: 'chief',
          by: 'chief',
          rootSessionId: rootId,
        }, sessArchTarget)
        if (archRes && archRes.ok) {
          sessionArchivesSavedCount += 1
          if (typeof deps.appendBoardLog === 'function') {
            deps.appendBoardLog(rootId, `🗄️ 自动归档本局发现：《${clamp((archRes.item && archRes.item.title) || archSpec.title, 40)}》`, 'chief')
          }
        }
      }
    } catch {}
  }

  let autoPilotStopRes = null
  if (autoPilot && !interventionMessage && autoRelays.length === 0 && !circuitTripped) {
    autoPilotStopRes = await checkAndStopIdleAutoPilot(deps, rootId, {
      allowStartupGrace: false,
      goalAchievedFastStop: Boolean(isGoalAchieved),
      directory,
      fromViewCheck: false,
    }).catch(() => null)
  }

  return {
    ok: true,
    permissionMode: permNow,
    executedOps,
    isStalePlan,
    unmetMustDo,
    goalAchieved: isGoalAchieved,
    goalProposalCreated,
    hazardStopped,
    blockerPaused,
    blockerPauseReason,
    staleInterventionSkipped,
    ...(hazardAlertCreated ? { hazardAlert: hazardAlertCreated } : {}),
    intervened: Boolean(interventionMessage && !interventionDeliveredFailed),
    queuedInterventionApproval: Boolean(interventionForApproval),
    smartCompacted,
    circuitTripped,
    circuitReason,
    ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
    ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
    ...(dreamRoamRes ? { dreamRoam: dreamRoamRes } : {}),
    ...(oneStopReport ? { oneStopReport } : {}),
    ...(desktopArchivePinned ? { desktopArchivePinned } : {}),
    ...(desktopArchiveApprovalQueued ? { desktopArchiveApprovalQueued } : {}),
    ...(desktopArchiveSuggestionQueued ? { desktopArchiveSuggestionQueued } : {}),
    ...(autoPilotStopRes ? { autoPilotStopped: Boolean(autoPilotStopRes.stopped) } : {}),
  }
  } finally {
    inFlightReviews.delete(rootId)
    endChiefActiveWork(rootId, reviewWorkId)
  }
}

/**
 * 5-Condition Idle Auto-Sleep Guard for Managed mode (`runMode === 'managed'`):
 * Auto-stands down `managed -> off` ONLY when ALL 5 conditions hold:
 *  (1) Idle timeout elapsed (or goal-achieved fast stand-down) AND 0 running session agents;
 *  (2) 0 `doing` tasks on board;
 *  (3) 0 pending approvals / elevations;
 *  (4) 0 pending/delivered open inquiries;
 *  (5) 0 pending review timers AND empty `recentlyUnpinnedWatch` queue.
 */
export async function checkAndStopIdleAutoPilot(deps, sessionId, opts = {}) {
  const sidRaw = String(sessionId || '').trim()
  const rootId = String(
    (deps && typeof deps.resolveRootSessionId === 'function' ? deps.resolveRootSessionId(sidRaw) : sidRaw) || sidRaw || '',
  ).trim()
  if (!rootId || rootId === 'global') {
    return { ok: true, stopped: false, reason: 'not-session' }
  }

  const stBefore = loadChiefState()
  const effBefore = resolveWorkspaceConfig(stBefore, rootId)
  const wsBefore = ensureWorkspace(stBefore, rootId)
  if (effBefore.stopped || effBefore.runMode !== 'managed') {
    return { ok: true, stopped: false, reason: 'not-managed' }
  }
  if (effBefore.tacticalModes && effBefore.tacticalModes.intervention && !opts.goalAchievedFastStop) {
    return { ok: true, stopped: false, reason: 'intervention-active' }
  }
  // Condition 5a: 0 pending review timers
  if (reviewTimers.has(rootId)) {
    return { ok: true, stopped: false, reason: 'review-pending' }
  }
  // Condition 3: 0 pending approvals / elevations
  const hasPendingApr = Array.isArray(wsBefore.pendingApprovals) && wsBefore.pendingApprovals.some(a => a && a.status === 'pending')
  if (hasPendingApr || wsBefore.pendingElevation) {
    return { ok: true, stopped: false, reason: 'pending-approvals' }
  }
  // Condition 4: 0 pending / delivered inquiries
  const hasOpenInq = Array.isArray(wsBefore.inquiries) && wsBefore.inquiries.some(q => q && (q.status === 'pending' || q.status === 'delivered'))
  if (hasOpenInq) {
    return { ok: true, stopped: false, reason: 'pending-inquiries' }
  }
  // Condition 2: 0 doing tasks on board
  const board = deps && deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootId))
    : null
  const doingTasks = (board && Array.isArray(board.tasks) ? board.tasks : []).filter(t => t && t.status === 'doing')
  if (doingTasks.length > 0) {
    return { ok: true, stopped: false, reason: 'tasks-doing' }
  }
  // Condition 5b: empty `recentlyUnpinnedWatch` queue
  try {
    const sessOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
    const sStore = loadArchiveStore(sessOpt)
    if (Array.isArray(sStore.recentlyUnpinnedWatch) && sStore.recentlyUnpinnedWatch.length > 0) {
      return { ok: true, stopped: false, reason: 'unpinned-watch-pending' }
    }
  } catch {}

  const hasRunningInSession = (dirObj) => {
    try {
      if (deps && typeof deps.getAgentStatus === 'function' && deps.getAgentStatus(rootId) === 'running') {
        return true
      }
    } catch {}
    try {
      const agentsMap = deps && deps.runtime && typeof deps.runtime.get === 'function'
        ? deps.runtime.get('agents')
        : null
      if (agentsMap && typeof agentsMap[Symbol.iterator] === 'function') {
        for (const item of agentsMap) {
          const ag = Array.isArray(item) ? item[1] : item
          if (!ag || typeof ag !== 'object') continue
          const agSid = String(ag.id || '').trim()
          if (!agSid) continue
          const agRoot = (deps && typeof deps.resolveRootSessionId === 'function' ? deps.resolveRootSessionId(agSid, ag) : '') || agSid
          if (agRoot !== rootId) continue
          const agName = String(ag.name || ag.handle || '')
          if (/^mnemon-(?:review|run)/i.test(agName)) continue
          if (ag.status === 'running') return true
        }
      }
    } catch {}
    const targets = dirObj && Array.isArray(dirObj.targets) ? dirObj.targets : []
    for (const t of targets) {
      if (!t || t.kind === 'peer-session' || t.kind === 'session') continue
      if (t.rootId && t.rootId !== rootId) continue
      const tName = String(t.name || t.handle || '')
      if (/^mnemon-(?:review|run)/i.test(tName)) continue
      if (t.status === 'running') return true
    }
    return false
  }

  // Condition 1a: 0 running session agents
  const dirInitial = opts.directory || (deps ? await listPeerDirectory(deps, rootId) : { targets: [] })
  if (hasRunningInSession(dirInitial)) {
    return { ok: true, stopped: false, reason: 'agent-running' }
  }

  // Condition 1b: idle timeout elapsed (or explicit goal-achieved fast stand-down)
  const rg = (wsBefore.runtimeGuard && typeof wsBefore.runtimeGuard === 'object') ? wsBefore.runtimeGuard : {}
  const lastActivity = Math.max(Number(rg.lastActivityAt) || 0, Number(rg.autoPilotStartedAt) || 0)
  const idleTimeoutMs = Math.max(50, Number(effBefore.managedIdleTimeoutMs) || DEFAULT_MANAGED_IDLE_TIMEOUT_MS)
  if (!opts.goalAchievedFastStop) {
    if (opts.allowStartupGrace !== false) {
      const startedAt = Number(rg.autoPilotStartedAt || 0)
      const hadTurn = Boolean(rg.autoPilotHadTurn)
      if (!hadTurn && startedAt > 0 && Date.now() - startedAt < Math.min(15_000, idleTimeoutMs)) {
        return { ok: true, stopped: false, reason: 'startup-grace' }
      }
    }
    if (lastActivity > 0 && Date.now() - lastActivity < idleTimeoutMs) {
      return { ok: true, stopped: false, reason: 'idle-timeout-not-reached' }
    }
  }

  if (opts.currentFresh !== true && deps) {
    const preView = await getChiefView(deps, rootId, {
      regenerate: false,
      autoSummarize: false,
      _skipAutoPilotCheck: true,
    }).catch(() => null)
    const nar = preView && preView.narrative
    if (nar && nar.hasUnsummarizedChanges && !nar.fresh) {
      if (nar.summarizing) {
        return { ok: true, stopped: false, reason: 'summarizing' }
      }
      if (preView.models && preView.models.available && !summarizingLocks.has(rootId)) {
        await getChiefView(deps, rootId, {
          regenerate: true,
          autoSummarize: false,
          _skipAutoPilotCheck: true,
        }).catch(() => null)
      }
    }
  }

  if (reviewTimers.has(rootId)) {
    return { ok: true, stopped: false, reason: 'review-pending' }
  }
  const dirFinal = deps ? await listPeerDirectory(deps, rootId) : dirInitial
  if (hasRunningInSession(dirFinal)) {
    return { ok: true, stopped: false, reason: 'agent-running' }
  }

  let stoppedNow = false
  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const effNow = resolveWorkspaceConfig(s, rootId)
    if (effNow.stopped || effNow.runMode !== 'managed') return
    if (!ws.config || typeof ws.config !== 'object') ws.config = { ...effNow }
    ws.config.runMode = 'off'
    ws.config.paceMode = 'manual'
    ws.config.autoPilot = false
    ws.config.autoReview = false
    if (rootId === 'global' && s.config && (s.config.runMode === 'managed' || s.config.paceMode === 'auto')) {
      s.config.runMode = 'off'
      s.config.paceMode = 'manual'
      s.config.autoPilot = false
      s.config.autoReview = false
    }
    ws.chat.push({
      id: nextId('chat'),
      role: 'chief',
      kind: 'receipt',
      text: '- 【🤖→⏸ 托管自动休眠】连续闲置达阈值且在途任务、待批弹窗、在途问询与卷宗梳理均已清零，已自动将运行模式切换回「⏸ 关停」以节省 Token，随时可再次开启。',
      actions: ['托管自动休眠'],
      at: Date.now(),
    })
    if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
    pushAlertEventToWs(ws, {
      kind: 'managed_auto_sleep',
      level: 'success',
      title: '🌙 托管已自动休眠收工',
      body: '连续闲置达阈值且在途任务、待批弹窗与问询均已清零，已切回「⏸ 关停」。',
      dedupeKey: `sleep:${rootId}:${Math.floor(Date.now() / 15_000)}`,
    })
    stoppedNow = true
  })

  return { ok: true, stopped: stoppedNow, reason: stoppedNow ? 'idle-completed' : 'already-stopped' }
}

registerIdleAutoPilotHook(checkAndStopIdleAutoPilot)

