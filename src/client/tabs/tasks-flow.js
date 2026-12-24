/**
 * tabs/tasks-flow.js — 工作流看板总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./tasks-flow/layout-model.js （DAG 模型、层级归并与 TD/LR 画布布局）
 *   - 渠道 2：./tasks-flow/stage-cards.js  （阶段操作动作行与子代理分支卡）
 */
import { React, h } from '../react-runtime.js'
import { STATUSES, STATUS_LABEL } from '../constants.js'
import { bi } from '../i18n.js'
import { store, patch, focusObjectiveInPyramid, openSubagentChat, quoteTaskForSteer } from '../store.js'
import { clampTitle, shortAgentName } from '../utils.js'
import { act } from '../api.js'
import { Icon } from '../components/common.js'
import {
  FLOW_STATUS_META,
  resolveTaskVisualStatus,
  flowStatusLabel,
  flowAgentStatusLabel,
  flowCircledNum,
  buildTaskFlowModel,
  beamFlattenBranches,
  cleanFlowTitle,
  splitSvgLines,
  computeFlowCanvasLayout,
} from './tasks-flow/layout-model.js'
import {
  flowAppendPlanStep,
  flowRenderAddStepRow,
  flowRenderStepActionsRow,
  flowRenderStageChildrenBody,
  flowStageToggleAction,
} from './tasks-flow/stage-cards.js'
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


/**
 * Unified Task Flow Board: Dot-matrix interactive SVG workflow canvas
 * (vertical backbone + subagent branches + Bezier dispatch/return arcs + zoom/pan)
 * paired with bottom inline step inspector & consultation drawer.
 */
export function TaskBeamFlowView({
  simple = false,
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

  const canvasTools = h(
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
  )

  return h(
    'div',
    { className: 'dnb-beam-pipeline' },
    h(
      'div',
      { className: 'dnb-flow-canvas-shell' },
      simple
        ? h('details', { className: 'cui-home-more' },
            h('summary', null, bi('调整方向和缩放', 'Direction and zoom')),
            canvasTools)
        : canvasTools,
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
                onOpenMenu: flowOpenStageMenu,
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
                MiniTaskComponent: FlowMiniTaskItem,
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

export { resolveTaskVisualStatus, buildTaskFlowModel, computeFlowCanvasLayout }
