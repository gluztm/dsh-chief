/**
 * Plan & Execution Tab (PlanTab) + Settings Tab facade.
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, store } from '../store.js'
import { clampTitle, shortSession, timeLabel } from '../utils.js'
import {
  call,
  updateSecConfig,
  loadArchives,
  approveGoalApi,
  rejectGoalApi,
  act,
  loadTargets,
  loadHandoff,
  saveHandoffCustom,
  toggleHandoffPin,
  resetHandoffAuto,
  requestTransferWithGuard,
  askLeadModel,
  copyText,
} from '../api.js'
import { buildSessionReportMarkdown, downloadSessionReportMarkdown } from '../report.js'
import {
  Icon,
  Switch,
  AccCard,
  renderStructuredText,
} from '../components/common.js'
import { HandoffTab } from './settings.js'

export function PlanTab({
  board,
  topSlot = null,
  bentoMeta = null,
  taskTopologySlot = null,
  renderUnifiedBoard = null,
  onTriggerPlanGraph = null,
}) {
  const view = store
  const [objective, setObjective] = React.useState(null)
  const [editingGoal, setEditingGoal] = React.useState(false)
  const [contextMenu, setContextMenu] = React.useState(null)
  const [consultIdx, setConsultIdx] = React.useState(-1)
  const [consultDraft, setConsultDraft] = React.useState('')
  const [secAnswers, setSecAnswers] = React.useState({})
  const [secAskingIdx, setSecAskingIdx] = React.useState(-1)
  const [rejectingGoal, setRejectingGoal] = React.useState(false)
  const [rejectReason, setRejectReason] = React.useState('')
  const [showHandoffPreview, setShowHandoffPreview] = React.useState(false)
  const [goalMenuOpen, setGoalMenuOpen] = React.useState(false)

  React.useEffect(() => {
    void loadTargets()
  }, [view.sessionId])

  const savedObj = String((board && board.objective) || '').trim()
  const isInterventionLocked = Boolean(view.chiefMeta && view.chiefMeta.tacticalModes && view.chiefMeta.tacticalModes.intervention === true)
  const current = isInterventionLocked ? savedObj : (objective === null ? ((board && board.objective) || '') : objective)
  const steps = (board && Array.isArray(board.plan)) ? board.plan : []
  const doneCount = steps.filter(s => s && s.done).length
  const isGoalMode = (board && board.mode) === 'goal'
  const goalApproval = (board && board.goalApproval) || null

  const commitObjective = async (setGoal = false, resetStalePlan = false) => {
    const nextVal = String(current || '').trim()
    setObjective(null)
    patch({ planResetPrompt: null })
    const res = await act({
      action: 'objective.set',
      objective: nextVal,
      ...(setGoal ? { setGoalMode: true } : {}),
      ...(resetStalePlan ? { resetStalePlan: true } : {}),
    })
    if (res && res.ok) {
      patch({ notice: setGoal ? bi('已设为目标，会帮你盯着做完', 'Goal locked') : bi('目标已保存', 'Goal saved') })
    }
  }

  const saveObjective = () => {
    if (objective === null) return
    const nextVal = String(objective || '').trim()
    if (nextVal !== savedObj && steps.length > 0) {
      patch({ planResetPrompt: { text: nextVal, setGoal: false } })
      setObjective(null)
      return
    }
    void commitObjective(false, false)
  }

  const toggleGoalMode = () => {
    const cleanCurrent = String(current || '').trim()
    if (!isGoalMode) {
      if (!cleanCurrent) {
        patch({ error: '请先写好目标，再点设为目标' })
        return
      }
      if (cleanCurrent !== savedObj && steps.length > 0) {
        patch({ planResetPrompt: { text: cleanCurrent, setGoal: true } })
        setObjective(null)
        return
      }
      void commitObjective(true, false)
      return
    }
    void act({ action: 'mode.set', mode: 'plan' })
    patch({ notice: '已取消目标锁定，切回普通计划模式' })
  }

  const keepIds = list => list.map(s => (s && s.summary ? { id: s.id, text: s.text, done: s.done, summary: s.summary } : { id: s.id, text: s.text, done: s.done }))
  const pushSteps = next => void act({ action: 'plan.set', steps: next })

  const addStepWithText = rawText => {
    const text = String(rawText || '').trim()
    if (!text) return
    const next = keepIds(steps)
    next.push({ text, done: false })
    pushSteps(next)
  }

  const toggleStepDone = idx => {
    const next = keepIds(steps)
    if (!next[idx]) return
    next[idx] = { ...next[idx], done: !next[idx].done }
    pushSteps(next)
  }

  const buildExplainPrompt = (stepText, idx) => {
    const goalCtx = (current || '').trim() ? `（当前核心目标：${String(current).trim().slice(0, 90)}）` : ''
    return `请用通俗易懂的大白话给我解释一下小任务板第 ${idx + 1} 步「${String(stepText || '').slice(0, 80)}」${goalCtx}：\n1. 这条具体是什么意思？\n2. 为什么需要有这个步骤（它解决什么问题、不做会怎样）？`
  }

  const askStepViaChief = async (idx, stepText, customQuestion = '') => {
    setSecAskingIdx(idx)
    try {
      const goalCtx = (current || '').trim() ? `当前核心目标：「${String(current).trim().slice(0, 100)}」。` : ''
      const q = customQuestion
        ? `${goalCtx}针对小任务板第 ${idx + 1} 步「${String(stepText || '').slice(0, 90)}」，用户咨询：${customQuestion}。请结合当前会话上下文，用通俗简明的分点大白话直接解答（不要派活或改状态）。`
        : `${goalCtx}请结合当前会话上下文，用通俗易懂的分点大白话向用户解释小任务板第 ${idx + 1} 步「${String(stepText || '').slice(0, 90)}」：1) 这句话是什么意思；2) 为什么要有这一步；3) 目前这一步做到了什么程度或结论。`
      const out = await call('chief/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: store.sessionId, text: q }),
      })
      const reply = (out && (out.reply || out.answer || out.text)) || '暂时查不到更多资料，点「问主对话」让 AI 直接回答。'
      setSecAnswers(prev => ({ ...prev, [idx]: reply }))
    } catch (error) {
      patch({ error: String((error && error.message) || error) })
    } finally {
      setSecAskingIdx(-1)
    }
  }

  const renderStepConsult = (i, stepObj = null) => {
    const step = steps[i] || (stepObj ? { text: stepObj.title, done: stepObj.done } : null)
    if (!step) return null
    const isConsulting = consultIdx === i
    const secReply = secAnswers[i] || ''
    const isSecAsking = secAskingIdx === i
    if (!isConsulting && !isSecAsking && !secReply) return null

    return h(
      React.Fragment,
      null,
      isConsulting
        ? h(
            'div',
            {
              style: {
                padding: '8px 10px',
                marginTop: 7,
                borderRadius: 10,
                background: 'var(--dnb-accent-soft, rgba(159, 142, 255, 0.08))',
                border: '1px solid var(--dnb-border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              },
              onClick: e => e.stopPropagation(),
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
              [
                { label: '这条是什么意思？', q: '这条具体是什么意思？请用通俗大白话解释一下。' },
                { label: '为什么要有这步？', q: '为什么需要有这个步骤？它在整体方案里解决什么问题？' },
                { label: step.done ? '具体改了什么？' : '目前卡在哪？', q: step.done ? '这一步具体查出了什么结论、做了什么修改？' : '这一步目前进展到哪了，有没有卡点？' },
              ].map((preset, pi) =>
                h('button', {
                  key: pi,
                  type: 'button',
                  className: 'dnb-sec-chip',
                  style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                  onClick: () => {
                    const goalCtx = (current || '').trim() ? `（长期目标：${String(current).trim().slice(0, 80)}）` : ''
                    void askLeadModel(
                      `关于小任务板第 ${i + 1} 步「${String(step.text || '').slice(0, 80)}」${goalCtx}：${preset.q}`,
                      '咨询小任务步骤',
                    )
                    setConsultIdx(-1)
                  },
                }, preset.label),
              ),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5 } },
              h('input', {
                className: 'dnb-input',
                style: { flex: 1, height: 27, fontSize: 11.5 },
                autoFocus: true,
                placeholder: '写下你对这一步的疑问，回车问主对话…',
                value: consultDraft,
                onChange: e => setConsultDraft(e.target.value),
                onKeyDown: e => {
                  if (e.key === 'Enter' && consultDraft.trim()) {
                    e.preventDefault()
                    const q = consultDraft.trim()
                    setConsultDraft('')
                    setConsultIdx(-1)
                    void askLeadModel(
                      `关于小任务板第 ${i + 1} 步「${String(step.text || '').slice(0, 80)}」：${q}`,
                      '咨询小任务步骤',
                    )
                  } else if (e.key === 'Escape') {
                    setConsultIdx(-1)
                  }
                },
              }),
              h('button', {
                type: 'button',
                className: 'dnb-primary-btn',
                style: { height: 27, padding: '0 9px', fontSize: 11, flexShrink: 0 },
                disabled: !consultDraft.trim(),
                onClick: () => {
                  const q = consultDraft.trim()
                  if (!q) return
                  setConsultDraft('')
                  setConsultIdx(-1)
                  void askLeadModel(
                    `关于小任务板第 ${i + 1} 步「${String(step.text || '').slice(0, 80)}」：${q}`,
                    '咨询小任务步骤',
                  )
                },
              }, '问主对话'),
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 27, padding: '0 8px', fontSize: 11, flexShrink: 0, color: 'var(--dnb-accent)' },
                disabled: isSecAsking,
                title: '不打断主对话，让助手直接在下面解释',
                onClick: () => {
                  const q = consultDraft.trim()
                  setConsultDraft('')
                  setConsultIdx(-1)
                  void askStepViaChief(i, step.text, q)
                },
              }, isSecAsking ? '解答中…' : '✦ 问助手'),
            ),
          )
        : null,
      (isSecAsking || secReply)
        ? h(
            'div',
            {
              style: {
                padding: '8px 10px',
                marginTop: 7,
                borderRadius: 9,
                background: 'rgba(128, 128, 136, 0.08)',
                border: '1px solid var(--dnb-border)',
                fontSize: 11.5,
                color: 'var(--dnb-text-2)',
                lineHeight: 1.5,
              },
              onClick: e => e.stopPropagation(),
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 } },
              h('span', { style: { fontSize: 10.5, fontWeight: 600, color: 'var(--dnb-accent)' } },
                isSecAsking ? '✦ 助手正在查资料准备解释…' : '✦ 助手解释'),
              !isSecAsking
                ? h('button', {
                    type: 'button',
                    className: 'dnb-icon-btn',
                    style: { width: 18, height: 18 },
                    title: '收起解释',
                    onClick: () => setSecAnswers(prev => {
                      const copy = { ...prev }
                      delete copy[i]
                      return copy
                    }),
                  }, h(Icon, { name: 'x', size: 11 }))
                : null,
            ),
            isSecAsking ? null : renderStructuredText(secReply),
          )
        : null,
    )
  }

  const stepApi = {
    consultIdx,
    secAskingIdx,
    secAnswers,
    onToggleStep: toggleStepDone,
    onExplainStep: (i, stepTitle) => void askLeadModel(buildExplainPrompt(stepTitle || (steps[i] && steps[i].text) || '', i), '咨询步骤含义'),
    onConsultStep: i => {
      setConsultIdx(consultIdx === i ? -1 : i)
      setConsultDraft('')
    },
    onOpenStepMenu: (i, x, y) => setContextMenu({ stepIndex: i, x, y }),
    onAppendStep: addStepWithText,
    renderStepConsult,
  }

  React.useEffect(() => {
    if (!contextMenu && !goalMenuOpen) return undefined
    const close = () => {
      setContextMenu(null)
      setGoalMenuOpen(false)
    }
    const onKey = e => { if (e.key === 'Escape') close() }
    document.addEventListener('click', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [contextMenu, goalMenuOpen])

  const objCollapsed = Boolean(view.planObjCollapsed)
  const handoffCollapsed = view.handoffSectionCollapsed !== false

  return h(
    'div',
    { className: 'dnb-view' },
    topSlot || null,

    // ==================== Zone 1: Route C Apple Bento Objective & Ring Hero ====================
    (() => {
      const hasGoalText = Boolean((current || '').trim())
      const showTextarea = !isInterventionLocked && (editingGoal || !hasGoalText)
      const totalSteps = bentoMeta ? Number(bentoMeta.totalSteps || 0) : steps.length
      const doneSteps = bentoMeta ? Number(bentoMeta.doneSteps || 0) : doneCount
      const totalTasks = bentoMeta ? Number(bentoMeta.totalTasks || 0) : 0
      const doneTasks = bentoMeta ? Number(bentoMeta.doneTasks || 0) : 0
      const blockedTasks = bentoMeta ? Number(bentoMeta.blockedTasks || 0) : 0
      const waitingTasks = bentoMeta ? Number(bentoMeta.waitingTasks || 0) : 0
      const runningAgents = bentoMeta ? Number(bentoMeta.runningAgents || 0) : 0
      const ratio = totalSteps > 0
        ? doneSteps / totalSteps
        : (totalTasks > 0 ? doneTasks / totalTasks : 0)
      const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)))
      const ringRadius = 25
      const ringCircumference = +(2 * Math.PI * ringRadius).toFixed(2)
      const ringOffset = +(ringCircumference * (1 - pct / 100)).toFixed(2)
      const ringColor = pct >= 100
        ? 'var(--dnb-sage)'
        : (blockedTasks > 0 ? 'var(--dnb-coral)' : 'var(--dnb-accent)')
      const activeStage = bentoMeta && bentoMeta.activeStage ? bentoMeta.activeStage : null

      return h(
        'div',
        {
          'data-dnb-section': 'tasks-plan',
          className: 'dnb-obj-card dnb-bento-hero',
          'data-locked': (isInterventionLocked || isGoalMode) ? '1' : '0',
          'data-collapsed': objCollapsed ? '1' : '0',
        },
        // Left Tile: Core Objective + Clean Text/Edit Toggle + Quick Actions
        h(
          'div',
          { className: 'dnb-bento-goal' },
          h(
            'div',
            { className: 'dnb-bento-goal-head' },
            h(
              'div',
              {
                className: 'dnb-bento-head-left',
                style: { cursor: 'pointer' },
                title: objCollapsed ? bi('展开完整 Bento 目标卡', 'Expand Bento goal card') : bi('收起上方详情', 'Collapse card'),
                onClick: () => patch({ planObjCollapsed: !objCollapsed }),
              },
              h(Icon, {
                name: 'chevron',
                size: 12,
                style: {
                  color: 'var(--dnb-text-3)',
                  transform: objCollapsed ? 'rotate(0deg)' : 'rotate(90deg)',
                  transition: 'transform 0.16s ease',
                  flexShrink: 0,
                },
              }),
              h('span', { className: 'dnb-bento-title' }, bi('核心目标', 'Core Objective')),
              !objCollapsed && board && board.objectiveAt && objective === null
                ? h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', flexShrink: 0 } }, timeLabel(board.objectiveAt))
                : null,
              isInterventionLocked
                ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'amber' }, h(Icon, { name: 'lock', size: 10 }), bi('已锁定', 'Locked'))
                : null,
              isGoalMode
                ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'amber' }, h(Icon, { name: 'target', size: 10 }), bi('盯着做', 'Goal On'))
                : null,
            ),
            h(
              'div',
              { className: 'dnb-bento-head-ops', onClick: e => e.stopPropagation() },
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: {
                  height: 22,
                  padding: '0 8px',
                  fontSize: 10.5,
                  gap: 4,
                  borderColor: isGoalMode ? 'var(--dnb-amber)' : 'var(--dnb-border-strong)',
                  background: isGoalMode ? 'var(--dnb-amber-soft)' : 'var(--dnb-accent-soft)',
                  color: isGoalMode ? 'var(--dnb-amber)' : 'var(--dnb-accent)',
                  fontWeight: 500,
                },
                title: isGoalMode
                  ? bi('取消目标锁定，切回普通模式', 'Exit goal mode')
                  : bi('设为目标后助手会盯着做，最后由你确认结束', 'Lock goal; ends only after your approval'),
                onClick: toggleGoalMode,
              }, h(Icon, { name: 'target', size: 11 }), isGoalMode ? bi('退出目标', 'Exit Goal') : bi('设为目标', 'Set Goal')),
              h('button', {
                type: 'button',
                className: 'dnb-pill dnb-pill-accent',
                style: { height: 22, padding: '0 8px', fontSize: 10.5, gap: 4 },
                title: bi('按目标让主对话拆成步骤，再派给子代理做', 'Break goal into steps and assign subagents'),
                onClick: () => {
                  if (typeof onTriggerPlanGraph === 'function') {
                    onTriggerPlanGraph(current)
                    return
                  }
                  const goalText = (current || '').trim()
                  const prompt = (goalText ? `针对长期目标「${goalText.slice(0, 100)}」，` : '')
                    + '请先调用 chief_board 的 plan.set 定好一二三四五顺序推进步骤，再用 graph.plan（填入对应 planStepId 与可选 targetPlanStepId）和 task.dispatch 将就绪节点并行派发给子代理团队。'
                  void askLeadModel(prompt, '拆解任务图')
                  patch({ tab: 'tasks' })
                },
              }, h(Icon, { name: 'sparkles', size: 11 }), bi('拆成步骤', 'Break Down')),
              h(
                'div',
                { className: 'dnb-more-wrap' },
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { height: 22, padding: '0 6px', fontSize: 11 },
                  'data-active': goalMenuOpen ? '1' : '0',
                  title: bi('战报导出与目标解释', 'Report export & explain'),
                  onClick: () => setGoalMenuOpen(v => !v),
                }, '⋯'),
                goalMenuOpen
                  ? h(
                      'div',
                      { className: 'dnb-more-menu', style: { minWidth: 164 } },
                      h('button', {
                        type: 'button',
                        className: 'dnb-more-item',
                        onClick: () => {
                          setGoalMenuOpen(false)
                          const md = buildSessionReportMarkdown({
                            board,
                            secView: view.secView,
                            chiefMeta: view.chiefMeta,
                            subagents: view.subagents,
                            guardWalls: view.guardWalls,
                            sessionId: view.sessionId,
                          })
                          const dl = downloadSessionReportMarkdown(md, view.sessionId)
                          if (dl && dl.ok) {
                            patch({ notice: bi('已导出任务报告：', 'Exported report: ') + dl.filename })
                          } else {
                            copyText(md, bi('任务报告已复制到剪贴板', 'Report copied to clipboard'))
                          }
                        },
                      }, h(Icon, { name: 'fileText', size: 12 }), bi('导出任务战报 (.md)', 'Export Report (.md)')),
                      hasGoalText
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-more-item',
                            onClick: () => {
                              setGoalMenuOpen(false)
                              void askLeadModel(
                                `请用通俗易懂的大白话给我解释一下当前核心目标「${String(current).trim().slice(0, 120)}」：核心卡点是什么、整体打算怎么解决？`,
                                '咨询核心目标',
                              )
                            },
                          }, h(Icon, { name: 'sparkles', size: 12 }), bi('用大白话解释目标', 'Explain Goal'))
                        : null,
                    )
                  : null,
              ),
            ),
          ),
          !objCollapsed
            ? h(
                React.Fragment,
                null,
                showTextarea
                  ? h('textarea', {
                      className: 'dnb-bare-area dnb-bento-textarea',
                      style: { minHeight: 46 },
                      autoFocus: editingGoal,
                      placeholder: bi('写下你想实现的目标，点右上「设为目标」后由助手盯着推进…', 'Write your goal, then click "Set Goal"…'),
                      value: current,
                      onChange: e => { if (!isInterventionLocked) setObjective(e.target.value) },
                      onBlur: () => {
                        setEditingGoal(false)
                        if (!isInterventionLocked) saveObjective()
                      },
                      onKeyDown: e => {
                        if (!isInterventionLocked && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault()
                          setEditingGoal(false)
                          saveObjective()
                        } else if (e.key === 'Escape') {
                          setEditingGoal(false)
                        }
                      },
                    })
                  : h(
                      'div',
                      {
                        className: 'dnb-bento-goal-text',
                        title: isInterventionLocked ? bi('强介入开启时目标已锁定', 'Goal locked during intervention') : bi('点击可直接修改目标', 'Click to edit goal'),
                        onClick: () => {
                          if (!isInterventionLocked) setEditingGoal(true)
                        },
                      },
                      hasGoalText ? current : bi('还没设置目标，点击这里写下…', 'No objective set — click to write…'),
                    ),
                (isInterventionLocked || isGoalMode || showTextarea)
                  ? h(
                      'div',
                      { className: 'dnb-bento-goal-foot' },
                      (isInterventionLocked || isGoalMode)
                        ? h('span', { style: { fontSize: 11, color: 'var(--dnb-amber)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 } },
                            h(Icon, { name: isInterventionLocked ? 'lock' : 'target', size: 11 }),
                            isInterventionLocked
                              ? bi('强介入中目标已锁，关掉强介入可修改', 'Locked during strong intervention')
                              : bi('正在盯着做完，好了请你点确认', 'Monitoring until your final sign-off'))
                        : h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } },
                            bi('失焦或 Ctrl+Enter 保存', 'Blur or Ctrl+Enter to save')),
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 } },
                        isInterventionLocked
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-pill',
                              style: { height: 21, padding: '0 8px', fontSize: 10.5, borderColor: 'var(--dnb-amber)', color: 'var(--dnb-amber)' },
                              title: bi('关掉强介入后就能改目标', 'Turn off intervention to unlock goal'),
                              onClick: () => void updateSecConfig({ emergencyStopIntervention: true }),
                            }, bi('关掉强介入并解锁', 'Stop & Unlock'))
                          : null,
                        !isInterventionLocked && objective !== null
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-pill dnb-pill-accent',
                              style: { height: 21, padding: '0 8px', fontSize: 10.5 },
                              onClick: () => {
                                setEditingGoal(false)
                                saveObjective()
                              },
                            }, bi('保存', 'Save'))
                          : null,
                      ),
                    )
                  : null,
              )
            : h('div', { className: 'dnb-bento-collapsed-preview' }, hasGoalText ? clampTitle(String(current).trim(), 48) : bi('还没填目标', 'No goal yet')),
        ),

        // Right Tile: Animated Progress Ring + Active Focus Pill + Quick Mode Switch
        !objCollapsed && bentoMeta
          ? h(
              'div',
              { className: 'dnb-bento-ring-tile' },
              h(
                'div',
                { className: 'dnb-bento-ring-top' },
                h(
                  'div',
                  { className: 'dnb-bento-ring-wrap' },
                  h(
                    'svg',
                    { className: 'dnb-bento-ring', width: 62, height: 62, viewBox: '0 0 62 62', 'aria-label': `${pct}%` },
                    h('circle', {
                      cx: 31,
                      cy: 31,
                      r: ringRadius,
                      fill: 'none',
                      stroke: 'var(--dnb-border-strong)',
                      strokeWidth: 4.5,
                    }),
                    h('circle', {
                      cx: 31,
                      cy: 31,
                      r: ringRadius,
                      fill: 'none',
                      stroke: ringColor,
                      strokeWidth: 4.5,
                      strokeLinecap: 'round',
                      strokeDasharray: String(ringCircumference),
                      strokeDashoffset: String(ringOffset),
                      transform: 'rotate(-90 31 31)',
                      style: { transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.25s ease' },
                    }),
                  ),
                  h(
                    'div',
                    { className: 'dnb-bento-ring-val' },
                    h('span', { className: 'dnb-bento-ring-num' }, String(pct)),
                    h('span', { className: 'dnb-bento-ring-pct' }, '%'),
                  ),
                ),
                h(
                  'div',
                  { className: 'dnb-bento-stats' },
                  h('div', { className: 'dnb-bento-stat-main' },
                    totalSteps > 0
                      ? bi(`计划 ${doneSteps} / ${totalSteps} 步`, `Plan ${doneSteps} / ${totalSteps}`)
                      : bi(`任务 ${doneTasks} / ${totalTasks} 项`, `Tasks ${doneTasks} / ${totalTasks}`),
                  ),
                  h(
                    'div',
                    { className: 'dnb-bento-stat-sub' },
                    [
                      totalTasks > 0 ? bi(`任务 ${doneTasks}/${totalTasks} 完成`, `${doneTasks}/${totalTasks} tasks`) : '',
                      runningAgents > 0 ? bi(`${runningAgents} 代理在忙`, `${runningAgents} agents`) : '',
                      blockedTasks > 0 ? bi(`${blockedTasks} 受阻`, `${blockedTasks} blocked`) : '',
                      waitingTasks > 0 ? bi(`${waitingTasks} 待前置`, `${waitingTasks} waiting`) : '',
                    ].filter(Boolean).join(' · ') || bi('按步骤稳步推进', 'Stepping cleanly'),
                  ),
                  activeStage
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-bento-focus-pill',
                        title: bi('定位到当前步骤', 'Jump to active step'),
                        onClick: () => bentoMeta.onJumpActive && bentoMeta.onJumpActive(activeStage.id),
                      },
                        h('span', { className: 'dnb-bento-focus-dot' }),
                        h('span', { className: 'dnb-bento-focus-txt' }, `${bi('第', 'Step ')}${activeStage.index}${bi('步 · ', ' · ')}${clampTitle(activeStage.title, 18)}`),
                      )
                    : (pct === 100 && (totalSteps > 0 || totalTasks > 0)
                        ? h('span', { className: 'dnb-bento-focus-pill', 'data-done': '1' }, h(Icon, { name: 'check', size: 10.5 }), bi('全部步骤已完成', 'All steps done'))
                        : null),
                ),
              ),
              h(
                'div',
                { className: 'dnb-bento-ring-foot' },
                h(
                  'span',
                  { className: 'dnb-bento-foot-hint' },
                  runningAgents > 0
                    ? bi(`${runningAgents} 个子代理并发推进中`, `${runningAgents} subagents active`)
                    : (totalSteps > 0
                        ? bi('点击下方流光节点查看子代理与详情', 'Click any node below for branches & details')
                        : bi('写下目标后点击「拆成步骤」或手动加步', 'Write goal then click Break Down')),
                ),
              ),
            )
          : null,
      )
    })(),

    // Inline Stale Plan Reset Prompt when Objective changed and old steps exist
    view.planResetPrompt
      ? h(
          'div',
          {
            className: 'dnb-group',
            style: {
              marginTop: 8,
              padding: '8px 10px',
              borderColor: 'var(--dnb-amber)',
              background: 'var(--dnb-amber-soft)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            },
          },
          h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text)', fontWeight: 500 } },
            `你改了目标，下面还有 ${steps.length} 条旧步骤：`),
          h(
            'div',
            { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': 'amber',
              onClick: () => void commitObjective(Boolean(view.planResetPrompt.setGoal), true),
            }, '删掉旧步骤重来'),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': 'accent',
              onClick: () => void commitObjective(Boolean(view.planResetPrompt.setGoal), false),
            }, '保留旧步骤并保存'),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              onClick: () => patch({ planResetPrompt: null }),
            }, '取消'),
          ),
        )
      : null,

    // Pending Goal Completion Human Approval Card
    (goalApproval && goalApproval.status === 'pending')
      ? h(
          'div',
          { className: 'dnb-goal-approval-card', style: { marginTop: 10 } },
          h('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-sage)', display: 'flex', alignItems: 'center', gap: 5 } },
            h(Icon, { name: 'target', size: 13 }),
            bi('助手觉得目标完成了，等你确认结束', 'Chief believes the goal is complete — awaiting approval')),
          goalApproval.summary
            ? h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text)', lineHeight: 1.5 } }, goalApproval.summary)
            : null,
          goalApproval.evidence
            ? h('div', {
                style: {
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: 'var(--dnb-card)',
                  border: '1px solid var(--dnb-border)',
                  fontSize: 11,
                  color: 'var(--dnb-text-2)',
                  whiteSpace: 'pre-wrap',
                },
              }, '检查结果：' + goalApproval.evidence)
            : null,
          rejectingGoal
            ? h(
                'div',
                { style: { display: 'flex', gap: 5, marginTop: 2 } },
                h('input', {
                  className: 'dnb-input',
                  style: { height: 26, fontSize: 11.5, flex: 1 },
                  placeholder: '写下哪里不满意，或补充新要求…',
                  value: rejectReason,
                  onChange: e => setRejectReason(e.target.value),
                  onKeyDown: e => {
                    if (e.key === 'Enter' && rejectReason.trim()) {
                      void rejectGoalApi(rejectReason).then(() => {
                        setRejectingGoal(false)
                        setRejectReason('')
                      })
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'dnb-primary-btn',
                  style: { height: 26, padding: '0 9px', fontSize: 11 },
                  disabled: view.busy || !rejectReason.trim(),
                  onClick: () => void rejectGoalApi(rejectReason).then(() => {
                    setRejectingGoal(false)
                    setRejectReason('')
                  }),
                }, '退回重做'),
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { height: 26, padding: '0 8px', fontSize: 11 },
                  onClick: () => setRejectingGoal(false),
                }, '取消'),
              )
            : h(
                'div',
                { style: { display: 'flex', gap: 6, marginTop: 2 } },
                h('button', {
                  type: 'button',
                  className: 'dnb-primary-btn',
                  style: { height: 26, padding: '0 11px', fontSize: 11.5, background: 'var(--dnb-sage)', color: '#0d1915', fontWeight: 600, gap: 4 },
                  disabled: view.busy,
                  onClick: () => void approveGoalApi(),
                }, h(Icon, { name: 'check', size: 11 }), bi('批准结项', 'Approve')),
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { height: 26, padding: '0 9px', fontSize: 11.5, gap: 4 },
                  onClick: () => {
                    setRejectingGoal(true)
                    setRejectReason('')
                  },
                }, h(Icon, { name: 'refresh', size: 11 }), bi('退回继续', 'Return')),
              ),
        )
      : null,

    // ==================== Zone 2: Collapsible Visual Work Topology ====================
    taskTopologySlot || null,

    // ==================== Zone 3: Unified Progress Task Board ====================
    typeof renderUnifiedBoard === 'function' ? renderUnifiedBoard(stepApi) : null,

    // ==================== Zone 4: Collapsible Cross-Session Handoff & Chief Deployment ====================
    (() => {
      const targets = Array.isArray(view.targets) ? view.targets : []
      const options = [{ id: 'new', label: '新开一个窗口，把助手带过去' }].concat(
        targets
          .filter(item => item && item.id !== view.sessionId)
          .map(item => ({
            id: item.id,
            label: [item.name || shortSession(item.id), timeLabel(item.lastSeen)].filter(Boolean).join(' · '),
          })),
      )
      const target = options.some(i => i.id === view.target) ? view.target : 'new'
      const policy = view.deployArchivePolicy || 'none'
      const drawers = Array.isArray(view.archiveFolders) ? view.archiveFolders : []
      const handoffObj = (board && board.handoff) || {}
      const hMeta = view.handoffMeta || {}
      const isPinned = Boolean(handoffObj.pinned || hMeta.pinned)
      const isCustom = Boolean((handoffObj.customText && handoffObj.customText.trim()) || hMeta.isCustom)
      const hSource = isCustom ? (handoffObj.source || hMeta.source || 'human') : 'auto'
      const sourceBadge = hSource === 'human'
        ? { label: bi('你改过', 'Edited'), tone: 'accent' }
        : hSource === 'chief'
          ? { label: bi('助手已更新', 'Chief updated'), tone: 'green' }
          : { label: bi('自动生成', 'Auto'), tone: undefined }

      const buildTransferOpts = () => ({
        deployChief: true,
        archiveTransferPolicy: policy,
        archiveDrawer: policy === 'drawer' ? (view.deployDrawer || (drawers[0] && drawers[0].id) || 'inbox') : '',
      })

      return h(
        'div',
        { 'data-dnb-section': 'tasks-handoff' },
        h(
          AccCard,
          {
            open: !handoffCollapsed,
            onToggle: () => patch({ handoffSectionCollapsed: !handoffCollapsed }),
            className: 'dnb-handoff-card',
          title: h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
            h(Icon, { name: 'workflow', size: 12.5, style: { color: 'var(--dnb-amber)' } }),
            bi('换新窗口接着做', 'Continue in New Window')),
          headTitle: handoffCollapsed ? bi('展开换窗口交接设置', 'Expand handoff options') : bi('收起交接设置', 'Collapse handoff options'),
          bodyStyle: { padding: 10, display: 'flex', flexDirection: 'column', gap: 8 },
          badges: h('span', {
            className: 'dnb-tag',
            style: {
              fontSize: 10,
              background: sourceBadge.tone === 'accent'
                ? 'var(--dnb-accent-soft)'
                : sourceBadge.tone === 'green'
                  ? 'var(--dnb-sage-soft)'
                  : undefined,
              color: sourceBadge.tone === 'accent'
                ? 'var(--dnb-accent)'
                : sourceBadge.tone === 'green'
                  ? 'var(--dnb-sage)'
                  : 'var(--dnb-text-3)',
            },
          }, sourceBadge.label),
          actions: h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            'data-tone': isPinned ? 'amber' : undefined,
            title: isPinned
              ? bi('已定住，更新不会盖掉你的修改；再点解锁', 'Pinned: updates keep your edits; click to unpin')
              : bi('定住后，自动更新不会覆盖你的内容', 'Stop auto updates from overwriting your edits'),
            onClick: () => void toggleHandoffPin(!isPinned),
          }, h(Icon, { name: 'pin', size: 10.5 }), isPinned ? bi('已定住', 'Pinned') : bi('定住防改', 'Pin')),
        },
        h(
          'div',
          { style: { fontSize: 11, color: 'var(--dnb-text-2)' } },
          bi('选要带去新窗口的档案。模型和规则会一起同步，强介入默认关闭保安全：', 'Pick archives to bring along. Settings sync too, with intervention off:'),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
          [
            { key: 'none', label: bi('不带档案', 'No archives') },
            { key: 'mounted', label: bi('只带认知桌面的资料', 'Cognitive desktop only') },
            { key: 'drawer', label: bi('带选中的分类抽屉', 'Selected folder') },
            { key: 'all', label: bi('带本窗口全部档案', 'All window archives') },
          ].map(p =>
            h('button', {
              key: p.key,
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': policy === p.key ? 'accent' : undefined,
              onClick: () => {
                patch({ deployArchivePolicy: p.key })
                if (p.key === 'drawer' && !view.archiveLoaded) void loadArchives(false)
              },
            }, p.label),
          ),
        ),
        policy === 'drawer'
          ? h('select', {
              className: 'dnb-input',
              style: { height: 30, padding: '0 24px 0 10px', borderRadius: 9, fontSize: 12 },
              value: view.deployDrawer || ((drawers[0] && drawers[0].id) || 'inbox'),
              onChange: e => patch({ deployDrawer: e.target.value }),
            }, drawers.length
              ? drawers.map(d => h('option', { key: d.id, value: d.id }, `${d.label} (${d.count || 0} 份)`))
              : [h('option', { key: 'inbox', value: 'inbox' }, '未分类收件箱（加载中…）')])
          : null,
        h(
          'div',
          { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          h('button', {
            type: 'button',
            className: 'dnb-primary-btn',
            style: { flex: 1, height: 30, fontSize: 11.5, gap: 5 },
            disabled: Boolean(view.handoffBusy),
            onClick: () => void requestTransferWithGuard('create', buildTransferOpts()),
          }, h(Icon, { name: 'workflow', size: 12 }), bi('新开窗口接着做', 'Open New Window & Continue')),
          h('button', {
            type: 'button',
            className: 'dnb-pill',
            style: { height: 30, padding: '0 10px', fontSize: 11.5 },
            disabled: Boolean(view.handoffBusy),
            onClick: async () => {
              const text = store.handoffText || (await loadHandoff())?.text || ''
              if (text) copyText(text, bi('交接单已复制', 'Handoff copied'))
            },
          }, h(Icon, { name: 'copy', size: 12 }), bi('复制交接单', 'Copy Handoff')),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: 6 } },
          h('select', {
            className: 'dnb-input',
            style: { flex: 1, height: 30, padding: '0 24px 0 10px', borderRadius: 99, fontSize: 12 },
            value: target,
            onChange: e => patch({ target: e.target.value }),
          }, options.map(i => h('option', { key: i.id, value: i.id }, i.label))),
          h('button', {
            type: 'button',
            className: 'dnb-pill dnb-pill-accent',
            style: { height: 28, padding: '0 10px', fontSize: 11.5 },
            disabled: Boolean(view.handoffBusy),
            onClick: () => void requestTransferWithGuard(target === 'new' ? 'create' : target, buildTransferOpts()),
          }, '发到选中窗口'),
        ),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 5 } },
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': view.handoffEditing ? 'accent' : undefined,
              onClick: async () => {
                if (view.handoffEditing) {
                  patch({ handoffEditing: false })
                  return
                }
                const res = await loadHandoff()
                const curText = (res && res.text) || store.handoffText || ''
                patch({ handoffEditing: true, handoffDraft: curText })
                setShowHandoffPreview(false)
              },
            }, view.handoffEditing ? bi('收起编辑', 'Done') : h(React.Fragment, null, h(Icon, { name: 'edit', size: 10.5 }), bi('修改交接单', 'Edit Handoff'))),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              onClick: () => {
                const nextShow = !showHandoffPreview
                setShowHandoffPreview(nextShow)
                if (nextShow) void loadHandoff()
              },
            }, showHandoffPreview ? '收起预览' : '预览交接单'),
            isCustom
              ? h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  title: '放弃你的修改，改回自动生成',
                  onClick: () => void resetHandoffAuto(),
                }, '↺ 改回自动生成')
              : null,
          ),
          view.transferNote
            ? h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } }, view.transferNote)
            : null,
        ),
        view.handoffEditing
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 } },
              h('textarea', {
                className: 'dnb-input',
                rows: 8,
                style: {
                  width: '100%',
                  fontSize: 11.5,
                  lineHeight: 1.5,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  resize: 'vertical',
                  padding: '8px 10px',
                },
                value: view.handoffDraft || '',
                placeholder: '在这里改交接单（支持 Markdown）。点下方「保存并定住」就不怕被覆盖…',
                onChange: e => patch({ handoffDraft: e.target.value }),
              }),
              h(
                'div',
                { style: { display: 'flex', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' } },
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { height: 26, padding: '0 10px', fontSize: 11 },
                  onClick: () => patch({ handoffEditing: false }),
                }, '取消'),
                h('button', {
                  type: 'button',
                  className: 'dnb-pill dnb-pill-accent',
                  style: { height: 26, padding: '0 10px', fontSize: 11 },
                  onClick: () => void saveHandoffCustom(view.handoffDraft, false),
                }, '保存修改'),
                h('button', {
                  type: 'button',
                  className: 'dnb-primary-btn',
                  style: { height: 26, padding: '0 11px', fontSize: 11, background: 'var(--dnb-amber)', color: '#181410', fontWeight: 600, gap: 4 },
                  onClick: () => void saveHandoffCustom(view.handoffDraft, true),
                }, h(Icon, { name: 'pin', size: 11 }), bi('保存并定住', 'Save & Pin')),
              ),
            )
          : null,
        showHandoffPreview && !view.handoffEditing
          ? h('pre', { className: 'dnb-pre', style: { maxHeight: 170, marginTop: 2 } }, view.handoffText || '加载中…')
          : null,
        ),
      )
    })(),

    // Upgraded Step Consultation & Action Context Menu
    contextMenu && contextMenu.stepIndex !== undefined
      ? (() => {
          const idx = contextMenu.stepIndex
          const s = steps[idx]
          const stepTitle = String((s && s.text) || '').slice(0, 80)
          const isDone = Boolean(s && s.done)
          return h(
            'div',
            {
              className: 'dnb-menu',
              style: {
                minWidth: 214,
                left: Math.min(contextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 800) - 226),
                top: Math.min(contextMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 600) - 240),
              },
            },
            h('div', {
              className: 'dnb-menu-item',
              style: { color: 'var(--dnb-accent)', fontWeight: 600 },
              onClick: () => {
                setContextMenu(null)
                void askLeadModel(buildExplainPrompt(stepTitle, idx), '咨询步骤含义')
              },
            }, h(Icon, { name: 'sparkles', size: 13 }), '这条是什么意思 / 为什么有这步'),
            h('div', {
              className: 'dnb-menu-item',
              onClick: () => {
                setContextMenu(null)
                void askStepViaChief(idx, stepTitle)
              },
            }, '✦ 让助手解释（不打断主对话）'),
            h('div', {
              className: 'dnb-menu-item',
              onClick: () => {
                setContextMenu(null)
                setConsultIdx(idx)
                setConsultDraft('')
              },
            }, '💬 对这一步随便提问…'),
            h('div', {
              className: 'dnb-menu-item',
              style: { borderTop: '1px solid var(--dnb-border)', marginTop: 3, paddingTop: 6 },
              onClick: () => {
                setContextMenu(null)
                const q = isDone
                  ? `小任务板第 ${idx + 1} 步「${stepTitle}」已标记完成，请简明告诉我这一步具体查出了什么结论、改了哪里？`
                  : `小任务板第 ${idx + 1} 步「${stepTitle}」目前进展如何，有没有遇到卡点？`
                void askLeadModel(q, '询问步骤进展')
              },
            }, isDone ? '问这一步改了什么' : '问这一步做到哪了'),
            isDone
              ? h('div', {
                  className: 'dnb-menu-item',
                  onClick: () => {
                    setContextMenu(null)
                    const next = keepIds(steps)
                    next[idx] = { ...next[idx], done: false }
                    pushSteps(next)
                  },
                }, '改回未完成')
              : h('div', {
                  className: 'dnb-menu-item',
                  onClick: () => {
                    setContextMenu(null)
                    void askLeadModel(
                      `请核验小任务板第 ${idx + 1} 步「${stepTitle}」是否已完成，若已完成请勾选并记录验证依据。`,
                      '核验勾选步骤',
                    )
                  },
                }, '让 AI 检查并标完成'),
            h('div', {
              className: 'dnb-menu-item',
              style: { color: '#ff453a', borderTop: '1px solid var(--dnb-border)', marginTop: 3, paddingTop: 6 },
              onClick: () => {
                setContextMenu(null)
                const next = keepIds(steps)
                next.splice(idx, 1)
                pushSteps(next)
              },
            }, '删除步骤'),
          )
        })()
      : null,
  )
}

export { HandoffTab }
