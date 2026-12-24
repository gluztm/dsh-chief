/**
 * Idle-turn guard.
 *
 * A turn can close with the model having said one or two sentences and called
 * nothing — no tool, no edit, no board write. When the chief still holds open
 * work, that close is premature: the next reader (the human, or a fresh Session
 * after a handoff) sees an answer that claims progress nothing backs.
 *
 * The guard runs inside `agent/turn-stopping`, which the loop awaits BEFORE the
 * turn commits and re-reads its inbox afterwards:
 *
 *   if (turnEnds && this.inbox.nextStep.length === 0)
 *     await this.dispatch.serial('agent/turn-stopping', { turn, signal })
 *   if (turnEnds && this.inbox.nextStep.length === 0) break
 *
 * so a `agent.steer(message)` here puts one message in `next-step` and the loop
 * runs one more step instead of closing. Nothing else in the plugin can do that.
 *
 * The judgment is about RECORDING, not about tool use. A turn that ran ten
 * commands but never touched the plan leaves the same unreadable board as a
 * turn that did nothing, and the next reader cannot tell the two apart. So the
 * gate is "did this turn write the plan or move a cursor", never "did it call
 * some tool" — the latter is what made the guard silent through the exact case
 * it exists for.
 *
 * Three shapes fire, each capped so a stubborn model cannot loop forever:
 *   1. idle-close  — open work on the board, short answer, nothing recorded.
 *   2. stale-plan  — open steps, real work done, but the plan was not moved.
 *   3. no-plan     — the turn worked with an empty plan: nothing is open only
 *                    because nothing was ever written down.
 * A cursor that names a step ("step") but was not refreshed this turn makes
 * stale-plan say so explicitly: the notice then reads "you said you were doing
 * X — still doing it?" instead of the generic "the plan did not move".
 * Plain Q&A on an empty board is still left alone: no tool call, no plan, short
 * answer is ordinary conversation, and the guard must not tax it.
 */

/** Producer-owned source kind; must be non-empty and never "plugin". */
export const IDLE_SOURCE = { kind: 'dsh-chief-idle-guard' }

/** How many interventions one Session may take before the guard goes quiet. */
export const DEFAULT_MAX_PER_SESSION = 3

/** Default ceiling for a still-short answer, in characters. */
export const DEFAULT_SHORT_ANSWER = 600

/**
 * The two numbers the guard decides with, read from the machine's settings so a
 * busy operator can loosen them without editing the package. Clamped here, not
 * at the write site: a hand-edited board file must not be able to turn the
 * guard into a loop machine (0 nudges off is fine, 500 is not).
 */
export function guardLimits(settings) {
  const flags = settings || {}
  return {
    maxPerSession: countOr(flags.guardMaxPerSession, DEFAULT_MAX_PER_SESSION, 0, 20),
    shortAnswer: countOr(flags.guardShortAnswer, DEFAULT_SHORT_ANSWER, 0, 10000),
  }
}

function countOr(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

/**
 * The board actions that count as recording progress. A `chief_board` call
 * that only reads (snapshot) is not progress; moving a task, rewriting the
 * plan, or stamping the cursor is. Kept as one regex because the call ledger
 * only carries `arguments` as a JSON string, never as an object.
 */
const PLAN_WRITE_ACTION = /"action"\s*:\s*"(?:plan\.set|graph\.plan|task\.add|task\.batch|task\.update|task\.claim|task\.release|task\.dispatch|task\.verify|team\.steer|team\.interrupt|cursor\.set)"/

function stringifyArgs(argumentsValue) {
  if (typeof argumentsValue === 'string') return argumentsValue
  if (argumentsValue !== undefined && argumentsValue !== null && typeof argumentsValue === 'object') {
    try {
      return JSON.stringify(argumentsValue)
    } catch {}
  }
  return String(argumentsValue === undefined || argumentsValue === null ? '' : argumentsValue)
}

/**
 * Whether one tool call moved the board. `todo_write` and subagent delegations
 * always count (the host mirrors them into the plan/task graph); `chief_board`
 * counts only for the writing actions, so a snapshot does not silence the guard.
 */
export function isPlanWrite(name, argumentsValue) {
  const tool = String(name || '')
  if (tool === 'todo_write' || tool === 'subagent' || tool === 'subagent_fork' || tool === 'send_message') return true
  if (tool !== 'chief_board') return false
  return PLAN_WRITE_ACTION.test(stringifyArgs(argumentsValue))
}

/** Per-Session id → Set of turns that wrote the plan. */
const planWriteTurns = new Map()

function planWriteSet(sessionId) {
  let set = planWriteTurns.get(sessionId)
  if (!set) {
    set = new Set()
    planWriteTurns.set(sessionId, set)
    if (planWriteTurns.size > 64) {
      const oldest = planWriteTurns.keys().next().value
      if (oldest !== undefined && oldest !== sessionId) planWriteTurns.delete(oldest)
    }
  }
  return set
}

/** Record that this turn moved the plan or the cursor. */
export function notePlanWrite(sessionId, turn) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (!id || !Number.isFinite(value)) return
  const set = planWriteSet(id)
  set.add(value)
  if (set.size > 64) planWriteTurns.set(id, new Set([...set].sort((a, b) => b - a).slice(0, 32)))
}

const EXTERNAL_WAIT_TOOL_NAMES = new Set(['wait_agent', 'wait_subagent', 'agent_wait', 'job_output', 'job_list'])
const EXTERNAL_WAIT_BOARD_ACTION = /"action"\s*:\s*"(?:mail\.send|chief\.request|permission\.request|bounds\.propose|inquiry\.reply)"/

/** Whether one tool call initiated external communication or legitimately entered an external wait. */
export function isExternalWaitTool(name, argumentsValue) {
  const tool = String(name || '')
  if (EXTERNAL_WAIT_TOOL_NAMES.has(tool)) return true
  if (tool !== 'chief_board') return false
  return EXTERNAL_WAIT_BOARD_ACTION.test(stringifyArgs(argumentsValue))
}

/** Per-Session id → Set of turns that executed an external wait / cross-session handoff tool. */
const externalWaitTurns = new Map()

function externalWaitSet(sessionId) {
  let set = externalWaitTurns.get(sessionId)
  if (!set) {
    set = new Set()
    externalWaitTurns.set(sessionId, set)
    if (externalWaitTurns.size > 64) {
      const oldest = externalWaitTurns.keys().next().value
      if (oldest !== undefined && oldest !== sessionId) externalWaitTurns.delete(oldest)
    }
  }
  return set
}

/** Record that this turn waited on or contacted an external peer/subagent/chief. */
export function noteExternalWait(sessionId, turn) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (!id || !Number.isFinite(value)) return
  const set = externalWaitSet(id)
  set.add(value)
  if (set.size > 64) externalWaitTurns.set(id, new Set([...set].sort((a, b) => b - a).slice(0, 32)))
}

/** Whether this turn called a cross-session relay or external wait tool. */
export function turnCalledExternalWait(sessionId, turn, session) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (id && externalWaitSet(id).has(value)) return true
  if (!session || typeof session.snapshotEvents !== 'function') return false
  try {
    const events = session.snapshotEvents()
    const from = Math.max(0, events.length - 400)
    for (let index = events.length - 1; index >= from; index -= 1) {
      const event = events[index]
      if (!event || !event.data || event.data.turn !== value) continue
      if (event.type !== 'tool/call') continue
      if (isExternalWaitTool(event.data.name, event.data.arguments)) return true
    }
  } catch {}
  return false
}

/**
 * Same-call repetition is the other way a turn stops moving: it re-runs the
 * failing command, re-writes the same file, re-reads the same path. No plan
 * check can see it — the plan can look healthy while nothing advances — so it
 * needs its own ledger, and the only lever the host exposes is a steer.
 */
const LOOP_REPEAT = 4
const LOOP_REPEAT_WAIT = 10

/** A session's recent calls, capped, so one long turn cannot grow it forever. */
const callTrail = new Map()

/** Per-session mid-turn spin & consecutive tool-error tracker (capped at 64 sessions). */
const spinState = new Map()
const MID_TURN_SPIN_COOLDOWN_MS = 15_000

/** Tools whose identical repetition is ordinary, not a stuck loop. */
const READ_ONLY_ACTION = /"action"\s*:\s*"(?:snapshot|memory\.ask|mail\.inbox|team\.list|wall\.list|archive\.search|archive\.read)"/u
const WAIT_POLL_BOARD_ACTION = /"action"\s*:\s*"(?:mail\.inbox|team\.list)"/u

function isWaitPollCall(name, argumentsValue) {
  const tool = String(name || '')
  if (EXTERNAL_WAIT_TOOL_NAMES.has(tool)) return true
  if (tool !== 'chief_board') return false
  return WAIT_POLL_BOARD_ACTION.test(stringifyArgs(argumentsValue))
}

function isReadOnlyCall(name, argumentsValue) {
  if (String(name || '') !== 'chief_board') return false
  return READ_ONLY_ACTION.test(stringifyArgs(argumentsValue))
}

function hashCall(name, argumentsValue) {
  const text = String(name || '') + '\u0000' + stringifyArgs(argumentsValue)
  let hash = 5381
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0
  }
  return hash.toString(36) + ':' + text.length.toString(36)
}

function fuzzyNormalizeArgs(argumentsValue) {
  let text = stringifyArgs(argumentsValue)
  text = text.replace(/(?:^|\s)(?:\/\/|#)[^\n\r]*/g, '')
  text = text.replace(/\b[0-9a-fA-F]{6,}(?:-[0-9a-fA-F]{4,}){0,4}\b/g, '#HEX#')
  text = text.replace(/\d+(?:\.\d+)?/g, '#')
  return text.replace(/\s+/g, ' ').trim()
}

function getSpinEntry(sessionId, create = true) {
  const id = String(sessionId || '')
  if (!id) return null
  let st = spinState.get(id)
  if (!st && create) {
    st = {
      consecutiveErrors: 0,
      lastErrorTool: '',
      lastErrorPreview: '',
      callsSinceActed: 0,
      lastActedAt: 0,
    }
    spinState.set(id, st)
    if (spinState.size > 64) {
      const oldest = spinState.keys().next().value
      if (oldest !== undefined && oldest !== id) spinState.delete(oldest)
    }
  }
  return st || null
}

function extractToolResultText(data) {
  if (!data || typeof data !== 'object') return typeof data === 'string' ? data : ''
  if (typeof data.error === 'string' && data.error) return data.error
  if (data.error && typeof data.error === 'object' && typeof data.error.message === 'string') return data.error.message
  const raw = data.result ?? data.output ?? data.text ?? data.content ?? ''
  if (typeof raw === 'string') return raw
  if (Array.isArray(raw)) {
    return raw.map(b => (b && typeof b.text === 'string' ? b.text : '')).filter(Boolean).join('\n')
  }
  return ''
}

export function noteCallTrail(sessionId, name, argumentsValue) {
  const id = String(sessionId || '')
  let trail = callTrail.get(id)
  if (!trail) {
    trail = []
    callTrail.set(id, trail)
    if (callTrail.size > 64) {
      const oldest = callTrail.keys().next().value
      if (oldest !== undefined && oldest !== id) callTrail.delete(oldest)
    }
  }
  trail.push({
    key: hashCall(name, argumentsValue),
    fuzzyKey: hashCall(name, fuzzyNormalizeArgs(argumentsValue)),
    name: String(name || ''),
    readOnly: isReadOnlyCall(name, argumentsValue),
    waitPoll: isWaitPollCall(name, argumentsValue),
    planWrite: isPlanWrite(name, argumentsValue),
    preview: stringifyArgs(argumentsValue).slice(0, 120),
  })
  if (trail.length > 16) trail.splice(0, trail.length - 16)
  const st = getSpinEntry(id, true)
  if (st) st.callsSinceActed += 1
}

/** Track consecutive failing tool results so mid-turn error thrashing is caught live. */
export function noteCallResult(sessionId, data = {}) {
  const id = String(sessionId || '')
  if (!id) return
  const st = getSpinEntry(id, true)
  if (!st) return
  const text = extractToolResultText(data)
  const isFailure = Boolean(data && (data.isError === true || data.error))
    || /^\s*(?:Error:|ENOENT\b|EPERM\b|failed\b|Exit code\b)/i.test(text)
  if (isFailure) {
    st.consecutiveErrors += 1
    st.lastErrorTool = String((data && (data.name || data.toolName)) || st.lastErrorTool || 'tool')
    st.lastErrorPreview = String(text || (data && data.message) || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  } else {
    st.consecutiveErrors = 0
    st.lastErrorTool = ''
    st.lastErrorPreview = ''
  }
}

/** Read-only repeats get a higher bar: re-reading after each edit is normal. */
const LOOP_REPEAT_READ = LOOP_REPEAT + 3

/**
 * Detect live mid-turn spinning across three patterns: exact loop, varying-arg
 * polling loop (`fuzzyKey`), and consecutive failing tool calls (`error-thrash`).
 */
export function detectMidTurnSpin(sessionId, { strongIntervention = false } = {}) {
  const id = String(sessionId || '')
  if (!id) return null
  const st = getSpinEntry(id, false)
  if (st && st.lastActedAt > 0 && Date.now() - st.lastActedAt < MID_TURN_SPIN_COOLDOWN_MS && st.callsSinceActed < 3) {
    return null
  }
  const trail = callTrail.get(id)
  if (trail && trail.length > 0) {
    const last = trail[trail.length - 1]
    let exactCount = 0
    for (let index = trail.length - 1; index >= 0; index -= 1) {
      if (trail[index].key !== last.key) break
      exactCount += 1
    }
    const exactLimit = last.waitPoll
      ? (strongIntervention ? 8 : LOOP_REPEAT_WAIT)
      : (last.readOnly ? (strongIntervention ? 6 : LOOP_REPEAT_READ) : (strongIntervention ? 3 : LOOP_REPEAT))
    if (exactCount >= exactLimit) {
      return { kind: 'exact-loop', name: last.name, preview: last.preview, count: exactCount, waitPoll: Boolean(last.waitPoll) }
    }
    if (!last.planWrite) {
      let fuzzyCount = 0
      for (let index = trail.length - 1; index >= 0; index -= 1) {
        if (trail[index].fuzzyKey !== last.fuzzyKey || trail[index].planWrite) break
        fuzzyCount += 1
      }
      const fuzzyLimit = last.waitPoll
        ? (strongIntervention ? 8 : LOOP_REPEAT_WAIT)
        : ((strongIntervention ? 4 : 6) + (last.readOnly ? 2 : 0))
      if (fuzzyCount >= fuzzyLimit) {
        return { kind: 'fuzzy-loop', name: last.name, preview: last.preview, count: fuzzyCount, waitPoll: Boolean(last.waitPoll) }
      }
    }
  }
  const errLimit = strongIntervention ? 4 : 5
  if (st && st.consecutiveErrors >= errLimit) {
    return {
      kind: 'error-thrash',
      name: st.lastErrorTool || 'tool',
      preview: st.lastErrorPreview || '',
      count: st.consecutiveErrors,
    }
  }
  return null
}

/** Record mid-turn intervention cooldown and trim tail repeat streak to prevent double firing. */
export function markMidTurnSpinActed(sessionId) {
  const id = String(sessionId || '')
  if (!id) return
  const st = getSpinEntry(id, true)
  if (st) {
    st.lastActedAt = Date.now()
    st.callsSinceActed = 0
    st.consecutiveErrors = 0
  }
  const trail = callTrail.get(id)
  if (trail && trail.length > 1) trail.splice(0, trail.length - 1)
}

/** Reset per-turn spin counters on turn/start while avoiding false positives across turns. */
export function clearMidTurnSpin(sessionId) {
  const id = String(sessionId || '')
  if (!id) {
    spinState.clear()
    callTrail.clear()
    return
  }
  spinState.delete(id)
  callTrail.delete(id)
}

/** Build steer notice for a live running agent spinning mid-turn. */
export function buildMidTurnSpinNotice(spin, board) {
  const s = spin && typeof spin === 'object' ? spin : { kind: 'exact-loop', name: '?', preview: '', count: 0 }
  const obj = String((board && board.objective) || '').trim().slice(0, 120)
  const lines = ['[任务看板 · 运行中空转急刹]']
  if (s.kind === 'error-thrash') {
    lines.push(
      `检测到本轮工具已连续报错 ${s.count} 次（最近一次：${s.name}${s.preview ? ' -> ' + s.preview : ''}），继续硬撞不会成功。`,
    )
  } else if (s.kind === 'fuzzy-loop') {
    lines.push(
      `检测到你连续 ${s.count} 次以高度相似参数反复轮询/重试 ${s.name}${s.preview ? ' (' + s.preview + ')' : ''}，疑似原地轮询空转。`,
    )
  } else {
    lines.push(
      `检测到同一调用连续重复 ${s.count} 次（${s.name}${s.preview ? ' ' + s.preview : ''}），没有产生新推进。`,
    )
  }
  if (obj) lines.push(`当前锁定核心目标：${obj}`)
  if (s.waitPoll) {
    lines.push('切勿无超时死等外部输入：若等待已久，请设置合理超时，优先用 mail.inbox 检查来信、通过 mail.send 主动催促目标 lead，或用 cursor.set(blocked) 标明外部阻塞后退出等待。')
  }
  lines.push(
    '请立刻停止同类重复尝试，马上二选一：',
    '1) 读取真实错误/服务状态并切换完全不同的修复路径或参数，同时用 chief_board 更新断点进度；',
    '2) 若确认当前环境或依赖已卡死无法突破，立即停止重试，用 chief_board cursor.set(blocked) 标明卡点，并直接汇报阻塞原因请求人工/助手处理。',
  )
  return buildMessage(lines.join('\n'))
}

/**
 * The tail of this Session's calls when the same (name, arguments) pair has
 * just repeated. Returns null for anything less: the same tool with different
 * arguments is a normal sweep, not a loop.
 */
export function turnLooping(sessionId) {
  const trail = callTrail.get(String(sessionId || ''))
  if (!trail || trail.length < LOOP_REPEAT) return null
  const last = trail[trail.length - 1]
  let count = 0
  for (let index = trail.length - 1; index >= 0; index -= 1) {
    if (trail[index].key !== last.key) break
    count += 1
  }
  const limit = last.waitPoll ? LOOP_REPEAT_WAIT : (last.readOnly ? LOOP_REPEAT_READ : LOOP_REPEAT)
  if (count < limit) return null
  return { name: last.name, preview: last.preview, count, waitPoll: Boolean(last.waitPoll) }
}

/** Forget the trail after it was acted on, so the next turn starts clean. */
export function clearCallTrail(sessionId) {
  callTrail.delete(String(sessionId || ''))
}

/**
 * Whether this turn recorded anything on the board. Same shape as
 * `turnHadToolCall`: the incremental ledger first, then a bounded scan of the
 * Session log, so a missed event cannot make the guard cry wolf about work
 * that did happen.
 */
export function turnWrotePlan(sessionId, turn, session) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (id && planWriteSet(id).has(value)) return true
  if (!session || typeof session.snapshotEvents !== 'function') return false
  try {
    const events = session.snapshotEvents()
    const from = Math.max(0, events.length - 400)
    for (let index = events.length - 1; index >= from; index -= 1) {
      const event = events[index]
      if (!event || !event.data || event.data.turn !== value) continue
      if (event.type !== 'tool/call') continue
      if (isPlanWrite(event.data.name, event.data.arguments)) return true
    }
  } catch {}
  return false
}

/**
 * The board actions that write the objective itself, as opposed to the step
 * list standing in for it. `plan.set` carries an optional objective, so it
 * counts when the argument is present.
 */
const GOAL_WRITE_ACTION = /"action"\s*:\s*"(?:objective\.set|plan\.set)"/u
const GOAL_ARGUMENT = /"objective"\s*:\s*"[^"]/u

/**
 * Whether this turn stated a goal. Scanned rather than ledgered: a goal write
 * happens at most a handful of times per Session, so the bounded scan costs
 * nothing and needs no second map to keep in sync.
 */
export function turnWroteGoal(sessionId, turn, session) {
  if (!session || typeof session.snapshotEvents !== 'function') return false
  const value = Number(turn)
  try {
    const events = session.snapshotEvents()
    const from = Math.max(0, events.length - 400)
    for (let index = events.length - 1; index >= from; index -= 1) {
      const event = events[index]
      if (!event || !event.data || event.data.turn !== value) continue
      if (event.type !== 'tool/call') continue
      if (String(event.data.name || '') !== 'chief_board') continue
      const text = stringifyArgs(event.data.arguments)
      if (!GOAL_WRITE_ACTION.test(text)) continue
      if (GOAL_ARGUMENT.test(text)) return true
    }
  } catch {}
  return false
}

/**
 * Tracks per-Session nudges for the current turn: `{ turn, count, lastKind }`.
 * Standard nudges stay capped at 1 per turn; `premature-promise` (trailing-colon
 * mid-sentence drop without a tool call) allows up to 2 gentle follow-ups.
 */
const nudgedTurn = new Map()

const LOG_WRITE_ACTION = /"action"\s*:\s*"log\.add"/
function turnWroteLog(sessionId, turn, session) {
  if (!session || typeof session.snapshotEvents !== 'function') return false
  const value = Number(turn)
  try {
    const events = session.snapshotEvents()
    const from = Math.max(0, events.length - 400)
    for (let index = events.length - 1; index >= from; index -= 1) {
      const event = events[index]
      if (!event || !event.data || event.data.turn !== value) continue
      if (event.type !== 'tool/call') continue
      if (String(event.data.name || '') !== 'chief_board') continue
      if (LOG_WRITE_ACTION.test(stringifyArgs(event.data.arguments))) return true
    }
  } catch {}
  return false
}

/** Incremental `tool/call` bookkeeping, keyed by Session id → Set of turns. */
const toolCallTurns = new Map()

/** Intervention counts per Session, so the cap survives board reloads. */
const interventions = new Map()

function turnSet(sessionId) {
  let set = toolCallTurns.get(sessionId)
  if (!set) {
    set = new Set()
    toolCallTurns.set(sessionId, set)
    if (toolCallTurns.size > 64) {
      const oldest = toolCallTurns.keys().next().value
      if (oldest !== undefined && oldest !== sessionId) toolCallTurns.delete(oldest)
    }
  }
  return set
}

/** Record that this turn called at least one tool. */
export function noteToolCall(sessionId, turn) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (!id || !Number.isFinite(value)) return
  turnSet(id).add(value)
  const set = turnSet(id)
  if (set.size > 64) {
    const keep = [...set].sort((a, b) => b - a).slice(0, 32)
    toolCallTurns.set(id, new Set(keep))
  }
}

/**
 * Whether this turn called a tool. Prefers the incremental record and falls
 * back to a bounded scan of the Session log, so a reload or a missed event
 * cannot make the guard fire on work that did happen.
 */
export function turnHadToolCall(sessionId, turn, session) {
  const id = String(sessionId || '')
  const value = Number(turn)
  if (id && turnSet(id).has(value)) return true
  if (!session || typeof session.snapshotEvents !== 'function') return false
  try {
    const events = session.snapshotEvents()
    const from = Math.max(0, events.length - 400)
    for (let index = events.length - 1; index >= from; index -= 1) {
      const event = events[index]
      if (!event || !event.data || event.data.turn !== value) continue
      if (event.type === 'tool/call') return true
    }
  } catch {}
  return false
}

/**
 * Read the visible answer of this turn: how much text it actually printed, and
 * whether an assistant message was committed at all. Reasoning does not count as
 * output — a model that thinks silently and closes has produced nothing the
 * reader can use, which is exactly what the guard exists for.
 */
export function readAnswer(session, turn) {
  const result = { hasMessage: false, chars: 0, thoughtChars: 0, lastText: '' }
  if (!session || typeof session.snapshotEvents !== 'function') return result
  try {
    const events = session.snapshotEvents()
    for (const event of events) {
      if (!event || !event.data || event.data.turn !== turn) continue
      if (event.type !== 'assistant/message') continue
      const message = event.data.message
      result.hasMessage = true
      if (message && Array.isArray(message.content)) {
        for (const block of message.content) {
          if (!block || typeof block.text !== 'string') continue
          if (block.type === 'text') {
            result.chars += block.text.length
            const trimmed = block.text.trim()
            if (trimmed) {
              result.lastText = trimmed.length > 400
                ? `${trimmed.slice(0, 220)}\n…\n${trimmed.slice(-175)}`
                : trimmed
            }
          } else if (block.type === 'reasoning') {
            result.thoughtChars += block.text.length
          }
        }
      }
    }
  } catch {}
  return result
}

const PREMATURE_ASK_OR_STOP_RE = /(?:请确认|请选择|是否继续|需要您|您看|请指示|请拍板|全部完成|已交付完毕|已完成交付|本轮无进展|卡住了，因为|已暂停待命|优雅退出|收工待命|硬阻塞|外部阻塞|卡在(?:用户|外部|凭证|接入|拍板)|等(?:用户|您|人工)(?:拍板|确认|回复|提供|授权)|这轮收工|本轮收工)/
const COMPLETED_ACTION_PHRASE_RE = /(?:(?:已|已经|刚|刚刚|刚才)?(?:重启|拉起|补跑|续跑|写入?|跑|执行|验证|核验|确认|测试|排查|检查)(?:完成|完毕|好了?|了|成功|通过)|(?:重启|补跑|拉起)前|已(?:重启|拉起|补跑|续跑|写完|完成|执行|验证|核验|确认|通过)|无需(?:重启|补跑|继续|验证)|[，,]?\s*已(?:通过|完成|落盘|跑完|核验))/g
const PREMATURE_PROMISE_CUE_RE = /(?:重启(?!命令|脚本|方式|指令|参数|路径|策略|文档|说明|指南)|拉起|补跑|续跑|继续跑|继续执行|开始跑|开始写|开始验证|开始排查|补充验证|补充测试|补充核验|确认[^\n。]{0,24}一致性|写[^\n。]{0,20}驱动|接下来(?:我|先|去|开始|将|执行|验证)|下面(?:我|先|开始|执行|验证|确认)|下一步(?:我|先|将|执行|验证|核验|确认)|马上(?:去|执行|重启|补跑|修复|验证)|这就去|现在(?:去|开始|重启|补跑|执行|验证|核验))/

const NON_STALL_COLON_INTRO_RE = /(?:请(?:您|老板|用户|确认|指示|拍板|选择|提供|回复|查看|审阅)|需要您|您看|以下(?:内容|事项|清单|选项|问题)?[：:]\s*$|(?:结果|结论|详情|清单|证据|状态|汇总|对比|报错|如下|示例如下|明细|说明|总结|报告)[：:]\s*$)/
const TRAILING_COLON_ACTION_RE = /(?:改|查|核验|验证|检查|清理|执行|跑|修|写|标|测试|确认|看|读|删|测|补|重|调|更新|运行|排查|继续|立即|马上|开始|先|再|用|切|换|done|monkeypatch|Remove-Item|PowerShell|bash|edit|grep|ssh|scp)/i

/**
 * Detect short wrap-up answers that merely promise the next concrete action
 * (e.g. "重启服务补跑。" / "写任务驱动。") or end mid-thought with a
 * trailing colon ("改脚本路径：" / "全部收口，标 done：") without calling any tool.
 */
export function detectPrematurePromiseText(text) {
  const raw = String(text || '').trim()
  const clean = raw.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  if (clean.length <= 380 && !/[?？]\s*$/.test(clean) && !PREMATURE_ASK_OR_STOP_RE.test(clean)) {
    const segs = clean.split(/[。！？\n]+/).map(s => s.trim()).filter(Boolean)
    const tailSegs = segs.slice(-4)
    for (let idx = tailSegs.length - 1; idx >= 0; idx -= 1) {
      const seg = tailSegs[idx]
      if (PREMATURE_ASK_OR_STOP_RE.test(seg)) continue
      const pendingPart = seg.replace(COMPLETED_ACTION_PHRASE_RE, ' ').trim()
      if (PREMATURE_PROMISE_CUE_RE.test(pendingPart)) {
        return seg.slice(0, 120)
      }
    }
  }
  if (clean.length <= 900) {
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    const lastLine = lines[lines.length - 1] || ''
    if (/[：:]\s*$/.test(lastLine) && !/^(?:```|#{1,6}\s|[-*]\s+\*\*[^*]+\*\*\s*[：:]\s*$)/.test(lastLine)) {
      const clauses = lastLine.split(/[。！？]+/).map(s => s.trim()).filter(Boolean)
      const tailClause = clauses[clauses.length - 1] || lastLine
      if (
        tailClause.length <= 90
        && !PREMATURE_ASK_OR_STOP_RE.test(tailClause)
        && !NON_STALL_COLON_INTRO_RE.test(tailClause)
        && TRAILING_COLON_ACTION_RE.test(tailClause)
      ) {
        return tailClause.slice(0, 120)
      }
    }
  }
  return ''
}

const EXTERNAL_WAIT_TEXT_RE = /(?:等待(?:外部|对方|主对话|子代理|助手|参谋|跨会话|跨窗口|人工|用户|测试|回传|回复|响应|投递|输入|核对|确认|完成)|待(?:对方|外部|子代理|人工|用户|跨会话)(?:回复|回传|响应|输入|确认|核对|完成)|已(?:发信|递话|派发|交由|转交|发出挑战|发送请求)[^\n。！？]{0,24}(?:等待|待回|待确认)|停等(?:外部|对方|平台|人工|回复)|等(?:用户|您|人工)(?:拍板|确认|提供|回复|授权|接入)|卡在(?:用户|外部|人工|凭证|接入|拍板)|硬阻塞|外部依赖|转呈用户|递呈用户|需(?:要)?用户(?:提供|拍板|确认|授权)|waiting\s+for\s+(?:external|reply|response|input|peer|subagent|agent|user|confirmation)|awaiting\s+(?:external|reply|response|input|peer|subagent|confirmation))/i

/** Whether assistant answer explicitly explains it is waiting for external input/reply/peer completion. */
export function isWaitingExternalInputText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return false
  return EXTERNAL_WAIT_TEXT_RE.test(clean)
}

function resolveEffectiveMaxPerSession(limits, { strongIntervention = false, maxInterventionTurns = 0 } = {}) {
  const baseMax = limits.maxPerSession
  if (!strongIntervention || baseMax === 0) return baseMax
  const n = Number(maxInterventionTurns)
  if (n === 0) return Math.max(baseMax, 16)
  return Math.max(baseMax, Math.min(20, Math.round(n || baseMax)))
}

/** Open work on the board: unfinished plan steps and tasks that are not done. */
export function openWork(board) {
  const steps = Array.isArray(board && board.plan) ? board.plan.filter(step => !step.done) : []
  const tasks = Array.isArray(board && board.tasks) ? board.tasks.filter(task => task.status !== 'done') : []
  return { steps, tasks, total: steps.length + tasks.length }
}

/**
 * Decide whether this close is premature. Every condition must hold, so the
 * guard stays out of ordinary conversation.
 */
export function shouldGuard({ board, session, sessionId, turn, settings, strongIntervention = false, maxInterventionTurns = 0, hasRunningSubagent = false, hasLinkedPeers = false, hasActiveHostJob = false, hasWaitingExternalOwner = false }) {
  const flags = settings || {}
  if (flags.guardIdle === false) return null
  const turnNum = Number(turn)
  const nudgeRec = nudgedTurn.get(String(sessionId || ''))
  const turnNudgeCount = (nudgeRec && typeof nudgeRec === 'object' && nudgeRec.turn === turnNum)
    ? Number(nudgeRec.count || 0)
    : (nudgeRec === turnNum ? 1 : 0)

  const used = interventions.get(String(sessionId)) || 0
  const limits = guardLimits(flags)
  const effectiveMax = resolveEffectiveMaxPerSession(limits, { strongIntervention, maxInterventionTurns })
  if (used >= effectiveMax) return null

  const answer = readAnswer(session, turn)
  if (!answer.hasMessage) return null

  const work = openWork(board)
  const wrote = turnWrotePlan(sessionId, turn, session)
  const wroteLog = turnWroteLog(sessionId, turn, session)
  const called = turnHadToolCall(sessionId, turn, session)

  // Check premature-promise up to 2 nudges per turn when the model drops mid-action (e.g. trailing colon)
  const canNudgeStandard = turnNudgeCount < 1
  const canNudgePremature = turnNudgeCount < 2

  if (called && canNudgeStandard) {
    const loop = turnLooping(sessionId)
    if (loop) return { kind: 'loop', work, answer, loop }
  }

  const calledExternalWait = turnCalledExternalWait(sessionId, turn, session)
  const cursorBlocked = Boolean(board && board.cursor && String(board.cursor.blocked || '').trim())
  const allOpenTasksBlocked = work.tasks.length > 0 && work.tasks.every(t => t.status === 'blocked')
  const hasExternalWaitGrounding = calledExternalWait || Boolean(hasRunningSubagent) || Boolean(hasLinkedPeers) || Boolean(hasActiveHostJob) || Boolean(hasWaitingExternalOwner) || cursorBlocked || allOpenTasksBlocked
  if ((hasActiveHostJob || hasWaitingExternalOwner) && !detectPrematurePromiseText(answer.lastText)) {
    return null
  }
  const waitingExternalText = isWaitingExternalInputText(answer.lastText)
  if (waitingExternalText && hasExternalWaitGrounding) {
    return null
  }
  const explicitBlockerText = /(?:硬阻塞|外部阻塞|外部依赖|blocked|卡在|等用户|待用户|请用户|拍板|无新动作|收工)/i.test(answer.lastText)
  if ((allOpenTasksBlocked || cursorBlocked) && (waitingExternalText || explicitBlockerText)) {
    return null
  }

  const objective = String((board && board.objective) || '').trim()
  if ((board && board.mode) === 'goal' && !objective) {
    if (!canNudgeStandard) return null
    if (!called || turnWroteGoal(sessionId, turn, session)) return null
    return { kind: 'no-goal', work, answer }
  }

  if (work.total > 0 || Boolean(objective)) {
    const promiseCue = detectPrematurePromiseText(answer.lastText)
    if (promiseCue && canNudgePremature) return { kind: 'premature-promise', work, answer, promiseCue }
  }

  if (!canNudgeStandard) return null

  const hasPlan = Array.isArray(board && board.plan) && board.plan.length > 0
  const hasTaskGraph = Array.isArray(board && board.tasks) && board.tasks.length > 0
  const recordedOrHandedOff = wrote || wroteLog || calledExternalWait
  const strictPlanGuard = flags.strictPlanGuard === true
  if (!hasPlan && !hasTaskGraph) {
    if (!called || recordedOrHandedOff || !strictPlanGuard) return null
    return { kind: 'no-plan', work, answer }
  }

  if (work.total === 0) return null
  if (recordedOrHandedOff) return null

  if (!called) {
    if (answer.chars > limits.shortAnswer) return null
    return { kind: 'idle-close', work, answer }
  }
  if (!strictPlanGuard) return null
  return { kind: 'stale-plan', work, answer }
}

/**
 * Build the single message the guard steers in. Shaped as a plain user message
 * with a fresh identity: the inbox only needs unique ids, and the durable log
 * needs a producer-owned source kind.
 *
 * The opening line names the actual failure, because the three shapes need
 * three different repairs: a silent turn must start working, a working turn
 * must move the plan, and a planless turn must write one down first. Telling a
 * busy turn "you did not call any tool" would be a lie the model can disprove
 * from its own transcript, which is the fastest way to lose its attention.
 */
export function buildNotice({ kind, work, answer, loop, promiseCue, board }) {
  const steps = work.steps.slice(0, 3).map(step => '· ' + String(step.text).slice(0, 80))
  const tasks = work.tasks.slice(0, 3).map(task => '· ' + String(task.title).slice(0, 80))
  const counting = '(' + work.steps.length + ' 个规划步骤 / ' + work.tasks.length + ' 条待办)'
  const cursorStep = String((board && board.cursor && board.cursor.step) || '').slice(0, 80)
  const lines = ['[任务看板 · 空转拦截]']
  if (kind === 'loop') {
    const call = loop || { name: '?', preview: '', count: 0 }
    lines.push(
      '同一个调用你已经连着做了 ' + call.count + ' 次，参数一个字都没变：' + call.name
        + (call.preview ? ' ' + call.preview : '') + '。'
        + '同样输入只会得到同样结果 —— 这不是在推进，是在原地转。',
    )
  } else if (kind === 'no-goal') {
    lines.push(
      '任务看板处在「持续目标」模式，但板子上连一句目标都没有：这轮做了 ' + work.total
        + ' 项 ' + counting + '，却没有一句能说明这些动作是为了什么。'
        + '没有目标，步骤列表接着改也只是原地打转。',
    )
  } else if (kind === 'premature-promise') {
    lines.push(
      '你刚才只用文字预告了下一步动作（「' + String(promiseCue || '').slice(0, 80) + '」），却漏发了工具调用就直接结束了回合。无需重复改看板，请立刻补发对应工具调用。',
    )
  } else if (kind === 'no-plan') {
    lines.push(
      '这个会话还没写过规划：这轮动手了，任务看板上却连一条规划都没有（记忆里也没有下一步）。'
        + '换一个人接手、或者上下文满了换会话，谁也说不清你要做到哪、做到第几步了。',
    )
  } else if (kind === 'stale-plan') {
    lines.push(
      '你这轮做了事，但规划一步没动：任务看板上还有 ' + work.total + ' 项没做完 ' + counting + '。'
        + '下一步是什么、刚才那步算不算做完，只能靠猜。',
    )
    if (cursorStep) {
      lines.push('断点上写着「做到: ' + cursorStep + '」—— 这轮做完它了吗？做完了 plan.set 标 done、cursor.set 写下一句；没做完就更新 cursor.set 说清楚卡在哪。')
    }
  } else {
    lines.push(
      '你这轮没有调用任何工具，回答只有 ' + answer.chars + ' 字就收工了，但任务看板上还有 ' + work.total + ' 项没做完 ' + counting + '。',
    )
  }
  if (steps.length) lines.push('未完成的规划：', ...steps)
  if (tasks.length) lines.push('未完成的待办：', ...tasks)
  if (kind === 'loop') {
    lines.push(
      ...(loop && loop.waitPoll
        ? ['切勿无超时死等外部输入：如对方久未回应，请先查 mail.inbox、用 mail.send 主动催促目标 lead，或标 cursor.set(blocked) 后退出等待：']
        : []),
      '不要再用同一个参数试一遍。收工前换一种做法，或者说清楚为什么走不动：',
      '1) 先读一遍上一次的真实输出（报错原文、文件当前内容、接口返回），别凭印象重试，',
      '2) 换维度：缩小范围、换参数、换工具、换路径 —— 只要输入真变了，结果才可能变，',
      '3) 如果确认这条路走不通，就在回答里明说「卡住了，因为 …」，并把卡点写进 chief_board 的 cursor.set(blocked) 与 log.add。',
    )
  } else if (kind === 'no-goal') {
    lines.push(
      '不要就这样结束。先把目标写下来，再谈推进：',
      '1) chief_board objective.set 写一句「这活最终要变成什么样」——一句话，可验收，别写过程，',
      '2) 目标写完后，回答「目标有没有真的前进」，没前进就明说没前进、卡在哪；',
      '3) 如果这活本来就是一串可勾的步骤、不需要持续目标，用 mode.set 回到 plan，别让空目标一直挂着。',
    )
  } else if (kind === 'premature-promise') {
    lines.push(
      '请直接补发刚才那一步的工具调用，不要停留在冒号或口头预告：',
      '1) 立即调用对应工具落实你刚才提到的操作（写/改文件、跑命令、或若是最后收口则调 `chief_board` 标 done），',
      '2) 若确实遇到需用户拍板或外部缺失条件才能继续，请明确写「卡住了，因为 …」并标记 `cursor.set(blocked)`。',
    )
  } else if (kind === 'no-plan') {
    lines.push(
      '不要就这样结束。下一步至少做一件，然后才收工：',
      '1) 先 chief_board plan.set 写下这份活儿的 3–6 步（只写你能立刻推进的，别写愿望清单），',
      '2) 再调工具真正推进第一步（读 / 改 / 跑），',
      '3) 做完就把那一步标 done，并把结论与证据写进板子（task.update 的 evidence）。',
      '如果这轮本来就只是回答问题、不需要动手，就在回答里明确说「本轮无进展，因为 …」，并把原因写进 chief_board 的 log.add。',
    )
  } else if (kind === 'stale-plan') {
    lines.push(
      '不要就这样结束。收工前把板子改成它的实际状态：',
      '1) 做完的步骤 plan.set 标 done，没做的留着，新发现的不确定的写进 cursor.set 的 blocked，',
      '2) cursor.set 写清「做到 / 下一句做 / 卡在」，下一轮或下一个人照着走，',
      '3) 如果确实做完了，把结论与证据写进板子（task.update 的 evidence）再结束。',
      '如果这轮只是探路、确实没有可落地的进展，就在回答里说「本轮无进展，因为 …」，并把原因写进 log.add。',
    )
  } else {
    lines.push(
      '不要就这样结束。下一步至少做一件，然后才收工：',
      '1) 调工具真正推进一项（读 / 改 / 跑），',
      '2) 用 chief_board 把状态改对（task.update 的状态或 plan.set 的 done），',
      '3) 如果确实做完了，把结论与证据写进板子（task.update 的 evidence）再结束。',
      '如果这轮本来就只是回答问题、不需要动手，就在回答里明确说「本轮无进展，因为 …」，并把原因写进 chief_board 的 log.add。',
    )
  }
  return buildMessage(lines.join('\n'))
}

let messageSeq = 0

function buildMessage(text) {
  messageSeq += 1
  const id = 'idle-guard-' + Date.now().toString(36) + '-' + messageSeq.toString(36)
  return {
    id,
    role: 'user',
    content: [{ type: 'text', text }],
    source: { ...IDLE_SOURCE },
  }
}

/** Count one intervention so the per-Session cap is enforced. */
export function noteIntervention(sessionId, turn, kind = '') {
  const id = String(sessionId || '')
  if (!id) return
  interventions.set(id, (interventions.get(id) || 0) + 1)
  if (interventions.size > 64) {
    const oldest = interventions.keys().next().value
    if (oldest !== undefined && oldest !== id) interventions.delete(oldest)
  }
  const value = Number(turn)
  if (Number.isFinite(value)) {
    const prev = nudgedTurn.get(id)
    const prevCount = (prev && typeof prev === 'object' && prev.turn === value)
      ? Number(prev.count || 0)
      : (prev === value ? 1 : 0)
    nudgedTurn.set(id, { turn: value, count: prevCount + 1, lastKind: String(kind || '') })
    if (nudgedTurn.size > 64) {
      const oldest = nudgedTurn.keys().next().value
      if (oldest !== undefined && oldest !== id) nudgedTurn.delete(oldest)
    }
  }
}

/** Reset the guard's per-Session bookkeeping (used by tests and by settings resets). */
export function clearInterventions(sessionId) {
  const id = String(sessionId || '')
  if (!id) {
    interventions.clear()
    nudgedTurn.clear()
    return
  }
  interventions.delete(id)
  nudgedTurn.delete(id)
}

/** Whether this Session still has interventions left (for reporting). */
export function remainingInterventions(sessionId, settings, opts = {}) {
  const limits = guardLimits(settings)
  const max = resolveEffectiveMaxPerSession(limits, opts)
  return Math.max(0, max - (interventions.get(String(sessionId || '')) || 0))
}
