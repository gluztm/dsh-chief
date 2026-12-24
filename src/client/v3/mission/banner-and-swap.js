/**
 * src/client/v3/mission/banner-and-swap.js — 渠道 1：任务线纯辅助函数、横幅 (CuiMissionBanner) 与在新对话中继续弹窗 (CuiMissionSwapModal)。
 * Extracted from src/client/v3/mission-room.js.
 */
import { React, h } from '../../react-runtime.js'
import { patch, store, isSubagentSessionId, dismissMissionClaim } from '../../store.js'
import { bi } from '../../i18n.js'
import { shortSession, relativeTimeLabel, isInternalProbeName } from '../../utils.js'
import { v300OpenSession, bindSessionToMissionApi, createIndependentMissionApi, pitStopSwapMissionApi } from '../../api.js'
import { Icon } from '../../components/common.js'

export const CUI_MISSION_STATUS_META = {
  active: { zh: '推进中', en: 'Active', tone: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  paused: { zh: '已暂停', en: 'Paused', tone: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
  completed: { zh: '已完成', en: 'Done', tone: '#6366f1', bg: 'rgba(99,102,241,0.14)' },
  archived: { zh: '已归档', en: 'Archived', tone: '#94a3b8', bg: 'rgba(148,163,184,0.16)' },
}

export function cuiMissionHumanToolLabel(rawTool) {
  const s = String(rawTool || '').trim()
  if (!s) return ''
  const low = s.toLowerCase()
  if (/read|view|cat|open/.test(low)) return bi('读文件', 'Reading')
  if (/edit|write|patch|apply|replace/.test(low)) return bi('写代码', 'Editing')
  if (/cmd|exec|bash|shell|run|terminal/.test(low)) return bi('跑命令', 'Running cmd')
  if (/search|grep|find|glob|rg/.test(low)) return bi('查代码', 'Searching')
  if (/chief_board/.test(low)) return bi('更新看板', 'Updating board')
  if (/mail|peer|agent|subagent|wait/.test(low)) return bi('协同调度', 'Coordinating')
  return s
}

export function cuiMissionShortCwd(cwd) {
  const s = String(cwd || '').trim()
  if (!s) return ''
  const parts = s.replace(/\\/g, '/').split('/').filter(Boolean)
  if (parts.length <= 2) return s
  return '…/' + parts.slice(-2).join('/')
}

export function cuiMissionFmtAgo(ts) {
  const n = Number(ts || 0)
  if (!n) return ''
  return relativeTimeLabel(n)
}

export function cuiMissionPermMeta(mode) {
  switch (String(mode || 'advisor')) {
    case 'chief': return { code: 'L3', zh: '自主', en: 'Autonomous', tone: 'accent' }
    case 'strategist': return { code: 'L2', zh: '确认', en: 'Ask First', tone: 'amber' }
    case 'assistant': return { code: 'L1', zh: '记事', en: 'Board & Notes', tone: 'sky' }
    default: return { code: 'L0', zh: '只读', en: 'Read-Only', tone: 'muted' }
  }
}

export function cuiMissionRunMeta(mode) {
  switch (String(mode || 'off')) {
    case 'managed': return { zh: '自动托管', en: 'Managed' }
    case 'patrol': return { zh: '自动巡检', en: 'Patrol' }
    default: return { zh: '手动响应', en: 'Manual' }
  }
}

export function cuiMissionEffortShort(eff) {
  switch (String(eff || 'auto')) {
    case 'off': return bi('关', 'Off')
    case 'low': return bi('低', 'Low')
    case 'medium': return bi('中', 'Med')
    case 'high': return bi('高', 'High')
    case 'xhigh': return bi('极高', 'Max')
    default: return bi('自动', 'Auto')
  }
}

export function cuiMissionShortModel(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  const tail = s.includes('/') ? s.split('/').pop() : s
  return tail.length > 18 ? `${tail.slice(0, 17)}…` : tail
}

export function cuiMissionResolveTeam(m, isCur, view) {
  const snap = (m && m.teamSnapshot && typeof m.teamSnapshot === 'object') ? m.teamSnapshot : {}
  const baseCfg = (snap.config && typeof snap.config === 'object') ? snap.config : {}
  const meta = (isCur && view && view.chiefMeta) ? view.chiefMeta : null
  const sec = (isCur && view && view.secView) ? view.secView : null
  const bubble = (sec && sec.bubble && typeof sec.bubble === 'object') ? sec.bubble : null
  const peerProgress = (sec && Array.isArray(sec.peerProgress)) ? sec.peerProgress : null
  const cfg = {
    permissionMode: (meta && meta.permissionMode) || baseCfg.permissionMode || 'advisor',
    runMode: (meta && meta.runMode) || baseCfg.runMode || 'off',
    sessionEnabled: meta ? meta.sessionEnabled !== false : Boolean(baseCfg.sessionEnabled),
    advisorEnabled: meta
      ? (meta.advisorEnabled !== false && !meta.advisorDisabled && meta.modelRef !== '__none__')
      : Boolean(baseCfg.advisorEnabled),
    advisorModel: (meta && (meta.advisorModelRef || meta.modelRef) && (meta.advisorModelRef || meta.modelRef) !== '__none__')
      ? cuiMissionShortModel(meta.advisorModelRef || meta.modelRef)
      : cuiMissionShortModel(baseCfg.advisorModel),
    thinkingEffort: (meta && meta.thinkingEffort) || baseCfg.thinkingEffort || 'auto',
    teamEffortMode: (meta && meta.teamEffortMode) || baseCfg.teamEffortMode || 'auto',
    safetyGuard: meta && meta.tacticalModes ? meta.tacticalModes.safetyGuardEnabled !== false : (baseCfg.safetyGuard !== false),
    leadModel: cuiMissionShortModel(baseCfg.leadModel),
    squadLocked: Boolean((bubble && bubble.locked) || baseCfg.squadLocked),
  }

  let subagents = Array.isArray(snap.subagents) ? snap.subagents : []
  if (isCur && view && Array.isArray(view.subagents)) {
    const showProbes = Boolean(view.showInternalProbes)
    const liveSubs = view.subagents.filter(a => (
      a
      && a.name
      && a.name !== 'lead'
      && (showProbes || a.status === 'running' || !isInternalProbeName(a.name))
    ))
    if (liveSubs.length > 0 || subagents.length === 0) {
      subagents = liveSubs.slice(0, 12).map(a => ({
        id: a.id || '',
        name: a.name || '',
        parentId: a.parentId || '',
        status: a.status || 'inactive',
        reasoningEffort: a.reasoningEffort || '',
        effortLocked: Boolean(a.effortLocked),
        mode: a.mode || '',
        description: a.description || '',
        tasksCount: Array.isArray(a.tasks) ? a.tasks.length : (Number(a.tasksCount) || 0),
        stale: Boolean(a.stale),
      }))
    }
  }

  let peers = Array.isArray(snap.peers) ? snap.peers : []
  if (isCur && peerProgress && peerProgress.length > 0) {
    peers = peerProgress.slice(0, 8).map(p => ({
      sessionId: p.rootId || '',
      name: p.name || shortSession(p.rootId || ''),
      title: p.name || '',
      kind: 'peer',
      running: p.status === 'running',
      cursorStep: p.cursorStep || '',
      progressSummary: p.progressSummary || '',
    }))
  }

  let enrolledHarnesses = Array.isArray(snap.enrolledHarnesses) ? snap.enrolledHarnesses : []
  if (isCur && bubble && Array.isArray(bubble.enrolledHarnesses) && bubble.enrolledHarnesses.length > 0) {
    enrolledHarnesses = bubble.enrolledHarnesses.slice(0, 6)
  }

  const archivedSubagentsCount = isCur && meta && Array.isArray(meta.archivedSubagents)
    ? meta.archivedSubagents.length
    : (Number(snap.archivedSubagentsCount) || 0)

  return { cfg, subagents, peers, enrolledHarnesses, archivedSubagentsCount }
}

export function cuiMissionResolveSegments(m, hostSess, liveState) {
  const rawSegs = Array.isArray(m && m.segments) && m.segments.length > 0
    ? m.segments
    : (() => {
        const hist = Array.isArray(m && m.sessionHistory) ? m.sessionHistory : []
        const list = hist.filter(h => h && h.sessionId).map(h => ({
          sessionId: h.sessionId,
          generation: Math.max(1, Number(h.generation) || 1),
          status: m.activeSessionId === h.sessionId && h.status === 'active' ? 'active' : (h.status || 'retired'),
          title: '',
          handoffArchiveId: h.handoffArchiveId || '',
          boundAt: h.boundAt || 0,
          retiredAt: h.retiredAt || 0,
          isActive: Boolean(m.activeSessionId && m.activeSessionId === h.sessionId && h.status === 'active'),
          running: Boolean(m.activeSessionId && m.activeSessionId === h.sessionId && liveState && liveState.running),
          lastTool: (m.activeSessionId && m.activeSessionId === h.sessionId && liveState && liveState.lastTool) || '',
        }))
        if (m && m.activeSessionId && !list.some(x => x.sessionId === m.activeSessionId)) {
          list.push({
            sessionId: m.activeSessionId,
            generation: Math.max(1, Number(m.generation) || 1),
            status: 'active',
            title: m.activeSessionTitle || '',
            handoffArchiveId: '',
            boundAt: m.createdAt || 0,
            retiredAt: 0,
            isActive: true,
            running: Boolean(liveState && liveState.running),
            lastTool: (liveState && liveState.lastTool) || '',
          })
        }
        return list
      })()

  return rawSegs.map(seg => {
    const sid = String(seg.sessionId || '').trim()
    const hostEntry = sid && hostSess && hostSess.hasHostSnap ? hostSess.byId[sid] : null
    const available = Boolean(sid && (!hostSess || !hostSess.hasHostSnap || hostSess.isAvailable(sid)))
    const hostTitle = hostEntry && hostEntry.displayTitle ? String(hostEntry.displayTitle).trim() : ''
    const snapTitle = seg.title && seg.title !== sid ? String(seg.title).trim() : ''
    const activeFallback = seg.isActive && m && m.activeSessionTitle && m.activeSessionTitle !== sid ? String(m.activeSessionTitle).trim() : ''
    const displayTitle = hostTitle || snapTitle || activeFallback || bi(`第 ${seg.generation || 1} 段对话 (${shortSession(sid)})`, `Chat #${seg.generation || 1} (${shortSession(sid)})`)
    return {
      ...seg,
      sessionId: sid,
      displayTitle,
      available,
    }
  })
}

export function CuiMissionBanner({ view, board = null }) {
  const [busy, setBusy] = React.useState(false)
  const meta = (view && view.chiefMeta) || {}
  const mm = meta.missionMeta || null
  const sid = String((view && view.sessionId) || store.sessionId || '').trim()
  if (!mm || !sid) return null

  if (mm.retired) {
    const targetSid = String(mm.activeSessionId || '').trim()
    return h(
      'div',
      {
        className: 'cui-banner',
        style: {
          margin: '6px 10px 0',
          padding: '8px 10px',
          borderRadius: 10,
          border: '1px solid rgba(245,158,11,0.45)',
          background: 'rgba(245,158,11,0.10)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          fontSize: 12,
        },
      },
      h(
        'div',
        { style: { minWidth: 0, flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 2 } },
        h(
          'div',
          { style: { fontWeight: 700, color: '#f59e0b' } },
          bi(
            '🔒 本对话已归档只读',
            '🔒 Archived Session (Read-only)',
          ),
        ),
        h(
          'div',
          { style: { fontSize: 11, lineHeight: 1.4, color: 'var(--dnb-text-2, var(--cui-text-2))' } },
          bi(
            `任务线「${mm.title || mm.missionId}」已交由第 ${mm.generation || '?'} 段对话继续处理（此处仅供回看）。`,
            `Task line "${mm.title || mm.missionId}" continued in session #${mm.generation || '?'} (read-only here).`,
          ),
        ),
      ),
      targetSid
        ? h('button', {
            type: 'button',
            className: 'dnb-pill',
            style: { flexShrink: 0, fontSize: 11.5, fontWeight: 600, padding: '4px 10px' },
            'data-cui-tip': bi('跳转到当前正在推进这段任务的最新对话窗口', 'Open the latest active chat for this task line'),
            onClick: () => {
              patch({ mainPageMode: 'workbench' })
              v300OpenSession(targetSid)
            },
          }, bi(`前往当前对话 (第 ${mm.generation || '?'} 段)`, `Open Active (#${mm.generation || '?'})`))
        : null,
    )
  }

  if (meta.sessionEnabled === false) return null
  const curTab = (view && view.tab) || 'chief'
  if ((view && (view.settingsOpen)) || curTab !== 'chief') return null
  const secChat = view && view.secView && Array.isArray(view.secView.chat) ? view.secView.chat : []
  const hasBoardProgress = Boolean(
    board && (
      String(board.objective || '').trim()
      || (Array.isArray(board.tasks) && board.tasks.length > 0)
      || (Array.isArray(board.plan) && board.plan.length > 0)
    ),
  )
  if (secChat.length > 0 || hasBoardProgress) return null

  const dismissedMap = (view && view.missionClaimDismissed) || {}
  const candidates = !mm.isMapped && Array.isArray(mm.candidateMissions) ? mm.candidateMissions : []
  if (candidates.length === 0) return null
  const primary = candidates[0]
  if (dismissedMap[sid] || (primary && dismissedMap[`${sid}:${primary.id}`])) return null

  const actionBtnStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minWidth: 0,
    margin: 0,
    padding: '6px 8px',
    fontSize: 11.5,
    lineHeight: 1.25,
    borderRadius: 8,
    whiteSpace: 'nowrap',
    textAlign: 'center',
  }

  return h('details', { className: 'cui-notice', 'data-cui-mission-claim-banner': '1', key: primary.id },
    h('summary', null, bi('继续上次的任务', 'Resume previous work')),
    h('div', {
      className: 'cui-banner',
      style: {
        margin: '6px 10px 0',
        padding: '10px 12px',
        borderRadius: 10,
        border: '1px solid rgba(59,130,246,0.38)',
        background: 'rgba(59,130,246,0.09)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 8,
        fontSize: 12,
      },
    },
    h(
      'div',
      {
        style: {
          fontWeight: 700,
          color: 'var(--cui-accent, #3b82f6)',
          lineHeight: 1.4,
          textAlign: 'left',
          overflowWrap: 'anywhere',
        },
      },
      bi(
        `🧭 同仓库活跃任务线：「${primary.title || primary.id}」(第 ${primary.generation || 1} 段)`,
        `🧭 Same-repo Task Line: "${primary.title || primary.id}" (#${primary.generation || 1})`,
      ),
    ),
    primary.objective
      ? h('div', {
          style: {
            fontSize: 11.5,
            lineHeight: 1.48,
            color: 'var(--dnb-text-2, var(--cui-text-2))',
            textAlign: 'left',
            overflowWrap: 'anywhere',
          },
        }, primary.objective)
      : null,
    h(
      'div',
      {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 6,
          width: '100%',
        },
      },
      h('button', {
        type: 'button',
        className: 'dnb-pill',
        disabled: busy,
        style: {
          ...actionBtnStyle,
          fontWeight: 600,
          borderColor: 'color-mix(in srgb, var(--cui-accent, #3b82f6) 55%, var(--dnb-border, var(--cui-border)))',
          background: 'color-mix(in srgb, var(--cui-accent, #3b82f6) 16%, transparent)',
        },
        'data-cui-tip': bi('将当前新对话并入该任务线，继承已有任务看板、资料与协同记录（共享进度与记录）', 'Attach this chat to the task line and inherit its board, docs & peers'),
        onClick: async () => {
          setBusy(true)
          try {
            await bindSessionToMissionApi(primary.id, sid, true)
          } finally {
            setBusy(false)
          }
        },
      }, bi('🔗 接入并继续', '🔗 Attach')),
      h('button', {
        type: 'button',
        className: 'dnb-pill',
        disabled: busy,
        style: actionBtnStyle,
        'data-cui-tip': bi('为当前对话新建一条完全独立的任务线，不关联历史线', 'Start a fresh independent task line for this chat'),
        onClick: async () => {
          setBusy(true)
          try {
            await createIndependentMissionApi(sid, '')
            dismissMissionClaim(sid, primary.id)
          } finally {
            setBusy(false)
          }
        },
      }, bi('✨ 新建任务线', '✨ New Line')),
      h('button', {
        type: 'button',
        className: 'dnb-pill',
        disabled: busy,
        'data-cui-mission-claim-skip': '1',
        style: { ...actionBtnStyle, opacity: 0.85 },
        'data-cui-tip': bi('不接入也不新建任务线，本对话按轻量化方式继续，后续不再弹出此提示', 'Dismiss banner and continue without binding a task line'),
        onClick: () => dismissMissionClaim(sid, primary.id),
      }, bi('暂不接入', 'Not now')),
    ),
  ))
}

export function CuiMissionSwapModal({ view }) {
  const [noteDraft, setNoteDraft] = React.useState('')
  const [titleDraft, setTitleDraft] = React.useState('')
  const [autoStart, setAutoStart] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errMsg, setErrMsg] = React.useState('')

  const open = Boolean(view && view.missionSwapModalOpen)
  const meta = (view && view.chiefMeta) || {}
  const mm = meta.missionMeta || {}
  const currentGen = Number(mm.generation || 1)
  const nextGen = currentGen + 1
  const runningSubagents = Array.isArray(view && view.subagents)
    ? view.subagents.filter(a => a && a.name && a.name !== 'lead' && a.status === 'running')
    : []
  const linkedPeersCount = Number(meta.linkedPeersCount || 0)

  React.useEffect(() => {
    if (open) {
      setNoteDraft('')
      setTitleDraft(mm.title || '')
      setErrMsg('')
    }
  }, [open, mm.title])

  if (!open) return null

  return h(
    'div',
    {
      className: 'dnb-modal-backdrop',
      onClick: e => {
        if (e.target === e.currentTarget && !busy) patch({ missionSwapModalOpen: false })
      },
    },
    h(
      'div',
      { className: 'dnb-modal-card' },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
        h(
          'span',
          { style: { fontSize: 13.5, fontWeight: 700, color: 'var(--dnb-text, #f8fafc)' } },
          bi('在新对话中继续', '↪ Continue in New Chat'),
        ),
        h('button', {
          type: 'button',
          className: 'dnb-icon-btn',
          style: { width: 22, height: 22 },
          disabled: busy,
          'aria-label': bi('关闭弹窗', 'Close modal'),
          'data-cui-tip': bi('关闭确认窗口', 'Close continuation modal'),
          onClick: () => patch({ missionSwapModalOpen: false }),
        }, h(Icon, { name: 'x', size: 13 })),
      ),
      h(
        'div',
        { className: 'dnb-risk-box', style: { borderColor: 'rgba(16,185,129,0.35)', background: 'rgba(16,185,129,0.08)' } },
        h('div', { style: { fontSize: 12, fontWeight: 700, color: '#10b981', marginBottom: 4 } },
          bi(
            `任务线「${mm.title || '当前任务线'}」：第 ${currentGen} 段 → 第 ${nextGen} 段对话`,
            `Task Line "${mm.title || 'Current'}": #${currentGen} → #${nextGen}`,
          ),
        ),
        h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } },
          bi(
            '不会改动旧对话历史，也不用手动拷贝：助手记录、任务板、红线与资料原地继承；系统会自动新开一段干净空白对话，并把当前进度摘要置顶到桌面。',
            'Seamless handover: Chief records, task board, guard rules, and docs stay intact; a fresh blank chat opens with the summary pinned on desk.',
          ),
        ),
        linkedPeersCount > 0
          ? h('div', { style: { fontSize: 11, color: '#10b981', marginTop: 5 } },
              bi(
                `已联动 ${linkedPeersCount} 个协同窗口，切换后会自动连接到新对话。`,
                `${linkedPeersCount} linked peer window(s) will automatically rebind to the new chat.`,
              ))
          : null,
      ),
      runningSubagents.length > 0
        ? h(
            'div',
            {
              className: 'dnb-risk-box',
              'data-cui-swap-running-warn': '1',
              style: { borderColor: 'rgba(245,158,11,0.45)', background: 'rgba(245,158,11,0.10)' },
            },
            h('div', { style: { fontSize: 11.5, fontWeight: 700, color: '#f59e0b', marginBottom: 3 } },
              bi(
                `当前有 ${runningSubagents.length} 个子代理仍在运行（${runningSubagents.map(a => '@' + a.name).slice(0, 4).join('、')}）`,
                `${runningSubagents.length} subagent(s) still running (${runningSubagents.map(a => '@' + a.name).slice(0, 4).join(', ')})`,
              )),
            h('div', { style: { fontSize: 11, color: 'var(--dnb-text-2)', lineHeight: 1.45 } },
              bi(
                '切换对话不会停止旧窗口里正在运行的子代理，建议等其完成或在「协同」页手动中止，避免后台继续修改文件。',
                'Continuing will not abort running subagents in the old chat. Wait or stop them in Peers first to avoid background file edits.',
              )),
          )
        : null,
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
        h('label', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } }, bi('任务线名称（可选）', 'Task Line Title (optional)')),
        h('input', {
          type: 'text',
          className: 'dnb-input',
          value: titleDraft,
          disabled: busy,
          placeholder: bi('例如：v3.0.0 主线开发', 'e.g. v3.0.0 Core'),
          onChange: e => setTitleDraft(e.target.value),
        }),
        h('label', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } }, bi('给新对话的额外嘱托（可选）', 'Extra Note for Next Chat (optional)')),
        h('textarea', {
          className: 'dnb-textarea',
          rows: 3,
          value: noteDraft,
          disabled: busy,
          placeholder: bi('例如：接下来直接跑全量回归测试并检查前端打包…', 'e.g. Proceed directly to regression tests...'),
          onChange: e => setNoteDraft(e.target.value),
        }),
        h(
          'label',
          { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--dnb-text-2)', cursor: 'pointer', marginTop: 2 } },
          h('input', {
            type: 'checkbox',
            checked: autoStart,
            disabled: busy,
            onChange: e => setAutoStart(Boolean(e.target.checked)),
          }),
          h('span', null, bi('自动向新对话发送交接开场并唤醒 AI（自动打开新对话并开始推进）', 'Auto-send kickoff handover to wake AI immediately')),
        ),
      ),
      errMsg ? h('div', { style: { fontSize: 11.5, color: '#ef4444' } }, errMsg) : null,
      h(
        'div',
        { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } },
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          disabled: busy,
          onClick: () => patch({ missionSwapModalOpen: false }),
        }, bi('取消', 'Cancel')),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          disabled: busy,
          onClick: async () => {
            setBusy(true)
            setErrMsg('')
            try {
              const res = await pitStopSwapMissionApi({
                sessionId: view && view.sessionId,
                missionId: mm.missionId || '',
                customNote: noteDraft,
                title: titleDraft !== (mm.title || '') ? titleDraft : '',
                autoStart,
              })
              if (!res || !res.ok) {
                setErrMsg((res && res.error) || bi('创建新对话失败，请重试', 'Failed to create new chat, please retry'))
              }
            } finally {
              setBusy(false)
            }
          },
        }, busy ? bi('正在创建新对话…', 'Creating…') : bi('确认并继续', '↪ Confirm & Continue')),
      ),
    ),
  )
}

export function cuiMissionBuildOpenableSessions({ hostSess, livePulse, missionsCatalog, currentSid }) {
  const mappedSessionIds = new Set()
  for (const m of Array.isArray(missionsCatalog) ? missionsCatalog : []) {
    if (!m || typeof m !== 'object') continue
    if (m.activeSessionId) mappedSessionIds.add(String(m.activeSessionId).trim())
    for (const h of Array.isArray(m.sessionHistory) ? m.sessionHistory : []) {
      if (h && h.sessionId && h.status !== 'detached') mappedSessionIds.add(String(h.sessionId).trim())
    }
    for (const seg of Array.isArray(m.segments) ? m.segments : []) {
      if (seg && seg.sessionId && seg.status !== 'detached') mappedSessionIds.add(String(seg.sessionId).trim())
    }
  }
  const pulseById = new Map(
    (Array.isArray(livePulse) ? livePulse : [])
      .filter(s => s && s.sessionId)
      .map(s => [String(s.sessionId).trim(), s]),
  )

  if (hostSess && hostSess.hasHostSnap) {
    const merged = []
    for (const sid of hostSess.ids) {
      if (!sid || hostSess.archivedSet.has(sid)) continue
      if (mappedSessionIds.has(sid)) continue
      if (isSubagentSessionId(sid)) continue
      const entry = hostSess.byId[sid] || null
      const pulse = pulseById.get(sid) || null
      if (pulse && pulse.isMapped) continue
      const isRunning = Boolean((entry && entry.running) || (pulse && pulse.running))
      const bs = (pulse && pulse.boardSummary) || {}
      const hasBoard = Boolean(bs.objective || Number(bs.totalTasks) > 0 || Number(bs.planCount) > 0)
      if (entry && entry.blank === true && !isRunning && !hasBoard) continue
      const title = String((entry && entry.displayTitle) || (pulse && pulse.title) || '').trim()
        || `会话 ${shortSession(sid)}`
      if (/^(?:mnemon-review|checkpoint)/i.test(title)) continue
      merged.push({
        sessionId: sid,
        title,
        cwd: (pulse && pulse.cwd) || (entry && entry.cwd) || '',
        running: isRunning,
        lastTool: (pulse && pulse.lastTool) || '',
        updatedAt: Math.max(Number(entry && entry.updatedAt) || 0, Number(pulse && pulse.updatedAt) || 0),
        isCurrent: Boolean(currentSid && sid === currentSid),
        boardSummary: bs,
      })
    }
    merged.sort((a, b) =>
      (Number(b.running) - Number(a.running))
      || (Number(b.isCurrent) - Number(a.isCurrent))
      || ((Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)),
    )
    return merged
  }

  return (Array.isArray(livePulse) ? livePulse : []).filter(s =>
    s && !s.isMapped && (s.running || s.hasMessages || (s.boardSummary && (s.boardSummary.totalTasks > 0 || s.boardSummary.objective))),
  )
}
