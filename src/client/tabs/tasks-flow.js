/**
 * tabs/tasks-flow.js
 *
 * Unified workflow pipeline & serpentine Bezier beam canvas (`① -> ② -> ③ -> ...`)
 * with inline subagent dispatch & return curves and detail inspector drawer.
 */

import { React, h } from '../react-runtime.js'
import { STATUSES, STATUS_LABEL, GENERIC_OWNERS } from '../constants.js'
import { bi } from '../i18n.js'
import { store, patch, focusObjectiveInPyramid, openSubagentChat, quoteTaskForSteer } from '../store.js'
import { clampTitle, shortAgentName, isInternalProbeName } from '../utils.js'
import { act } from '../api.js'
import { Icon } from '../components/common.js'
import { isTrulyBlockedTask } from '../v3/blocker-bar.js'

const FLOW_CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫']

const FLOW_STATUS_META = {
  done: { label: '已完成', agentLabel: '已完成', hex: 'var(--dnb-sage, #63d1b0)', lightHex: 'var(--dnb-sage, #2b9b7b)', bg: 'var(--dnb-sage-soft, rgba(99, 209, 176, 0.14))' },
  doing: { label: '推进中', agentLabel: '运行中', hex: 'var(--dnb-accent, #9f8eff)', lightHex: 'var(--dnb-accent, #6f5ce8)', bg: 'var(--dnb-accent-soft, rgba(159, 142, 255, 0.16))' },
  blocked: { label: '受阻', agentLabel: '卡住/待确认', hex: 'var(--dnb-coral, #f28b88)', lightHex: 'var(--dnb-coral, #d45d5d)', bg: 'var(--dnb-coral-soft, rgba(242, 139, 136, 0.14))' },
  waiting: { label: '等前序任务', agentLabel: '排队中', hex: 'var(--dnb-amber, #eab308)', lightHex: '#b45309', bg: 'var(--dnb-amber-soft, rgba(245, 158, 11, 0.14))' },
  todo: { label: '待开始', agentLabel: '待命', hex: 'var(--dnb-text-3, #8e8e93)', lightHex: 'var(--dnb-text-3, #64748b)', bg: 'var(--dnb-fill, rgba(142, 142, 147, 0.12))' },
}

export function resolveTaskVisualStatus(task, allTasks = []) {
  if (!task) return 'todo'
  if (task.status === 'blocked' && !isTrulyBlockedTask(task, allTasks)) return 'waiting'
  return task.status || 'todo'
}

function flowAppendPlanStep(board, text, stepApi) {
  const txt = String(text || '').trim()
  if (!txt) return false
  if (stepApi && typeof stepApi.onAppendStep === 'function') {
    stepApi.onAppendStep(txt)
    return true
  }
  const curPlan = board && Array.isArray(board.plan) ? board.plan : []
  const steps = [
    ...curPlan.map(s => ({ id: s.id, text: s.text, done: Boolean(s.done), ...(s.summary ? { summary: s.summary } : {}) })),
    { text: txt, done: false },
  ]
  void act({ action: 'plan.set', steps })
  return true
}

function flowOpenStageMenu(stage, stepApi, e) {
  if (e) {
    if (typeof e.stopPropagation === 'function') e.stopPropagation()
    if (e.type === 'contextmenu' && typeof e.preventDefault === 'function') e.preventDefault()
  }
  if (!stage || stage.source !== 'plan' || !stepApi || typeof stepApi.onOpenStepMenu !== 'function' || typeof stage.planIndex !== 'number' || stage.planIndex < 0) return
  const rect = e && e.currentTarget && typeof e.currentTarget.getBoundingClientRect === 'function'
    ? e.currentTarget.getBoundingClientRect()
    : null
  const isBtnClick = Boolean(rect && e.type !== 'contextmenu')
  const cx = isBtnClick ? rect.right : (e.clientX || (rect ? rect.left : 0))
  const cy = isBtnClick ? rect.bottom + 4 : (e.clientY || (rect ? rect.bottom + 4 : 0))
  stepApi.onOpenStepMenu(stage.planIndex, cx, cy)
}

function flowRenderAddStepRow({ stageCount, draft, setDraft, onAppend }) {
  return h(
    'div',
    { className: 'dnb-flow-add-step' },
    h('input', {
      className: 'dnb-input',
      style: { flex: 1, height: 30, borderRadius: 99, padding: '0 12px', fontSize: 12 },
      placeholder: bi(`添加第 ${stageCount + 1} 步（回车保存）…`, `Add step ${stageCount + 1} (Enter to save)…`),
      value: draft,
      onChange: e => setDraft(e.target.value),
      onKeyDown: e => { if (e.key === 'Enter') onAppend() },
    }),
    h('button', {
      type: 'button',
      className: 'dnb-pill',
      style: { height: 30, padding: '0 12px', fontSize: 11.5 },
      disabled: !String(draft || '').trim(),
      onClick: onAppend,
    }, bi('加一步', 'Add Step')),
  )
}

function flowRenderStepActionsRow({ stage, canBindStepMenu, stepApi, inlineExtra }) {
  return h(
    React.Fragment,
    null,
    canBindStepMenu && typeof stepApi.onConsultStep === 'function'
      ? h('button', {
          type: 'button',
          className: 'dnb-flow-step-text-btn',
          'data-active': stepApi.consultIdx === stage.planIndex ? '1' : '0',
          title: bi('询问主代理或助手', 'Ask Lead or Chief'),
          onClick: () => stepApi.onConsultStep(stage.planIndex),
        }, bi('询问', 'Ask'))
      : null,
    canBindStepMenu && typeof stepApi.onOpenStepMenu === 'function'
      ? h('button', {
          type: 'button',
          className: 'dnb-flow-mini-btn',
          title: bi('更多：添加子代理、标未完成/完成、删除', 'More: Add Subagent, Mark Status, Delete'),
          onClick: e => flowOpenStageMenu(stage, stepApi, e),
        }, '⋯')
      : null,
    inlineExtra || null,
  )
}

function flowRenderStageChildrenBody({
  stage,
  board,
  flowModel,
  activeLeadTasks,
  doneLeadTasks,
  shouldFoldDoneTasks,
  doneFoldExpanded,
  onToggleDoneFold,
  onJumpToStage,
  onExplainTask,
  onOpenEditor,
  onContextMenu,
  renderInspector,
}) {
  return h(
    'div',
    { className: 'dnb-flow-stage-body' },
    stage.agentBranches.length > 0
      ? h(
          'div',
          { className: 'dnb-flow-branches' },
          stage.agentBranches.map(branch =>
            h(FlowAgentBranchCard, {
              key: branch.name,
              branch,
              board,
              stageById: flowModel.stageById,
              onJumpToStage,
              onExplainTask,
              onOpenEditor,
              onContextMenu,
              renderInspector,
            }),
          ),
        )
      : null,
    activeLeadTasks.length > 0
      ? h(
          'div',
          { className: 'dnb-flow-lead-tasks' },
          activeLeadTasks.map(t =>
            h(FlowMiniTaskItem, {
              key: t.id,
              task: t,
              board,
              stageById: flowModel.stageById,
              onExplainTask,
              onOpenEditor,
              onContextMenu,
              renderInspector,
            }),
          ),
        )
      : null,
    doneLeadTasks.length > 0
      ? shouldFoldDoneTasks
        ? h(
            'div',
            { className: 'dnb-flow-done-fold' },
            h(
              'button',
              {
                type: 'button',
                className: 'dnb-flow-done-fold-btn',
                'data-open': doneFoldExpanded ? '1' : '0',
                'data-cui-tip': doneFoldExpanded ? bi('收起本步骤已完成的任务', 'Collapse completed tasks') : bi('展开查看本步骤已完成的任务', 'Expand completed tasks'),
                onClick: onToggleDoneFold,
              },
              h(
                'span',
                { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                h(Icon, { name: 'check', size: 11, style: { color: 'var(--dnb-sage, #63d1b0)' } }),
                bi(`已完成 ${doneLeadTasks.length} 项任务`, `${doneLeadTasks.length} done tasks`),
              ),
              h(
                'span',
                { className: 'dnb-flow-done-fold-hint' },
                doneFoldExpanded ? bi('收起 ▴', 'Hide ▴') : bi('展开 ▾', 'Show ▾'),
              ),
            ),
            doneFoldExpanded
              ? h(
                  'div',
                  { className: 'dnb-flow-lead-tasks', style: { marginTop: 4 } },
                  doneLeadTasks.map(t =>
                    h(FlowMiniTaskItem, {
                      key: t.id,
                      task: t,
                      board,
                      stageById: flowModel.stageById,
                      onExplainTask,
                      onOpenEditor,
                      onContextMenu,
                      renderInspector,
                    }),
                  ),
                )
              : null,
          )
        : h(
            'div',
            { className: 'dnb-flow-lead-tasks' },
            doneLeadTasks.map(t =>
              h(FlowMiniTaskItem, {
                key: t.id,
                task: t,
                board,
                stageById: flowModel.stageById,
                onExplainTask,
                onOpenEditor,
                onContextMenu,
                renderInspector,
              }),
            ),
          )
      : null,
  )
}

function flowStageToggleAction(board, stage, stepApi) {
  if (!stage) return
  const canBindStepMenu = stage.source === 'plan' && stepApi && typeof stage.planIndex === 'number' && stage.planIndex >= 0
  if (canBindStepMenu && typeof stepApi.onToggleStep === 'function') {
    stepApi.onToggleStep(stage.planIndex)
  } else {
    flowToggleStageDone(board, stage)
  }
}

function flowStatusLabel(status) {
  switch (status) {
    case 'done': return bi('已完成', 'Done')
    case 'doing': return bi('推进中', 'Doing')
    case 'blocked': return bi('受阻', 'Blocked')
    case 'waiting': return bi('等前序任务', 'Waiting')
    default: return bi('待开始', 'To Do')
  }
}

function flowAgentStatusLabel(status) {
  switch (status) {
    case 'done': return bi('已完成', 'Returned')
    case 'doing': return bi('运行中', 'Running')
    case 'blocked': return bi('卡住/待确认', 'Blocked')
    case 'waiting': return bi('排队中', 'Queued')
    default: return bi('等待中', 'Waiting')
  }
}

function flowCircledNum(idx) {
  return FLOW_CIRCLED[idx - 1] || String(idx)
}

function flowTopoSortRoots(roots) {
  if (roots.length <= 1) return roots.slice()
  const byId = new Map(roots.map(t => [t.id, t]))
  const inDeg = new Map(roots.map(t => [t.id, 0]))
  const adj = new Map(roots.map(t => [t.id, []]))
  for (const t of roots) {
    for (const depId of (Array.isArray(t.blockedBy) ? t.blockedBy : [])) {
      if (byId.has(depId) && depId !== t.id) {
        inDeg.set(t.id, (inDeg.get(t.id) || 0) + 1)
        adj.get(depId).push(t.id)
      }
    }
  }
  const ready = roots.filter(t => (inDeg.get(t.id) || 0) === 0).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
  const ordered = []
  const placed = new Set()
  while (ready.length) {
    const cur = ready.shift()
    if (!cur || placed.has(cur.id)) continue
    placed.add(cur.id)
    ordered.push(cur)
    for (const nxtId of adj.get(cur.id) || []) {
      const deg = (inDeg.get(nxtId) || 1) - 1
      inDeg.set(nxtId, deg)
      if (deg <= 0) {
        ready.push(byId.get(nxtId))
        ready.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      }
    }
  }
  for (const t of roots) {
    if (!placed.has(t.id)) ordered.push(t)
  }
  return ordered
}

function flowResolveActiveStepId(board, stages) {
  if (!stages.length) return ''
  const cursorStep = String((board && board.cursor && board.cursor.step) || '').trim().toLowerCase()
  if (cursorStep) {
    const exact = stages.find(s => !s.done && s.title.toLowerCase() === cursorStep)
    if (exact) return exact.id
    const prefix = stages.find(s => !s.done && (
      s.title.toLowerCase().startsWith(cursorStep)
      || cursorStep.startsWith(s.title.toLowerCase().slice(0, 24))
    ))
    if (prefix) return prefix.id
  }
  const firstOpen = stages.find(s => !s.done)
  return firstOpen ? firstOpen.id : stages[stages.length - 1].id
}

/**
 * Build the UI workflow pipeline model combining sequential plan stages,
 * multi-tier subagent branches (`hier.kidsMap`), task assignments, and return edges.
 */
export function buildTaskFlowModel(board, allTasksRaw, filteredTasksRaw, hier, opts = {}) {
  const safeBoard = board && typeof board === 'object' ? board : {}
  const allTasks = Array.isArray(allTasksRaw) ? allTasksRaw.filter(Boolean) : []
  const filteredTasks = Array.isArray(filteredTasksRaw) ? filteredTasksRaw.filter(Boolean) : allTasks
  const filteredSet = new Set(filteredTasks.map(t => t.id))
  const rawPlan = Array.isArray(safeBoard.plan) ? safeBoard.plan : []
  const planEntries = rawPlan.map((s, rawIdx) => ({ s, rawIdx })).filter(({ s }) => s && s.text)
  const childrenAgents = (hier && Array.isArray(hier.children))
    ? hier.children.filter(a => a && a.name && !(isInternalProbeName(a.name) && a.status !== 'running' && opts.filterAgent !== a.name))
    : []

  const focusedTaskScopeSet = opts.focusedTaskScopeSet || new Set()
  const focusedAgentSet = opts.focusedAgentSet || new Set()

  let mode = 'empty'
  let stages = []

  if (planEntries.length > 0) {
    mode = 'plan'
    stages = planEntries.map(({ s, rawIdx }, idx) => ({
      id: String(s.id || ('s-' + (idx + 1))),
      index: idx + 1,
      planIndex: rawIdx,
      title: String(s.text || ''),
      done: s.done === true,
      summary: String(s.summary || ''),
      source: 'plan',
      rootTask: null,
      allTasks: [],
      leadTasks: [],
      agentBranches: [],
      status: 'todo',
    }))
  } else if (allTasks.length > 0) {
    mode = 'task-root'
    const ids = new Set(allTasks.map(t => t.id))
    const roots = flowTopoSortRoots(allTasks.filter(t => !t.parentId || !ids.has(t.parentId) || t.parentId === t.id))
    stages = roots.map((t, idx) => ({
      id: 's-' + t.id,
      index: idx + 1,
      planIndex: -1,
      title: String(t.title || ''),
      done: t.status === 'done',
      summary: String(t.evidence || ''),
      source: 'task-root',
      rootTask: t,
      allTasks: [],
      leadTasks: [],
      agentBranches: [],
      status: 'todo',
    }))
  } else if (childrenAgents.length > 0 || String(safeBoard.objective || '').trim()) {
    mode = 'synthetic'
    stages = [{
      id: 'stage-main',
      index: 1,
      planIndex: -1,
      title: String(safeBoard.objective || '').trim() || '当前主线任务',
      done: false,
      summary: '',
      source: 'synthetic',
      rootTask: null,
      allTasks: [],
      leadTasks: [],
      agentBranches: [],
      status: 'todo',
    }]
  }

  if (!stages.length) {
    return {
      mode: 'empty',
      stages: [],
      stageById: new Map(),
      activeStageId: '',
      stats: { totalStages: 0, doneStages: 0, doingStages: 0, blockedStages: 0, totalAgents: 0, runningAgents: 0, doneAgents: 0 },
    }
  }

  const stageById = new Map(stages.map(s => [s.id, s]))
  const taskById = new Map(allTasks.map(t => [t.id, t]))
  const activeStageId = flowResolveActiveStepId(safeBoard, stages)
  const doneRev = [...stages].reverse().find(s => s.done)
  const lastDoneStageId = doneRev ? doneRev.id : activeStageId

  const taskStageCache = new Map()
  const resolveTaskStageId = (task, seen = new Set()) => {
    if (!task) return activeStageId
    if (taskStageCache.has(task.id)) return taskStageCache.get(task.id)
    let hitId = ''
    if (task.planStepId && stageById.has(task.planStepId)) {
      hitId = task.planStepId
    } else if (stageById.has('s-' + task.id)) {
      hitId = 's-' + task.id
    } else {
      const byPrefix = stages.find(s => s.title && task.title && s.title.startsWith(task.title))
      if (byPrefix) hitId = byPrefix.id
    }
    if (!hitId && task.parentId && taskById.has(task.parentId) && !seen.has(task.id)) {
      seen.add(task.id)
      hitId = resolveTaskStageId(taskById.get(task.parentId), seen)
    }
    if (!hitId) {
      hitId = task.status === 'done' ? (lastDoneStageId || activeStageId) : activeStageId
    }
    taskStageCache.set(task.id, hitId)
    return hitId
  }

  for (const t of allTasks) {
    const sid = resolveTaskStageId(t)
    const st = stageById.get(sid) || stages[0]
    st.allTasks.push(t)
  }

  // Match tasks to subagents (same hierarchy logic as Grand Pyramid so branches stay faithful)
  const tasksByAgent = new Map()
  for (const a of childrenAgents) tasksByAgent.set(a.name, [])
  const claimedTaskIds = new Set()

  for (const t of allTasks) {
    const hit = hier && typeof hier.matchAgentRef === 'function'
      ? (hier.matchAgentRef(t.subagent || t.owner || t.session)
        || childrenAgents.find(a => a.taskId === t.id || (Array.isArray(a.tasks) && a.tasks.some(at => at && at.id === t.id))))
      : null
    if (hit && tasksByAgent.has(hit.name)) {
      tasksByAgent.get(hit.name).push(t)
      claimedTaskIds.add(t.id)
    } else {
      const ref = String(t.subagent || '').trim()
      if (ref && !GENERIC_OWNERS.has(ref.toLowerCase())) {
        if (!tasksByAgent.has(ref)) tasksByAgent.set(ref, [])
        tasksByAgent.get(ref).push(t)
        claimedTaskIds.add(t.id)
      }
    }
  }

  const deriveAgentStatus = (agentObj, ownTasks, childNodes) => {
    const rawSt = String((agentObj && agentObj.status) || '').trim().toLowerCase()
    const hasTrueBlocked = ownTasks.some(t => isTrulyBlockedTask(t, allTasks))
      || /error|fail|crash|blocked/.test(rawSt)
      || childNodes.some(c => c.status === 'blocked')
    if (hasTrueBlocked) return 'blocked'
    const isLiveRunning = rawSt === 'running' || rawSt === 'active' || rawSt === 'working'
    const isLiveEnded = rawSt !== '' && !isLiveRunning && rawSt !== 'todo' && rawSt !== 'queued'
    const hasDoing = isLiveRunning
      || (!isLiveEnded && ownTasks.some(t => t.status === 'doing'))
      || childNodes.some(c => c.status === 'doing')
    if (hasDoing) return 'doing'
    const allOwnDone = ownTasks.length > 0 && ownTasks.every(t => t.status === 'done')
    const hasWaiting = ownTasks.some(t => resolveTaskVisualStatus(t, allTasks) === 'waiting')
      || childNodes.some(c => c.status === 'waiting')
    if (hasWaiting && !allOwnDone) return 'waiting'
    const hasOpenOwn = ownTasks.some(t => t.status === 'todo' || t.status === 'doing' || t.status === 'blocked')
    if (allOwnDone || (isLiveEnded && !hasOpenOwn && (childNodes.length === 0 || childNodes.every(c => c.status === 'done')))) {
      return 'done'
    }
    return 'todo'
  }

  let runningAgents = 0
  let doneAgents = 0
  const visitedAgents = new Set()

  const buildBranchNode = (agentObj, fallbackStageId) => {
    if (!agentObj || !agentObj.name || visitedAgents.has(agentObj.name)) return null
    visitedAgents.add(agentObj.name)

    const rawKids = (hier && hier.kidsMap && hier.kidsMap.get(agentObj.name)) || []
    const ownAllTasks = tasksByAgent.get(agentObj.name) || []
    const primaryTask = ownAllTasks.find(t => t.status === 'doing' || isTrulyBlockedTask(t, allTasks))
      || ownAllTasks.find(t => t.status === 'blocked')
      || ownAllTasks.find(t => t.status === 'todo')
      || ownAllTasks[0]
      || null

    let ownStageId = primaryTask ? resolveTaskStageId(primaryTask) : ''
    const preliminaryChildNodes = rawKids
      .filter(k => !opts.filterAgent || k.name === opts.filterAgent)
      .map(k => buildBranchNode(k, ownStageId || fallbackStageId))
      .filter(Boolean)

    if (!ownStageId && preliminaryChildNodes.length) {
      ownStageId = preliminaryChildNodes[0].fromStepId
    }
    const status = deriveAgentStatus(agentObj, ownAllTasks, preliminaryChildNodes)
    if (status === 'doing') runningAgents += 1
    else if (status === 'done') doneAgents += 1

    if (!ownStageId || !stageById.has(ownStageId)) {
      ownStageId = status === 'done'
        ? (lastDoneStageId || fallbackStageId || activeStageId)
        : (fallbackStageId || activeStageId)
    }

    const rawTargetId = primaryTask && primaryTask.targetPlanStepId ? primaryTask.targetPlanStepId : ''
    const returnTargetId = (rawTargetId && stageById.has(rawTargetId)) ? rawTargetId : ownStageId
    const returnStage = stageById.get(returnTargetId) || stageById.get(ownStageId) || stages[0]
    const visibleOwnTasks = ownAllTasks.filter(t => filteredSet.has(t.id))
    const isFocused = focusedAgentSet.has(agentObj.name)
      || ownAllTasks.some(t => focusedTaskScopeSet.has(t.id))
      || preliminaryChildNodes.some(c => c.isFocused)

    return {
      name: agentObj.name,
      id: String(agentObj.id || ''),
      agent: agentObj,
      status,
      ownAllTasks,
      tasks: visibleOwnTasks,
      primaryTask,
      fromStepId: ownStageId,
      returnTargetId: returnStage.id,
      returnTargetIndex: returnStage.index,
      returnTargetTitle: returnStage.title,
      isCrossStep: returnStage.id !== ownStageId,
      isFocused,
      children: preliminaryChildNodes,
    }
  }

  // Mount Tier-1 subagents (or filtered target agent) onto their resolved stage
  const tier1Agents = opts.filterAgent
    ? childrenAgents.filter(a => a.name === opts.filterAgent)
    : ((hier && hier.kidsMap && hier.kidsMap.get('lead')) || childrenAgents.filter(a => !hier || !hier.byName.has(hier.parentKeyOf.get(a.name))))

  for (const ag of tier1Agents) {
    const branch = buildBranchNode(ag, activeStageId)
    if (!branch) continue
    if (opts.statusFilter && opts.statusFilter !== 'all') {
      const hasFiltered = branch.tasks.length > 0 || branch.status === opts.statusFilter || branch.children.length > 0
      if (!hasFiltered) continue
    }
    const st = stageById.get(branch.fromStepId) || stages[0]
    st.agentBranches.push(branch)
  }

  // Also mount any virtual subagent names declared on tasks that aren't live in store.subagents
  for (const [agentName, aTasks] of tasksByAgent.entries()) {
    if (visitedAgents.has(agentName) || !aTasks.length) continue
    if (opts.filterAgent && agentName !== opts.filterAgent) continue
    const syntheticStatus = aTasks.some(t => t.status === 'doing')
      ? 'running'
      : (aTasks.some(t => isTrulyBlockedTask(t, allTasks))
          ? 'blocked'
          : (aTasks.every(t => t.status === 'done') ? 'done' : 'idle'))
    const syntheticAgent = { name: agentName, id: '', status: syntheticStatus }
    const branch = buildBranchNode(syntheticAgent, activeStageId)
    if (!branch) continue
    if (opts.statusFilter && opts.statusFilter !== 'all' && !branch.tasks.length && branch.status !== opts.statusFilter) continue
    const st = stageById.get(branch.fromStepId) || stages[0]
    st.agentBranches.push(branch)
  }

  // Remaining lead / direct tasks under each stage
  for (const st of stages) {
    st.leadTasks = st.allTasks.filter(t => {
      if (!filteredSet.has(t.id) || claimedTaskIds.has(t.id)) return false
      // In task-root mode, if the root task itself IS the stage and has no subagent/children hidden, still list direct tasks that aren't purely redundant unless user needs controls
      return true
    })
  }

  // Derive 4-state status for each stage
  const firstOpen = stages.find(s => !s.done) || null
  const hasAnyDone = stages.some(s => s.done)
  const hasAnyActivity = hasAnyDone
    || Boolean(String((safeBoard.cursor && safeBoard.cursor.step) || '').trim())
    || allTasks.some(t => t.status !== 'todo')
    || childrenAgents.length > 0

  let doneStages = 0
  let doingStages = 0
  let blockedStages = 0
  let waitingStages = 0
  for (const st of stages) {
    const hasBlockedMember = st.allTasks.some(t => isTrulyBlockedTask(t, allTasks))
      || st.agentBranches.some(b => b.status === 'blocked')
    const hasWaitingMember = !hasBlockedMember && (
      st.allTasks.some(t => resolveTaskVisualStatus(t, allTasks) === 'waiting')
      || st.agentBranches.some(b => b.status === 'waiting')
    )
    if (st.done) {
      st.status = 'done'
      st.hasBlockedConflict = hasBlockedMember
      doneStages += 1
      if (hasBlockedMember) blockedStages += 1
    } else if (hasBlockedMember) {
      st.status = 'blocked'
      st.hasBlockedConflict = false
      blockedStages += 1
    } else if (
      st.allTasks.some(t => t.status === 'doing')
      || st.agentBranches.some(b => b.status === 'doing')
      || (firstOpen && firstOpen.id === st.id && hasAnyActivity)
    ) {
      st.status = 'doing'
      st.hasBlockedConflict = false
      doingStages += 1
    } else if (hasWaitingMember) {
      st.status = 'waiting'
      st.hasBlockedConflict = false
      waitingStages += 1
    } else {
      st.status = 'todo'
      st.hasBlockedConflict = false
    }
  }

  return {
    mode,
    stages,
    stageById,
    activeStageId,
    stats: {
      totalStages: stages.length,
      doneStages,
      doingStages,
      blockedStages,
      waitingStages,
      totalAgents: visitedAgents.size,
      runningAgents,
      doneAgents,
    },
  }
}

function flowToggleStageDone(board, stage) {
  if (!stage) return
  if (stage.source === 'plan' && board && Array.isArray(board.plan)) {
    const steps = board.plan.map(s => ({
      id: s.id,
      text: s.text,
      done: s.id === stage.id ? !s.done : Boolean(s.done),
      ...(s.summary ? { summary: s.summary } : {}),
    }))
    void act({ action: 'plan.set', steps })
  } else if (stage.source === 'task-root' && stage.rootTask) {
    void act({ action: 'task.update', id: stage.rootTask.id, status: stage.done ? 'todo' : 'done' })
  }
}

function FlowMiniTaskItem({ task, board, stageById, onExplainTask, onOpenEditor, onContextMenu, renderInspector }) {
  const isSelected = store.selectedTaskId === task.id
  const isFocused = store.focusTaskId === task.id
  const visualStatus = resolveTaskVisualStatus(task, (board && board.tasks) || [])
  const isDone = visualStatus === 'done'
  const isDoing = visualStatus === 'doing'
  const quickToggleStatus = task.status === 'done' ? 'todo' : 'done'
  const meta = FLOW_STATUS_META[visualStatus] || FLOW_STATUS_META.todo
  const targetStage = task.targetPlanStepId && task.targetPlanStepId !== task.planStepId && stageById
    ? stageById.get(task.targetPlanStepId)
    : null

  return h(
    'div',
    { className: 'dnb-flow-task-wrap', 'data-flow-spotlight': isFocused ? '1' : undefined },
    h(
      'div',
      {
        className: 'dnb-flow-task-row',
        'data-status': visualStatus,
        'data-selected': isSelected ? '1' : '0',
        onClick: () => patch({ selectedTaskId: isSelected ? '' : task.id }),
        onContextMenu: e => {
          if (onContextMenu) {
            e.preventDefault()
            e.stopPropagation()
            onContextMenu(e, task)
          }
        },
      },
      h(
        'button',
        {
          type: 'button',
          className: 'dnb-ring',
          style: isDone
            ? { background: '#22c55e', borderColor: '#22c55e', color: '#fff', flexShrink: 0 }
            : { borderColor: meta.hex, flexShrink: 0 },
          'aria-label': isDone ? bi('标为待推进', 'Mark To Do') : bi('标为已完成', 'Mark Done'),
          'data-cui-tip': isDone ? bi('点击改回「待推进」（如需设进行中/受阻请展开下方详情）', 'Mark as To Do (open details for Doing/Blocked)') : bi('点一下直接标为已完成（可在详情或右键切进行中/受阻）', 'Click to mark Done'),
          onClick: e => {
            e.stopPropagation()
            void act({ action: 'task.update', id: task.id, status: quickToggleStatus })
          },
        },
        isDone
          ? h(Icon, { name: 'check', size: 10 })
          : isDoing
            ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '9px', color: '#3b82f6' } })
            : null,
      ),
      h(
        'div',
        { style: { flex: 1, minWidth: 0 } },
        h(
          'div',
          { className: 'dnb-flow-task-title', 'data-done': isDone ? '1' : '0' },
          cleanFlowTitle(task.title),
          targetStage
            ? h('span', { className: 'dnb-flow-xstep-pill' }, '→ 步骤 ' + flowCircledNum(targetStage.index))
            : null,
        ),
        task.evidence && isDone
          ? h('div', { className: 'dnb-flow-task-ev' }, '✓ ' + clampTitle(task.evidence, 42))
          : task.intent
            ? h('div', { className: 'dnb-flow-task-sub' }, clampTitle(task.intent, 42))
            : null,
      ),
      h(
        'div',
        { className: 'dnb-flow-task-actions', onClick: e => e.stopPropagation() },
        h('button', {
          type: 'button',
          className: 'dnb-flow-mini-btn',
          'data-cui-quote-task': task.id,
          'aria-label': bi('引用任务到输入框', 'Quote task'),
          'data-cui-tip': bi('引用此任务到输入框补充/调整要求', 'Quote task into composer to adjust'),
          onClick: () => quoteTaskForSteer(task),
        }, h(Icon, { name: 'reply', size: 10.5 })),
        onExplainTask
          ? h('button', {
              type: 'button',
              className: 'dnb-flow-mini-btn',
              'aria-label': bi('解释这条任务', 'Explain task'),
              'data-cui-tip': bi('让助手用大白话解释这条任务在做什么', 'Ask Chief to explain this task plainly'),
              onClick: () => onExplainTask(task),
            }, h(Icon, { name: 'sparkles', size: 11 }))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-flow-mini-btn',
          'aria-label': isDoing ? bi('唤醒子代理', 'Wake subagent') : bi('派发子代理', 'Dispatch subagent'),
          'data-cui-tip': isDoing
            ? bi(`唤醒 @${shortAgentName(task.subagent || task.owner || 'worker', true)} 继续推进`, `Wake subagent`)
            : bi(`派发子代理 @${shortAgentName(task.subagent || task.owner || ('小助手-' + String(task.id).slice(-4)), true)} 去执行`, `Dispatch a subagent for this task`),
          onClick: () => void act({
            action: 'task.dispatch',
            id: task.id,
            agent: task.subagent || task.owner || ('worker-' + String(task.id).slice(-4)),
          }),
        }, h(Icon, { name: 'play', size: 10 })),
        h('button', {
          type: 'button',
          className: 'dnb-flow-mini-btn',
          'data-active': isFocused ? '1' : '0',
          'aria-label': isFocused ? bi('取消高亮', 'Clear highlight') : bi('高亮定位', 'Spotlight'),
          'data-cui-tip': isFocused ? bi('取消图内高亮定位', 'Clear spotlight highlight') : bi('在关系图中高亮这条任务及其负责代理', 'Spotlight this task & its worker in the map'),
          onClick: () => focusObjectiveInPyramid(isFocused ? '' : task.id),
        }, h(Icon, { name: 'target', size: 10.5 })),
        onOpenEditor
          ? h('button', {
              type: 'button',
              className: 'dnb-flow-mini-btn',
              'aria-label': bi('修改任务', 'Edit task'),
              'data-cui-tip': bi('编辑标题、目标或验收标准', 'Edit task details'),
              onClick: () => onOpenEditor(task),
            }, h(Icon, { name: 'edit', size: 10.5 }))
          : null,
      ),
    ),
    isSelected && renderInspector ? renderInspector(task) : null,
  )
}

function FlowAgentBranchCard({
  branch,
  board,
  stageById,
  depth = 0,
  onJumpToStage,
  onExplainTask,
  onOpenEditor,
  onContextMenu,
  renderInspector,
}) {
  const meta = FLOW_STATUS_META[branch.status] || FLOW_STATUS_META.todo
  const targetCircle = flowCircledNum(branch.returnTargetIndex)
  const returnText = branch.status === 'done'
    ? (branch.isCrossStep ? bi(`↩ 已完成 · 结果交给步骤 ${targetCircle}`, `↩ Done · Hands off to Step ${targetCircle}`) : bi(`↩ 已完成 · 回到步骤 ${targetCircle}`, `↩ Done · Back to Step ${targetCircle}`))
    : branch.status === 'blocked'
      ? bi(`⚠ 卡住了 · 解决后回到步骤 ${targetCircle}`, `⚠ Blocked · Back to Step ${targetCircle}`)
      : branch.status === 'doing'
        ? bi(`⇢ 进行中 · 做完回到步骤 ${targetCircle}`, `⇢ Running · Back to Step ${targetCircle}`)
        : branch.status === 'waiting'
          ? bi(`⏳ 待前置 · 就绪后回到步骤 ${targetCircle}`, `⏳ Waiting deps · Back to Step ${targetCircle}`)
          : bi(`⇢ 待开始 · 做完回到步骤 ${targetCircle}`, `⇢ Waiting · Back to Step ${targetCircle}`)

  return h(
    'div',
    {
      className: 'dnb-flow-branch-node',
      'data-status': branch.status,
      'data-focused': branch.isFocused ? '1' : '0',
      'data-flow-spotlight': branch.isFocused ? '1' : undefined,
      style: depth > 0 ? { marginLeft: 12 } : undefined,
    },
    h(
      'div',
      { className: 'dnb-flow-agent-card', 'data-status': branch.status, 'data-focused': branch.isFocused ? '1' : '0' },
      h(
        'div',
        { className: 'dnb-flow-agent-head' },
        h(
          'div',
          { className: 'dnb-flow-agent-id' },
          h(Icon, { name: 'agentSub', size: 13 }),
          h('span', { className: 'dnb-flow-agent-name' }, '@' + shortAgentName(branch.name, depth > 0)),
          h(
            'span',
            { className: 'dnb-flow-status-pill', 'data-status': branch.status },
            branch.status === 'doing'
              ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: 'currentColor' } })
              : h('span', { className: 'dnb-flow-dot', style: { background: meta.hex } }),
            flowAgentStatusLabel(branch.status),
          ),
        ),
        h(
          'div',
          { className: 'dnb-flow-agent-tools' },
          branch.agent && branch.agent.id
            ? h('button', {
                type: 'button',
                className: 'dnb-flow-mini-btn',
                title: bi('打开子代理聊天窗口', 'Open subagent chat'),
                onClick: () => openSubagentChat(branch.agent),
              }, h(Icon, { name: 'chat', size: 11 }))
            : null,
          branch.primaryTask
            ? h('button', {
                type: 'button',
                className: 'dnb-flow-mini-btn',
                title: bi('查看或修改对应任务', 'View or edit linked task'),
                onClick: () => patch({ selectedTaskId: store.selectedTaskId === branch.primaryTask.id ? '' : branch.primaryTask.id }),
              }, h(Icon, { name: 'sliders', size: 11 }))
            : null,
        ),
      ),

      branch.tasks.length > 0
        ? h(
            'div',
            { className: 'dnb-flow-agent-tasks' },
            branch.tasks.map(t =>
              h(FlowMiniTaskItem, {
                key: t.id,
                task: t,
                board,
                stageById,
                onExplainTask,
                onOpenEditor,
                onContextMenu,
                renderInspector,
              }),
            ),
          )
        : null,

      // Explicit return pointer back to target plan stage
      h(
        'button',
        {
          type: 'button',
          className: 'dnb-flow-return-badge',
          'data-status': branch.status,
          title: bi(`跳到步骤 ${targetCircle} ${branch.returnTargetTitle}`, `Jump to Step ${targetCircle}: ${branch.returnTargetTitle}`),
          onClick: () => onJumpToStage && onJumpToStage(branch.returnTargetId),
        },
        h('span', null, returnText),
        branch.isCrossStep
          ? h('span', { className: 'dnb-flow-return-sub' }, clampTitle(branch.returnTargetTitle, 14))
          : null,
      ),
    ),

    branch.children && branch.children.length > 0
      ? h(
          'div',
          { className: 'dnb-flow-sub-indent' },
          branch.children.map(kid =>
            h(FlowAgentBranchCard, {
              key: kid.name,
              branch: kid,
              board,
              stageById,
              depth: depth + 1,
              onJumpToStage,
              onExplainTask,
              onOpenEditor,
              onContextMenu,
              renderInspector,
            }),
          ),
        )
      : null,
  )
}

function beamFlattenBranches(list, depth = 0, out = []) {
  for (const b of (Array.isArray(list) ? list : [])) {
    if (!b) continue
    out.push({ branch: b, depth })
    if (Array.isArray(b.children) && b.children.length) {
      beamFlattenBranches(b.children, depth + 1, out)
    }
  }
  return out
}

function cleanFlowTitle(raw) {
  return String(raw || '')
    .replace(/^(?:\s*\[\s*[xX✓✔]?\s*\]\s*)+/, '')
    .trim() || String(raw || '').trim()
}

function splitSvgLines(text, maxChars = 15.5, maxLines = 2) {
  const clean = cleanFlowTitle(text)
  if (!clean) return ['']
  const lines = []
  let cur = ''
  let curW = 0
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]
    const w = ch.charCodeAt(0) > 127 ? 1 : 0.56
    if (curW + w > maxChars && cur) {
      if (lines.length + 1 >= maxLines) {
        cur = cur.slice(0, Math.max(1, cur.length - 1)) + '…'
        lines.push(cur)
        return lines
      }
      lines.push(cur)
      cur = ch
      curW = w
    } else {
      cur += ch
      curW += w
    }
  }
  if (cur) lines.push(cur)
  return lines.slice(0, maxLines)
}

/**
 * Deterministic SVG dot-matrix workflow layout (`isLR=false`: vertical spine left
 * Unified Workflow SVG Layout Calculator (`isLR=false`: vertical spine left
 * with sprouted subagents right; `isLR=true`: responsive serpentine horizontal
 * spine with subagents neatly nested below each step and outer-corridor U-turns).
 */
export function computeFlowCanvasLayout(flowModel, isLR = false, options = {}) {
  const stages = (flowModel && Array.isArray(flowModel.stages)) ? flowModel.stages : []
  const STAGE_W = 246
  const STAGE_H = 74
  const AGENT_W = 204
  const AGENT_H = 60
  const PAD = 20
  const COL_GAP = 68
  const ROW_GAP = 26
  const AGENT_GAP = 12
  const NEST_OFFSET_X = 22

  const stageBoxes = []
  const stageBoxById = new Map()
  const agentBoxes = []
  const spineEdges = []
  const dispatchEdges = []
  const returnEdges = []
  let maxTurnX = 0
  let cols = stages.length
  let totalRows = stages.length ? 1 : 0

  if (!stages.length) {
    return { stages, stageBoxes, agentBoxes, spineEdges, dispatchEdges, returnEdges, svgW: 320, svgH: 150, cols: 0, rows: 0 }
  }

  if (!isLR) {
    cols = 1
    totalRows = stages.length
    // Top-Down Backbone: clean vertical stages left + subagent lanes right
    let curY = PAD
    for (const stage of stages) {
      const flat = beamFlattenBranches(stage.agentBranches)
      const branchBlockH = flat.length > 0 ? flat.length * AGENT_H + (flat.length - 1) * AGENT_GAP : 0
      const bandH = Math.max(STAGE_H, branchBlockH)
      const stageY = curY + Math.max(0, Math.round((bandH - STAGE_H) / 2))
      const sb = { stage, x: PAD, y: stageY, w: STAGE_W, h: STAGE_H }
      stageBoxes.push(sb)
      stageBoxById.set(stage.id, sb)

      flat.forEach((entry, bIdx) => {
        const ax = PAD + STAGE_W + COL_GAP + entry.depth * NEST_OFFSET_X
        const ay = curY + bIdx * (AGENT_H + AGENT_GAP)
        agentBoxes.push({
          ...entry.branch,
          depth: entry.depth,
          stageId: stage.id,
          x: ax,
          y: ay,
          w: AGENT_W,
          h: AGENT_H,
        })
      })
      curY += bandH + ROW_GAP
    }

    for (const ab of agentBoxes) {
      const srcStage = stageBoxById.get(ab.stageId)
      const dstStage = stageBoxById.get(ab.returnTargetId) || srcStage
      const stKey = ['done', 'doing', 'blocked', 'waiting'].includes(ab.status) ? ab.status : 'todo'
      const active = stKey === 'doing'
      if (srcStage) {
        const sx = srcStage.x + srcStage.w
        const sy = srcStage.y + 22
        const ax = ab.x - 2
        const ay = ab.y + 19
        const mx = Math.round((sx + ax) / 2)
        dispatchEdges.push({
          key: `disp-${ab.stageId}-${ab.name}`,
          status: stKey,
          active,
          d: `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ay}, ${ax} ${ay}`,
        })
      }
      if (dstStage) {
        const ax = ab.x
        const ay = ab.y + AGENT_H - 16
        const tx = dstStage.x + dstStage.w + 3
        const ty = dstStage.y + dstStage.h - 18
        const isCross = Boolean(ab.isCrossStep && dstStage.stage.id !== ab.stageId)
        const ctrl = isCross ? Math.max(36, Math.round((ax - tx) * 0.62)) : Math.max(24, Math.round((ax - tx) * 0.48))
        returnEdges.push({
          key: `ret-${ab.stageId}-${ab.name}`,
          status: stKey,
          active,
          crossStep: isCross,
          d: `M ${ax} ${ay} C ${ax - ctrl} ${ay + 10}, ${tx + ctrl} ${ty + 8}, ${tx} ${ty}`,
        })
      }
    }

    for (let i = 0; i < stageBoxes.length - 1; i += 1) {
      const sb = stageBoxes[i]
      const nxt = stageBoxes[i + 1]
      const st1 = sb.stage.status
      const st2 = nxt.stage.status
      const edgeStatus = (st1 === 'blocked' || st2 === 'blocked')
        ? 'blocked'
        : (st1 === 'done' ? 'done' : ((st1 === 'doing' || st2 === 'doing') ? 'doing' : ((st1 === 'waiting' || st2 === 'waiting') ? 'waiting' : 'todo')))
      spineEdges.push({
        key: `spine-${sb.stage.id}->${nxt.stage.id}`,
        edgeStatus,
        active: st1 === 'doing' || st2 === 'doing',
        d: `M ${sb.x + sb.w / 2} ${sb.y + sb.h} L ${nxt.x + nxt.w / 2} ${nxt.y - 4}`,
      })
    }
  } else {
    // Left-Right Serpentine Backbone: responsive multi-row snake with outer U-turns
    const LR_PAD = 18
    const H_GAP = 38
    const AGENT_TOP_GAP = 52
    const TURN_LANE = 38
    const ROW_GAP_PLAIN = 34
    const ROW_GAP_AGENTS = 44
    const CORNER_R = 12

    const stageMeta = stages.map(stage => {
      const flat = beamFlattenBranches(stage.agentBranches)
      const maxDepth = flat.reduce((m, e) => Math.max(m, e.depth), 0)
      const bandW = Math.max(STAGE_W, AGENT_W + maxDepth * NEST_OFFSET_X)
      return { stage, flat, bandW }
    })

    const maxRowWidth = Number(options && options.maxRowWidth) || 0
    if (maxRowWidth <= 0 || stages.length <= 1) {
      cols = Math.max(1, stages.length)
    } else {
      let pickedCols = 1
      for (let c = stages.length; c >= 2; c -= 1) {
        const estRows = Math.ceil(stages.length / c)
        const needW = LR_PAD * 2
          + c * STAGE_W
          + (c - 1) * H_GAP
          + (estRows > 1 ? TURN_LANE : 0)
          + (estRows > 2 ? TURN_LANE : 0)
        if (needW <= maxRowWidth) {
          pickedCols = c
          break
        }
      }
      if (pickedCols === 1 && maxRowWidth >= 520 && stages.length >= 2) {
        pickedCols = 2
      }
      cols = pickedCols
    }

    totalRows = Math.ceil(stages.length / cols)
    const leftTurnLane = totalRows > 2 ? TURN_LANE : 0
    const colWidths = Array.from({ length: cols }, () => STAGE_W)

    stageMeta.forEach((meta, idx) => {
      const row = Math.floor(idx / cols)
      const posInRow = idx % cols
      const col = (row % 2 === 0) ? posInRow : (cols - 1 - posInRow)
      meta.row = row
      meta.col = col
      meta.dir = row % 2 === 0 ? 1 : -1
      colWidths[col] = Math.max(colWidths[col], meta.bandW)
    })

    const colX = []
    let cx = LR_PAD + leftTurnLane
    for (let c = 0; c < cols; c += 1) {
      colX.push(cx)
      cx += colWidths[c] + H_GAP
    }

    let curY = LR_PAD
    for (let r = 0; r < totalRows; r += 1) {
      const rowMetas = stageMeta.filter(m => m.row === r)
      const maxBranches = rowMetas.reduce((m, item) => Math.max(m, item.flat.length), 0)
      const rowStageH = maxBranches > 0
        ? STAGE_H + AGENT_TOP_GAP + maxBranches * AGENT_H + (maxBranches - 1) * AGENT_GAP
        : STAGE_H

      for (const meta of rowMetas) {
        const sx = colX[meta.col] + Math.round((colWidths[meta.col] - STAGE_W) / 2)
        const sb = {
          stage: meta.stage,
          x: sx,
          y: curY,
          w: STAGE_W,
          h: STAGE_H,
          row: meta.row,
          col: meta.col,
          dir: meta.dir,
        }
        stageBoxes.push(sb)
        stageBoxById.set(meta.stage.id, sb)

        meta.flat.forEach((entry, bIdx) => {
          const ax = colX[meta.col] + entry.depth * NEST_OFFSET_X
          const ay = curY + STAGE_H + AGENT_TOP_GAP + bIdx * (AGENT_H + AGENT_GAP)
          agentBoxes.push({
            ...entry.branch,
            depth: entry.depth,
            stageId: meta.stage.id,
            row: meta.row,
            x: ax,
            y: ay,
            w: AGENT_W,
            h: AGENT_H,
          })
        })
      }

      curY += rowStageH + (maxBranches > 0 ? ROW_GAP_AGENTS : ROW_GAP_PLAIN)
    }

    for (const ab of agentBoxes) {
      const srcStage = stageBoxById.get(ab.stageId)
      const dstStage = stageBoxById.get(ab.returnTargetId) || srcStage
      const stKey = ['done', 'doing', 'blocked', 'waiting'].includes(ab.status) ? ab.status : 'todo'
      const active = stKey === 'doing'
      if (srcStage) {
        const sx = srcStage.x + Math.round(srcStage.w * 0.34)
        const sy = srcStage.y + srcStage.h
        const ax = ab.x + Math.round(ab.w * 0.25)
        const ay = ab.y - 2
        const my = Math.round((sy + ay) / 2)
        dispatchEdges.push({
          key: `disp-${ab.stageId}-${ab.name}`,
          status: stKey,
          active,
          d: `M ${sx} ${sy} C ${sx} ${my}, ${ax} ${my}, ${ax} ${ay}`,
        })
      }
      if (dstStage) {
        const isCross = Boolean(ab.isCrossStep && dstStage.stage.id !== ab.stageId)
        let dPath = ''
        if (srcStage && dstStage.row > srcStage.row) {
          const ax = ab.x + Math.round(ab.w * 0.5)
          const ay = ab.y + ab.h
          const tx = dstStage.x + Math.round(dstStage.w * 0.5)
          const ty = dstStage.y - 4
          const my = Math.round((ay + ty) / 2)
          dPath = `M ${ax} ${ay} C ${ax} ${my}, ${tx} ${my}, ${tx} ${ty}`
        } else {
          const ax = ab.x + Math.round(ab.w * 0.78)
          const ay = ab.y
          const tx = dstStage.x + Math.round(dstStage.w * 0.72)
          const ty = dstStage.y + dstStage.h + 3
          const my = Math.round((ay + ty) / 2)
          const offsetX = (!srcStage || dstStage.row !== srcStage.row || dstStage.stage.id === srcStage.stage.id || tx >= ax) ? 14 : 0
          dPath = `M ${ax} ${ay} C ${ax + offsetX} ${my}, ${tx + offsetX} ${my}, ${tx} ${ty}`
        }
        returnEdges.push({
          key: `ret-${ab.stageId}-${ab.name}`,
          status: stKey,
          active,
          crossStep: isCross,
          d: dPath,
        })
      }
    }

    for (let i = 0; i < stageBoxes.length - 1; i += 1) {
      const sb = stageBoxes[i]
      const nxt = stageBoxes[i + 1]
      const st1 = sb.stage.status
      const st2 = nxt.stage.status
      const edgeStatus = (st1 === 'blocked' || st2 === 'blocked')
        ? 'blocked'
        : (st1 === 'done' ? 'done' : ((st1 === 'doing' || st2 === 'doing') ? 'doing' : ((st1 === 'waiting' || st2 === 'waiting') ? 'waiting' : 'todo')))
      let d = ''
      let turnXVal = 0
      let y1Val = 0
      let y2Val = 0
      const isTurn = sb.row !== nxt.row
      if (!isTurn) {
        d = sb.dir === 1
          ? `M ${sb.x + sb.w} ${sb.y + Math.round(sb.h / 2)} L ${nxt.x - 4} ${nxt.y + Math.round(nxt.h / 2)}`
          : `M ${sb.x} ${sb.y + Math.round(sb.h / 2)} L ${nxt.x + nxt.w + 4} ${nxt.y + Math.round(nxt.h / 2)}`
      } else if (sb.dir === 1) {
        const edgeAgentsRight = agentBoxes
          .filter(a => a.stageId === sb.stage.id || a.stageId === nxt.stage.id)
          .map(a => a.x + a.w)
        const rowColMaxRight = Math.max(sb.x + sb.w, nxt.x + nxt.w, ...edgeAgentsRight)
        const turnX = rowColMaxRight + 26
        maxTurnX = Math.max(maxTurnX, turnX + 18)
        const x1 = sb.x + sb.w
        const y1 = sb.y + Math.round(sb.h / 2)
        const x2 = nxt.x + nxt.w + 4
        const y2 = nxt.y + Math.round(nxt.h / 2)
        turnXVal = turnX
        y1Val = y1
        y2Val = y2
        d = `M ${x1} ${y1} L ${turnX - CORNER_R} ${y1} Q ${turnX} ${y1}, ${turnX} ${y1 + CORNER_R} L ${turnX} ${y2 - CORNER_R} Q ${turnX} ${y2}, ${turnX - CORNER_R} ${y2} L ${x2} ${y2}`
      } else {
        const edgeAgentsLeft = agentBoxes
          .filter(a => a.stageId === sb.stage.id || a.stageId === nxt.stage.id)
          .map(a => a.x)
        const minLeft = Math.min(sb.x, nxt.x, ...edgeAgentsLeft)
        const turnX = Math.max(18, minLeft - 26)
        const x1 = sb.x
        const y1 = sb.y + Math.round(sb.h / 2)
        const x2 = nxt.x - 4
        const y2 = nxt.y + Math.round(nxt.h / 2)
        turnXVal = turnX
        y1Val = y1
        y2Val = y2
        d = `M ${x1} ${y1} L ${turnX + CORNER_R} ${y1} Q ${turnX} ${y1}, ${turnX} ${y1 + CORNER_R} L ${turnX} ${y2 - CORNER_R} Q ${turnX} ${y2}, ${turnX + CORNER_R} ${y2} L ${x2} ${y2}`
      }
      spineEdges.push({
        key: `spine-${sb.stage.id}->${nxt.stage.id}`,
        edgeStatus,
        active: st1 === 'doing' || st2 === 'doing',
        isTurn,
        turnDir: sb.dir,
        fromIndex: sb.stage.index,
        toIndex: nxt.stage.index,
        turnMidX: isTurn ? turnXVal : 0,
        turnMidY: isTurn ? Math.round((y1Val + y2Val) / 2) : 0,
        d,
      })
    }
  }

  const finalPad = isLR ? 18 : PAD
  const maxX = Math.max(...stageBoxes.map(b => b.x + b.w), ...agentBoxes.map(b => b.x + b.w), maxTurnX, 260)
  const maxY = Math.max(...stageBoxes.map(b => b.y + b.h), ...agentBoxes.map(b => b.y + b.h), 120)
  const svgW = maxX + finalPad
  const svgH = maxY + finalPad
  return { stages, stageBoxes, agentBoxes, spineEdges, dispatchEdges, returnEdges, svgW, svgH, cols, rows: totalRows }
}

/**
 * Unified Task Flow Board: Dot-matrix interactive SVG workflow canvas
 * (vertical backbone + subagent branches + Bezier dispatch/return arcs + zoom/pan)
 * paired with bottom inline step inspector & consultation drawer.
 */
export function TaskBeamFlowView({
  flowModel,
  board,
  onExplainTask,
  onOpenEditor,
  onContextMenu,
  selectedTask,
  renderInspector,
  onTriggerAiPlan,
  statusFilter = 'all',
  stepApi = null,
  externalSelectStage = null,
}) {
  const stages = (flowModel && Array.isArray(flowModel.stages)) ? flowModel.stages : []
  const canvasRef = React.useRef(null)
  const panRef = React.useRef(null)
  const [isLR, setIsLR] = React.useState(false)
  const [canvasWidth, setCanvasWidth] = React.useState(0)
  const [zoom, setZoom] = React.useState(1)
  const [hoveredKey, setHoveredKey] = React.useState('')
  const [selectedStageId, setSelectedStageId] = React.useState('')
  const [drawerOpen, setDrawerOpen] = React.useState(true)
  const [openDoneStages, setOpenDoneStages] = React.useState({})
  const [newStepDraft, setNewStepDraft] = React.useState('')

  const rankLeadTask = t => {
    const vst = resolveTaskVisualStatus(t, (board && board.tasks) || [])
    return vst === 'blocked' ? 0 : vst === 'doing' ? 1 : vst === 'waiting' ? 2 : 3
  }
  const stageSig = stages.map(s => {
    const flat = beamFlattenBranches(s.agentBranches)
    const agSig = flat.map(e => `${e.branch.name}:${e.branch.status}:${e.branch.returnTargetId || ''}`).join(',')
    return `${s.id}:${s.status}:${s.title.length}:${agSig}`
  }).join('|')

  React.useEffect(() => {
    const el = canvasRef.current
    if (!el || typeof window === 'undefined') return undefined
    const measure = () => {
      const w = el.clientWidth || 0
      if (w > 0) setCanvasWidth(prev => (Math.abs(prev - w) >= 4 ? w : prev))
    }
    measure()
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(measure)
      ro.observe(el)
      return () => ro.disconnect()
    }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    return undefined
  }, [isLR, stages.length])

  React.useEffect(() => {
    if (externalSelectStage && externalSelectStage.id && stages.some(s => s.id === externalSelectStage.id)) {
      setSelectedStageId(externalSelectStage.id)
      setDrawerOpen(true)
    }
  }, [externalSelectStage && externalSelectStage.seq])

  React.useEffect(() => {
    if (selectedTask) {
      const hitStage = stages.find(st => st.allTasks.some(t => t && t.id === selectedTask.id))
      if (hitStage) {
        setSelectedStageId(hitStage.id)
        setDrawerOpen(true)
        return
      }
    }
    if (!stages.length) {
      if (selectedStageId) setSelectedStageId('')
      return
    }
    if (!selectedStageId || !stages.some(s => s.id === selectedStageId)) {
      setSelectedStageId(flowModel?.activeStageId || stages[0].id)
    }
  }, [stageSig, flowModel?.activeStageId, selectedTask?.id])

  const appendPlanStep = () => {
    const txt = newStepDraft.trim()
    if (!txt) return
    setNewStepDraft('')
    flowAppendPlanStep(board, txt, stepApi)
  }

  const addStepRow = flowRenderAddStepRow({
    stageCount: stages.length,
    draft: newStepDraft,
    setDraft: setNewStepDraft,
    onAppend: appendPlanStep,
  })

  if (!stages.length) {
    return h(
      'div',
      { className: 'dnb-beam-pipeline' },
      h(
        'div',
        { className: 'dnb-empty', style: { padding: '16px 12px 12px' } },
        h('div', { style: { marginBottom: 4, fontWeight: 600, color: 'var(--dnb-text-2)' } }, bi('还没有步骤或任务', 'No steps or tasks yet')),
        h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginBottom: 10 } },
          bi('写下你想完成的事，让主对话帮你拆成几步。也可以在下方自己添加。', 'Tell the main chat your goal or add a step below.')),
        onTriggerAiPlan
          ? h('button', {
              type: 'button',
              className: 'dnb-pill dnb-pill-accent',
              'data-cui-tip': bi('把规划请求交给主对话，不打断当前工作', 'Relays via non-interrupting chief channel without touching your input box'),
              onClick: onTriggerAiPlan,
            }, h(Icon, { name: 'sparkles', size: 12.5 }), bi('让主对话列计划', 'Relay to main chat to plan steps'))
          : null,
      ),
      addStepRow,
    )
  }

  const availRowW = isLR
    ? (canvasWidth > 0 ? Math.max(320, Math.floor((canvasWidth - 22) / zoom)) : 620)
    : 0
  const layout = computeFlowCanvasLayout(flowModel, isLR, { maxRowWidth: availRowW })
  const { stageBoxes, agentBoxes, spineEdges, dispatchEdges, returnEdges, svgW, svgH, rows = 1 } = layout
  const zoomPct = Math.round(zoom * 100)

  const selectedStage = stages.find(s => s.id === selectedStageId) || stages.find(s => s.id === flowModel?.activeStageId) || stages[0]
  const selCanBindMenu = selectedStage && selectedStage.source === 'plan' && stepApi && typeof selectedStage.planIndex === 'number' && selectedStage.planIndex >= 0
  const selCanToggle = selectedStage && (selectedStage.source === 'plan' || Boolean(selectedStage.rootTask))
  const selConsultNode = selCanBindMenu && typeof stepApi.renderStepConsult === 'function'
    ? stepApi.renderStepConsult(selectedStage.planIndex, selectedStage)
    : null
  const selActiveLeadTasks = selectedStage
    ? selectedStage.leadTasks.filter(t => t.status !== 'done').sort((a, b) => rankLeadTask(a) - rankLeadTask(b))
    : []
  const selDoneLeadTasks = selectedStage
    ? selectedStage.leadTasks.filter(t => t.status === 'done')
    : []
  const selHasChildren = selectedStage && (selectedStage.agentBranches.length > 0 || selectedStage.leadTasks.length > 0)
  const selShouldFoldDone = selectedStage && selDoneLeadTasks.length > 0
    && statusFilter !== 'done'
    && (selActiveLeadTasks.length > 0 || selectedStage.agentBranches.length > 0 || selectedStage.status !== 'done')
  const selDoneFoldExpanded = Boolean(
    selectedStage && (
      openDoneStages[selectedStage.id]
      || (selectedTask && selDoneLeadTasks.some(t => t.id === selectedTask.id))
      || (store.focusTaskId && selDoneLeadTasks.some(t => t.id === store.focusTaskId))
    ),
  )

  const innerAvailW = canvasWidth > 120 ? Math.max(240, canvasWidth - 22) : 0
  const fitScale = (zoom <= 1.001 && innerAvailW > 0 && svgW * zoom > innerAvailW)
    ? (innerAvailW / svgW)
    : zoom
  const canvasMinH = Math.min(480, Math.max(210, Math.round(svgH * fitScale) + 20))

  return h(
    'div',
    { className: 'dnb-beam-pipeline' },
    h(
      'div',
      { className: 'dnb-flow-canvas-shell' },
      h(
        'div',
        { className: 'dnb-flow-canvas-bar' },
        h(
          'div',
          { className: 'dnb-flow-zoom-group', role: 'group', 'aria-label': bi('拓扑方向', 'Flow Direction') },
          h('button', {
            type: 'button',
            className: 'dnb-flow-zoom-btn',
            'data-active': !isLR ? '1' : '0',
            'data-cui-tip': bi('竖向时间轴排布，适合窄侧栏阅读', 'Vertical flow layout (ideal for narrow sidebar)'),
            onClick: () => setIsLR(false),
          }, bi('竖着排', 'Vertical')),
          h('button', {
            type: 'button',
            className: 'dnb-flow-zoom-btn',
            'data-active': isLR ? '1' : '0',
            'data-cui-tip': bi('横向流水线排布，适合大屏总览步骤与分支', 'Horizontal flow layout (ideal for wide view)'),
            onClick: () => setIsLR(true),
          }, bi('横着排', 'Horizontal')),
        ),
        isLR && rows > 1
          ? h(
              'span',
              {
                className: 'dnb-flow-serpentine-hint',
                'data-cui-flow-serpentine': '1',
                'data-cui-tip': bi(
                  '多行横向流采用 S 形蛇形折返：第 1 行从左到右，第 2 行从右到左，请按折返箭头与右上角 #序号 顺序阅读。',
                  'Multi-row horizontal flow wraps in an S-shape: row 1 left→right, row 2 right→left. Follow turn badges and #step numbers.',
                ),
              },
              bi('S 形折返 · 按 # 顺看', 'S-flow · #1→#N'),
            )
          : null,
        h(
          'div',
          { className: 'dnb-flow-zoom-group', role: 'group', 'aria-label': bi('缩放控制', 'Zoom') },
          h('button', {
            type: 'button',
            className: 'dnb-flow-zoom-btn',
            'data-cui-tip': bi('缩小画布（也可用 Ctrl/Cmd + 滚轮缩放，空白处拖动平移）', 'Zoom out (also Ctrl/Cmd + scroll, drag to pan)'),
            onClick: () => setZoom(z => Math.max(0.55, +(z - 0.1).toFixed(2))),
          }, '−'),
          h('button', {
            type: 'button',
            className: 'dnb-flow-zoom-btn',
            'data-cui-tip': bi('重置画布缩放到 100%', 'Reset zoom to 100%'),
            onClick: () => setZoom(1),
          }, `${zoomPct}%`),
          h('button', {
            type: 'button',
            className: 'dnb-flow-zoom-btn',
            'data-cui-tip': bi('放大画布（也可用 Ctrl/Cmd + 滚轮缩放）', 'Zoom in (also Ctrl/Cmd + scroll)'),
            onClick: () => setZoom(z => Math.min(1.5, +(z + 0.1).toFixed(2))),
          }, '+'),
        ),
      ),
      h(
        'div',
        {
          ref: canvasRef,
          className: 'dnb-canvas',
          style: {
            minHeight: canvasMinH,
            maxHeight: 500,
            padding: 10,
            textAlign: (!isLR || (svgW * fitScale <= Math.max(canvasWidth - 20, 620))) ? 'center' : 'left',
            cursor: 'grab',
          },
          onWheel: e => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault()
              const delta = e.deltaY < 0 ? 0.1 : -0.1
              setZoom(z => Math.min(1.5, Math.max(0.55, +(z + delta).toFixed(2))))
            }
          },
          onMouseDown: e => {
            if (e.button !== 0 || (e.target && e.target.closest && e.target.closest('g[data-clickable="1"]'))) return
            const el = canvasRef.current
            if (!el) return
            panRef.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop }
            const onMove = ev => {
              if (!panRef.current) return
              el.scrollLeft = panRef.current.sl - (ev.clientX - panRef.current.x)
              el.scrollTop = panRef.current.st - (ev.clientY - panRef.current.y)
            }
            const onUp = () => {
              panRef.current = null
              if (typeof window !== 'undefined') {
                window.removeEventListener('mousemove', onMove)
                window.removeEventListener('mouseup', onUp)
              }
            }
            if (typeof window !== 'undefined') {
              window.addEventListener('mousemove', onMove)
              window.addEventListener('mouseup', onUp)
            }
          },
        },
        h(
          'svg',
          {
            className: 'dnb-flow-svg',
            width: Math.round(svgW * fitScale),
            height: Math.round(svgH * fitScale),
            viewBox: `0 0 ${svgW} ${svgH}`,
            style: { display: 'inline-block', userSelect: 'none' },
          },
          h(
            'defs',
            null,
            ['done', 'doing', 'blocked', 'waiting', 'todo'].map(stKey =>
              h(
                'marker',
                {
                  key: 'mk-' + stKey,
                  id: 'dnb-beam-arrow-' + stKey,
                  viewBox: '0 0 10 10',
                  refX: '7.5',
                  refY: '5',
                  markerWidth: '5.5',
                  markerHeight: '5.5',
                  orient: 'auto-start-reverse',
                },
                h('path', {
                  className: 'dnb-beam-arrow-path',
                  'data-status': stKey,
                  d: 'M 0.8 1.5 L 9 5 L 0.8 8.5 z',
                }),
              ),
            ),
          ),

          // Sequential Spine Arrows
          spineEdges.map(edge =>
            h(
              React.Fragment,
              { key: edge.key },
              h('path', {
                className: 'dnb-beam-edge',
                'data-status': edge.edgeStatus,
                markerEnd: `url(#dnb-beam-arrow-${edge.edgeStatus})`,
                d: edge.d,
              }),
              edge.active
                ? h('path', {
                    className: 'dnb-beam-pulse',
                    'data-status': edge.edgeStatus,
                    d: edge.d,
                  })
                : null,
            ),
          ),

          // Serpentine Row-Turn Direction Badges (LR Multi-row)
          spineEdges
            .filter(edge => edge.isTurn)
            .map(edge =>
              h(
                'g',
                {
                  key: 'turn-' + edge.key,
                  className: 'dnb-beam-turn-badge',
                  'data-status': edge.edgeStatus,
                  'data-cui-flow-turn': `${edge.fromIndex}->${edge.toIndex}`,
                },
                h('title', null, bi(`第 ${edge.fromIndex} 步折返至下一行第 ${edge.toIndex} 步`, `Step ${edge.fromIndex} wraps to Step ${edge.toIndex} on next row`)),
                h('rect', {
                  className: 'dnb-beam-turn-pill',
                  x: edge.turnMidX - 15,
                  y: edge.turnMidY - 8.5,
                  width: 30,
                  height: 17,
                  rx: 8.5,
                }),
                h(
                  'text',
                  {
                    className: 'dnb-beam-turn-text',
                    x: edge.turnMidX,
                    y: edge.turnMidY + 3.5,
                    textAnchor: 'middle',
                    fontSize: 9.5,
                    fontWeight: 700,
                  },
                  `${edge.turnDir === 1 ? '↵' : '↳'}${edge.toIndex}`,
                ),
              ),
            ),

          // Subagent Dispatch Curves (Step -> Subagent)
          dispatchEdges.map(edge =>
            h(
              React.Fragment,
              { key: edge.key },
              h('path', {
                className: 'dnb-beam-dispatch',
                'data-status': edge.status,
                d: edge.d,
              }),
              edge.active
                ? h('path', {
                    className: 'dnb-beam-sub-pulse',
                    'data-status': edge.status,
                    d: edge.d,
                  })
                : null,
            ),
          ),

          // Subagent Return Curves (Subagent -> Target Step)
          returnEdges.map(edge =>
            h(
              React.Fragment,
              { key: edge.key },
              h('path', {
                className: 'dnb-beam-return',
                'data-status': edge.status,
                'data-cross': edge.crossStep ? '1' : '0',
                markerEnd: `url(#dnb-beam-arrow-${edge.status})`,
                d: edge.d,
              }),
              edge.active
                ? h('path', {
                    className: 'dnb-beam-sub-pulse',
                    'data-status': edge.status,
                    d: edge.d,
                  })
                : null,
            ),
          ),

          // Stage Nodes
          stageBoxes.map(sb => {
            const st = sb.stage
            const isSelected = Boolean(drawerOpen && selectedStage && selectedStage.id === st.id)
            const isActiveStep = flowModel?.activeStageId === st.id
            const canToggle = st.source === 'plan' || Boolean(st.rootTask)
            const hovered = hoveredKey === 'stage:' + st.id
            const titleLines = splitSvgLines(st.title, 15.5, 2)
            const twoLine = titleLines.length > 1
            const flatCount = beamFlattenBranches(st.agentBranches).length
            const metaText = `${flowStatusLabel(st.status)}${flatCount ? bi(` · ${flatCount} 代理`, ` · ${flatCount} agents`) : ''}${st.allTasks.length ? bi(` · ${st.allTasks.length} 任务`, ` · ${st.allTasks.length} tasks`) : ''}`
            const toggleStageNode = () => {
              if (selectedStage && selectedStage.id === st.id) {
                setDrawerOpen(v => !v)
              } else {
                setSelectedStageId(st.id)
                setDrawerOpen(true)
              }
            }
            return h(
              'g',
              {
                key: 'node-' + st.id,
                className: 'dnb-beam-node',
                role: 'button',
                tabIndex: 0,
                'aria-label': `${bi('步骤', 'Step')} ${st.index}: ${cleanFlowTitle(st.title)} (${metaText})`,
                'aria-expanded': isSelected && drawerOpen ? 'true' : 'false',
                'data-flow-stage-id': st.id,
                'data-status': st.status,
                'data-selected': isSelected ? '1' : '0',
                'data-hovered': hovered ? '1' : '0',
                'data-active-step': isActiveStep ? '1' : '0',
                'data-clickable': '1',
                style: { cursor: 'pointer' },
                onMouseEnter: () => setHoveredKey('stage:' + st.id),
                onMouseLeave: () => setHoveredKey(''),
                onClick: e => {
                  e.stopPropagation()
                  toggleStageNode()
                },
                onKeyDown: e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    toggleStageNode()
                  }
                },
                onContextMenu: e => {
                  if (st.source === 'plan' && stepApi && typeof stepApi.onOpenStepMenu === 'function') {
                    e.preventDefault()
                    e.stopPropagation()
                    flowOpenStageMenu(st, stepApi, e)
                  }
                },
              },
              h('title', null, `${cleanFlowTitle(st.title)} — ${bi('单击展开详情 · 右键更多操作', 'Click to inspect · Right-click for menu')}`),
              h('rect', {
                className: 'dnb-beam-node-rect',
                x: sb.x,
                y: sb.y,
                width: sb.w,
                height: sb.h,
                rx: 12,
              }),
              h('rect', {
                className: 'dnb-beam-node-bar',
                x: sb.x + 1,
                y: sb.y + 9,
                width: 4,
                height: sb.h - 18,
                rx: 2,
              }),
              h(
                'g',
                {
                  ...(canToggle ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': `${bi('切换步骤完成状态', 'Toggle stage completion')}: ${cleanFlowTitle(st.title)}`,
                    'aria-pressed': st.status === 'done' ? 'true' : 'false',
                    onKeyDown: e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        e.stopPropagation()
                        flowStageToggleAction(board, st, stepApi)
                      }
                    },
                  } : {}),
                  style: canToggle ? { cursor: 'pointer' } : undefined,
                  onClick: e => {
                    if (!canToggle) return
                    e.stopPropagation()
                    flowStageToggleAction(board, st, stepApi)
                  },
                },
                h('circle', {
                  className: 'dnb-beam-idx-circle',
                  cx: sb.x + 23,
                  cy: sb.y + (twoLine ? 25 : 27),
                  r: 10.5,
                }),
                h(
                  'text',
                  {
                    className: 'dnb-beam-idx-text',
                    x: sb.x + 23,
                    y: sb.y + (twoLine ? 29 : 31),
                    textAnchor: 'middle',
                    fontSize: 10.5,
                    fontWeight: 700,
                  },
                  st.status === 'done' ? '✓' : (st.status === 'blocked' ? '!' : String(st.index)),
                ),
              ),
              h(
                'text',
                {
                  className: 'dnb-beam-svg-title',
                  x: sb.x + 41,
                  y: sb.y + (twoLine ? 23 : 29),
                  textAnchor: 'start',
                  fontSize: 11.5,
                  fontWeight: 600,
                },
                titleLines[0],
              ),
              twoLine
                ? h(
                    'text',
                    {
                      className: 'dnb-beam-svg-title',
                      x: sb.x + 41,
                      y: sb.y + 39,
                      textAnchor: 'start',
                      fontSize: 11.5,
                      fontWeight: 600,
                    },
                    titleLines[1],
                  )
                : null,
              h(
                'text',
                {
                  className: 'dnb-beam-svg-meta',
                  x: sb.x + 41,
                  y: sb.y + (twoLine ? 60 : 54),
                  textAnchor: 'start',
                  fontSize: 10,
                  fontWeight: 500,
                },
                metaText,
              ),
              (isLR && rows > 1) || st.status === 'done' || st.status === 'blocked'
                ? h(
                    'text',
                    {
                      className: 'dnb-beam-step-ord',
                      x: sb.x + sb.w - 10,
                      y: sb.y + 16,
                      textAnchor: 'end',
                      fontSize: 9.5,
                      fontWeight: 600,
                    },
                    `#${st.index}`,
                  )
                : null,
            )
          }),

          // Subagent Branch Nodes
          agentBoxes.map(ab => {
            const stKey = ['done', 'doing', 'blocked', 'waiting'].includes(ab.status) ? ab.status : 'todo'
            const hovered = hoveredKey === `agent:${ab.stageId}:${ab.name}`
            const targetCircle = flowCircledNum(ab.returnTargetIndex)
            const aKey = `ab-${ab.stageId}-${ab.name}`
            const displayAgent = '@' + clampTitle(shortAgentName(ab.name, ab.depth > 0), 15)
            const retLabel = ab.isCrossStep
              ? `${flowAgentStatusLabel(stKey)} · ↩ ${bi('交给 ', '→ ')}${targetCircle}`
              : `${flowAgentStatusLabel(stKey)} · ↩ ${bi('回到 ', '↩ ')}${targetCircle}`
            const activateAgentNode = () => {
              setSelectedStageId(ab.stageId)
              setDrawerOpen(true)
              if (ab.primaryTask) {
                patch({ selectedTaskId: store.selectedTaskId === ab.primaryTask.id ? '' : ab.primaryTask.id })
              } else if (ab.agent && ab.agent.id) {
                openSubagentChat(ab.agent)
              }
            }
            return h(
              'g',
              {
                key: aKey,
                className: 'dnb-beam-agent-node',
                role: 'button',
                tabIndex: 0,
                'aria-label': `@${ab.name} · ${retLabel}`,
                'data-status': stKey,
                'data-focused': ab.isFocused ? '1' : '0',
                'data-hovered': hovered ? '1' : '0',
                'data-clickable': '1',
                style: { cursor: 'pointer' },
                onMouseEnter: () => setHoveredKey(`agent:${ab.stageId}:${ab.name}`),
                onMouseLeave: () => setHoveredKey(''),
                onClick: e => {
                  e.stopPropagation()
                  activateAgentNode()
                },
                onKeyDown: e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    activateAgentNode()
                  }
                },
              },
              h('title', null, `@${ab.name} · ${retLabel}`),
              h('rect', {
                className: 'dnb-beam-agent-rect',
                x: ab.x,
                y: ab.y,
                width: ab.w,
                height: ab.h,
                rx: 10,
              }),
              h('circle', {
                className: 'dnb-beam-agent-dot-svg',
                cx: ab.x + 15,
                cy: ab.y + 21,
                r: 4.2,
              }),
              h(
                'text',
                {
                  className: 'dnb-beam-agent-svg-name',
                  x: ab.x + 25,
                  y: ab.y + 25,
                  textAnchor: 'start',
                  fontSize: 11.5,
                  fontWeight: 600,
                },
                displayAgent,
              ),
              h(
                'text',
                {
                  className: 'dnb-beam-agent-svg-meta',
                  x: ab.x + 14,
                  y: ab.y + 44,
                  textAnchor: 'start',
                  fontSize: 10,
                  fontWeight: stKey === 'done' ? 600 : 500,
                },
                retLabel,
              ),
            )
          }),
        ),
      ),
    ),

    // Inline Selected Node Focus & Action Drawer
    drawerOpen && selectedStage
      ? h(
          'div',
          {
            className: 'dnb-beam-drawer',
            'data-status': selectedStage.status,
          },
          h(
            'div',
            { className: 'dnb-beam-drawer-head' },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0, flex: 1 } },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dnb-beam-idx',
                  'data-status': selectedStage.status,
                  disabled: !selCanToggle,
                  title: selCanToggle ? (selectedStage.done ? bi('改回未完成', 'Reopen') : bi('标为已完成', 'Complete')) : cleanFlowTitle(selectedStage.title),
                  onClick: () => selCanToggle && flowStageToggleAction(board, selectedStage, stepApi),
                },
                selectedStage.status === 'done'
                  ? h(Icon, { name: 'check', size: 11 })
                  : (selectedStage.status === 'blocked' ? '!' : String(selectedStage.index)),
              ),
              h(
                'div',
                { style: { minWidth: 0, flex: 1 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 } },
                  h('span', { className: 'dnb-flow-step-kicker' }, bi('步骤 ', 'Step ') + flowCircledNum(selectedStage.index)),
                  h('span', { className: 'dnb-flow-status-pill', 'data-status': selectedStage.status }, flowStatusLabel(selectedStage.status)),
                  selectedStage.hasBlockedConflict
                    ? h('span', { className: 'dnb-flow-status-pill', 'data-status': 'blocked' }, bi('⚠️ 含受阻分支', '⚠️ Blocked branch'))
                    : null,
                ),
                h('div', { className: 'dnb-beam-drawer-title' }, cleanFlowTitle(selectedStage.title)),
                selectedStage.summary
                  ? h('div', { className: 'dnb-flow-stage-summary' }, selectedStage.summary)
                  : null,
              ),
            ),
            h(
              'div',
              { className: 'dnb-flow-stage-ops' },
              flowRenderStepActionsRow({
                stage: selectedStage,
                canBindStepMenu: selCanBindMenu,
                stepApi,
                inlineExtra: h('button', {
                  type: 'button',
                  className: 'dnb-flow-mini-btn',
                  title: bi('收起详情抽屉', 'Close drawer'),
                  onClick: () => setDrawerOpen(false),
                }, h(Icon, { name: 'x', size: 11 })),
              }),
            ),
          ),
          selConsultNode,
          selHasChildren
            ? flowRenderStageChildrenBody({
                stage: selectedStage,
                board,
                flowModel,
                activeLeadTasks: selActiveLeadTasks,
                doneLeadTasks: selDoneLeadTasks,
                shouldFoldDoneTasks: selShouldFoldDone,
                doneFoldExpanded: selDoneFoldExpanded,
                onToggleDoneFold: () => setOpenDoneStages(prev => ({ ...prev, [selectedStage.id]: !selDoneFoldExpanded })),
                onJumpToStage: id => { setSelectedStageId(id); setDrawerOpen(true) },
                onExplainTask,
                onOpenEditor,
                onContextMenu,
                renderInspector,
              })
            : null,
        )
      : null,

    addStepRow,

    selectedTask && renderInspector && (!selectedStage || !selectedStage.allTasks.some(t => t.id === selectedTask.id) || !drawerOpen)
      ? h('div', { style: { marginTop: 8 } }, renderInspector(selectedTask))
      : null,
  )
}
