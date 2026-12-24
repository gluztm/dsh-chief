/**
 * Plan & Execution Tab (PlanTab) + Settings Tab facade.
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, store } from '../store.js'
import { clampTitle, timeLabel } from '../utils.js'
import {
  call,
  updateSecConfig,
  approveGoalApi,
  rejectGoalApi,
  act,
  askLeadModel,
  copyText,
} from '../api.js'
import { buildSessionReportMarkdown, downloadSessionReportMarkdown } from '../report.js'
import {
  Icon,
  FixedContextMenu,
  renderStructuredText,
} from '../components/common.js'
import { HandoffTab } from './settings.js'

export function PlanTab({
  board,
  topSlot = null,
  bentoMeta = null,
  compactGoal = false,
  taskTopologySlot = null,
  renderUnifiedBoard = null,
  onTriggerPlanGraph = null,
}) {
  const view = store
  const [objective, setObjective] = React.useState(null)
  const [editingGoal, setEditingGoal] = React.useState(false)
  const [contextMenu, setContextMenu] = React.useState(null)
  const [consultIdx, setConsultIdx] = React.useState(-1)
  const [consultMode, setConsultMode] = React.useState('ask')
  const [consultDraft, setConsultDraft] = React.useState('')
  const [subagentName, setSubagentName] = React.useState('')
  const [subagentProvider, setSubagentProvider] = React.useState('spawn')
  const [subagentBusy, setSubagentBusy] = React.useState(false)
  const [secAnswers, setSecAnswers] = React.useState({})
  const [secAskingIdx, setSecAskingIdx] = React.useState(-1)
  const [rejectingGoal, setRejectingGoal] = React.useState(false)
  const [rejectReason, setRejectReason] = React.useState('')
  const [goalMenuOpen, setGoalMenuOpen] = React.useState(false)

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

  const notifyChiefAboutStepAction = async (promptText, fallbackNotice, saveAnswerIdx = -1) => {
    if (saveAnswerIdx >= 0) setSecAskingIdx(saveAnswerIdx)
    try {
      const out = await call('chief/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: store.sessionId, text: promptText }),
      })
      const reply = String((out && (out.reply || out.answer || out.text)) || '').trim()
      if (saveAnswerIdx >= 0 && reply) {
        setSecAnswers(prev => ({ ...prev, [saveAnswerIdx]: reply }))
      }
      patch({ notice: reply ? clampTitle(reply, 90) : fallbackNotice })
    } catch (error) {
      patch({ error: String((error && error.message) || error) })
    } finally {
      if (saveAnswerIdx >= 0) setSecAskingIdx(-1)
    }
  }

  const renderStepConsult = (i, stepObj = null) => {
    const step = steps[i] || (stepObj ? { text: stepObj.title, done: stepObj.done } : null)
    if (!step) return null
    const isConsulting = consultIdx === i
    const secReply = secAnswers[i] || ''
    const isSecAsking = secAskingIdx === i
    if (!isConsulting && !isSecAsking && !secReply) return null

    const stepLabel = String(step.text || '').slice(0, 80)
    const goalCtx = (current || '').trim() ? `（核心目标：${String(current).trim().slice(0, 80)}）` : ''
    const activeMode = consultMode === 'subagent' || consultMode === 'toggle' || consultMode === 'delete'
      ? consultMode
      : 'ask'
    const existingSubagents = Array.isArray(view.subagents)
      ? Array.from(new Set(view.subagents.filter(a => a && a.name && a.name !== 'lead' && !a.retired).map(a => String(a.name).trim()))).slice(0, 6)
      : []

    const closeConsult = () => {
      setConsultIdx(-1)
      setConsultDraft('')
      setConsultMode('ask')
      setSubagentName('')
      setSubagentProvider('spawn')
      setSubagentBusy(false)
    }

    const submitAskLead = () => {
      const q = consultDraft.trim()
      closeConsult()
      if (q) {
        void askLeadModel(`关于小任务板第 ${i + 1} 步「${stepLabel}」${goalCtx}：${q}`, '询问步骤')
      } else {
        void askLeadModel(buildExplainPrompt(stepLabel, i), '询问步骤')
      }
    }

    const submitAskChief = () => {
      const q = consultDraft.trim()
      closeConsult()
      void askStepViaChief(i, step.text, q)
    }

    const commitAddSubagent = async (dispatchNow = true) => {
      if (subagentBusy) return
      const cleanAgent = String(subagentName || '').trim().replace(/^@/, '')
      const note = consultDraft.trim()
      const taskTitle = clampTitle(note || stepLabel || `第 ${i + 1} 步子任务`, 90)
      setSubagentBusy(true)
      try {
        const addRes = await act({
          action: 'task.add',
          title: taskTitle,
          ...(step.id ? { planStepId: step.id } : {}),
          ...(cleanAgent ? { owner: cleanAgent, subagent: cleanAgent } : {}),
          ...(note ? { note } : {}),
        })
        if (!addRes || !addRes.ok || !addRes.task || !addRes.task.id) {
          patch({ error: (addRes && addRes.error) || bi('创建子代理任务失败', 'Failed to add subagent task') })
          return
        }
        if (!dispatchNow) {
          closeConsult()
          patch({ notice: bi(`已挂入子代理待办「${taskTitle}」`, `Queued subagent task "${taskTitle}"`) })
          return
        }
        const dispRes = await act({
          action: 'task.dispatch',
          id: addRes.task.id,
          ...(cleanAgent ? { agent: cleanAgent, subagent: cleanAgent } : {}),
          ...(step.id ? { planStepId: step.id } : {}),
          provider: subagentProvider === 'fork' ? 'fork' : 'spawn',
          ...(note ? { prompt: note } : {}),
        })
        if (dispRes && dispRes.ok) {
          const finalName = String(dispRes.agent || dispRes.dispatchedName || cleanAgent || '子代理').replace(/^@/, '')
          closeConsult()
          patch({ notice: bi(`✓ 已添加并派发子代理 @${finalName} 开始执行`, `✓ Added & dispatched subagent @${finalName}`) })
        } else {
          patch({ error: (dispRes && dispRes.error) || bi('任务已挂入本步，但子代理派发失败', 'Task queued, but subagent dispatch failed') })
        }
      } finally {
        setSubagentBusy(false)
      }
    }

    const commitToggle = (relayTarget = '') => {
      const note = consultDraft.trim()
      const nextDone = !step.done
      const next = keepIds(steps)
      if (!next[i]) return
      next[i] = { ...next[i], done: nextDone }
      pushSteps(next)
      closeConsult()
      if (!relayTarget) {
        patch({ notice: nextDone ? '已标为已完成' : '已标记为未完成' })
        return
      }
      const actionDesc = nextDone ? '重新标为已完成' : '改回未完成'
      const msg = `我已将小任务板第 ${i + 1} 步「${stepLabel}」${actionDesc}${goalCtx}。${note ? `附带说明：${note}` : '请据此调整后续安排。'}`
      if (relayTarget === 'lead') {
        void askLeadModel(msg, nextDone ? '标记完成并递话' : '标未完成并递话')
      } else if (relayTarget === 'chief') {
        void notifyChiefAboutStepAction(msg, nextDone ? '已标完成并通知助手' : '已标未完成并通知助手', i)
      }
    }

    const commitDelete = (relayTarget = '') => {
      const note = consultDraft.trim()
      const next = keepIds(steps)
      if (!next[i]) return
      next.splice(i, 1)
      pushSteps(next)
      setSecAnswers(prev => {
        const copy = { ...prev }
        delete copy[i]
        return copy
      })
      closeConsult()
      if (!relayTarget) {
        patch({ notice: `已删除第 ${i + 1} 步` })
        return
      }
      const msg = `我已删除小任务板第 ${i + 1} 步「${stepLabel}」${goalCtx}。${note ? `附带说明：${note}` : '请知悉后续不再做这一步。'}`
      if (relayTarget === 'lead') {
        void askLeadModel(msg, '删除步骤并递话')
      } else if (relayTarget === 'chief') {
        void notifyChiefAboutStepAction(msg, '已删除步骤并通知助手')
      }
    }

    return h(
      React.Fragment,
      null,
      isConsulting
        ? h(
            'div',
            {
              'data-cui-step-consult': activeMode,
              style: {
                padding: '8px 10px',
                marginTop: 7,
                borderRadius: 10,
                background: activeMode === 'delete' ? 'rgba(255, 69, 58, 0.08)' : 'var(--dnb-accent-soft, rgba(159, 142, 255, 0.08))',
                border: activeMode === 'delete' ? '1px solid rgba(255, 69, 58, 0.32)' : '1px solid var(--dnb-border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              },
              onClick: e => e.stopPropagation(),
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              h('span', {
                style: {
                  fontSize: 11,
                  fontWeight: 600,
                  color: activeMode === 'delete' ? '#ff453a' : 'var(--dnb-accent)',
                },
              },
                activeMode === 'delete'
                  ? bi('删除步骤 · 可顺便递话给主代理 / 助手', 'Delete step · optional note')
                  : activeMode === 'toggle'
                    ? bi(step.done ? '标记为未完成 · 可附带递话' : '标记为已完成 · 可附带递话', step.done ? 'Mark incomplete · optional note' : 'Mark complete · optional note')
                    : activeMode === 'subagent'
                      ? bi('添加并派发子代理', 'Add & Dispatch Subagent')
                      : bi('询问这一步（发给主代理或助手）', 'Ask Lead or Chief about this step')),
              h('button', {
                type: 'button',
                className: 'dnb-icon-btn',
                style: { width: 18, height: 18 },
                title: bi('关闭', 'Close'),
                onClick: closeConsult,
              }, h(Icon, { name: 'x', size: 11 })),
            ),
            activeMode === 'subagent' && existingSubagents.length > 0
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
                  h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('复用:', 'Reuse:')),
                  existingSubagents.map(name =>
                    h('button', {
                      key: name,
                      type: 'button',
                      className: 'dnb-sec-chip',
                      style: {
                        fontSize: 10.5,
                        height: 20,
                        padding: '0 7px',
                        ...(subagentName === name ? { borderColor: 'var(--dnb-accent)', color: 'var(--dnb-accent)' } : {}),
                      },
                      onClick: () => setSubagentName(subagentName === name ? '' : name),
                    }, `@${name}`),
                  ),
                )
              : null,
            activeMode === 'subagent'
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('input', {
                    className: 'dnb-input',
                    style: { flex: '1 1 150px', height: 27, fontSize: 11.5 },
                    autoFocus: true,
                    placeholder: bi('子代理名（如 coder / reviewer，留空自动命名）', 'Subagent name (optional, auto if empty)'),
                    value: subagentName,
                    onChange: e => setSubagentName(e.target.value),
                    onKeyDown: e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void commitAddSubagent(true)
                      } else if (e.key === 'Escape') {
                        closeConsult()
                      }
                    },
                  }),
                  h(
                    'div',
                    { className: 'dnb-seg', style: { padding: 2, flexShrink: 0 } },
                    [
                      { key: 'spawn', label: bi('独立新开', 'Fresh'), tip: bi('新开干净子代理对话，省额度不带当前长历史', 'Fresh subagent chat without long history') },
                      { key: 'fork', label: bi('继承上下文', 'With Context'), tip: bi('带当前对话背景出发，子代理能看懂前文细节', 'Inherits current conversation background') },
                    ].map(opt =>
                      h('button', {
                        key: opt.key,
                        type: 'button',
                        className: 'dnb-seg-btn',
                        style: { padding: '2px 7px', fontSize: 10.5 },
                        'data-active': subagentProvider === opt.key ? '1' : '0',
                        'data-cui-tip': opt.tip,
                        onClick: () => setSubagentProvider(opt.key),
                      }, opt.label),
                    ),
                  ),
                )
              : null,
            activeMode === 'subagent'
              ? h(
                  'div',
                  {
                    'data-cui-subagent-presets': '1',
                    style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
                  },
                  h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('角色快选：', 'Role:')),
                  [
                    {
                      key: 'reviewer',
                      label: bi('代码审阅', 'Reviewer'),
                      agent: 'reviewer',
                      prompt: bi('审阅本步相关代码改动，重点排查边界条件、安全隐患与未覆盖路径，给出精简可执行结论。', 'Review code changes for edge cases, security risks, and regressions; return concise findings.'),
                    },
                    {
                      key: 'tester',
                      label: bi('测试验收', 'Tester'),
                      agent: 'tester',
                      prompt: bi('为本步补跑构建与回归测试，验证关键路径并回报实际运行输出。', 'Run build and regression tests for this step and report verified execution results.'),
                    },
                    {
                      key: 'scout',
                      label: bi('排障侦察', 'Scout'),
                      agent: 'scout',
                      prompt: bi('快速排查本步涉及的上下文、依赖与潜在冲突，先给出根因与最小改动方案。', 'Inspect related files, dependencies, and conflicts; report root cause and minimal fix plan.'),
                    },
                  ].map(preset =>
                    h('button', {
                      key: preset.key,
                      type: 'button',
                      className: 'dnb-pill',
                      style: { height: 21, padding: '0 7px', fontSize: 10.5 },
                      'data-cui-tip': preset.prompt,
                      onClick: () => {
                        setSubagentName(preset.agent)
                        if (!consultDraft.trim()) setConsultDraft(preset.prompt)
                      },
                    }, preset.label),
                  ),
                )
              : null,
            h('input', {
              className: 'dnb-input',
              style: { width: '100%', height: 27, fontSize: 11.5 },
              autoFocus: activeMode !== 'subagent',
              placeholder: activeMode === 'subagent'
                ? bi('交办给子代理的任务/指令（留空按本步内容执行，回车派发）…', 'Task instructions for subagent (Enter to dispatch)…')
                : activeMode === 'ask'
                  ? bi('写下你的疑问（留空点按钮则直接解释这一步）…', 'Ask a question (leave blank to explain)…')
                  : bi('可选：写一句要顺便递给主代理 / 助手的话…', 'Optional note to relay to Lead or Chief…'),
              value: consultDraft,
              onChange: e => setConsultDraft(e.target.value),
              onKeyDown: e => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (activeMode === 'subagent') void commitAddSubagent(true)
                  else if (activeMode === 'ask') submitAskLead()
                  else if (activeMode === 'toggle') commitToggle(consultDraft.trim() ? 'lead' : '')
                  else if (activeMode === 'delete') commitDelete(consultDraft.trim() ? 'lead' : '')
                } else if (e.key === 'Escape') {
                  closeConsult()
                }
              },
            }),
            activeMode === 'subagent'
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-primary-btn',
                    'data-cui-step-subagent-submit': '1',
                    style: { height: 26, padding: '0 10px', fontSize: 11 },
                    disabled: subagentBusy,
                    onClick: () => void commitAddSubagent(true),
                  }, subagentBusy ? bi('派发中…', 'Dispatching…') : bi('添加并派发子代理', 'Add & Dispatch')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    style: { height: 26, padding: '0 9px', fontSize: 11 },
                    disabled: subagentBusy,
                    onClick: () => void commitAddSubagent(false),
                  }, bi('仅挂待办', 'Queue Only')),
                )
              : activeMode === 'ask'
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-primary-btn',
                    style: { height: 26, padding: '0 10px', fontSize: 11 },
                    onClick: submitAskLead,
                  }, bi('问主代理', 'Ask Lead')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    style: { height: 26, padding: '0 10px', fontSize: 11, color: 'var(--dnb-accent)' },
                    disabled: isSecAsking,
                    title: bi('不打断主对话，让助手直接在下面解答', 'Ask Chief privately without interrupting main chat'),
                    onClick: submitAskChief,
                  }, isSecAsking ? bi('解答中…', 'Asking…') : bi('✦ 问参谋长', '✦ Ask Chief')),
                )
              : activeMode === 'toggle'
                ? h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      style: { height: 26, padding: '0 9px', fontSize: 11 },
                      onClick: () => commitToggle(''),
                    }, step.done ? bi('仅标未完成', 'Mark Incomplete') : bi('仅标完成', 'Mark Done')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-primary-btn',
                      style: { height: 26, padding: '0 9px', fontSize: 11 },
                      onClick: () => commitToggle('lead'),
                    }, bi('标记并递主代理', 'Mark & Tell Lead')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      style: { height: 26, padding: '0 9px', fontSize: 11, color: 'var(--dnb-accent)' },
                      disabled: isSecAsking,
                      onClick: () => commitToggle('chief'),
                    }, bi('✦ 标记并递助手', '✦ Mark & Tell Chief')),
                  )
                : h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      style: { height: 26, padding: '0 9px', fontSize: 11, color: '#ff453a', borderColor: 'rgba(255, 69, 58, 0.36)' },
                      onClick: () => commitDelete(''),
                    }, bi('仅删除', 'Delete Only')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-primary-btn',
                      style: { height: 26, padding: '0 9px', fontSize: 11 },
                      onClick: () => commitDelete('lead'),
                    }, bi('删除并递主代理', 'Delete & Tell Lead')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      style: { height: 26, padding: '0 9px', fontSize: 11, color: 'var(--dnb-accent)' },
                      disabled: isSecAsking,
                      onClick: () => commitDelete('chief'),
                    }, bi('✦ 删除并递助手', '✦ Delete & Tell Chief')),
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
                isSecAsking ? '✦ 参谋长正在查资料准备解答…' : '✦ 参谋长回复'),
              !isSecAsking
                ? h('button', {
                    type: 'button',
                    className: 'dnb-icon-btn',
                    style: { width: 18, height: 18 },
                    title: '收起回复',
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
      if (consultIdx === i && consultMode === 'ask') {
        setConsultIdx(-1)
      } else {
        setConsultIdx(i)
        setConsultMode('ask')
      }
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
    const timer = setTimeout(() => document.addEventListener('click', close), 0)
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [contextMenu, goalMenuOpen])

  const objCollapsed = Boolean(view.planObjCollapsed)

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
          'data-compact-goal': compactGoal ? '1' : '0',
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
                'data-cui-tip': objCollapsed ? bi('展开核心目标卡', 'Expand goal card') : bi('收起上方详情', 'Collapse card'),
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
              compactGoal && (totalSteps > 0 || totalTasks > 0)
                ? h('span', {
                    className: 'dnb-acc-badge',
                    'data-tone': blockedTasks > 0 ? 'coral' : (pct >= 100 ? 'sage' : undefined),
                    style: { flexShrink: 0 },
                  }, [
                    totalSteps > 0 ? bi(`${doneSteps}/${totalSteps} 步`, `${doneSteps}/${totalSteps} steps`) : '',
                    totalTasks > 0 ? bi(`${doneTasks}/${totalTasks} 任务`, `${doneTasks}/${totalTasks} tasks`) : '',
                  ].filter(Boolean).join(' · '))
                : null,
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
                title: bi('通过平滑递话让主对话拆成步骤，再派给子代理做（不打断当前执行）', 'Relay goal to main chat to break into steps without interrupting'),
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
                { className: 'dnb-more-wrap', onClick: e => e.stopPropagation() },
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { height: 22, padding: '0 6px', fontSize: 11 },
                  'data-active': goalMenuOpen ? '1' : '0',
                  title: bi('战报导出与目标解释', 'Report export & explain'),
                  onClick: e => {
                    e.stopPropagation()
                    setGoalMenuOpen(v => !v)
                  },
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
                      placeholder: bi('写下你想实现的目标，点右上「设为目标」后让参谋长帮你盯着推进…', 'Write your goal, then click "Set Goal"…'),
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

        // Right Tile: Animated Progress Ring (omitted in compactGoal mode to avoid duplicating the Dashboard ring)
        !compactGoal && !objCollapsed && bentoMeta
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
                      totalTasks > 0 && (totalTasks !== totalSteps || doneTasks !== doneSteps) ? bi(`任务 ${doneTasks}/${totalTasks} 完成`, `${doneTasks}/${totalTasks} tasks`) : '',
                      runningAgents > 0 ? bi(`${runningAgents} 代理在忙`, `${runningAgents} agents`) : '',
                      blockedTasks > 0 ? bi(`${blockedTasks} 受阻`, `${blockedTasks} blocked`) : '',
                      waitingTasks > 0 ? bi(`${waitingTasks} 待前置`, `${waitingTasks} waiting`) : '',
                    ].filter(Boolean).join(' · '),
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
                        ? bi('点下方步骤查看详情', 'Click any node below for branches & details')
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

    // Concise Step Context Menu (3 focused actions: Add Subagent / Mark Status / Delete)
    contextMenu && contextMenu.stepIndex !== undefined
      ? (() => {
          const idx = contextMenu.stepIndex
          const s = steps[idx]
          const isDone = Boolean(s && s.done)
          return h(
            FixedContextMenu,
            {
              x: contextMenu.x,
              y: contextMenu.y,
              minWidth: 196,
              estHeight: 140,
              'data-cui-step-menu': '1',
            },
            h('div', {
              className: 'dnb-menu-item',
              'data-cui-step-menu-subagent': '1',
              onClick: () => {
                setContextMenu(null)
                setConsultIdx(idx)
                setConsultMode('subagent')
                setConsultDraft('')
                setSubagentName('')
                setSubagentProvider('spawn')
                setSubagentBusy(false)
              },
            }, bi('添加子代理', 'Add Subagent')),
            h('div', {
              className: 'dnb-menu-item',
              'data-cui-step-menu-toggle': '1',
              onClick: () => {
                setContextMenu(null)
                setConsultIdx(idx)
                setConsultMode('toggle')
                setConsultDraft('')
              },
            }, isDone
              ? bi('标记为未完成（可递话）', 'Mark Incomplete (or Tell)')
              : bi('标记为已完成（可递话）', 'Mark Complete (or Tell)')),
            h('div', {
              className: 'dnb-menu-item',
              'data-cui-step-menu-delete': '1',
              style: { color: '#ff453a', borderTop: '1px solid var(--dnb-border)', marginTop: 3, paddingTop: 6 },
              onClick: () => {
                setContextMenu(null)
                setConsultIdx(idx)
                setConsultMode('delete')
                setConsultDraft('')
              },
            }, bi('删除步骤（可递话）', 'Delete Step (or Tell)')),
          )
        })()
      : null,
  )
}

export { HandoffTab }
