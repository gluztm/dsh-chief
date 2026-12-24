/**
 * The automatic half of dsh-chief.
 *
 * Three jobs, all meant to survive compaction without the model being reminded:
 *
 * 1. renderDigest(board, extras) — a small, budgeted section injected into every
 *    prompt assembly, so the objective, the plan state, DAG task graph, subagent
 *    team status, and anchor notes are in context even after compaction.
 * 2. Subagent & Team awareness — when running inside a subagent tree, tells the
 *    root agent which DAG leaf tasks are unlocked for parallel dispatch, and tells
 *    each child subagent which task on the shared root board belongs to it.
 * 3. planFromTodos / objectiveFromGoal — mirror the model's own working plan
 *    (`todo_write`, `create_goal`, `update_goal`) into the board.
 */

import { createHash } from 'node:crypto'
import { normalizeCursorBlocked, parsePlanStepInput } from '../board/board-schema.js'

const DIGEST_BUDGET = 2500

function ownerName(id) {
  const text = String(id || '')
  return text.indexOf('session-') === 0 ? '会话 ' + text.slice(8, 16) : text
}

function shortAgentLabel(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  return raw
    .split('/')
    .map(seg => seg.replace(/[-_]([0-9a-f]{8,40})$/i, (_, hex) => '·' + hex.slice(0, 4)))
    .join('/')
}

function boundsLines(board) {
  const bounds = (board && board.bounds) || {}
  const pinned = (board && board.pinnedBounds) || {}
  const pinSet = (col) => new Set(Array.isArray(pinned[col]) ? pinned[col].map(s => String(s).trim()) : [])
  const fmtItem = (col, s, limit = 75) => {
    const clean = String(s || '').trim()
    return (pinSet(col).has(clean) ? '[全局]' : '') + clamp(clean, limit)
  }
  const forbidden = Array.isArray(bounds.forbidden) ? bounds.forbidden.filter(Boolean) : []
  const allowed = Array.isArray(bounds.allowed) ? bounds.allowed.filter(Boolean) : []
  const notes = Array.isArray(bounds.notes) ? bounds.notes.filter(Boolean) : []
  if (!forbidden.length && !allowed.length && !notes.length) return []
  const lines = ['当前生效边界（[全局]=跨任务铁律，其余为本任务边界；全体主子代理必须严守）：']
  if (forbidden.length) lines.push('  禁止红线: ' + forbidden.slice(0, 6).map(s => fmtItem('forbidden', s)).join(' ； '))
  if (allowed.length) lines.push('  必做事项: ' + allowed.slice(0, 5).map(s => fmtItem('allowed', s)).join(' ； '))
  if (notes.length) lines.push('  边界注意: ' + notes.slice(0, 4).map(s => fmtItem('notes', s)).join(' ； '))
  return lines
}

const ANCHOR_TAG = 'anchor'
const ANCHOR_BUDGET = 520
const ANCHOR_RESERVE = 300

const MEMORY_SIGNAL = [
  '已修', '已改', '已部署', '根因', '结论', '验证', '实测', 'PASS', 'FAIL', '失败',
  'commit', 'node ', 'npm ', 'git ', 'http', '\\', '/', '文件', '路径', '命令',
]
const MEMORY_NOISE = ['随时', '谢谢', '希望', '祝你', '不客气', '你现在看到', '我在这里', '有什么可以']

function memoryScore(item) {
  const text = String((item && (item.title || item.text)) || '')
  let score = 0
  for (const word of MEMORY_SIGNAL) if (text.includes(word)) score += 2
  for (const word of MEMORY_NOISE) if (text.includes(word)) score -= 4
  if (/[0-9]/.test(text)) score += 1
  if (item && (item.section === 'decision' || item.section === 'verify')) score += 2
  if (text.length >= 14) score += 1
  return score
}

function memoryLines(board, limit) {
  const pool = (board.memory || [])
    .slice(-Math.max(limit * 3, 10))
    .filter(item => item && (item.title || item.text))
  if (!pool.length) return []
  const ranked = pool
    .map((item, index) => ({ item, index, score: memoryScore(item) }))
    .sort((a, b) => b.score - a.score || b.index - a.index)
    .slice(0, limit)
    .sort((a, b) => b.index - a.index)
    .map(entry => entry.item)
  const open = ranked.filter(item => item.section === 'open')
  const rest = ranked.filter(item => item.section !== 'open')
  const ordered = open.concat(rest)
  return ['记忆（本对话最近的结论 ' + ranked.length + ' 条）'].concat(
    ordered.map(item => '  · [' + sectionLabel(item.section) + '] ' + clamp(item.title || item.text, 60)),
  )
}

function sectionLabel(key) {
  const labels = { progress: '目标与进展', decision: '决策与结论', verify: '门禁与验证', open: '未完成与风险', other: '其他要点' }
  return labels[key] || '其他要点'
}

function clamp(text, limit) {
  const value = String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim()
  return value.length > limit ? value.slice(0, limit) + '…' : value
}

function planLines(board, limit) {
  const steps = Array.isArray(board.plan) ? board.plan : []
  const tasks = Array.isArray(board.tasks) ? board.tasks : []
  if (!steps.length) {
    if (tasks.length) {
      return [
        '规划: 已启用任务图模式（共 ' + tasks.length + ' 个任务节点）。可用 graph.plan 批量维护层级(parentId)与依赖(blockedBy)，或用 task.dispatch 派发子代理。',
      ]
    }
    return [
      '规划: 空 —— 复杂或多步任务请先用 chief_board 的 graph.plan 规划可视化任务图（支持 parentId 拆解与 blockedBy 依赖），或用 plan.set / todo_write 写步骤。',
    ]
  }
  const done = steps.filter(step => step.done).length
  const open = steps.filter(step => !step.done)
  const shown = open.slice(0, limit)
  const lines = ['规划 ' + done + '/' + steps.length + (open.length > shown.length ? '（未完成 ' + open.length + '，此处列前 ' + shown.length + '）' : '') + ':']
  for (const step of shown) {
    const idx = steps.indexOf(step) + 1
    lines.push('  [ ] ' + idx + '. (id:' + step.id + ') ' + clamp(step.text, 86))
  }
  lines.push(
    '  ↳ 每轮先按顺序读这一段：做完的步立即 plan.set 标 done（长链改码/跑测每跨过里程碑就同步一次，别攒到最后）；新发现的步补进去；'
      + '不再做的旧步删掉；需要拆解子代理并行时用 graph.plan 建任务图并用 task.dispatch 派发。',
  )
  return lines
}

function modeLine(board) {
  const mode = String((board && board.mode) || 'plan')
  if (mode === 'goal') {
    return '模式: goal —— 这活是一个持续目标，不是一串步骤。每轮只回答「目标有没有真的前进」，'
      + '没前进就明说没前进并写清卡在哪；要改目标用 objective.set，别用步骤列表代替目标。'
  }
  return ''
}

function matchAgentTask(task, identity) {
  if (!task || !identity || task.status === 'done') return false
  const self = String(identity.self || '').toLowerCase()
  const shortSelf = self.split('/').pop()
  const owner = String(task.owner || '').toLowerCase()
  const shortOwner = owner.split('/').pop()
  if (self && owner && (owner === self || shortOwner === shortSelf)) return true
  if (identity.sessionId && task.session && String(task.session) === String(identity.sessionId)) return true
  return false
}

function subagentRosterLines(extras) {
  const identity = extras && extras.agentIdentity ? extras.agentIdentity : null
  if (identity && identity.isChild) return []
  const subagents = Array.isArray(extras && extras.subagents) ? extras.subagents : []
  const children = subagents.filter(a => a && a.name !== 'lead' && a.verifiedInstance !== false && !a.stale && a.status !== 'stale')
  if (!children.length) return []
  const running = children.filter(a => a.status === 'running')
  const idle = children.filter(a => a.status !== 'running')
  const shown = [...running.slice(0, 5), ...idle.slice(0, Math.max(0, 4 - running.length))]
  const summary = shown.map(a => {
    const tag = a.status === 'running' ? '[运行]' : a.status === 'inactive' ? '[空闲]' : '[异常]'
    return tag + shortAgentLabel(a.name) + (a.taskId ? '(#' + a.taskId + ')' : '')
  }).join(' · ')
  const restCount = Math.max(0, children.length - shown.length)
  return ['子代理团队 (' + running.length + ' 运行中 / 共 ' + children.length + ' 个): ' + summary + (restCount > 0 ? ' · 另有 ' + restCount + ' 个空闲成员' : '')]
}

function subagentHeaderLines(board, extras) {
  const lines = []
  const identity = extras && extras.agentIdentity ? extras.agentIdentity : null
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const byId = new Map(tasks.map(t => [t.id, t]))

  if (identity && identity.isChild) {
    lines.push(
      '子代理协同身份: 你是子代理 `' + identity.self + '`（上级 `' + (identity.parent || 'lead') + '`，与主代理共享同一份根任务图）。',
    )
    const mine = tasks.filter(t => matchAgentTask(t, identity))
    if (mine.length) {
      for (const t of mine.slice(0, 3)) {
        const upEvidences = (Array.isArray(t.blockedBy) ? t.blockedBy : [])
          .map(depId => byId.get(depId))
          .filter(dep => dep && dep.evidence)
          .map(dep => '#' + dep.id + ':' + clamp(dep.evidence, 60))
        lines.push(
          '  指派给你的任务: [' + t.status + '] #' + t.id + ' ' + clamp(t.title, 70)
            + (t.intent ? ' | 意图: ' + clamp(t.intent, 70) : '')
            + (upEvidences.length ? ' | 上游成果: ' + upEvidences.join(' ; ') : ''),
        )
      }
      lines.push(
        '  ↳ 【强制回写纪律】任务推进/受阻/完成时必须立即调 chief_board({ action: "task.update", id: "' + mine[0].id + '", status: "doing"|"blocked"|"done", evidence: "验证结果" })！需向主代理或队友同步信息必须调 mail.send；工作中若撞墙（权限/沙箱/红线受阻）必须调 bounds.propose 上报助手请示用户！',
      )
    } else {
      lines.push('  ↳ 【强制协同纪律】进展变化必须调 chief_board 更新任务与 evidence；跨代理传话必须调 mail.send；工作中撞墙或发现新禁区必须调 bounds.propose 上报助手！')
    }
  }
  const squad = extras && extras.bubbleSquad ? extras.bubbleSquad : null
  if (extras && Number(extras.linkedPeersCount) > 0) {
    lines.push('跨窗口协同已开启: 已与 ' + extras.linkedPeersCount + ' 个外部主对话窗口互通，可用 chief_board({ action: "mail.send", target, text }) 跨对话递话（target 见下方联动对话）。跨会话发起挑战/任务请直接发给目标会话名或 ID（对方 lead），勿只发 "chief"（chief 仅通知本会话助手）；指向对方子代理须写「对方会话名/子代理名」。')
  }
  const enrolledHarnesses = squad && Array.isArray(squad.enrolledHarnesses) ? squad.enrolledHarnesses : []
  if (enrolledHarnesses.length) {
    const harnessDesc = enrolledHarnesses.map(h => {
      const flag = h.running ? '运行中' : (h.configured ? '直连就绪' : '已安装待检')
      return (h.label || h.provider) + '(target="' + h.provider + '", ' + flag + ')'
    }).join(' · ')
    lines.push('水泡外协 Harness (' + enrolledHarnesses.length + ' 编入' + (squad.locked ? ' · 已锁编队' : '') + '): ' + harnessDesc + ' —— 可调 chief_board({ action: "mail.send", target, text }) 直接派单调用。')
  }
  const standbyCount = squad ? Number(squad.standbySessionsCount) || 0 : 0
  const availHarnesses = squad && Array.isArray(squad.availableHarnesses) ? squad.availableHarnesses : []
  if (standbyCount > 0 || availHarnesses.length > 0) {
    const parts = []
    if (standbyCount > 0) parts.push(standbyCount + ' 个未入泡独立主对话（内容已隔离，需用户手动入泡后方可见）')
    if (availHarnesses.length > 0) {
      parts.push(availHarnesses.length + ' 个已装待命 Harness(' + availHarnesses.slice(0, 4).map(h => h.provider).join('/') + ')')
    }
    lines.push('队外待命探测: 本机另有 ' + parts.join('、') + '；编队状态可调 team.list / mail.inbox 查询。')
  }
  return lines
}

function taskLines(board, limit) {
  const tasks = Array.isArray(board.tasks) ? board.tasks : []
  const open = tasks.filter(task => task.status !== 'done')
  if (!open.length) return []
  const doneIds = new Set(tasks.filter(task => task.status === 'done').map(task => task.id))
  const order = { doing: 0, blocked: 1, todo: 2 }
  const sorted = open.slice().sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3))
  const shown = sorted.slice(0, limit)
  const doneCount = tasks.length - open.length
  const lines = ['任务图 (' + open.length + ' 未完 / ' + doneCount + ' 已完):']

  const childrenOf = {}
  for (const task of tasks) {
    const pid = task.parentId
    if (pid && pid !== ' ') {
      if (!childrenOf[pid]) childrenOf[pid] = []
      childrenOf[pid].push(task)
    }
  }

  // blockedBy 全部 done 的 blocked 任务可以自动或手动解锁
  const ready = open.filter(task =>
    task.status === 'blocked' && Array.isArray(task.blockedBy) && task.blockedBy.length
      && task.blockedBy.every(id => doneIds.has(id)))

  // 无阻塞且无未完成子任务的叶子 todo 节点 -> 可立即并行派发给子代理
  const dispatchable = open.filter(task => {
    if (task.status !== 'todo') return false
    const deps = Array.isArray(task.blockedBy) ? task.blockedBy : []
    if (deps.some(id => !doneIds.has(id))) return false
    const kids = childrenOf[task.id] || []
    if (kids.some(k => k.status !== 'done')) return false
    return true
  })

  // 子任务全部 done 但父任务还挂着的——父任务可以标记 done 了。
  const parentReady = open.filter(task => {
    const kids = childrenOf[task.id]
    return Array.isArray(kids) && kids.length && kids.every(k => k.status === 'done')
  })

  const STALE_TODO_MS = 10 * 60 * 1000
  const staleTodo = open.filter(task => {
    if (task.status !== 'todo') return false
    const at = task.at || task.updatedAt || task.createdAt
    if (!at) return false
    const age = Date.now() - new Date(at).getTime()
    return age > STALE_TODO_MS
  })

  for (const task of shown) {
    const owner = task.owner ? ' @' + clamp(task.owner, 18) : ''
    const parentMark = task.parentId ? ' [父:' + task.parentId + ']' : ''
    const unresolvedDeps = (Array.isArray(task.blockedBy) ? task.blockedBy : []).filter(id => !doneIds.has(id))
    const deps = unresolvedDeps.length && task.status !== 'done'
      ? ' [等 ' + unresolvedDeps.join(',') + ']'
      : ''
    const unverified = (Array.isArray(task.assumptions) ? task.assumptions : []).filter(a => !a.verified).length
    const assumMark = unverified > 0 ? ' [' + unverified + '未验假设]' : ''
    lines.push('  [' + task.status + (task.priority === 'high' ? '!' : '') + '] #' + task.id + ' ' + clamp(task.title, 72) + owner + parentMark + deps + assumMark)
  }
  if (open.length > shown.length) lines.push('  …还有 ' + (open.length - shown.length) + ' 条，用 chief_board snapshot 取全量')
  if (ready.length) {
    lines.push('  前置依赖已全部完成，可立即解锁：' + ready.slice(0, 3).map(task => '#' + task.id + ' ' + clamp(task.title, 34)).join(' · ')
      + ' —— 调 task.dispatch 派发或 task.update 改 doing')
  }
  if (dispatchable.length) {
    lines.push('  就绪可并行派发节点 (' + dispatchable.length + ' 个)：' + dispatchable.slice(0, 4).map(t => '#' + t.id + ' ' + clamp(t.title, 28) + (t.owner ? '(@' + t.owner + ')' : '')).join(' · ')
      + ' —— 可用 chief_board({ action: "task.dispatch", id, agent }) 一键派给子代理')
  }
  if (parentReady.length) {
    lines.push('  子任务已全部完成，父任务可收尾：' + parentReady.slice(0, 3).map(task => '#' + task.id + ' ' + clamp(task.title, 34)).join(' · ')
      + ' —— 用 task.update 把父任务标 done 并汇总 evidence')
  }
  if (staleTodo.length) {
    lines.push('  以下 todo 已停留超过 10 分钟未动：' + staleTodo.slice(0, 3).map(task => '#' + task.id + ' ' + clamp(task.title, 34)).join(' · ')
      + ' —— 认领/派发/删除，别让它挂着')
  }
  lines.push('  ↳ 长链改码/跑测每跨过一个里程碑步骤，顺手调 chief_board({ action: "task.update" | "cursor.set" }) 同步一次，避免看板长期滞后。')
  return lines
}

function stampOf(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = number => String(number).padStart(2, '0')
  return pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

function cursorLines(board) {
  const cursor = board && board.cursor ? board.cursor : null
  const step = clamp(cursor && cursor.step, 120)
  const next = clamp(cursor && cursor.next, 160)
  const blocked = clamp(normalizeCursorBlocked(cursor && cursor.blocked), 120)
  if (!step && !next && !blocked) {
    const open = (Array.isArray(board && board.plan) ? board.plan : []).filter(item => !item.done)
    if (!open.length) return []
    return ['断点: 空 —— 做到哪一步、下一句做什么、卡在哪，一样都没写。规划每往前走一步必须 chief_board cursor.set 记下这三句；换会话或被压缩之后，只有这一段能接上。']
  }
  const at = stampOf(cursor.at)
  const lines = ['现在在哪（断点' + (at ? '，' + at : '，未标时间') + '）:']
  if (step) lines.push('  做到: ' + step)
  if (next) lines.push('  下一句就做: ' + next)
  if (blocked) lines.push('  卡在: ' + blocked)
  if (at) {
    const hours = Math.floor((Date.now() - new Date(cursor.at).getTime()) / 3600000)
    if (hours >= 2) lines.push('  [注意] 断点已停留超过 2 小时未更新，确认一下是不是该更新 cursor.set 了')
  }
  return lines
}

function linkedPeersLines(extras, limit = 4, opts = {}) {
  const peers = extras && Array.isArray(extras.linkedPeersProgress) ? extras.linkedPeersProgress : []
  if (!peers.length) return []
  const includeLiveTag = opts.includeLiveTag !== false
  const pulseList = extras && Array.isArray(extras.liveSessionsPulse) ? extras.liveSessionsPulse : []
  const pulseBySid = new Map(pulseList.filter(s => s && s.sessionId).map(s => [s.sessionId, s]))
  const shown = peers.slice(0, limit)
  const lines = ['协同网络共享进度（当前联动 ' + peers.length + ' 个主对话 · 退出协同后自动清零）：']
  for (const p of shown) {
    const label = clamp(p.name || ownerName(p.rootId), 26)
    const tgt = p.rootId ? ' target="' + clamp(String(p.rootId), 36) + '"' : ''
    const live = includeLiveTag && p.rootId ? pulseBySid.get(p.rootId) : null
    const liveTag = live && live.running ? ' [运行中]' : ''
    const obj = p.objective ? '目标=' + clamp(p.objective, 52) : '暂无总目标'
    const counts = '任务 ' + (Number(p.doneCount) || 0) + '完/' + (Number(p.doingCount) || 0) + '做/' + (Number(p.blockedCount) || 0) + '阻'
    const cur = p.cursorStep ? ' · 断点=' + clamp(p.cursorStep, 36) : ''
    lines.push('  · [' + label + tgt + liveTag + '] ' + obj + ' | ' + counts + cur)
  }
  if (peers.length > shown.length) {
    lines.push('  …另有 ' + (peers.length - shown.length) + ' 个联动对话')
  }
  return lines
}

function liveSessionsLines(extras, limit = 5) {
  const list = extras && Array.isArray(extras.liveSessionsPulse) ? extras.liveSessionsPulse : []
  const running = list.filter(s => s && s.running)
  if (!running.length) return []
  const shown = running.slice(0, limit)
  const lines = ['本机正在运行的其他会话（共 ' + running.length + ' 个在跑 · 跨窗协同可经由「协同」页互联后 mail.send）：']
  for (const s of shown) {
    const label = clamp(s.title || ownerName(s.sessionId), 26)
    const sidPart = s.sessionId ? ' | id=' + clamp(String(s.sessionId), 36) : ''
    const toolPart = s.lastTool ? '（正调 ' + clamp(s.lastTool, 24) + '）' : ''
    const mPart = (s.linked && s.missionTitle) ? ' · 任务线=' + clamp(s.missionTitle, 28) : ''
    const bs = s.boardSummary || {}
    const objPart = (s.linked && bs.objective) ? ' · 目标=' + clamp(bs.objective, 44) : ''
    const c = bs.counts || {}
    const taskPart = (s.linked && Number(c.total) > 0)
      ? ' · 任务 ' + (Number(c.doing) || 0) + '做/' + (Number(c.todo) || 0) + '待/' + (Number(c.blocked) || 0) + '阻'
      : ''
    lines.push('  · [' + label + sidPart + '] 运行中' + toolPart + mPart + objPart + taskPart)
  }
  if (running.length > shown.length) {
    lines.push('  …另有 ' + (running.length - shown.length) + ' 个运行中会话')
  }
  return lines
}

function takenOutArchiveLines(extras, limit, budget) {
  const taken = extras && Array.isArray(extras.takenOutArchives) ? extras.takenOutArchives : []
  const hooks = extras && Array.isArray(extras.sessionHookedArchives) ? extras.sessionHookedArchives : []
  if (!taken.length && !hooks.length) return []
  const linesOut = []
  const total = Number.isFinite(budget) ? Math.max(220, budget) : ANCHOR_BUDGET
  if (taken.length) {
    const shown = taken.slice(0, limit || 6)
    const tokLabel = Number.isFinite(Number(extras && extras.desktopUsedTokens)) && Number(extras.desktopUsedTokens) > 0
      ? ` · ${Number(extras.desktopUsedTokens)}/2400 Tokens`
      : ''
    const header = `桌面在读档案（主代理与助手同看 · 唯一正文注入源 · ${taken.length} 份${tokLabel}）:`
    const build = perItem =>
      [header].concat(
        shown.map(item => {
          const pts = (Array.isArray(item.points) ? item.points : []).slice(0, 3).map(p => clamp(p.title, 26)).join(' / ')
          const bodyBit = clamp(item.summary || item.body || '', perItem)
          return '  · 《' + clamp(item.title || '未命名', 36) + '》: ' + bodyBit + (pts ? ' [要点: ' + pts + ']' : '')
        }),
      )
    let perItem = 180
    let lines = build(perItem)
    while (lines.join('\n').length > total && perItem > 60) {
      perItem = Math.max(60, Math.floor(perItem * 0.72))
      lines = build(perItem)
    }
    linesOut.push(...lines)
  }
  if (hooks.length) {
    const shownHooks = hooks.slice(0, 6)
    linesOut.push('本局档案柜可用钩子（助手已整理 · 需看正文请调 chief_board({ action: "archive.pull", id: "档案ID" }) 拉出）：')
    for (const hItem of shownHooks) {
      const kws = Array.isArray(hItem.hookKeywords) && hItem.hookKeywords.length
        ? ' ' + hItem.hookKeywords.slice(0, 4).map(k => '#' + clamp(k, 14)).join(' ')
        : ''
      const cue = hItem.hookCue ? ' — ' + clamp(hItem.hookCue, 34) : ''
      linesOut.push(`  · [${hItem.id}] 《${clamp(hItem.title || '未命名', 30)}》${kws}${cue}`)
    }
  }
  return linesOut
}

function anchorLines(board, limit, budget) {
  const notes = (Array.isArray(board.notes) ? board.notes : []).filter(n => n && !n.shared)
  const anchors = notes.filter(note => (note.tags || []).some(tag => String(tag).toLowerCase() === ANCHOR_TAG))
  if (!anchors.length) return []
  const ranked = anchors.slice().sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
  const shown = ranked.slice(0, limit)
  const header =
    '锚点笔记 ' + anchors.length +
    (shown.length < anchors.length ? '（此处 ' + shown.length + ' 条，全文用 chief_board snapshot）' : '（压缩后仍保留的硬事实）') + ':'
  const total = Number.isFinite(budget) ? Math.max(180, budget) : ANCHOR_BUDGET
  const build = perNote =>
    [header].concat(shown.map(note => '  · ' + clamp(note.title || '(无标题)', 34) + ': ' + clamp(note.body, perNote)))
  let perNote = 200
  let lines = build(perNote)
  while (lines.join('\n').length > total && perNote > 70) {
    perNote = Math.max(70, Math.floor(perNote * 0.7))
    lines = build(perNote)
  }
  return lines
}

function logLines(board, limit) {
  const log = Array.isArray(board.log) ? board.log : []
  if (!log.length) return []
  return ['最近交接:'].concat(
    log.slice(-limit).map(entry => {
      const stamp = new Date(entry.at)
      const hh = String(stamp.getHours()).padStart(2, '0')
      const mm = String(stamp.getMinutes()).padStart(2, '0')
      return '  ' + hh + ':' + mm + ' ' + clamp(entry.by || '?', 12) + ': ' + clamp(entry.text, 90)
    }),
  )
}

function teamTaskLine(task) {
  const rawSt = String(task.status || '').toLowerCase()
  const blockedList = Array.isArray(task.blockedBy) ? task.blockedBy : []
  const effSt = rawSt === 'pending' && (task.ready === false || (blockedList.length > 0 && task.ready !== true)) ? 'blocked' : rawSt
  const status = effSt === 'in_progress' ? 'doing' : (effSt === 'completed' || effSt === 'done') ? 'done' : effSt || 'pending'
  const rawOwner = task.ownerName || task.ownerId || task.owner || ''
  const owner = rawOwner ? ' → ' + clamp(rawOwner, 20) : ''
  const blocked = blockedList.length && status !== 'done'
    ? ' [等 ' + blockedList.join(',') + ']'
    : ''
  return '  [' + status + '] ' + clamp(task.id, 12) + ' ' + clamp(task.subject, 60) + owner + blocked
}

function teamTaskLines(tasks, max) {
  if (!Array.isArray(tasks) || !tasks.length) return []
  const open = tasks.filter(t => t.status !== 'completed' && t.status !== 'deleted')
  const done = tasks.filter(t => t.status === 'completed')
  const lines = ['团队共享任务 ' + open.length + ' 项' + (done.length ? '（' + done.length + ' 已完成）' : '') + '：']
  for (const t of open.slice(0, max || 8)) lines.push(teamTaskLine(t))
  if (open.length > (max || 8)) lines.push('  …另有 ' + (open.length - (max || 8)) + ' 项（调 team_task_list 看全量）')
  return lines
}

function chiefPostureLine(permissionMode) {
  const mode = String(permissionMode || 'advisor').trim()
  if (mode === 'advisor' || mode === 'read-only') {
    return '权限 posture=L0 顾问模式 (advisor · 只读默认)：只观察、只分析、只建议；禁改工作区与工作流；需要更高助手协同请调 chief_board({ action: "permission.request", targetMode: "assistant|strategist|chief", reason })。'
  }
  if (mode === 'assistant') {
    return '权限 posture=L1 助手模式 (assistant)：允许维护看板/记忆/档案；不改项目工作区、不接管主子代理工作流；如需授权请调 chief_board({ action: "permission.request" })。'
  }
  if (mode === 'strategist' || mode === 'workspace-write' || mode === 'auto-review') {
    return '权限 posture=L2 参谋模式 (strategist · 逐项授权)：可申请改工作区与调主/子代理工作流，每项受控操作需用户弹窗「允许本次操作」后执行，严守禁止红线。'
  }
  return '权限 posture=L3 参谋长模式 (chief · 已主动确认风险)：助手拥有最高自主实权（全盘读写、测试命令、切换/协调主子代理与压缩）；主模型/子代理严守安全防护硬规则与禁止红线。'
}

const VOLATILE_DIGEST_SECTIONS = new Set(['活跃会话', '子代理运行态', '记忆', '交接痕迹'])

/**
 * Render board digest into full text + structured substantive sections for incremental delta injection.
 * Volatile sections (`活跃会话`, `子代理运行态`, `记忆`, `交接痕迹`) are included in `fullText`
 * after all substantive sections so they neither shift truncation nor trigger hash-churn reinjections.
 */
export function renderDigestParts(board, extras) {
  try {
    const head = ['## 参谋看板（DSH 助手指挥看板 · 父子代理与跨对话互通）']
    const metaLines = []
    const mode = modeLine(board)
    if (mode) {
      head.push(mode)
      metaLines.push(mode)
    }
    if (extras && extras.missionMeta && extras.missionMeta.isMapped) {
      const mm = extras.missionMeta
      const stSuffix = mm.status && mm.status !== 'active' ? ' (' + mm.status + ')' : ''
      const mLine = '任务线：「' + clamp(mm.title || mm.missionId, 40) + '」· 第 ' + (Number(mm.generation) || 1) + ' 段对话' + stSuffix
      head.push(mLine)
      metaLines.push(mLine)
    }
    const postureLine = chiefPostureLine(extras && extras.chiefPermissionMode)
    head.push(postureLine)
    metaLines.push(postureLine)
    if (extras && extras.cleanIntermediateArtifacts === true) {
      const cleanLine = '交付清场已开启：每次交付最终成品前，务必清理本次任务自建的临时/中间产物（验证脚本、临时截图、临时浏览器目录、草稿缓存等），仅保留最终成品与用户原有文件。'
      head.push(cleanLine)
      metaLines.push(cleanLine)
    }

    let objectiveLine = ''
    if (board.objective && !(board.inherited && board.inherited.objective)) {
      const owner = board.objectiveBy ? '（' + ownerName(board.objectiveBy) + ' 设定）' : ''
      objectiveLine = '目标' + owner + ': ' + clamp(board.objective, 200)
      head.push(objectiveLine)
    }
    const bLines = boundsLines(board)
    if (bLines.length) head.push(...bLines)
    const subLines = subagentHeaderLines(board, extras)
    if (subLines.length) head.push(...subLines)

    const blockerTasks = (Array.isArray(board.tasks) ? board.tasks : []).filter(t => t.status === 'blocked')
    const blockerLine = blockerTasks.length
      ? '未解阻塞 ' + blockerTasks.length + ' 条：' + blockerTasks.slice(0, 3).map(t => '#' + t.id + ' ' + clamp(t.title, 50)).join(' · ')
      : ''
    if (blockerLine) head.push(blockerLine)

    const hideMemory = Boolean(extras && extras.disableMemoryDigest)
    const tailReserve =
      (hideMemory ? 0 : memoryLines(board, 3).join('\n').length) + logLines(board, 3).join('\n').length + 2

    const hasAnchors = (Array.isArray(board.notes) ? board.notes : []).some(note =>
      note && !note.shared && (note.tags || []).some(tag => String(tag).toLowerCase() === ANCHOR_TAG),
    )

    const unreadNotes = (Array.isArray(board.notes) ? board.notes : []).filter(note => note && !note.shared && !(note.readBy || []).length)
    const unreadLine = unreadNotes.length
      ? '未读笔记 ' + unreadNotes.length + ' 条：' + unreadNotes.slice(0, 3).map(n => clamp(n.title || n.body.slice(0, 24), 30)).join(' · ') + (unreadNotes.length > 3 ? ' 等' : '') + '（note.read 打开即标记已读）'
      : ''

    const substantiveSections = [
      {
        key: '协同进度',
        build: () => linkedPeersLines(extras, 4, { includeLiveTag: true }),
        stableBuild: () => linkedPeersLines(extras, 4, { includeLiveTag: false }),
        hold: 0,
      },
      { key: '规划', build: () => planLines(board, 6), hold: ANCHOR_RESERVE },
      { key: '断点', build: () => cursorLines(board), hold: ANCHOR_RESERVE },
      { key: '待办', build: () => taskLines(board, 10), hold: ANCHOR_RESERVE },
      { key: '团队任务', build: () => teamTaskLines(extras && extras.teamTasks, 8), hold: ANCHOR_RESERVE },
      {
        key: '取出档案',
        build: room => takenOutArchiveLines(extras, 4, Math.min(ANCHOR_BUDGET, Math.max(200, room - tailReserve))),
      },
      { key: '未读笔记', build: () => unreadLine ? [unreadLine] : [], hold: ANCHOR_RESERVE },
      {
        key: '锚点',
        build: room => anchorLines(board, 3, Math.min(ANCHOR_BUDGET, Math.max(180, room - tailReserve))),
      },
    ]

    const volatileSections = [
      { key: '子代理运行态', build: () => subagentRosterLines(extras) },
      { key: '活跃会话', build: () => liveSessionsLines(extras, 5) },
      { key: '记忆', build: () => (hideMemory ? [] : memoryLines(board, 3)) },
      { key: '交接痕迹', build: () => logLines(board, 3) },
    ]

    const body = []
    const dropped = []
    const substantiveParts = [
      { key: '状态', text: metaLines.join('\n') },
      { key: '目标', text: objectiveLine },
      { key: '边界', text: bLines.join('\n') },
      { key: '子代理', text: subLines.join('\n') },
      { key: '阻塞', text: blockerLine },
    ]

    let used = head.join('\n').length
    const applySection = (section) => {
      const isVolatile = VOLATILE_DIGEST_SECTIONS.has(section.key)
      const hold = (!isVolatile && hasAnchors) ? section.hold || 0 : 0
      const rawRoom = DIGEST_BUDGET - used - hold
      const room = ((section.key === '协同进度' || section.key === '活跃会话') && rawRoom < 260) ? 260 : rawRoom
      if (room < 80) {
        dropped.push(section.key)
        return
      }
      const lines = section.build(room)
      if (!lines.length) {
        if (!isVolatile) {
          substantiveParts.push({ key: section.key, text: '' })
        }
        return
      }
      let block = lines.join('\n')
      if (block.length > room) {
        block = block.slice(0, room - 24) + '\n  …（' + section.key + '已截断）'
        dropped.push(section.key + '（截断）')
      }
      body.push(block)
      if (!isVolatile) {
        let stableBlock = block
        if (typeof section.stableBuild === 'function') {
          const stableLines = section.stableBuild(room)
          stableBlock = stableLines.join('\n')
          if (stableBlock.length > room) {
            stableBlock = stableBlock.slice(0, room - 24) + '\n  …（' + section.key + '已截断）'
          }
        }
        substantiveParts.push({ key: section.key, text: stableBlock })
      }
      used += block.length + 1
    }

    for (const section of substantiveSections) applySection(section)
    for (const section of volatileSections) applySection(section)

    if (!body.length && !board.objective) {
      const emptyTip = '板子尚空：启动多步工作前必须先调 chief_board({ action: "graph.plan", objective, tasks }) 建立分层任务图（写明 parentId、blockedBy 与负责 subagent）。'
      head.push(emptyTip)
      substantiveParts.push({ key: '空板提示', text: emptyTip })
    }
    const hostPlatform = extras && extras.platform ? String(extras.platform) : process.platform
    const winPsTip = hostPlatform === 'win32'
      ? '\n  · Windows PowerShell 速查：多条命令用 `;` 勿用 `&&`，删文件用 `Remove-Item -Force` 勿用 `rm -f`，无 `head`，避开 Store `python` stub。'
      : ''
    const rulesText =
      '【强制执行铁律 · 严禁只说不调工具】\n'
      + '  1. 逢变必记：定目标、拆任务、切换推进(doing)/受阻(blocked)/完成(done)、产出结论或断点时，必须当轮调用 chief_board（graph.plan / task.update / cursor.set / note.write）或 chief_memory 落盘，纯文字口头宣告无效。\n'
      + '  2. 逢协必传：派发子代理、给子代理/主代理/联动窗口传话同步关键发现时，必须调用 chief_board 的 task.dispatch / team.steer / mail.send（务必写明目标代理名，跨会话子代理须带「会话名/子代理名」）；若调用 wait_agent 或等待跨会话回复，切勿无上限干等，超时后先查 mail.inbox 或主动 mail.send 催促对方 lead。\n'
      + '  3. 仅在真正撞墙且确认无解（或用户明确要求记下规矩）时，才调用 chief_board({ action: "bounds.propose", field: "forbidden"|"allowed"|"notes", item: "简明条文", reason: "原因" }) 呈交确认；切勿把日常小问题或开发细节动辄上报成禁止红线。\n'
      + '  4. 关键关口自主会诊与双通道分工（Chief+Router 控制面 × Advisor 评判面）：\n'
      + '     · Chief+Router 控制面通道（chief_router）：路由自动送审并综合答复，无需代传。计划前、卡点、交付前用 mode="route" 和 intent="before_plan" / "stuck" / "before_done"，委派请带 taskId，阻断后同任务用 before_done 和 evidence 补证。向助手发起分级协同请示（mode="request"）或申请资源/授权/规则放行（mode="support"），以及顺手回传 Chief+Router 无感问询（mode="reply_inquiry"）；\n'
      + '     · Advisor 独立只读评判面通道（chief_advisor）：另需独立意见时可在多文件改动前（before_edit）、连续两轮卡点（stuck）、切方案（pivot）或完工收口前（before_done）调 chief_advisor({ stage, question })（亦兼容 chief_board({ action: "chief.consult", stage, question })）获取第二意见，或顺手回传 Advisor 无感核查问询（mode="reply_inquiry"）；顾问不可用时按实证继续，已有阻断须补证复核；切勿把日常小问题或开发细节动辄上报成禁止红线；亦兼容 chief_advisor({ mode: "request_support", category, title, detail })。'
      + (extras && extras.smartCompactActive
        ? '\n  5. 智选压缩协同：当前已启用「智选」无阈值共管（硬阈值不触发）；当完成一个阶段子步、排查收口、或上下文占用接近 35%+ 时，主动调用 chief_board({ action: "context.compact", text: "本阶段关键事实与断点摘要" })，由助手自动抢救归档入本会话档案柜并轻装压缩。'
        : '')
      + winPsTip
    if (dropped.length) {
      head.push('预算不够，这些段没进：' + dropped.join('、') + '。需要就用 chief_board snapshot 取全量。')
    }
    const coreText = head.concat(body).join('\n')
    let fullText = [coreText, rulesText].filter(Boolean).join('\n')
    const maxLen = DIGEST_BUDGET + rulesText.length + 200
    if (fullText.length > maxLen) fullText = fullText.slice(0, maxLen) + '\n…（看板摘要已截断，用 chief_board 取全量）'
    const rulesHash = createHash('sha1').update(rulesText || '').digest('hex')
    const substantiveHash = createHash('sha1')
      .update(substantiveParts.map(p => `${p.key}:${p.text}`).join('\n---\n') + `\n===\nrules:${rulesHash}`)
      .digest('hex')
    return { fullText, rulesText, rulesHash, substantiveParts, substantiveHash }
  } catch {
    return { fullText: '', rulesText: '', rulesHash: '', substantiveParts: [], substantiveHash: '' }
  }
}

export function renderDigestDelta(prevParts, nextParts) {
  try {
    if (!nextParts || !Array.isArray(nextParts.substantiveParts)) return ''
    if (!prevParts || !Array.isArray(prevParts.substantiveParts)) return nextParts.fullText || ''
    const prevMap = new Map(prevParts.substantiveParts.map(p => [p.key, p.text || '']))
    const changed = []
    for (const part of nextParts.substantiveParts) {
      const nextText = part.text || ''
      const prevText = prevMap.has(part.key) ? prevMap.get(part.key) : ''
      if (nextText === prevText) continue
      if (nextText) changed.push(nextText)
      else if (prevText) changed.push(`（${part.key} 已清空）`)
    }
    const rulesChanged = Boolean(
      prevParts.rulesHash
      && nextParts.rulesHash
      && prevParts.rulesHash !== nextParts.rulesHash
      && nextParts.rulesText,
    )
    if (rulesChanged) {
      changed.push(nextParts.rulesText)
    }
    if (!changed.length) return ''
    return [
      rulesChanged ? '## 参谋看板 · 增量变更（含最新执行铁律）' : '## 参谋看板 · 增量变更（其余段落与铁律未变）',
      ...changed,
    ].join('\n')
  } catch {
    return (nextParts && nextParts.fullText) || ''
  }
}

/** The injected section. Never throws: a broken digest must not break a prompt. */
export function renderDigest(board, extras) {
  return renderDigestParts(board, extras).fullText
}

/** todo_write → plan. Returns the mapped steps, or null when nothing usable. */
export function planFromTodos(argumentsValue) {
  try {
    const args = argumentsValue && typeof argumentsValue === 'object' ? argumentsValue : {}
    const todos = Array.isArray(args.todos) ? args.todos : []
    const steps = todos
      .map((todo, index) => {
        const rawText = clamp(todo && todo.content !== undefined ? todo.content : todo, 200)
        const parsed = parsePlanStepInput({
          id: 'todo-' + index,
          text: rawText,
          status: todo && todo.status,
          done: Boolean(todo && todo.status === 'completed'),
        })
        return {
          id: parsed.id || ('todo-' + index),
          text: parsed.text,
          done: parsed.done,
        }
      })
      .filter(step => step.text !== '')
    return steps.length ? steps : null
  } catch {
    return null
  }
}

/** create_goal / update_goal → objective. */
export function objectiveFromGoal(name, argumentsValue) {
  try {
    const args = argumentsValue && typeof argumentsValue === 'object' ? argumentsValue : {}
    if (name === 'update_goal' && args.action && args.action !== 'edit') return null
    const objective = typeof args.objective === 'string' ? args.objective.trim() : ''
    return objective || null
  } catch {
    return null
  }
}

/** Same content? Used to skip writes that would only churn updatedAt. */
export function planSignature(steps) {
  return JSON.stringify((steps || []).map(step => [String(step.text || ''), !!step.done]))
}
