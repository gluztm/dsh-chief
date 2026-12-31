/**
 * turn-digest.js — 无环对话消化器与工具输出无损清洗工具
 *
 * 【核心职责】
 *   1. `stripUndefinedDeep(value)`：递归剥离 `undefined` 字段，满足 DSH `lossless JSON` 工具输出契约。
 *   2. `extractLatestTurnDigest(agent, turn, opts)`：提取首条原始任务（初心基线）、最新诉求、
 *      可调窗口对话文本摘要、工具痕迹、当前回合序号与多模态图片块。
 *   3. `collectLiveConversationsDigest(deps, rootId, directory)`：采集 `@lead` 与活跃子代理的
 *      初始任务指令、最近用户指令、近期工具动作与最新进展快照。
 *
 * 【边界约定】
 *   - 仅依赖 `node:crypto` 与 `./chief-state.js`，供 `advisor-consult.js`、`command-helpers.js`、
 *     `review-helpers.js` 与 `model-tools.js` 单向引用，零环依赖。
 */

import crypto from 'node:crypto'
import {
  clamp,
  secretLike,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
} from './chief-state.js'

const DIRECTIVE_SOURCE_KINDS = new Set([
  '',
  'user',
  'dsh-chief-relay',
  'dsh-chief-execution-request',
  'dsh-chief-auto-continue',
])

export function stripUndefinedDeep(value) {
  if (value === undefined) return null
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    const out = []
    for (const item of value) {
      if (item !== undefined) out.push(stripUndefinedDeep(item))
    }
    return out
  }
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined) continue
    out[k] = stripUndefinedDeep(v)
  }
  return out
}

function normalizeDigestImageBlock(b) {
  if (!b || typeof b !== 'object') return null
  if (b.type === 'image') {
    if (b.attachment && typeof b.attachment === 'object') {
      const att = b.attachment
      const dedupeKey = String(att.id || att.path || att.url || att.sha256 || JSON.stringify(att).slice(0, 80))
      return { block: { type: 'image', attachment: att }, key: `att:${dedupeKey}` }
    }
    if (b.source && typeof b.source === 'object') {
      const dedupeKey = String(b.source.data || b.source.url || '').slice(0, 64)
      return { block: { type: 'image', source: b.source }, key: `src:${dedupeKey}` }
    }
    if (typeof b.data === 'string' && b.data) {
      const mediaType = String(b.mediaType || b.mimeType || 'image/png')
      return {
        block: { type: 'image', data: b.data, mediaType },
        key: `data:${mediaType}:${b.data.slice(0, 48)}`,
      }
    }
  }
  if (b.type === 'image_url' && b.image_url) {
    const url = typeof b.image_url === 'string' ? b.image_url : String(b.image_url.url || '')
    if (url) {
      return { block: { type: 'image_url', image_url: b.image_url }, key: `url:${url.slice(0, 64)}` }
    }
  }
  return null
}

function extractMessageBlocks(msg) {
  const blocks = Array.isArray(msg && msg.content)
    ? msg.content
    : (typeof (msg && msg.content) === 'string' ? [{ type: 'text', text: msg.content }] : [])
  const textParts = []
  const toolHints = []
  const imageItems = []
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
    } else if (b.type === 'tool_result' && Array.isArray(b.content)) {
      for (const sub of b.content) {
        const img = normalizeDigestImageBlock(sub)
        if (img) imageItems.push(img)
      }
    } else {
      const img = normalizeDigestImageBlock(b)
      if (img) imageItems.push(img)
    }
  }
  return {
    text: textParts.join('\n').trim(),
    toolHints,
    imageItems,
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

function inferNumericTurnNumber(agent, turn, msgs) {
  if (typeof turn === 'number' && Number.isFinite(turn) && turn > 0) return Math.round(turn)
  if (turn && typeof turn === 'object') {
    const raw = Number(turn.turn ?? turn.index)
    if (Number.isFinite(raw) && raw > 0) return Math.round(raw)
  }
  try {
    const snap = agent && agent.session && typeof agent.session.snapshotEvents === 'function'
      ? agent.session.snapshotEvents()
      : null
    if (Array.isArray(snap)) {
      for (let i = snap.length - 1; i >= 0; i -= 1) {
        const ev = snap[i]
        if (ev && ev.type === 'turn/start' && ev.data && Number(ev.data.turn) > 0) {
          return Math.round(Number(ev.data.turn))
        }
      }
    }
  } catch {}
  let userTurns = 0
  for (const m of (Array.isArray(msgs) ? msgs : [])) {
    if (!m || m.role !== 'user') continue
    const srcKind = String((m.source && m.source.kind) || '').trim()
    if (!srcKind || srcKind === 'user') userTurns += 1
  }
  return Math.max(1, userTurns)
}

export function extractLatestTurnDigest(agent, turn, opts = {}) {
  if (!agent || !agent.session) return null
  const cfg = opts && typeof opts === 'object' ? opts : {}
  const maxMessages = Math.max(4, Math.min(60, Math.round(Number(cfg.maxMessages) || 8)))
  const scanTail = Math.max(maxMessages, Math.min(120, Math.round(Number(cfg.scanTail) || 24)))
  const maxUserChars = Math.max(400, Math.min(4000, Math.round(Number(cfg.maxUserChars) || 1200)))
  const maxAssistantChars = Math.max(300, Math.min(3000, Math.round(Number(cfg.maxAssistantChars) || 900)))
  const includeImages = Boolean(cfg.includeImages)
  const maxImages = Math.max(1, Math.min(8, Math.round(Number(cfg.maxImages) || 4)))

  try {
    if (typeof agent.session.deriveMessages === 'function') {
      const msgs = agent.session.deriveMessages() || []
      const turnNumber = inferNumericTurnNumber(agent, turn, msgs)
      let initialUserPrompt = ''
      let initialUserIdx = -1
      for (let i = 0; i < msgs.length; i += 1) {
        const um0 = msgs[i]
        if (!um0 || um0.role !== 'user') continue
        const srcKind0 = String((um0.source && um0.source.kind) || '').trim()
        if (srcKind0 && srcKind0 !== 'user') continue
        const uTxt0 = extractMessageBlocks(um0).text
        if (uTxt0 && !isInternalCheckpointNoise(uTxt0)) {
          initialUserPrompt = clamp(uTxt0, 800)
          initialUserIdx = i
          break
        }
      }
      let latestUserPrompt = ''
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        const um = msgs[i]
        if (!um || um.role !== 'user') continue
        const srcKind = String((um.source && um.source.kind) || '').trim()
        if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
        const uTxt = extractMessageBlocks(um).text
        if (uTxt && !isInternalCheckpointNoise(uTxt)) {
          latestUserPrompt = clamp(uTxt, 1000)
          break
        }
      }

      const scanStart = Math.max(0, msgs.length - scanTail)
      const omittedMsgCount = (initialUserIdx >= 0 && scanStart > initialUserIdx + 1)
        ? (scanStart - initialUserIdx - 1)
        : 0
      const collected = []
      const collectedImages = []
      const seenImageKeys = new Set()
      let hasUser = false
      let lastAssistantText = ''
      let lastDirectiveIdx = -1
      for (let i = msgs.length - 1; i >= 0; i -= 1) {
        const m = msgs[i]
        if (!m || m.role !== 'user') continue
        const srcKind = String((m.source && m.source.kind) || '').trim()
        if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
        const uTxt = extractMessageBlocks(m).text
        if (uTxt && !isInternalCheckpointNoise(uTxt)) {
          lastDirectiveIdx = i
          break
        }
      }
      const actionToolHints = []
      const boardOnlyTools = new Set(['chief_board', 'notebook_board', 'notebook_memory', 'chief_advisor'])
      for (let i = Math.max(0, lastDirectiveIdx + 1); i < msgs.length; i += 1) {
        const m = msgs[i]
        if (!m || m.role !== 'assistant') continue
        const { toolHints } = extractMessageBlocks(m)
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

      for (let i = msgs.length - 1; i >= scanStart && collected.length < maxMessages; i -= 1) {
        const m = msgs[i]
        if (!m || !m.role) continue
        const srcKind = String((m.source && m.source.kind) || '').trim()
        if (m.role === 'user') {
          if (!DIRECTIVE_SOURCE_KINDS.has(srcKind)) continue
          const blocks = extractMessageBlocks(m)
          if (includeImages && blocks.imageItems.length > 0) {
            for (const img of blocks.imageItems) {
              if (!seenImageKeys.has(img.key) && collectedImages.length < maxImages) {
                seenImageKeys.add(img.key)
                collectedImages.push(img.block)
              }
            }
          }
          const uTxt = blocks.text
          if (!uTxt || isInternalCheckpointNoise(uTxt)) continue
          if (!srcKind || srcKind === 'user') {
            hasUser = true
            collected.push('User: ' + clamp(uTxt, maxUserChars))
          } else {
            collected.push('Chief->Lead: ' + clamp(uTxt, Math.min(maxUserChars, 900)))
          }
        } else if (m.role === 'assistant') {
          const blocks = extractMessageBlocks(m)
          if (includeImages && blocks.imageItems.length > 0) {
            for (const img of blocks.imageItems) {
              if (!seenImageKeys.has(img.key) && collectedImages.length < maxImages) {
                seenImageKeys.add(img.key)
                collectedImages.push(img.block)
              }
            }
          }
          const { text: aTxt, toolHints } = blocks
          const cleanTxt = aTxt && !isInternalCheckpointNoise(aTxt) ? aTxt : ''
          if (!cleanTxt && !toolHints.length) continue
          if (cleanTxt) {
            if (!lastAssistantText) lastAssistantText = cleanTxt
            collected.push('Assistant: ' + clamp(cleanTxt, maxAssistantChars) + (toolHints.length ? ` [Tools: ${toolHints.slice(0, 4).join(' -> ')}]` : ''))
          } else {
            collected.push('Assistant Tools: ' + toolHints.slice(0, 6).join(' -> '))
          }
        } else if (m.role === 'tool' || m.role === 'tool_result') {
          if (includeImages) {
            const blocks = extractMessageBlocks(m)
            for (const img of blocks.imageItems) {
              if (!seenImageKeys.has(img.key) && collectedImages.length < maxImages) {
                seenImageKeys.add(img.key)
                collectedImages.push(img.block)
              }
            }
          }
        }
      }
      const lines = collected.reverse()
      const imageBlocks = collectedImages.reverse()
      if (lines.length > 0 || imageBlocks.length > 0) {
        const joined = lines.length > 0 ? lines.join('\n') : `[对话附图 ×${imageBlocks.length}]`
        const lastMsg = msgs[msgs.length - 1]
        const lastMsgId = String((lastMsg && (lastMsg.id || lastMsg.messageId || lastMsg.timestamp)) || 'm').slice(0, 24)
        const tailHash8 = crypto.createHash('sha1').update(joined).digest('hex').slice(0, 8)
        const stamp = `${resolveTurnTag(turn)}:${msgs.length}:${lastMsgId}:${tailHash8}`
        return {
          text: joined,
          hasUser,
          initialUserPrompt,
          omittedMsgCount,
          latestUserPrompt,
          lastAssistantText,
          latestActionToolSig,
          msgCount: msgs.length,
          turnNumber,
          imageBlocks,
          imageCount: imageBlocks.length,
          stamp,
        }
      }
    }
  } catch {}
  return null
}

/**
 * Inspect live in-memory conversation streams (`agent.session.deriveMessages()`)
 * across `@lead` and active/recent `@subagents` so DSH Chief has real-time
 * situational awareness (including the opening user instruction across long tool runs)
 * even before a turn settles into `board.tasks` or `board.memory`.
 */
export function collectLiveConversationsDigest(deps, rootId, directory) {
  const entries = []
  const runtime = deps && deps.runtime
  const agentsSvc = runtime ? runtime.get('agents') : null
  if (!agentsSvc || typeof agentsSvc.get !== 'function') {
    return { entries, summaryLines: [] }
  }

  const allTargets = Array.isArray(directory && directory.targets) ? directory.targets : []
  const meaningfulTargets = allTargets.filter(t => {
    if (!t || !t.id) return false
    if (t.kind === 'lead') return true
    if (t.status === 'running') return true
    return !/^mnemon-review/i.test(String(t.name || t.handle || ''))
  })

  const ordered = [
    ...meaningfulTargets.filter(t => t.kind === 'lead'),
    ...meaningfulTargets.filter(t => t.kind !== 'lead' && t.status === 'running'),
    ...meaningfulTargets.filter(t => t.kind !== 'lead' && t.status !== 'running'),
  ].slice(0, 6)

  if (!ordered.length && rootId) {
    ordered.push({ key: 'lead', id: rootId, handle: 'lead', name: '主对话', kind: 'lead', status: 'idle', taskTitle: '' })
  }

  const extractCleanText = (m) => {
    const blocks = Array.isArray(m && m.content)
      ? m.content
      : (typeof (m && m.content) === 'string' ? [{ type: 'text', text: m.content }] : [])
    const textParts = []
    for (const b of blocks) {
      if (b && typeof b === 'object' && b.type === 'text' && typeof b.text === 'string') {
        textParts.push(b.text)
      }
    }
    const txt = stripCheckpointNoise(textParts.join('\n').trim())
    if (!txt || isInternalCheckpointNoise(txt) || secretLike(txt)) return ''
    return txt
  }

  for (const peer of ordered) {
    let agent = null
    try {
      agent = agentsSvc.get(peer.id)
    } catch {}
    if (!agent || !agent.session || typeof agent.session.deriveMessages !== 'function') continue

    let msgs = []
    try {
      msgs = agent.session.deriveMessages() || []
    } catch {
      continue
    }
    if (!Array.isArray(msgs) || !msgs.length) continue

    const liveStatus = agent.status === 'running' ? 'running' : (peer.status || 'idle')
    let openingUser = ''
    let lastUser = ''
    for (let i = 0; i < msgs.length; i += 1) {
      const m = msgs[i]
      if (!m || m.role !== 'user') continue
      if (m.source && m.source.kind && m.source.kind !== 'user') continue
      const txt = extractCleanText(m)
      if (txt) {
        openingUser = clamp(txt, 240)
        break
      }
    }
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i]
      if (!m || m.role !== 'user') continue
      if (m.source && m.source.kind && m.source.kind !== 'user') continue
      const txt = extractCleanText(m)
      if (txt) {
        lastUser = clamp(txt, 260)
        break
      }
    }

    const recentAssistant = []
    const recentTools = []
    let repliedToLastUser = false
    const tail = msgs.slice(-12)
    for (const m of tail) {
      if (!m || !m.role) continue
      if (m.role === 'user' && (!m.source?.kind || m.source.kind === 'user')) repliedToLastUser = false
      const blocks = Array.isArray(m.content)
        ? m.content
        : (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : [])

      for (const b of blocks) {
        if (b && typeof b === 'object' && (b.type === 'tool_use' || b.type === 'tool-call' || b.type === 'toolCall') && (b.name || b.toolName)) {
          const tName = String(b.name || b.toolName)
          let argHint = ''
          try {
            const rawArgs = b.input || b.arguments || b.args
            const obj = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs
            if (obj && typeof obj === 'object') {
              const keyVal = obj.command || obj.cmd || obj.action || obj.path || obj.file_path || obj.query || obj.url || obj.agent || obj.title || ''
              if (keyVal && !secretLike(String(keyVal))) argHint = clamp(String(keyVal), 48)
            }
          } catch {}
          recentTools.push(argHint ? `${tName}(${argHint})` : tName)
        }
      }

      if (m.role === 'assistant') {
        const txt = extractCleanText(m)
        if (txt) {
          repliedToLastUser = true
          const limit = peer.kind === 'lead' ? 1600 : 380
          const head = Math.floor(limit * 0.6)
          recentAssistant.push(txt.length <= limit
            ? txt
            : txt.slice(0, head) + '…[中间内容已省略]…' + txt.slice(head - limit))
        }
      }
    }

    if (!openingUser && !lastUser && !recentAssistant.length && !recentTools.length) continue
    entries.push({
      key: peer.key,
      handle: peer.handle || peer.name || peer.key,
      kind: peer.kind,
      status: liveStatus,
      taskTitle: peer.taskTitle || '',
      openingUser,
      lastUser: lastUser || openingUser,
      lastAssistant: recentAssistant.length ? recentAssistant[recentAssistant.length - 1] : '',
      repliedToLastUser,
      recentAssistants: recentAssistant.slice(-2),
      recentTools: recentTools.slice(-6),
    })
  }

  const summaryLines = entries.map((e) => {
    const parts = [`- **@${e.handle}** [${e.status === 'running' ? '🟢运行中' : '⚪空闲'}]${e.taskTitle ? '（负责：' + clamp(e.taskTitle, 48) + '）' : ''}`]
    if (e.openingUser && e.openingUser !== e.lastUser) parts.push(`  · 初始任务指令：${e.openingUser}`)
    if (e.lastUser) parts.push(`  · 最近用户指令：${e.lastUser}`)
    if (e.recentTools.length) parts.push(`  · 近期工具动作：${e.recentTools.join(' → ')}`)
    if (e.recentAssistants && e.recentAssistants.length > 1) {
      parts.push(`  · 前序回复要点：${clamp(e.recentAssistants[e.recentAssistants.length - 2], 180)}`)
    }
    if (e.lastAssistant) parts.push(`  · 最新回复/进展：${e.lastAssistant}`)
    return parts.join('\n')
  })

  return { entries, summaryLines }
}
