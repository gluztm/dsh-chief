/**
 * model-tools.js
 *
 * Model tool definitions and execution handlers (chief_board, chief_memory, chief_boundaries, chief_handoff).
 */

import { MEMORY_SECTIONS } from '../memory/memory.js'
import { lookupReusableProjectDecision } from '../memory/memory-sop-reuse.js'
import { isChiefSessionEnabled, loadChiefState, mutateChiefState, ensureWorkspace, resolveWorkspaceConfig, pushAuditToWs } from './chief-state.js'
import {
  listPeerDirectory,
  deliverCrossMessage,
  requestSmartCompactFromLead,
  proposeBoundToChief,
  readMailboxForAgent,
  requestChiefElevation,
  appendChiefAuditLog,
  CHIEF_PERMISSION_META,
} from './chief.js'
import { normalizePermissionMode } from '../chief-executor.js'
import { computeBubbleState } from './chief-network.js'
import { consultChiefAdvisor, consultChiefRouter, submitAdvisorSupportRequest } from './command-ops.js'
import { stripUndefinedDeep } from './turn-digest.js'
import { readHostTeamTasksAsync, normalizeHostTeamTasks } from '../extensions/host-teams-bridge.js'

function summarizeBubbleSnapshot(secDeps, rootId, dir) {
  try {
    const rid = rootId || 'global'
    const b = computeBubbleState(secDeps, rid, null, dir || null)
    const clusterLen = Array.isArray(dir && dir.cluster) ? dir.cluster.length : 0
    const linkedPeersCount = clusterLen > 0
      ? Math.max(0, clusterLen - 1)
      : (Array.isArray(dir && dir.targets) ? dir.targets.filter(t => t && t.kind === 'peer-session').length : 0)
    return {
      locked: Boolean(b && b.locked),
      enrolledHarnesses: (Array.isArray(b && b.enrolledHarnesses) ? b.enrolledHarnesses : []).map(h => ({
        provider: h.provider,
        label: h.label || h.provider,
        role: h.role || h.roleHint || '',
        installed: h.installed !== false,
        configured: Boolean(h.configured),
        running: Boolean(h.running),
      })),
      availableHarnesses: (Array.isArray(b && b.availableHarnesses) ? b.availableHarnesses : [])
        .filter(h => h && h.installed !== false)
        .map(h => ({
          provider: h.provider,
          label: h.label || h.provider,
          role: h.role || h.roleHint || '',
          configured: Boolean(h.configured),
        })),
      linkedPeersCount,
    }
  } catch {
    return { locked: false, enrolledHarnesses: [], availableHarnesses: [], linkedPeersCount: 0 }
  }
}
import {
  STATUSES,
  PRIORITIES,
  nowMs,
  emptyBoard,
  str,
  asBool,
  normalizeBoundFieldName,
  BOUND_CAP,
  pushLog,
  summary,
} from '../board/board-schema.js'

export function createModelTools(deps) {

  const boardFileFor = (...args) => deps.boardFileFor(...args)
  const boardForSession = (...args) => deps.boardForSession(...args)
  const boundaries = (...args) => deps.boundaries(...args)
  const executeSubagentAction = (...args) => deps.executeSubagentAction(...args)
  const fetchTeamTasks = (...args) => deps.fetchTeamTasks(...args)
  const loadBoard = (...args) => deps.loadBoard(...args)
  const makeChiefDeps = (...args) => deps.makeChiefDeps(...args)
  const refreshSubagentTree = (...args) => deps.refreshSubagentTree(...args)
  const resolveAgentIdentity = (...args) => deps.resolveAgentIdentity(...args)
  const resolveEffectiveHandoff = (...args) => deps.resolveEffectiveHandoff(...args)
  const resolveRootSessionId = (...args) => deps.resolveRootSessionId(...args)
  const runAction = (...args) => deps.runAction(...args)
  const saveBoard = (...args) => deps.saveBoard(...args)
  const transferChief = (...args) => deps.transferChief(...args)
  const withBoardLock = (...args) => deps.withBoardLock(...args)

  /* ----------------------------------------------------------------------- tools */

  const BOARD_PARAMETERS = {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: [
          'snapshot',
          'graph.plan',
          'task.batch',
          'task.add',
          'task.update',
          'task.claim',
          'task.release',
          'task.remove',
          'task.verify',
          'task.dispatch',
          'team.steer',
          'team.interrupt',
          'team.list',
          'mail.send',
          'mail.inbox',
          'plan.set',
          'objective.set',
          'mode.set',
          'bounds.propose',
          'bounds.add',
          'bounds.pin',
          'bounds.remove',
          'bounds.edit',
          'bounds.consolidate',
          'bounds.set',
          'settings.set',
          'handoff.mark',
          'cursor.set',
          'log.add',
          'note.add',
          'note.write',
          'note.pin',
          'note.unpin',
          'note.remove',
          'note.read',
          'archive.search',
          'archive.pull',
          'archive.read',
          'archive.save',
          'context.compact',
          'permission.request',
          'inquiry.reply',
          'chief.request',
          'chief.consult',
          'wall.list',
          'memory.add',
          'memory.remove',
          'memory.ask',
        ],
        description:
          'Op: graph.plan/task.batch=DAG in 1 call (plan.set first for multi-step; bind planStepId & targetPlanStepId return). '
          + 'task.dispatch/team.steer/mail.send: subagents/peers/Bubble(target=provider). Cross-session: target peer id or "PeerTitle/subagent", not only "chief"(local). '
          + 'inquiry.reply(inquiryId,text): reply [INQUIRY #id] & continue. '
          + 'chief.request(subject,text): coordination/elevation/report/insurmountable wall. '
          + 'chief.consult/chief_advisor: sync read-only advisor (L0 safe, non-blocking); unblock via chief_advisor(mode="request_support"). '
          + 'wall.list: active guard walls. '
          + 'bounds.propose(field,item,reason): conservatively only—user rules/unresolvable blockers ("allowed"=必做,"forbidden"=禁止,"notes"=注意); debug/chief.consult first for solvable issues. '
          + 'permission.request(targetMode,reason). '
          + 'archive.*: Session Cabinet ONLY (no Global/cold); pull hooks via archive.pull. '
          + 'context.compact: under 智选, send summary in text.',
      },
      tasks: {
        type: 'array',
        description: 'graph.plan/task.batch DAG nodes (id usable in parentId/blockedBy).',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Id/temp key.' },
            title: { type: 'string' },
            parentId: { type: 'string' },
            planStepId: { type: 'string', description: 'Step id (auto: active).' },
            targetPlanStepId: { type: 'string', description: 'Return step id.' },
            blockedBy: { type: 'array', items: { type: 'string' } },
            owner: { type: 'string' },
            subagent: { type: 'string' },
            modelRef: { type: 'string', description: 'Child provider/model (host policy applies).' },
            preset: { type: 'string', description: 'spawn/fork/preset id.' },
            intent: { type: 'string' },
            evidence: { type: 'string', description: 'Done proof.' },
            note: { type: 'string' },
            priority: { type: 'string', enum: PRIORITIES },
            status: { type: 'string', enum: STATUSES },
            assumption: { type: 'string' },
          },
          required: ['title'],
          additionalProperties: false,
        },
      },
      replace: {
        type: 'boolean',
        description: 'graph.plan: replace vs merge.',
      },
      agent: {
        type: 'string',
        description: 'dispatch/steer/interrupt: subagent.',
      },
      subagent: {
        type: 'string',
        description: 'Alias: agent/owner.',
      },
      provider: {
        type: 'string',
        enum: ['spawn', 'fork'],
        description: 'task.dispatch (def "spawn"=fresh; "fork"=inherit).',
      },
      modelRef: {
        type: 'string',
        description: 'Optional task.add/update/dispatch child provider/model. Omit for host default. New children only.',
      },
      preset: {
        type: 'string',
        description: 'dispatch/add: agent_preset.',
      },
      prompt: {
        type: 'string',
        description: 'dispatch/steer: instructions.',
      },
      message: {
        type: 'string',
        description: 'team.steer text.',
      },
      force: {
        type: 'boolean',
        description: 'dispatch: ignore blockedBy.',
      },
      mode: {
        type: 'string',
        enum: ['plan', 'goal'],
        description: 'mode.set.',
      },
      id: { type: 'string', description: 'Task or archive id.' },
      inquiryId: { type: 'string', description: 'inquiry.reply id.' },
      noteId: { type: 'string', description: 'Note id (omit=new).' },
      archiveId: { type: 'string', description: 'archive.* dossier id.' },
      query: { type: 'string', description: 'archive.search query.' },
      folder: { type: 'string', description: 'coords/incidents/contracts/ops/plans/inbox.' },
      paperclip: { type: 'string', enum: ['gold', 'silver', 'copper'], description: 'archive.save tier.' },
      summary: { type: 'string', description: 'archive.save summary.' },
      points: {
        type: 'array',
        description: 'archive.save points.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            cue: { type: 'string' },
            detail: { type: 'string' },
          },
          required: ['title', 'detail'],
          additionalProperties: false,
        },
      },
      step: { type: 'string', description: 'cursor.set: active step.' },
      next: { type: 'string', description: 'cursor.set: concrete next action (no transcript reread).' },
      blocked: { type: 'string', description: 'cursor.set: ONLY if stalled; MUST be "" when unblocked (NEVER "无"/"none"/rules/notes).' },
      clear: { type: 'boolean', description: 'cursor.set: wipe step/next/blocked.' },
      expectedTaskId: { type: 'string', description: 'cursor.set: task id.' },
      memoryId: { type: 'string', description: 'memory.remove id.' },
      question: { type: 'string', description: 'memory.ask (recorded facts only) / chief.consult.' },
      stage: {
        type: 'string',
        enum: ['before_edit', 'stuck', 'pivot', 'before_done', 'general'],
        description: 'chief.consult stage.',
      },
      section: {
        type: 'string',
        enum: ['progress', 'decision', 'verify', 'open', 'other'],
        description: 'memory.add.',
      },
      body: { type: 'string', description: 'Note Markdown.' },
      tags: { type: 'array', items: { type: 'string' } },
      pinned: { type: 'boolean', description: 'note.write: pin in current session (pass scope:"shared" for machine-wide); bounds.*: true=global, false=task-only.' },
      title: { type: 'string', description: 'Task/note title.' },
      note: { type: 'string', description: 'Task detail.' },
      owner: { type: 'string', description: 'Task owner (def caller).' },
      intent: { type: 'string', description: 'task.*: why/goal.' },
      evidence: { type: 'string', description: 'task.*: done proof.' },
      blockedBy: { type: 'array', items: { type: 'string' }, description: 'task.*: wait ids (blocks claim).' },
      assumption: { type: 'string', description: 'task.*: unverified assumption.' },
      assumptionIndex: { type: 'number', description: 'task.verify 0-based index.' },
      taskId: { type: 'string', description: 'Task id alias.' },
      target: { type: 'string', description: 'Assignee / recipient.' },
      parentId: { type: 'string', description: 'Parent task id.' },
      planStepId: { type: 'string', description: 'Bound step id (auto: active).' },
      targetPlanStepId: { type: 'string', description: 'Return step id.' },
      status: { type: 'string', enum: STATUSES },
      priority: { type: 'string', enum: PRIORITIES },
      field: {
        type: 'string',
        enum: ['allowed', 'must', 'forbidden', 'notes'],
        description: 'bounds.*: forbidden=禁止, allowed/must=必做, notes=注意.',
      },
      item: { type: 'string', description: 'bounds.* rule.' },
      oldItem: { type: 'string', description: 'bounds.edit target.' },
      removeItems: { type: 'array', items: { type: 'string' }, description: 'bounds.consolidate sources.' },
      reason: { type: 'string', description: 'propose/permission reason.' },
      targetMode: { type: 'string', enum: ['assistant', 'strategist', 'chief'], description: 'permission.request.' },
      items: { type: 'array', items: { type: 'string' }, description: 'bounds.* list.' },
      allowed: { type: 'array', items: { type: 'string' }, description: 'bounds.set 必做.' },
      forbidden: { type: 'array', items: { type: 'string' }, description: 'bounds.set 禁止.' },
      notes: { type: 'array', items: { type: 'string' }, description: 'bounds.set 注意.' },
      autoInject: { type: 'boolean', description: 'settings.set: inject digest.' },
      guardIdle: { type: 'boolean', description: 'settings.set: steer idle closes.' },
      guardMaxPerSession: { type: 'number', description: 'settings.set: max nudges (0-20, def 3).' },
      guardShortAnswer: { type: 'number', description: 'settings.set: idle char threshold (0-10000, def 600).' },
      objective: { type: 'string', description: 'plan.set/graph.plan/objective.set.' },
      steps: {
        type: 'array',
        description: 'plan.set steps.',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Omit if new.' },
            text: { type: 'string' },
            done: { type: 'boolean' },
          },
          required: ['text'],
          additionalProperties: false,
        },
      },
      text: { type: 'string', description: 'log.add/steer/mail/compact text.' },
      subject: { type: 'string', description: 'mail/chief.request subject.' },
      delivery: {
        type: 'string',
        enum: ['steer', 'followup', 'silent'],
        description: 'mail.send: steer(next step), followup(next turn), silent(inbox).',
      },
      readOnly: { type: 'boolean', description: 'mail.send(Codex): read-only.' },
      unreadOnly: { type: 'boolean', description: 'mail.inbox.' },
      reasoningEffort: {
        type: 'string',
        enum: ['off', 'low', 'medium', 'high', 'xhigh'],
        description: 'task.dispatch effort (respects user lock).',
      },
      by: { type: 'string', description: 'Actor (def "agent").' },
      session: { type: 'string', description: 'Session id (auto by GUI).' },
      scope: { type: 'string', enum: ['session', 'shared'], description: 'session(def) | shared(anchor).' },
    },
    required: ['action'],
    additionalProperties: false,
  }

  function validateInquirySender(caller, rawSession, session, identity, channel) {
    if (caller?.id && rawSession === String(caller.id) && identity && session && session !== 'global' && isChiefSessionEnabled(loadChiefState(), session)) return null
    return { ok: false, channel, code: 'inquiry_sender_invalid', error: '只允许已启用助手的当前会话回传问询' }
  }

  function scopeBoardNotesForTool(boardObj, allowShared) {
    if (!boardObj || typeof boardObj !== 'object' || allowShared) return boardObj
    const rawNotes = Array.isArray(boardObj.notes) ? boardObj.notes : []
    const hasSharedNotes = rawNotes.some(n => n && n.shared)
    const hasInheritedObj = Boolean(boardObj.inherited && boardObj.inherited.objective)
    if (!hasSharedNotes && !hasInheritedObj) return boardObj
    return {
      ...boardObj,
      ...(hasSharedNotes ? { notes: rawNotes.filter(n => n && !n.shared) } : {}),
      ...(hasInheritedObj ? { objective: '', objectiveBy: '' } : {}),
    }
  }

  function boardTool(runtime) {
    return {
      name: 'chief_board',
      description:
        'Shared task graph, subagents, cross-session bus, plan & session cabinet (参谋看板). '
        + 'Call tool to persist tasks/evidence/conclusions or message peers (text/@mentions do NOT work). '
        + 'Propose bounds conservatively ("allowed"=必做).',
      parameters: BOARD_PARAMETERS,
      output: {
        schema: { type: 'object', description: 'The board summary after the operation.' },
        render(_args, value) {
          const view = value && typeof value === 'object' ? value : {}
          const lines = []
          if (view.ok === false) {
            lines.push('failed: ' + String(view.error))
            if (/bounds list too long/.test(String(view.error))) lines.push('bounds: one column holds at most ' + BOUND_CAP + ' entries')
          }
          if (view.archiveSearch) {
            const hits = Array.isArray(view.archiveSearch.hits) ? view.archiveSearch.hits : []
            lines.push('🗄️ archive search (' + hits.length + ' / ' + (view.archiveSearch.totalArchives || 0) + ' cold dossiers):')
            for (const h of hits) {
              lines.push('  📎 [' + h.folderLabel + '] «' + h.title + '» (' + h.id + ') — ' + h.summary)
            }
            if (!hits.length) lines.push('  (no matching cold archives)')
          }
          if (view.archiveItem) {
            const it = view.archiveItem
            const hooks = Array.isArray(it.hookKeywords) && it.hookKeywords.length ? ` 🪝[${it.hookKeywords.join(' · ')}]` : ''
            const pulledTag = Array.isArray(it.leadPulledSessions) && it.leadPulledSessions.length ? ' · 📖 主代理已拉阅' : ''
            lines.push('📎 archive «' + it.title + '» [' + it.folder + ' · ' + it.paperclip + pulledTag + '] (' + it.id + ')' + hooks)
            if (it.hookCue) lines.push('hookCue: ' + it.hookCue)
            lines.push('summary: ' + (it.summary || ''))
            for (const pt of Array.isArray(it.points) ? it.points : []) {
              lines.push('  • ' + pt.title + ': ' + (pt.detail || pt.cue || ''))
            }
            if (it.body) lines.push('--- raw body ---\n' + it.body)
          }
          if (view.archiveSaved) {
            lines.push('🗄️ archived dossier «' + view.archiveSaved.title + '» → drawer [' + view.archiveSaved.folder + '] (' + view.archiveSaved.id + ', cold-sealed)')
          }
          if (view.note && typeof view.note === 'object') {
            const nt = view.note
            const tagStr = Array.isArray(nt.tags) && nt.tags.length ? ' ' + nt.tags.join('/') : ''
            if (view.noteAction === 'note.read') {
              lines.push('note «' + (nt.title || '(untitled)') + '»' + tagStr + '  (' + nt.id + ')' + (nt.body ? '\n' + String(nt.body) : ''))
            } else if (view.noteAction === 'note.write') {
              lines.push('saved note «' + (nt.title || '(untitled)') + '»' + tagStr + '  (' + nt.id + ')')
            }
          }
          if (view.mailDelivered) {
            const md = view.mailDelivered
            const idPart = md.resolvedAgentId ? `, agentId=${md.resolvedAgentId}` : ''
            const viaPart = md.resolvedVia ? ` via ${md.resolvedVia}` : ''
            const scopeTag = md.targetKind
              ? ` [${md.targetKind}${md.targetKind !== 'broadcast' ? (md.crossSession ? ', cross-session' : ', local-session') : ''}]`
              : ''
            if (md.routedStatus === 'unrouted' || md.routedStatus === 'stale_target') {
              lines.push(`⚠️ mail ${md.routedStatus} → ${md.target}${scopeTag} (${md.mode}${idPart}${viaPart})`)
            } else {
              lines.push(`📨 mail delivered → ${md.target}${scopeTag} (${md.mode}${idPart}${viaPart})`)
            }
          }
          if (view.boundProposed) {
            lines.push('🏛 ' + view.boundProposed.message)
            for (const p of view.boundProposed.proposed || []) {
              lines.push('  [' + p.field + '] ' + p.item + ' (by ' + p.from + ')')
            }
          }
          if (view.elevationRequested) {
            const elv = view.elevationRequested
            const tgt = CHIEF_PERMISSION_META[elv.targetMode] || {}
            lines.push(`🔐 elevation requested → ${tgt.level || ''} ${tgt.title || elv.targetMode}: ${elv.reason || ''}`)
          } else if (view.elevationMessage) {
            lines.push('🔐 ' + view.elevationMessage)
          }
          if (view.consultResult) {
            const cr = view.consultResult
            if (cr.available === false) {
              lines.push(`🩺 advisor unavailable [${cr.stageLabel || cr.stage}]: ${cr.advice || cr.reason || 'unavailable'}`)
            } else {
              const truncNote = cr.truncated ? '\n[提示：顾问回复已达单次输出上限被截断，可针对未完部分继续追问]' : ''
              lines.push(`🩺 advisor consult [${cr.stageLabel || cr.stage}${cr.modelRef ? ' · ' + cr.modelRef : ''}]:\n${cr.advice}${truncNote}`)
            }
          }
          if (Array.isArray(view.inbox)) {
            lines.push('📬 mailbox (' + view.inbox.length + ' messages):')
            for (const m of view.inbox.slice(-10)) {
              lines.push('  ' + (m.unread ? '[NEW] ' : '') + m.from + ' → ' + m.to + (m.subject ? ' (' + m.subject + ')' : '') + ': ' + String(m.text || '').slice(0, 140))
            }
            if (Array.isArray(view.peers) && view.peers.length) {
              const peerLabels = view.peers.map(p =>
                p.handle
                + '[' + (p.kind || 'peer') + ':' + p.status
                + (p.interrupted ? ', ⚠️ interrupted' + (p.dropReason ? '(' + String(p.dropReason).slice(0, 32) + ')' : '') : '')
                + (p.id ? ', id=' + p.id : ', no-instance') + ']',
              )
              lines.push('📡 addressable peers: ' + peerLabels.join(' · '))
            }
            const runningOthers = Array.isArray(view.otherSessions)
              ? view.otherSessions.filter(s => s && s.status === 'running')
              : []
            if (runningOthers.length) {
              lines.push('🟢 running sessions: ' + runningOthers.slice(0, 6).map(s =>
                s.name + '[' + s.id + (s.liveTool ? ', tool=' + s.liveTool : '') + (s.missionTitle ? ', mission=' + s.missionTitle : '') + ']',
              ).join(' · '))
            }
          }
          if (view.dispatched) {
            lines.push('🚀 dispatched task #' + view.dispatched.taskId + ' → subagent ' + view.dispatched.agent + ' (' + view.dispatched.mode + ')')
          }
          if (view.interrupted) {
            lines.push('⏹ interrupted subagent ' + view.interrupted)
          }
          if (view.messageId && view.agent) {
            lines.push('💬 steered subagent ' + view.agent + ' (messageId: ' + view.messageId + ')')
          }
          const subagents = Array.isArray(view.subagents)
            ? view.subagents.filter(a => a && a.name !== 'lead' && a.verifiedInstance !== false && !a.stale && a.status !== 'stale')
            : []
          if (subagents.length) {
            lines.push('子代理团队 (' + subagents.length + '): ' + subagents.map(a => a.name + '[' + a.status + ']').join(' · '))
          }
          const teamTasks = Array.isArray(view.teamTasks) ? view.teamTasks : []
          if (teamTasks.length) {
            lines.push('团队共享任务 ' + teamTasks.length + ' 项：')
            for (const t of teamTasks) {
              const st = t.status === 'in_progress' ? 'doing' : t.status === 'completed' ? 'done' : t.status
              lines.push('  [' + st + '] ' + t.id + ' ' + t.subject + (t.owner ? ' → ' + t.owner : '') + (t.blockedBy.length ? ' [等 ' + t.blockedBy.join(',') + ']' : ''))
            }
          }
          const counts = view.counts || {}
          lines.push('todo ' + (counts.todo || 0) + ' / doing ' + (counts.doing || 0) + ' / blocked ' + (counts.blocked || 0) + ' / done ' + (counts.done || 0))
          for (const task of Array.isArray(view.tasks) ? view.tasks : []) {
            const unverified = (Array.isArray(task.assumptions) ? task.assumptions : []).filter(a => !a.verified).length
            const parentInfo = task.parentId ? ' [父:' + task.parentId + ']' : ''
            const depInfo = (Array.isArray(task.blockedBy) ? task.blockedBy : []).length && task.status !== 'done'
              ? ' [等 ' + task.blockedBy.join(',') + ']'
              : ''
            const evInfo = task.evidence ? ' ✓证据:' + String(task.evidence).slice(0, 40) : ''
            lines.push('[' + task.status + '] #' + task.id + ' ' + task.title + (task.owner ? ' — @' + task.owner : '') + parentInfo + depInfo + (unverified > 0 ? ' ⚠' + unverified + '假设' : '') + evInfo)
          }
          const notesShown = Array.isArray(view.notes) ? view.notes : []
          for (const note of notesShown) {
            lines.push('note «' + (note.title || '(untitled)') + '» ' + (note.tags || []).join('/') + '  (' + note.id + ')')
          }
          const notesTotal = typeof view.notesCount === 'number' ? view.notesCount : notesShown.length
          const notesHidden = Math.max(0, notesTotal - notesShown.length)
          if (notesHidden > 0) {
            lines.push('notes: ' + notesShown.length + ' of ' + notesTotal + ' shown — ' + notesHidden + ' older note(s) are not in this answer')
          } else {
            lines.push('notes: ' + notesTotal + ' (all shown)')
          }
          const logShown = Array.isArray(view.log) ? view.log.length : 0
          const logTotal = typeof view.logCount === 'number' ? view.logCount : logShown
          if (logTotal > logShown) {
            lines.push('log: ' + logShown + ' of ' + logTotal + ' lines shown')
          }
          const truncated = Array.isArray(view.truncated) ? view.truncated : []
          if (truncated.length > 0) {
            const parts = truncated.map(item => item.field + ' ' + item.sent + ' → ' + item.kept + ' chars')
            lines.push('truncated: ' + parts.join('; '))
          }
          return [{ type: 'text', text: lines.join('\n') }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const callerAgent = exec && exec.agent ? exec.agent : null
        const rawSession = typeof passed.session === 'string' && passed.session
          ? passed.session
          : (callerAgent && callerAgent.id ? String(callerAgent.id) : '')
        const session = resolveRootSessionId(rawSession, callerAgent) || rawSession
        const identity = resolveAgentIdentity(runtime, rawSession, callerAgent)
        const byDefault = passed.by || (identity && identity.isChild ? identity.self : 'agent')

        if (passed.action === 'team.list') {
          try {
            const board = session ? loadBoard(boardFileFor(session)) : emptyBoard()
            const roster = await refreshSubagentTree(runtime, session, board)
            const targetSid = (callerAgent && callerAgent.id) || session || rawSession
            const rawTeamTasks = await readHostTeamTasksAsync(runtime, targetSid)
            const teamNorm = normalizeHostTeamTasks(rawTeamTasks || [])
            const secDeps = makeChiefDeps(runtime)
            const dir = await listPeerDirectory(secDeps, session || rawSession).catch(() => null)
            return {
              ok: true,
              subagents: roster,
              teamAvailable: rawTeamTasks !== undefined,
              teamTasks: teamNorm.tasks.map(t => ({
                id: t.id, subject: t.subject, status: t.status,
                owner: t.owner || '', blockedBy: t.blockedBy || [],
                ready: t.ready, revision: t.revision,
              })),
              bubble: summarizeBubbleSnapshot(secDeps, session || rawSession, dir),
              ...summary(board, roster),
            }
          } catch (err) {
            return { ok: false, error: 'team.list: ' + String(err && err.message || err) }
          }
        }

        if (passed.action === 'bounds.propose') {
          const propRes = proposeBoundToChief(makeChiefDeps(runtime), {
            sessionId: rawSession,
            callerAgent,
            by: byDefault,
            field: normalizeBoundFieldName(passed.field) || 'forbidden',
            item: str(passed.item || passed.text || passed.note || passed.body, ''),
            items: Array.isArray(passed.items) ? passed.items : undefined,
            reason: str(passed.reason || passed.intent || passed.subject, ''),
          })
          if (!propRes.ok) return { ok: false, error: propRes.error }
          const board = session ? boardForSession(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return {
            ok: true,
            boundProposed: propRes,
            ...summary(scopeBoardNotesForTool(board, allowSharedNotes), roster),
          }
        }

        if (passed.action === 'inquiry.reply') {
          const invalidSender = validateInquirySender(callerAgent, rawSession, session, identity, 'chief_board')
          if (invalidSender) return invalidSender
          const replyBody = str(passed.text || passed.body || passed.message || passed.note, '').trim()
          if (!replyBody) return { ok: false, error: 'inquiry.reply 需要非空 text 参数' }
          const deliv = await deliverCrossMessage(makeChiefDeps(runtime), {
            fromSession: rawSession || session,
            fromLabel: identity && identity.isChild ? identity.self : 'lead',
            target: 'chief',
            subject: '优先问询答复',
            text: replyBody,
            envelopeKind: 'inquiry_reply',
            inquiryId: str(passed.inquiryId || passed.id || passed.taskId, ''),
          })
          if (!deliv.ok) return { ok: false, error: deliv.error }
          const board = session ? loadBoard(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          return {
            ok: true,
            inquiryAnswered: deliv.inquiryAnswered || null,
            continueOwnWork: true,
            ...summary(board, roster),
          }
        }

        if (passed.action === 'chief.request') {
          const reqBody = str(passed.text || passed.body || passed.message || passed.note, '').trim()
          if (!reqBody) return { ok: false, error: 'chief.request 需要非空 text 参数' }
          const senderKey = rawSession || session
          const chiefDepsReq = makeChiefDeps(runtime)
          const prevRelay = chiefDepsReq?.hostState?.lastRelayDepthBySession?.get?.(senderKey)
          const prevDepth = prevRelay && (Date.now() - prevRelay.at < 15 * 60_000) ? Number(prevRelay.depth) : -1
          const deliv = await deliverCrossMessage(chiefDepsReq, {
            fromSession: senderKey,
            fromLabel: byDefault,
            target: 'chief',
            subject: str(passed.subject || passed.title, '') || '主对话协同请求',
            text: reqBody,
            mode: 'followup',
            relayDepth: Number.isFinite(Number(passed.relayDepth)) ? Number(passed.relayDepth) : (prevDepth >= 0 ? prevDepth + 1 : 0),
            clientMessageId: str(passed.clientMessageId || passed.idempotencyKey, ''),
          })
          if (!deliv.ok) return { ok: false, error: deliv.error }
          const board = session ? boardForSession(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return {
            ok: true,
            chiefRequest: {
              mode: deliv.mode || deliv.deliveryMode || 'handled',
              actionTaken: deliv.actionTaken || '',
              taskId: deliv.taskId || '',
              reply: deliv.reply || '',
            },
            ...summary(scopeBoardNotesForTool(board, allowSharedNotes), roster),
          }
        }

        if (passed.action === 'chief.consult') {
          if (callerAgent?.id && rawSession !== String(callerAgent.id)) return { ok: false, error: '禁止跨会话代发复核' }
          const cRes = await consultChiefAdvisor(makeChiefDeps(runtime), {
            sessionId: rawSession || session,
            callerAgent,
            stage: str(passed.stage, 'general'),
            taskId: str(passed.taskId, ''),
            evidence: str(passed.evidence, ''),
            question: str(passed.question || passed.text || passed.subject || passed.body, ''),
            by: byDefault,
            signal: exec && exec.signal ? exec.signal : null,
          })
          if (!cRes.ok) return { ok: false, error: cRes.error }
          const board = session ? boardForSession(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return stripUndefinedDeep({
            ok: true,
            consultResult: cRes,
            ...summary(scopeBoardNotesForTool(board, allowSharedNotes), roster),
          })
        }

        if (passed.action === 'mail.send') {
          const target = str(passed.target || passed.agent || passed.subagent, 'lead').trim() || 'lead'
          const msgText = str(passed.text || passed.message || passed.prompt || passed.body || passed.note, '').trim()
          const senderKey = rawSession || session
          const chiefDepsMail = makeChiefDeps(runtime)
          const prevRelay = chiefDepsMail?.hostState?.lastRelayDepthBySession?.get?.(senderKey)
          const prevDepth = prevRelay && (Date.now() - prevRelay.at < 15 * 60_000) ? Number(prevRelay.depth) : -1
          const deliv = await deliverCrossMessage(chiefDepsMail, {
            fromSession: rawSession,
            fromLabel: byDefault,
            target,
            subject: str(passed.subject || passed.title, ''),
            text: msgText,
            readOnly: passed.readOnly === true,
            mode: ['steer', 'followup', 'silent'].includes(passed.delivery) ? passed.delivery : 'steer',
            relayDepth: Number.isFinite(Number(passed.relayDepth)) ? Number(passed.relayDepth) : (prevDepth >= 0 ? prevDepth + 1 : 0),
            clientMessageId: str(passed.clientMessageId || passed.idempotencyKey, ''),
            enforceExternalHarnessSetting: true,
            allowAutoEnroll: false,
          })
          if (!deliv.ok) {
            return {
              ok: false,
              error: deliv.error,
              ...(deliv.routedStatus ? { routedStatus: deliv.routedStatus } : {}),
              ...(deliv.resolvedAgentId ? { resolvedAgentId: deliv.resolvedAgentId } : {}),
              ...(deliv.resolvedVia ? { resolvedVia: deliv.resolvedVia } : {}),
              ...(deliv.ambiguousTargets ? { ambiguousTargets: deliv.ambiguousTargets } : {}),
            }
          }
          const board = session ? loadBoard(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          return {
            ok: true,
            mailDelivered: {
              target: deliv.broadcast ? 'all' : deliv.target,
              mode: deliv.broadcast ? 'broadcast' : deliv.deliveryMode,
              routedStatus: deliv.broadcast ? 'delivered' : (deliv.routedStatus || 'queued'),
              resolvedAgentId: deliv.resolvedAgentId || deliv.targetId || '',
              resolvedVia: deliv.resolvedVia || '',
              ...(deliv.runId ? { runId: deliv.runId, transport: deliv.transport } : {}),
              ...(deliv.sandbox ? { sandbox: deliv.sandbox } : {}),
              targetKind: deliv.broadcast ? 'broadcast' : (deliv.targetKind || ''),
              targetRootId: deliv.targetRootId || '',
              crossSession: Boolean(deliv.crossSession),
            },
            ...summary(board, roster),
          }
        }

        if (passed.action === 'mail.inbox') {
          const secDeps = makeChiefDeps(runtime)
          const inbox = readMailboxForAgent(secDeps, {
            sessionId: rawSession,
            callerAgent,
            unreadOnly: Boolean(passed.unreadOnly),
          })
          const dir = await listPeerDirectory(secDeps, session || rawSession)
          const board = session ? loadBoard(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          return {
            ok: true,
            inbox,
            peers: dir.targets,
            otherSessions: dir.otherSessions,
            bubble: summarizeBubbleSnapshot(secDeps, session || rawSession, dir),
            ...summary(board, roster),
          }
        }

        if (passed.action === 'context.compact') {
          const scRes = await requestSmartCompactFromLead(makeChiefDeps(runtime), {
            sessionId: rawSession || session,
            reason: str(passed.text || passed.summary || passed.body || passed.note, ''),
            by: byDefault,
          })
          if (!scRes || scRes.ok === false) {
            return { ok: false, error: (scRes && scRes.error) || '智选压缩请求未能执行' }
          }
          const board = session ? boardForSession(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return {
            ok: true,
            smartCompact: scRes,
            ...summary(scopeBoardNotesForTool(board, allowSharedNotes), roster),
          }
        }

        if (passed.action === 'permission.request') {
          const reqTarget = normalizePermissionMode(passed.targetMode || 'strategist')
          const reasonTxt = str(passed.reason || passed.text || passed.note || passed.intent, '主对话/子代理申请提升 DSH 助手系统权限以继续任务')
          const elv = requestChiefElevation(session || rawSession || 'global', {
            targetMode: reqTarget,
            reason: reasonTxt,
            requestedActionSummary: str(passed.item || passed.title || passed.text, ''),
            by: byDefault,
          })
          const board = session ? boardForSession(boardFileFor(session)) : emptyBoard()
          const roster = session ? await refreshSubagentTree(runtime, session, board) : []
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return {
            ok: true,
            elevationRequested: elv,
            elevationMessage: elv
              ? `已向用户弹出提权申请（请求升至 ${CHIEF_PERMISSION_META[reqTarget]?.level || reqTarget} · ${CHIEF_PERMISSION_META[reqTarget]?.title || reqTarget}），等待用户点击确认。`
              : '当前权限已满足或高于目标档位，无需重复提权。',
            ...summary(scopeBoardNotesForTool(board, allowSharedNotes), roster),
          }
        }

        if (passed.action === 'task.dispatch' || passed.action === 'team.steer' || passed.action === 'team.interrupt') {
          const subRes = await executeSubagentAction(runtime, { ...passed, by: byDefault, session }, callerAgent, exec && exec.signal)
          if (!subRes.ok) return { ok: false, error: subRes.error }
          const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
          return {
            ok: true,
            ...(subRes.dispatched ? { dispatched: subRes.dispatched } : {}),
            ...(subRes.interrupted ? { interrupted: subRes.interrupted } : {}),
            ...(subRes.messageId ? { messageId: subRes.messageId, agent: subRes.agent } : {}),
            ...summary(scopeBoardNotesForTool(subRes.board, allowSharedNotes), subRes.subagents),
          }
        }

        const actionArgs = session
          ? { ...passed, by: byDefault, session, _callerOrigin: 'model_tool' }
          : { ...passed, by: byDefault, _callerOrigin: 'model_tool' }
        const result = runAction(actionArgs)
        if (!result.ok) {
          if (result.blockedBySafetyGuard) {
            appendChiefAuditLog(session || rawSession || 'global', {
              mode: 'advisor',
              stage: 'safety_guard',
              rule: result.rule || 'bounds_human_only',
              decision: 'blocked',
              operation: String(passed.action || 'bounds'),
              target: String(passed.field || 'bounds'),
              reason: result.error,
              outcome: 'blocked',
              by: byDefault,
            })
          }
          return { ok: false, error: result.error }
        }
        const mergedBoard = session && result.board ? boardForSession(boardFileFor(session)) : result.board
        const roster = session ? await refreshSubagentTree(runtime, session, mergedBoard) : []
        const allowSharedNotes = !session || str(passed.scope, '') === 'shared'
        return {
          ok: true,
          ...summary(scopeBoardNotesForTool(mergedBoard, allowSharedNotes), roster),
          ...(result.note ? { note: result.note, noteAction: passed.action } : {}),
          ...(result.archiveSearch ? { archiveSearch: result.archiveSearch } : {}),
          ...(result.archiveItem ? { archiveItem: result.archiveItem } : {}),
          ...(result.archiveSaved ? { archiveSaved: result.archiveSaved } : {}),
          ...(result.walls ? { guardWalls: result.walls } : {}),
          ...(result.truncated ? { truncated: result.truncated } : {}),
        }
      },
    }
  }

  function memoryTool(runtime) {
    return {
      name: 'chief_memory',
      description:
        'Per-turn conversation rolling memory. memory.ask: answer ONLY from recorded facts (says when none match). memory.add: persist decisions/gates/constraints. memory.remove: delete by id.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['memory.add', 'memory.remove', 'memory.ask'] },
          text: { type: 'string', description: 'memory.add body.' },
          title: { type: 'string', description: 'memory.add title (def 80 chars).' },
          section: { type: 'string', enum: MEMORY_SECTIONS.map(section => section.key) },
          memoryId: { type: 'string', description: 'memory.remove id.' },
          question: { type: 'string', description: 'memory.ask query.' },
          session: { type: 'string', description: 'Target session.' },
          scope: { type: 'string', enum: ['session', 'shared'], description: 'session (def).' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'The answer for memory.ask, or the entry that changed.' },
        render(_args, value) {
          const view = value && typeof value === 'object' ? value : {}
          if (view.ok === false) return [{ type: 'text', text: 'failed: ' + String(view.error) }]
          if (typeof view.reply === 'string') {
            const lines = [view.reply]
            if (Array.isArray(view.terms) && view.terms.length) lines.push('terms: ' + view.terms.join('/'))
            return [{ type: 'text', text: lines.join('\n') }]
          }
          const lines = ['memory entries: ' + (view.memoryCount === undefined ? '?' : view.memoryCount)]
          for (const item of Array.isArray(view.memory) ? view.memory : []) {
            lines.push('[' + item.section + '] ' + item.title)
          }
          return [{ type: 'text', text: lines.join('\n') }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const callerAgent = exec && exec.agent ? exec.agent : null
        const rawSession = typeof passed.session === 'string' && passed.session
          ? passed.session
          : (callerAgent && callerAgent.id ? String(callerAgent.id) : '')
        const session = rawSession ? resolveRootSessionId(rawSession, callerAgent) : ''
        if (!session) {
          return { ok: false, error: 'no session bound — memory is per-conversation now' }
        }
        const safeArgs = { ...passed, session }
        if (safeArgs.scope === 'shared') delete safeArgs.scope
        const result = runAction(safeArgs)
        if (!result.ok) return { ok: false, error: result.error }
        if (passed.action === 'memory.ask') {
          return { ok: true, reply: result.reply, hits: result.hits, terms: result.terms }
        }
        return {
          ok: true,
          memory: summary(result.board).memory,
          memoryCount: summary(result.board).memoryCount,
          ...(result.truncated ? { truncated: result.truncated } : {}),
        }
      },
    }
  }

  function boundariesTool(runtime) {
    return {
      name: 'chief_boundaries',
      description:
        'Report live Harness limits: cwd, sandbox, writable roots, profile, shared chief file, web URL, tool count & process facts.',
      parameters: {
        type: 'object',
        properties: {
          session: { type: 'string', description: 'Target session id (default: caller).' },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'Boundary facts for this deployment.' },
        render(_args, value) {
          const view = value && typeof value === 'object' ? value : {}
          return [{
            type: 'text',
            text: Object.keys(view).map(key => key + ': ' + JSON.stringify(view[key])).join('\n'),
          }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const session = str(passed.session, '') || str(exec && exec.agent && exec.agent.id, '')
        return boundaries(runtime, session)
      },
    }
  }

  function handoffTool(runtime) {
    return {
      name: 'chief_handoff',
      description:
        'Handover packet (objective, state, next actions+intent, bounds, coords, failed tries, pending human) so fresh Session resumes WITHOUT rereading transcript. New Session calls first; pass mark:true once handed over.',
      parameters: {
        type: 'object',
        properties: {
          mark: { type: 'boolean', description: 'Stamp handoff.at/by/session.' },
          session: { type: 'string', description: 'Source session.' },
          target: { type: 'string', description: 'Deliver to "new" or live session id (operator only).' },
          autoInject: { type: 'boolean', description: 'Toggle per-turn digest (def on; false records pref).' },
          guardIdle: { type: 'boolean', description: 'Toggle idle-turn guard (def on).' },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'The packet plus a short structural summary.' },
        render(_args, value) {
          const view = value && typeof value === 'object' ? value : {}
          return [{ type: 'text', text: String(view.text || '') }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const session = typeof passed.session === 'string' && passed.session
          ? passed.session
          : (exec && exec.agent && exec.agent.id ? String(exec.agent.id) : '')

        const auto = asBool(passed.autoInject)
        if (auto !== undefined) {
          // autoInject lives on the shared board — it is a machine-level flag, not
          // per-session content.
          runAction({ action: 'settings.set', autoInject: auto, session, by: 'agent', scope: 'shared' })
        }

        const guard = asBool(passed.guardIdle)
        if (guard !== undefined) {
          runAction({ action: 'settings.set', guardIdle: guard, session, by: 'agent', scope: 'shared' })
        }

        if (typeof passed.target === 'string' && passed.target) {
          const delivered = await transferChief(runtime, { ...passed, by: 'agent' }, session)
          const after = loadBoard(boardFileFor(session))
          const result = {
            ok: delivered.ok,
            mode: delivered.mode,
            text: delivered.text,
            counts: {
              plan: (after.plan || []).length,
              openSteps: (after.plan || []).filter(step => !step.done).length,
              tasks: (after.tasks || []).length,
              openTasks: (after.tasks || []).filter(task => task.status !== 'done').length,
            },
          }
          // undefined is not lossless JSON, so a success carries no error key at all
          if (delivered.ok === false && delivered.error) result.error = String(delivered.error)
          return result
        }

        const selfFile = boardFileFor(session)
        if (asBool(passed.mark) === true) {
          // The tool half writes boards too, so it has to take the same lock as the
          // routes: a mark landing between a route's load and its save would be
          // dropped by whichever rename finished second.
          withBoardLock(selfFile, () => {
            const marked = loadBoard(selfFile)
            marked.handoff = { ...(marked.handoff || {}), at: nowMs(), by: 'agent', session }
            pushLog(marked, '交接单已生成并交出', 'agent', session)
            saveBoard(marked, selfFile)
          })
        }
        // Render the inherited view: a packet handed over before the session ever
        // wrote bounds/objective must still tell the successor what the operator
        // forbade and what the machine is working on.
        const board = scopeBoardNotesForTool(boardForSession(selfFile), false)
        const hInfo = resolveEffectiveHandoff(
          runtime,
          session,
          board,
          fetchTeamTasks(runtime, exec && exec.agent ? exec.agent : null),
        )
        return {
          ok: true,
          text: hInfo.text,
          pinned: hInfo.pinned,
          source: hInfo.source,
          counts: {
            plan: (board.plan || []).length,
            openSteps: (board.plan || []).filter(step => !step.done).length,
            tasks: (board.tasks || []).length,
            openTasks: (board.tasks || []).filter(task => task.status !== 'done').length,
            bounds: board.bounds,
            handoffAt: board.handoff ? board.handoff.at : 0,
          },
        }
      },
    }
  }

  function executeReportTaskInternal(runtime, callerAgent, session, passed) {
    const chief = makeChiefDeps(runtime)
    const actual = callerAgent?.id
    if (actual && actual === session && passed.outcome === 'completed') {
      const hold = loadChiefState().workspaces?.[session]?.advisorHolds?.find(h => h.taskId === passed.taskId)
      if (hold) {
        return { ok: false, code: 'advisor_review_blocked', error: '暂不可结案，使用 chief_router 的 before_done 提交同一 taskId 和 evidence 复核。' + hold.reason }
      }
    }
    const ok = actual && actual === session && chief.decisionScope(actual) &&
      chief.receipts?.settle(actual, passed.taskId, passed.outcome)
    if (ok && passed.taskId) {
      try {
        const attempt = boardForSession(boardFileFor(session))?.tasks?.find(t => t.id === passed.taskId)?.delegationAttempt || 1
        if (passed.outcome === 'completed') {
          chief.waitingCenter?.recordWorkerDelivered?.(session, {
            delegationId: passed.taskId, attempt,
            summary: String(passed.summary || passed.evidence || '委派已提交结案报告').slice(0, 200),
          })
        } else if (passed.outcome === 'cancelled') {
          chief.waitingCenter?.recordDelegationCancelled?.(session, {
            delegationId: passed.taskId, attempt,
            reason: 'cancelled_via_report_task',
          })
        }
      } catch {}
    }
    if (ok && passed.outcome === 'cancelled' && passed.taskId) {
      try {
        const cleanTid = String(passed.taskId).trim()
        mutateChiefState((s) => {
          const w = s.workspaces && s.workspaces[session]
          if (w && Array.isArray(w.advisorHolds) && w.advisorHolds.length > 0) {
            w.advisorHolds = w.advisorHolds.filter(h => h && h.taskId !== cleanTid)
          }
        })
      } catch {}
    }
    return ok ? { ok: true, message: '委派已结案', category: 'report_task' } : { ok: false, error: '无法核对委派' }
  }

  function executeSupportRequestInternal(runtime, callerAgent, session, rawSession, byDefault, passed) {
    if (passed.category === 'decision') {
      const chief = makeChiefDeps(runtime)
      const actual = callerAgent?.id && resolveRootSessionId(callerAgent.id, callerAgent)
      const scopeOk = actual && actual === session && actual === callerAgent.id && chief.decisionScope(actual)
      let reuseHit = null
      if (scopeOk) {
        const cwdNow = chief.getSessionCwd(actual)
        const stNow = loadChiefState()
        const cfgNow = resolveWorkspaceConfig(stNow, actual)
        const customDir = (cfgNow.externalMemory && cfgNow.externalMemory.memorySlot && cfgNow.externalMemory.memorySlot.vaultPath) || ''
        reuseHit = lookupReusableProjectDecision({
          cwd: cwdNow,
          decisionKey: str(passed.decisionKey, ''),
          question: str(passed.question || passed.detail, ''),
          customDir,
        })
      }
      const id = scopeOk && chief.receipts?.ask(
        actual, chief.getSessionCwd(actual), passed, chief.decisionScope)
      if (!id) {
        return { ok: false, error: '未匹配当前派单、工作区或问题版本，请核对任务后再提问。' }
      }
      if (reuseHit && reuseHit.matched) {
        try {
          const stNow = loadChiefState()
          const cfgNow = resolveWorkspaceConfig(stNow, actual)
          mutateChiefState((s) => {
            const w = ensureWorkspace(s, actual)
            pushAuditToWs(w, {
              mode: cfgNow.permissionMode,
              stage: 'cross_window_reuse',
              decision: 'suggested',
              operation: 'decision.advisory_hint',
              target: str(passed.decisionKey, str(passed.taskId, 'decision')),
              reason: reuseHit.citation,
              outcome: 'advisory_hint',
              by: byDefault,
            }, actual)
          })
        } catch {}
        return {
          ok: true,
          category: 'decision',
          title: '工程取舍',
          questionId: id,
          advisoryHint: {
            answer: reuseHit.answer,
            citation: reuseHit.citation,
            sourceId: reuseHit.sourceId,
            origin: reuseHit.origin,
            matchType: reuseHit.matchType,
            confidence: reuseHit.confidence,
          },
          message: `已提交到派单窗口，等待人工确认（历史定论仅作参考，不自动跳过人工拍板）。参考建议（${reuseHit.citation}）：\n${reuseHit.answer}`,
        }
      }
      return { ok: true, category: 'decision', title: '工程取舍', message: '已提交到派单窗口，等待答复。只推进不依赖该决定的工作。', questionId: id }
    }
    const sRes = submitAdvisorSupportRequest(makeChiefDeps(runtime), {
      sessionId: rawSession || session,
      callerAgent,
      category: str(passed.category, 'resource'),
      title: str(passed.title, ''),
      detail: str(passed.detail || passed.question, ''),
      wallId: str(passed.wallId, ''),
      by: byDefault,
    })
    return stripUndefinedDeep(sRes)
  }

  function routerTool(runtime) {
    return {
      name: 'chief_router',
      description:
        'Control-plane Chief+Router channel (coordination, routing, L0-L3 tiered requests, resource/rule support, and silent inquiry replies; never edits files behind your back). '
        + 'route(default): fast sync routing & orchestration guidance (L0 safe, uses chief tier, automatically consults Advisor when needed, returns one synthesized answer); '
        + 'request: submit L0-L3 tiered coordination/elevation/wall-blocker request to Chief; '
        + 'support: request missing resource/auth/unblock_rule/decision from user; '
        + 'report_task: close delegated EXECUTION_REQUEST task; '
        + 'reply_inquiry: answer Chief+Router [INQUIRY #id] without interrupting own work.',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['route', 'request', 'support', 'report_task', 'reply_inquiry'],
          },
          intent: {
            type: 'string',
            enum: ['route', 'dispatch', 'status', 'escalation', 'general', 'before_plan', 'before_done', 'stuck'],
          },
          subject: { type: 'string', description: 'Short headline for request.' },
          question: { type: 'string', description: 'Routing/coordination question or decision question.' },
          text: { type: 'string', description: 'Request body (request) or exact answer (reply_inquiry).' },
          inquiryId: { type: 'string', description: 'Target inquiry id for reply_inquiry.' },
          category: { type: 'string', enum: ['resource', 'auth', 'unblock_rule', 'decision'], description: 'support category.' },
          taskId: { type: 'string', description: 'Delegated task id for review or reporting.' },
          outcome: { type: 'string', enum: ['completed', 'cancelled'], description: 'report_task outcome.' },
          decisionKey: { type: 'string', description: 'Shared design decision key+version.' },
          title: { type: 'string', description: 'support headline.' },
          detail: { type: 'string', description: 'Concrete context or blocker detail.' },
          wallId: { type: 'string', description: 'Wall id (unblock_rule).' },
          evidence: { type: 'string', description: 'Evidence for a blocked task. Use route intent before_done with the same taskId to request re-review.' },
          stuckCount: { type: 'number', description: 'Consecutive stuck turns (>=2 triggers automatic review).' },
          hasRedCard: { type: 'boolean', description: 'Whether a red-card/regression check triggered.' },
          session: { type: 'string', description: 'Target session.' },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'Chief+Router channel result.' },
        render(_args, value) {
          const v = value && typeof value === 'object' ? value : {}
          if (v.error) return [{ type: 'text', text: `⚠️ chief_router error: ${v.error}` }]
          if (v.inquiryAnswered) {
            return [{ type: 'text', text: `⚡ chief_router inquiry_replied [#${v.inquiryAnswered.inquiryId}]: 已原路回传，继续当前工作。` }]
          }
          if (v.chiefRequest) {
            return [{ type: 'text', text: `🧭 chief_router request [${v.chiefRequest.mode || 'handled'} · ${v.chiefRequest.actionTaken || ''}]: ${v.chiefRequest.reply || '已提交助手处理'}` }]
          }
          if (v.queued !== undefined || v.category) {
            const wallPart = v.matchedWallTitle ? ` [规则: ${v.matchedWallTitle}]` : ''
            return [{ type: 'text', text: `🧰 chief_router support (${v.category || 'resource'}${wallPart}): ${v.title || ''}\n${v.message || ''}`.trim() }]
          }
          const escNote = v.advisorReview
            ? '\n[独立复核 ' + (v.blocked ? 'blocked' : v.advisorReview.verdict || v.advisorReview.status) + ']'
            : ''
          return [{
            type: 'text',
            text: `🧭 chief_router [${v.intent || 'route'} · ${v.permissionMode || 'advisor'}${v.modelRef ? ' · ' + v.modelRef : ''}]:\n${v.guidance || ''}${escNote}`.trim(),
          }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const callerAgent = exec && exec.agent ? exec.agent : null
        const rawSession = typeof passed.session === 'string' && passed.session
          ? passed.session
          : (callerAgent && callerAgent.id ? String(callerAgent.id) : '')
        const session = resolveRootSessionId(rawSession, callerAgent) || rawSession
        const identity = resolveAgentIdentity(runtime, rawSession, callerAgent)
        const byDefault = identity && identity.isChild ? identity.self : 'lead'
        const mode = str(passed.mode, 'route')

        if (!session || session === 'global' || !isChiefSessionEnabled(loadChiefState(), session)) {
          return stripUndefinedDeep({
            ok: false,
            channel: 'chief_router',
            error: '当前会话尚未启用助手，已保持 0 字节隔离，无法使用 Chief+Router 通道。',
          })
        }

        if (mode === 'report_task') {
          return stripUndefinedDeep(executeReportTaskInternal(runtime, callerAgent, session, passed))
        }
        if (mode === 'support') {
          return stripUndefinedDeep(executeSupportRequestInternal(runtime, callerAgent, session, rawSession, byDefault, passed))
        }
        if (mode === 'reply_inquiry') {
          const invalidSender = validateInquirySender(callerAgent, rawSession, session, identity, 'chief_router')
          if (invalidSender) return invalidSender
          const replyBody = str(passed.text || passed.detail || passed.question, '').trim()
          if (!replyBody) return stripUndefinedDeep({ ok: false, channel: 'chief_router', error: 'reply_inquiry 需要非空 text 参数' })
          const deliv = await deliverCrossMessage(makeChiefDeps(runtime), {
            fromSession: rawSession || session,
            fromLabel: byDefault,
            target: 'chief_router',
            channel: 'chief_router',
            subject: 'Chief+Router 无感问询答复',
            text: replyBody,
            envelopeKind: 'inquiry_reply',
            inquiryId: str(passed.inquiryId || passed.taskId, ''),
          })
          if (!deliv.ok) return stripUndefinedDeep({ ok: false, channel: 'chief_router', error: deliv.error, ...(deliv.code ? { code: deliv.code } : {}) })
          return stripUndefinedDeep({
            ok: true,
            channel: deliv.channel || 'chief_router',
            inquiryAnswered: deliv.inquiryAnswered || null,
            continueOwnWork: true,
          })
        }
        if (mode === 'request') {
          const reqBody = str(passed.text || passed.detail || passed.question, '').trim()
          if (!reqBody) return stripUndefinedDeep({ ok: false, channel: 'chief_router', error: 'request 需要非空 text 参数' })
          const senderKey = rawSession || session
          const chiefDepsReq = makeChiefDeps(runtime)
          const prevRelay = chiefDepsReq?.hostState?.lastRelayDepthBySession?.get?.(senderKey)
          const prevDepth = prevRelay && (Date.now() - prevRelay.at < 15 * 60_000) ? Number(prevRelay.depth) : -1
          const deliv = await deliverCrossMessage(chiefDepsReq, {
            fromSession: senderKey,
            fromLabel: byDefault,
            target: 'chief',
            subject: str(passed.subject || passed.title, '') || '主对话协同请求',
            text: reqBody,
            mode: 'followup',
            relayDepth: prevDepth >= 0 ? prevDepth + 1 : 0,
          })
          if (!deliv.ok) return stripUndefinedDeep({ ok: false, channel: 'chief_router', error: deliv.error })
          return stripUndefinedDeep({
            ok: true,
            channel: 'chief_router',
            chiefRequest: {
              mode: deliv.mode || deliv.deliveryMode || 'handled',
              actionTaken: deliv.actionTaken || '',
              taskId: deliv.taskId || '',
              reply: deliv.reply || '',
            },
          })
        }

        if (callerAgent?.id && rawSession !== String(callerAgent.id)) return { ok: false, error: '禁止跨会话代发复核' }
        const rRes = await consultChiefRouter(makeChiefDeps(runtime), {
          sessionId: rawSession || session,
          callerAgent,
          intent: str(passed.intent, 'route'),
          question: str(passed.question || passed.detail || passed.text, ''),
          by: byDefault,
          taskId: str(passed.taskId, ''),
          evidence: str(passed.evidence, ''),
          stuckCount: Number(passed.stuckCount) || 0,
          hasRedCard: Boolean(passed.hasRedCard),
          signal: exec && exec.signal ? exec.signal : null,
        })
        return stripUndefinedDeep(rRes)
      },
    }
  }

  function advisorTool(runtime) {
    return {
      name: 'chief_advisor',
      description:
        'Independent read-only Advisor review channel (never edits/blocks or dispatches tasks). '
        + 'consult(default): call at before_edit / stuck(2x) / pivot / before_done / general for second-opinion review; '
        + 'reply_inquiry: answer Advisor [INQUIRY #id] without interrupting own work. '
        + 'request_support/report_task: still supported for compatibility (prefer chief_router for coordination/support).',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['consult', 'reply_inquiry', 'request_support', 'report_task'],
          },
          stage: {
            type: 'string',
            enum: ['before_edit', 'stuck', 'pivot', 'before_done', 'general'],
          },
          question: {
            type: 'string',
            description: 'Focused question/hypothesis.',
          },
          text: {
            type: 'string',
            description: 'reply_inquiry answer text.',
          },
          inquiryId: {
            type: 'string',
            description: 'reply_inquiry: target Advisor [INQUIRY #id].',
          },
          category: {
            type: 'string',
            enum: ['resource', 'auth', 'unblock_rule', 'decision'],
            description: 'request_support.',
          },
          taskId: { type: 'string', description: 'decision/report_task: EXECUTION_REQUEST task id.' },
          evidence: { type: 'string', description: 'New verification evidence for before_done review.' },
          imagePaths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional workspace image paths (png/jpg/webp/gif) to attach directly for visual review.',
          },
          outcome: { type: 'string', enum: ['completed', 'cancelled'], description: 'report_task: close delegation & withdraw questions. Never use for progress.' },
          decisionKey: { type: 'string', description: 'Shared design question only: stable key+version (e.g. compat.api.v1). Never for access/approvals.' },
          title: {
            type: 'string',
            description: 'request_support headline.',
          },
          detail: {
            type: 'string',
            description: 'Concrete blocker/context.',
          },
          wallId: {
            type: 'string',
            description: 'Wall id (unblock_rule).',
          },
          session: {
            type: 'string',
            description: 'Target session.',
          },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'Advisor consult, inquiry reply, or support request result.' },
        render(_args, value) {
          const v = value && typeof value === 'object' ? value : {}
          if (v.error) return [{ type: 'text', text: `⚠️ chief_advisor error: ${v.error}` }]
          if (v.inquiryAnswered) {
            return [{ type: 'text', text: `🩺 advisor inquiry_replied [#${v.inquiryAnswered.inquiryId}]: 已原路回传给 Advisor，继续当前工作。` }]
          }
          if (v.queued !== undefined || v.category) {
            const wallPart = v.matchedWallTitle ? ` [规则: ${v.matchedWallTitle}]` : ''
            return [{ type: 'text', text: `🧰 support_request (${v.category || 'resource'}${wallPart}): ${v.title || ''}\n${v.message || ''}`.trim() }]
          }
          if (v.available === false) {
            return [{ type: 'text', text: `🩺 advisor unavailable [${v.stageLabel || v.stage || 'general'}]: ${v.advice || v.reason || 'unavailable'}` }]
          }
          const reviewNote = v.review?.blocked ? '[复核阻断，修复后须补证复核] ' : ''
          const truncNote = v.truncated ? '\n[提示：顾问回复已达单次输出上限被截断，可针对未完部分继续追问]' : ''
          return [{
            type: 'text',
            text: `🩺 advisor consult ${reviewNote}[${v.stageLabel || v.stage || 'general'}${v.modelRef ? ' · ' + v.modelRef : ''}]:\n${v.advice || ''}${truncNote}`,
          }]
        },
      },
      async execute(args, exec) {
        const passed = args && typeof args === 'object' ? args : {}
        const callerAgent = exec && exec.agent ? exec.agent : null
        const rawSession = typeof passed.session === 'string' && passed.session
          ? passed.session
          : (callerAgent && callerAgent.id ? String(callerAgent.id) : '')
        const session = resolveRootSessionId(rawSession, callerAgent) || rawSession
        const identity = resolveAgentIdentity(runtime, rawSession, callerAgent)
        const byDefault = identity && identity.isChild ? identity.self : 'lead'
        const mode = str(passed.mode, 'consult')
        if (mode === 'reply_inquiry') {
          const invalidSender = validateInquirySender(callerAgent, rawSession, session, identity, 'advisor')
          if (invalidSender) return invalidSender
          const replyBody = str(passed.text || passed.detail || passed.question, '').trim()
          if (!replyBody) return stripUndefinedDeep({ ok: false, channel: 'advisor', error: 'reply_inquiry 需要非空 text 参数' })
          const deliv = await deliverCrossMessage(makeChiefDeps(runtime), {
            fromSession: rawSession || session,
            fromLabel: byDefault,
            target: 'advisor',
            channel: 'advisor',
            subject: 'Advisor 无感核查回传',
            text: replyBody,
            envelopeKind: 'inquiry_reply',
            inquiryId: str(passed.inquiryId || passed.taskId, ''),
          })
          if (!deliv.ok) return stripUndefinedDeep({ ok: false, channel: 'advisor', error: deliv.error, ...(deliv.code ? { code: deliv.code } : {}) })
          return stripUndefinedDeep({
            ok: true,
            channel: 'advisor',
            inquiryAnswered: deliv.inquiryAnswered || null,
            continueOwnWork: true,
          })
        }
        if (mode === 'report_task') {
          return stripUndefinedDeep(executeReportTaskInternal(runtime, callerAgent, session, passed))
        }
        if (mode === 'request_support') {
          return stripUndefinedDeep(executeSupportRequestInternal(runtime, callerAgent, session, rawSession, byDefault, passed))
        }
        if (callerAgent?.id && rawSession !== String(callerAgent.id)) return { ok: false, error: '禁止跨会话代发复核' }
        const cRes = await consultChiefAdvisor(makeChiefDeps(runtime), {
          sessionId: rawSession || session,
          callerAgent,
          stage: str(passed.stage, 'general'),
          taskId: str(passed.taskId, ''),
          evidence: str(passed.evidence, ''),
          imagePaths: Array.isArray(passed.imagePaths) ? passed.imagePaths.filter(x => typeof x === 'string' && x.trim()).slice(0, 8) : [],
          question: str(passed.question || passed.detail, ''),
          by: byDefault,
          signal: exec && exec.signal ? exec.signal : null,
        })
        return stripUndefinedDeep(cRes)
      },
    }
  }

  return {
    BOARD_PARAMETERS,
    boardTool,
    memoryTool,
    boundariesTool,
    handoffTool,
    routerTool,
    advisorTool,
  }
}
