/**
 * src/client/tabs/tasks-flow/layout-model.js — 渠道 1：工作流 DAG 模型构建、子代理层级归并与 TD/LR 画布几何布局。
 * Extracted from src/client/tabs/tasks-flow.js.
 */
import { STATUSES, GENERIC_OWNERS } from '../../constants.js'
import { bi } from '../../i18n.js'
import { clampTitle, shortAgentName, isInternalProbeName } from '../../utils.js'
import { isTrulyBlockedTask } from '../../v3/blocker-bar.js'
export const FLOW_CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫']

export const FLOW_STATUS_META = {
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

export function flowStatusLabel(status) {
  switch (status) {
    case 'done': return bi('已完成', 'Done')
    case 'doing': return bi('推进中', 'Doing')
    case 'blocked': return bi('受阻', 'Blocked')
    case 'waiting': return bi('等前序任务', 'Waiting')
    default: return bi('待开始', 'To Do')
  }
}

export function flowAgentStatusLabel(status) {
  switch (status) {
    case 'done': return bi('已完成', 'Returned')
    case 'doing': return bi('运行中', 'Running')
    case 'blocked': return bi('卡住/待确认', 'Blocked')
    case 'waiting': return bi('排队中', 'Queued')
    default: return bi('等待中', 'Waiting')
  }
}

export function flowCircledNum(idx) {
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

export function beamFlattenBranches(list, depth = 0, out = []) {
  for (const b of (Array.isArray(list) ? list : [])) {
    if (!b) continue
    out.push({ branch: b, depth })
    if (Array.isArray(b.children) && b.children.length) {
      beamFlattenBranches(b.children, depth + 1, out)
    }
  }
  return out
}

export function cleanFlowTitle(raw) {
  return String(raw || '')
    .replace(/^(?:\s*\[\s*[xX✓✔]?\s*\]\s*)+/, '')
    .trim() || String(raw || '').trim()
}

export function splitSvgLines(text, maxChars = 15.5, maxLines = 2) {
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
