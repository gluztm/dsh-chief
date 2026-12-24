/**
 * src/client/tabs/tasks.js — 任务页签主控制容器（子代理车队与合一任务流光图）
 *
 * 【核心职责】
 *   持有 `TasksTab` 的 React 状态与过滤器，编排顶部 Subagent 车队条与联合 `PlanTab` 的
 *   Apple Bento 目标圆环全景卡 + 统一任务流光图交互画布（`TaskBeamFlowView`，含主干顺序曲线与子代理发出/回归曲线）。
 */

import { React, h } from '../react-runtime.js'
import { store, patch, focusObjectiveInPyramid, quoteTaskForSteer } from '../store.js'
import { shortAgentName, buildAgentHierarchy, resolveTaskAgents } from '../utils.js'
import { bi, statusLabel } from '../i18n.js'
import { act, askLeadModel, openTaskEditor } from '../api.js'
import { Icon, AccCard, FixedContextMenu } from '../components/common.js'
import { buildTaskFlowModel, TaskBeamFlowView } from './tasks-flow.js'
import { PlanTab } from './plan.js'
import { TaskInspectorDrawer, explainTaskMeaning, AddTask } from './tasks-widgets.js'
import { cuiThemeFromSkin } from '../v3/themes.js'
import { CuiPageLeadBand } from '../v3/page-chrome.js'
import { isTrulyBlockedTask } from '../v3/blocker-bar.js'

export function TasksTab({ board, view = null, themeId = '' }) {
  const simple = (view?.uiExperienceMode || store.uiExperienceMode || 'simple') !== 'expert'
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || store.uiSkin || 'glass')
  const allTasks = (board && Array.isArray(board.tasks)) ? board.tasks.filter(Boolean) : []
  const filterAgent = store.filterAgent || ''
  const statusFilter = store.taskStatusFilter || 'all'
  const boardCollapsed = Boolean(store.boardSectionCollapsed)
  const subagentsRaw = Array.isArray(store.subagents) ? store.subagents : []
  const hier = buildAgentHierarchy(subagentsRaw, store.agentIdentity)

  const tasks = allTasks.filter(t => {
    if (!t) return false
    if (filterAgent) {
      const hit = hier.matchAgentRef(t.subagent || t.owner || t.session)
      const rawOwner = t.subagent || t.owner || ''
      if ((hit ? hit.name : rawOwner) !== filterAgent) return false
    }
    if (statusFilter !== 'all') {
      if (statusFilter === 'blocked') {
        if (!isTrulyBlockedTask(t, allTasks)) return false
      } else if (statusFilter === 'waiting') {
        if (t.status !== 'blocked' || isTrulyBlockedTask(t, allTasks)) return false
      } else if (t.status !== statusFilter) {
        return false
      }
    }
    return true
  })

  const focusedTask = store.focusTaskId ? (allTasks.find(t => t && t.id === store.focusTaskId) || null) : null
  const focusInfo = focusedTask ? resolveTaskAgents(focusedTask, allTasks, subagentsRaw, store.agentIdentity) : null
  const focusedAgentSet = new Set(focusInfo ? focusInfo.agentNames : [])
  const focusedTaskScopeSet = new Set(focusInfo ? focusInfo.scopeTaskIds : [])

  const [contextMenu, setContextMenu] = React.useState(null)
  const [addTaskOpen, setAddTaskOpen] = React.useState(false)
  const [stageFocusReq, setStageFocusReq] = React.useState(null)
  const boardSectionRef = React.useRef(null)

  React.useEffect(() => {
    if (!contextMenu) return undefined
    const close = () => setContextMenu(null)
    const onKey = e => { if (e.key === 'Escape') close() }
    const timer = setTimeout(() => document.addEventListener('click', close), 0)
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])

  const planSteps = (board && Array.isArray(board.plan)) ? board.plan.filter(Boolean) : []
  const hasFlowContent = tasks.length > 0 || hier.children.length > 0 || Boolean(board && board.objective) || planSteps.length > 0
  const flowModel = hasFlowContent
    ? buildTaskFlowModel(board, allTasks, tasks, hier, {
        statusFilter,
        filterAgent,
        focusedTaskScopeSet,
        focusedAgentSet,
      })
    : null

  const selectedTask = allTasks.find(t => t && t.id === store.selectedTaskId) || null
  const doneTotal = allTasks.filter(t => t && t.status === 'done').length
  const doingTotal = allTasks.filter(t => t && t.status === 'doing').length
  const blockedTotal = allTasks.filter(t => t && t.status === 'blocked').length
  const trulyBlockedTotal = allTasks.filter(t => isTrulyBlockedTask(t, allTasks)).length
  const waitingDepsTotal = Math.max(0, blockedTotal - trulyBlockedTotal)
  const todoTotal = allTasks.filter(t => t && t.status === 'todo').length

  const triggerAiPlanGraph = () => {
    const goal = (board && board.objective ? `针对「${board.objective.slice(0, 80)}」，` : '')
    void askLeadModel(
      goal + '请先帮我把目标拆成 3–5 个清晰的顺序推进步骤，再把可并行推进的部分分派给子代理团队协同推进。',
      '拆解任务图',
    )
  }

  const STATUS_FILTERS = [
    { key: 'all', label: bi('全部', 'All'), count: allTasks.length, tip: bi('查看全部任务', 'Show all tasks') },
    { key: 'doing', label: statusLabel('doing'), count: doingTotal, color: 'var(--dnb-accent, #9f8eff)', tip: bi('当前正在推进的任务', 'Tasks currently in progress') },
    { key: 'blocked', label: statusLabel('blocked'), count: trulyBlockedTotal, color: 'var(--dnb-coral, #f28b88)', tip: bi('卡住需要你确认或介入处理的任务', 'Tasks blocked and needing attention') },
    ...(waitingDepsTotal > 0 ? [{ key: 'waiting', label: bi('等前序任务', 'Waiting'), count: waitingDepsTotal, color: 'var(--dnb-amber, #f59e0b)', tip: bi('等待前置依赖任务完成后自动解锁', 'Waiting on prerequisite tasks to finish') }] : []),
    { key: 'todo', label: statusLabel('todo'), count: todoTotal, color: 'var(--dnb-text-3, #8e8e93)', tip: bi('尚未开始的任务', 'Tasks not yet started') },
    { key: 'done', label: statusLabel('done'), count: doneTotal, color: 'var(--dnb-sage, #63d1b0)', tip: bi('已完成的任务', 'Completed tasks') },
  ]

  const jumpToBoardStage = stageId => {
    if (!stageId) return
    if (boardCollapsed) patch({ boardSectionCollapsed: false })
    setStageFocusReq({ id: stageId, seq: Date.now() })
    setTimeout(() => {
      const root = boardSectionRef.current
      if (!root || typeof root.querySelector !== 'function') return
      const escapedId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(String(stageId))
        : String(stageId).replace(/["\\]/g, '\\$&')
      const el = root.querySelector(`[data-flow-stage-id="${escapedId}"]`)
      if (el && typeof el.scrollIntoView === 'function') {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        } catch {}
      }
    }, boardCollapsed ? 60 : 0)
  }

  const flowStages = (flowModel && Array.isArray(flowModel.stages)) ? flowModel.stages : []
  const planDoneCount = planSteps.filter(s => s && s.done).length
  const runningAgentsCount = hier.children.filter(a => a && a.status === 'running').length
  const activeFlowStage = flowStages.find(s => s.id === (flowModel && flowModel.activeStageId))
    || flowStages.find(s => s && !s.done && s.status !== 'done')
    || null
  const bentoMeta = {
    totalSteps: flowStages.length,
    doneSteps: flowStages.length > 0 ? flowStages.filter(s => s.status === 'done').length : planDoneCount,
    totalTasks: allTasks.length,
    doneTasks: doneTotal,
    blockedTasks: trulyBlockedTotal,
    waitingTasks: waitingDepsTotal,
    runningAgents: runningAgentsCount,
    activeStage: activeFlowStage,
    onJumpActive: stageId => jumpToBoardStage(stageId),
  }

  // ==================== Unified Task Flow Canvas Board ====================
  const renderUnifiedBoard = stepApi => {
    const taskMetaParts = []
    if (allTasks.length > 0) taskMetaParts.push(bi(`任务 ${doneTotal}/${allTasks.length}`, `${doneTotal}/${allTasks.length} tasks`))
    if (trulyBlockedTotal > 0) taskMetaParts.push(bi(`${trulyBlockedTotal} 受阻`, `${trulyBlockedTotal} blocked`))
    if (doingTotal > 0) taskMetaParts.push(bi(`${doingTotal} 进行中`, `${doingTotal} active`))
    if (waitingDepsTotal > 0) taskMetaParts.push(bi(`${waitingDepsTotal} 等前序`, `${waitingDepsTotal} waiting`))
    const taskCountLabel = taskMetaParts.join(' · ')

    return h(
      'div',
      { 'data-dnb-section': 'tasks-board' },
      h(
        AccCard,
        {
          cardRef: boardSectionRef,
          open: !boardCollapsed,
          onToggle: () => patch({ boardSectionCollapsed: !boardCollapsed }),
        className: 'dnb-board-card',
        title: bi('任务关系图', 'Work Map'),
        headTitle: boardCollapsed ? bi('展开任务关系图', 'Expand Work Map') : bi('收起任务关系图', 'Collapse Work Map'),
        headerExtra: (!simple || boardCollapsed) && flowStages.length > 0
          ? h(
              'div',
              {
                className: 'dnb-acc-mini-miles',
                onClick: e => e.stopPropagation(),
              },
              flowStages.slice(0, 8).map((st, idx) =>
                h(
                  React.Fragment,
                  { key: 'tm-' + st.id },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dnb-acc-mini-mile',
                      'data-status': st.status,
                      'data-cui-tip': bi(`步骤 ${st.index}: ${st.title}（点此跳到对应步骤）`, `Step ${st.index}: ${st.title} (jump to step)`),
                      onClick: () => jumpToBoardStage(st.id),
                    },
                    st.status === 'done' ? h(Icon, { name: 'check', size: 9 }) : (st.status === 'blocked' ? '!' : String(st.index)),
                  ),
                  idx < Math.min(flowStages.length, 8) - 1
                    ? h('span', { className: 'dnb-acc-mini-link', 'data-done': st.status === 'done' ? '1' : '0' })
                    : null,
                ),
              ),
              flowStages.length > 8
                ? h('span', { style: { fontSize: 10, color: 'var(--dnb-text-3)', marginLeft: 3 } }, `+${flowStages.length - 8}`)
                : null,
            )
          : null,
        count: simple && !boardCollapsed ? null : [planSteps.length > 0 ? bi(`计划 ${planDoneCount}/${planSteps.length} 步`, `${planDoneCount}/${planSteps.length} steps`) : '', taskCountLabel].filter(Boolean).join(' · '),
        badges: runningAgentsCount > 0
          ? h('span', {
              className: 'dnb-acc-badge',
              'data-tone': 'accent',
              'data-cui-tip': bi(
                `正在运行的子代理：${hier.children.filter(a => a && a.status === 'running').map(a => '@' + shortAgentName(a.name, true)).join('、')}`,
                `Running: ${hier.children.filter(a => a && a.status === 'running').map(a => '@' + shortAgentName(a.name, true)).join(', ')}`,
              ),
            }, bi(`${runningAgentsCount} 个在忙`, `${runningAgentsCount} active`))
          : null,
        actions: h('button', {
          type: 'button',
          className: 'dnb-pill',
          'data-active': addTaskOpen ? '1' : '0',
          style: { height: 22, padding: '0 8px', fontSize: 10.5 },
          'data-cui-tip': addTaskOpen ? bi('收起添加表单', 'Close form') : bi('手动新增一条任务并挂到对应步骤', 'Manually add a task'),
          onClick: () => {
            if (boardCollapsed) patch({ boardSectionCollapsed: false })
            setAddTaskOpen(v => !v)
          },
        }, h(Icon, { name: 'plus', size: 10.5 }), addTaskOpen ? bi('收起', 'Close') : bi('新建任务', 'New Task')),
      },
      focusedTask
        ? (() => {
            const focusedIsTrulyBlocked = isTrulyBlockedTask(focusedTask, allTasks)
            return h(
            'div',
            { className: 'dnb-focus-banner', 'data-blocked': focusedIsTrulyBlocked ? '1' : '0', style: { marginBottom: 8 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
              h(Icon, { name: 'target', size: 13 }),
              h('span', { style: { wordBreak: 'break-word' } },
                (focusedIsTrulyBlocked ? bi('已高亮卡住的代理：', 'Highlighted blocked: ') : bi('已高亮相关代理：', 'Highlighted: '))
                + (focusInfo && focusInfo.agentNames.length
                    ? focusInfo.agentNames.map(n => '@' + shortAgentName(n, true)).join(bi('、', ', '))
                    : bi('@主对话', '@Main'))),
            ),
            h(
              'div',
              { style: { display: 'flex', gap: 5, flexShrink: 0 } },
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 21, padding: '0 7px', fontSize: 10.5 },
                'data-cui-tip': bi('展开或收起这条高亮任务的详情抽屉', 'Toggle details drawer for this task'),
                onClick: () => patch({ selectedTaskId: store.selectedTaskId === focusedTask.id ? '' : focusedTask.id }),
              }, bi('详情', 'Details')),
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 21, padding: '0 7px', fontSize: 10.5 },
                'data-cui-tip': bi('取消任务图中的高亮定位', 'Clear spotlight highlight'),
                onClick: () => patch({ focusTaskId: '' }),
              }, bi('取消高亮 ×', 'Clear ×')),
            ),
          )
          })()
        : null,

      addTaskOpen ? h(AddTask, { board }) : null,

      allTasks.length > 0
        ? h(
            'div',
            { style: { marginBottom: 8 } },
            h(
              'div',
              { className: 'dnb-text-filter-bar' },
              STATUS_FILTERS.filter(f => !simple || f.count || f.key === statusFilter || f.key === 'all').map(f =>
                h(
                  'button',
                  {
                    key: f.key,
                    type: 'button',
                    className: 'dnb-text-filter-btn',
                    'data-active': statusFilter === f.key ? '1' : '0',
                    'data-cui-tip': f.tip,
                    onClick: () => patch({ taskStatusFilter: f.key }),
                  },
                  f.key === 'doing' && doingTotal > 0
                    ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: 'var(--dnb-accent, #9f8eff)' } })
                    : f.color
                      ? h('span', { style: { width: 5.5, height: 5.5, borderRadius: '50%', background: f.color } })
                      : null,
                  `${f.label} ${f.count}`,
                ),
              ),
              (statusFilter !== 'all' || filterAgent || store.focusTaskId)
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'dnb-text-filter-btn',
                      style: { marginLeft: 'auto' },
                      'data-cui-tip': bi('重置全部状态与代理筛选条件', 'Reset all status and agent filters'),
                      onClick: () => patch({ taskStatusFilter: 'all', filterAgent: '', focusTaskId: '' }),
                    },
                    bi('重置 ×', 'Reset ×'),
                  )
                : null,
            ),
          )
        : null,

      h(TaskBeamFlowView, {
        simple,
        flowModel,
        board,
        onExplainTask: t => explainTaskMeaning(t, board),
        onOpenEditor: openTaskEditor,
        onContextMenu: (e, t) => setContextMenu({ x: e.clientX, y: e.clientY, task: t, taskId: t.id }),
        selectedTask,
        renderInspector: t => h(TaskInspectorDrawer, { board, task: t }),
        onTriggerAiPlan: triggerAiPlanGraph,
        statusFilter,
        stepApi,
        externalSelectStage: stageFocusReq,
      }),
      ),
    )
  }

  return h(
    'div',
    {
      className: 'cui-page-wrap',
      'data-cui-page': 'tasks',
      'data-cui-theme': resolvedTheme,
    },
    !(planSteps.length > 0 || allTasks.length > 0 || Boolean(board && board.objective))
      ? h(CuiPageLeadBand, {
          themeId: resolvedTheme,
          code: '02 FLOW',
          titleZh: '目标推进与任务流',
          titleEn: 'Goal & Task Flow',
          subZh: runningAgentsCount > 0
            ? `${runningAgentsCount} 个子代理在忙`
            : (planSteps.length > 0 ? `共 ${planSteps.length} 个阶段步骤` : '把目标拆解成清晰流水线'),
          subEn: runningAgentsCount > 0 ? `${runningAgentsCount} workers running` : 'Structured execution flow',
          metaText: [
            flowStages.length > 0 ? bi(`步骤 ${bentoMeta.doneSteps}/${flowStages.length}`, `${bentoMeta.doneSteps}/${flowStages.length} steps`) : '',
            allTasks.length > 0 ? bi(`任务 ${doneTotal}/${allTasks.length}`, `${doneTotal}/${allTasks.length} tasks`) : (flowStages.length === 0 ? bi('任务 0/0', '0/0 tasks') : ''),
            trulyBlockedTotal > 0 ? bi(`${trulyBlockedTotal} 受阻`, `${trulyBlockedTotal} blocked`) : '',
          ].filter(Boolean).join(' · '),
          tone: trulyBlockedTotal > 0 ? 'warn' : (runningAgentsCount > 0 ? 'accent' : 'ok'),
        })
      : null,
    h(PlanTab, {
      board,
      topSlot: null,
      bentoMeta,
      compactGoal: true,
      taskTopologySlot: null,
      renderUnifiedBoard,
      onTriggerPlanGraph: goalText => {
        const cleanGoal = String(goalText || '').trim()
        const prompt = (cleanGoal ? `针对长期目标「${cleanGoal.slice(0, 100)}」，` : '')
          + '请先帮我把目标拆成 3–5 个清晰的顺序推进步骤，再把可并行的部分分派给子代理团队协同推进。'
        void askLeadModel(prompt, '拆解任务图')
      },
    }),

    // Right-click Context Menu (still supported as bonus shortcut alongside open buttons!)
    contextMenu && contextMenu.task
      ? h(
          FixedContextMenu,
          {
            x: contextMenu.x,
            y: contextMenu.y,
            minWidth: 180,
            estHeight: 260,
          },
          h('div', {
            className: 'dnb-menu-item',
            onClick: () => {
              const t = contextMenu.task
              setContextMenu(null)
              quoteTaskForSteer(t)
            },
          }, h(Icon, { name: 'reply', size: 13 }), '引用到输入框纠偏'),
          h('div', {
            className: 'dnb-menu-item',
            onClick: () => {
              const t = contextMenu.task
              setContextMenu(null)
              focusObjectiveInPyramid(t.id)
            },
          }, h(Icon, { name: 'target', size: 13 }), '高亮负责的代理'),
          h('div', {
            className: 'dnb-menu-item',
            style: { color: 'var(--dnb-accent)', fontWeight: 500 },
            onClick: () => {
              const t = contextMenu.task
              setContextMenu(null)
              explainTaskMeaning(t, board)
            },
          }, h(Icon, { name: 'sparkles', size: 13 }), '用大白话解释'),
          h('div', {
            className: 'dnb-menu-item',
            onClick: () => {
              const t = contextMenu.task
              setContextMenu(null)
              void act({
                action: 'task.dispatch',
                id: t.id,
                agent: t.subagent || t.owner || ('worker-' + String(t.id).slice(-4)),
              })
            },
          }, h(Icon, { name: 'play', size: 13 }), '交给子代理做'),
          h('div', {
            className: 'dnb-menu-item',
            onClick: () => {
              const t = contextMenu.task
              setContextMenu(null)
              openTaskEditor(t)
            },
          }, h(Icon, { name: 'edit', size: 13 }), '修改任务'),
          contextMenu.task.status !== 'done'
            ? h('div', {
                className: 'dnb-menu-item',
                onClick: () => {
                  const id = contextMenu.taskId
                  setContextMenu(null)
                  void act({ action: 'task.update', id, status: 'done' })
                },
              }, h(Icon, { name: 'check', size: 13 }), '标记完成')
            : null,
          contextMenu.task.status === 'doing' && (contextMenu.task.subagent || contextMenu.task.owner)
            ? h('div', {
                className: 'dnb-menu-item',
                style: { color: 'var(--dnb-amber)' },
                onClick: () => {
                  const t = contextMenu.task
                  setContextMenu(null)
                  void act({ action: 'team.interrupt', id: t.id, agent: t.subagent || t.owner })
                },
              }, h(Icon, { name: 'stop', size: 13 }), '停止子代理')
            : null,
          h('div', {
            className: 'dnb-menu-item',
            style: { color: 'var(--dnb-coral)' },
            onClick: () => {
              const id = contextMenu.taskId
              setContextMenu(null)
              if (store.selectedTaskId === id) patch({ selectedTaskId: '' })
              if (store.focusTaskId === id) patch({ focusTaskId: '' })
              void act({ action: 'task.remove', id })
            },
          }, h(Icon, { name: 'trash', size: 13 }), '删除'),
        )
      : null,
  )
}

