/**
 * src/client/tabs/tasks-flow/stage-cards.js — 渠道 2：阶段操作动作行、子代理分支卡与阶段内任务列表渲染。
 * Extracted from src/client/tabs/tasks-flow.js.
 */
import { React, h } from '../../react-runtime.js'
import { STATUS_LABEL } from '../../constants.js'
import { bi } from '../../i18n.js'
import { store, patch, openSubagentChat } from '../../store.js'
import { clampTitle, shortAgentName } from '../../utils.js'
import { act } from '../../api.js'
import { Icon } from '../../components/common.js'
import { FLOW_STATUS_META, flowAgentStatusLabel, flowCircledNum } from './layout-model.js'
export function flowAppendPlanStep(board, text, stepApi) {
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

export function flowRenderAddStepRow({ stageCount, draft, setDraft, onAppend }) {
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

export function flowRenderStepActionsRow({ stage, canBindStepMenu, stepApi, inlineExtra, onOpenMenu }) {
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
          onClick: e => (onOpenMenu ? onOpenMenu(stage, stepApi, e) : undefined),
        }, '⋯')
      : null,
    inlineExtra || null,
  )
}

export function flowRenderStageChildrenBody({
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
  MiniTaskComponent,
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
              MiniTaskComponent,
            }),
          ),
        )
      : null,
    activeLeadTasks.length > 0
      ? h(
          'div',
          { className: 'dnb-flow-lead-tasks' },
          activeLeadTasks.map(t =>
            h(MiniTaskComponent, {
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
                    h(MiniTaskComponent, {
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
              h(MiniTaskComponent, {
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

export function flowStageToggleAction(board, stage, stepApi) {
  if (!stage) return
  const canBindStepMenu = stage.source === 'plan' && stepApi && typeof stage.planIndex === 'number' && stage.planIndex >= 0
  if (canBindStepMenu && typeof stepApi.onToggleStep === 'function') {
    stepApi.onToggleStep(stage.planIndex)
  } else {
    flowToggleStageDone(board, stage)
  }
}

export function flowToggleStageDone(board, stage) {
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

export function FlowAgentBranchCard({
  branch,
  board,
  stageById,
  depth = 0,
  onJumpToStage,
  onExplainTask,
  onOpenEditor,
  onContextMenu,
  renderInspector,
  MiniTaskComponent,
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
              h(MiniTaskComponent, {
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
              MiniTaskComponent,
            }),
          ),
        )
      : null,
  )
}
