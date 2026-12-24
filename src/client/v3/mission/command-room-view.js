/**
 * src/client/v3/mission/command-room-view.js — 渠道 2：任务线指挥室大屏主体视图渲染。
 * Extracted from src/client/v3/mission-room.js.
 */
import { React, h } from '../../react-runtime.js'
import { patch } from '../../store.js'
import { bi } from '../../i18n.js'
import { shortSession } from '../../utils.js'
import { v300OpenSession, listMissionsApi, createMissionApi, renameMissionApi, removeMissionApi, archiveHostSessionApi, unarchiveHostSessionApi, bindSessionToMissionApi, createIndependentMissionApi, kickoffMissionApi, distillSopMemoryApi } from '../../api.js'
import { Icon } from '../../components/common.js'
import { CuiPageLeadBand } from '../page-chrome.js'
import { CUI_MISSION_STATUS_META, cuiMissionHumanToolLabel, cuiMissionShortCwd, cuiMissionFmtAgo, cuiMissionPermMeta, cuiMissionRunMeta, cuiMissionEffortShort, cuiMissionResolveTeam, cuiMissionResolveSegments } from './banner-and-swap.js'

export function renderMissionCommandRoomView({ view, meta, theme, callbacks, ui, data }) {
  const { themeId, resolvedTheme, compact = false, embedded = false } = theme
  const { onBackToWorkbench, onExpandMainPage, handleStatusChange } = callbacks
  const {
    filterStatus, setFilterStatus, liveShowAll, setLiveShowAll,
    openMenuId, setOpenMenuId, busyId, setBusyId, editingId, setEditingId,
    renameDraft, setRenameDraft, expandedHistMap, setExpandedHistMap,
    confirmRemoveId, setConfirmRemoveId, archiveConflictMap, setArchiveConflictMap,
    errMsg, setErrMsg, newOpen, newTitle, newCwd, newObj,
  } = ui
  const {
    catalog, hostSess, curMissionId, currentSid, canSwapFresh, archivedCount,
    visibleCatalogCount, filtered, totalActive, totalSwaps, hasPaused, hasArchived,
    unmappedLive, runningCount, visibleLive,
  } = data
    return h(
    'div',
    {
      className: embedded ? 'cui-mission-room' : 'dnb-view cui-page-wrap cui-mission-room',
      'data-cui-mission-room': '1',
      'data-cui-page': embedded ? undefined : 'missions',
      'data-cui-theme': resolvedTheme,
      'data-compact': compact ? '1' : '0',
      style: {
        flex: 1,
        minHeight: 0,
        height: compact ? 'auto' : '100%',
        overflowY: compact ? 'visible' : 'auto',
        padding: embedded ? '2px 0 14px' : (typeof onBackToWorkbench === 'function' ? '16px 20px 28px' : undefined),
        background: typeof onBackToWorkbench === 'function' ? 'var(--cui-bg, var(--dnb-bg))' : undefined,
        color: 'var(--cui-text, var(--dnb-text))',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 9 : 14,
      },
    },
    typeof onBackToWorkbench === 'function'
      ? h(
          React.Fragment,
          null,
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 } },
            h(
              'div',
              null,
              h('div', { style: { fontSize: compact ? 15 : 17, fontWeight: 700, color: 'var(--dnb-text, var(--cui-text))' } },
                bi('任务线', 'Task Lines')),
              h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-3, var(--cui-text-3))', marginTop: 2 } },
                bi('任务线保存进度，换新对话也能接着做。',
                  'Keep one active conversation per task line and continue cleanly anytime.')),
            ),
            h(
              'div',
              { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('button', { type: 'button', className: 'dnb-pill', onClick: onBackToWorkbench }, bi('← 返回工作台', '← Back')),
            ),
          ),
          h(
            'div',
            { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 } },
            [
              { label: bi('运行中会话', 'Running'), value: String(runningCount), highlight: runningCount > 0 },
              { label: bi('推进中任务线', 'Active Lines'), value: String(totalActive) },
              { label: bi('切换对话次数', 'Continuations'), value: String(totalSwaps) },
            ].map(kpi =>
              h(
                'div',
                {
                  key: kpi.label,
                  style: {
                    padding: '9px 11px',
                    borderRadius: 10,
                    border: kpi.highlight ? '1px solid rgba(16,185,129,0.45)' : '1px solid var(--dnb-border, rgba(148,163,184,0.22))',
                    background: kpi.highlight ? 'rgba(16,185,129,0.08)' : 'var(--dnb-card, rgba(255,255,255,0.03))',
                  },
                },
                h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } }, kpi.label),
                h('div', { style: { fontSize: 17, fontWeight: 700, marginTop: 2, color: kpi.highlight ? '#10b981' : 'inherit' } }, kpi.value),
              ),
            ),
          ),
        )
      : (!embedded
          ? h(CuiPageLeadBand, {
              themeId: resolvedTheme,
              code: '03 TASK LINES',
              titleZh: '任务线',
              titleEn: 'Task Lines',
              subZh: '保存进度，换新对话接着做',
              subEn: 'One active chat per task line; continue cleanly in a new chat anytime',
              metaText: runningCount > 0
                ? `${runningCount} ${bi('运行中', 'Running')} · ${visibleCatalogCount} ${bi('条任务线', 'lines')}${archivedCount > 0 ? ` · ${archivedCount} ${bi('已归档', 'archived')}` : ''}`
                : `${visibleCatalogCount} ${bi('条任务线', 'lines')}${archivedCount > 0 ? ` · ${archivedCount} ${bi('已归档', 'archived')}` : ''}`,
              metaTipTitle: bi('任务线与运行状态', 'Task Lines & Live Status'),
              metaTip: bi('绿点表示后台有对话正在执行工具或回复，所有任务线各自独立互不串台。', 'Green means a chat is actively running in the background. Each task line stays isolated.'),
              tone: runningCount > 0 ? 'accent' : 'ok',
            })
          : null),

    // Clean Single-Line Filter + Action Strip
    h(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
      catalog.length > 0 && h(
        'div',
        { style: { display: 'flex', gap: 4, flexWrap: 'wrap' } },
        ['all', 'active', ...(hasPaused ? ['paused'] : []), 'completed', ...(hasArchived ? ['archived'] : [])].map(k =>
          h('button', {
            key: k,
            type: 'button',
            className: 'dnb-pill',
            style: {
              fontSize: 11,
              height: 23,
              padding: '0 8px',
              fontWeight: filterStatus === k ? 700 : 500,
              opacity: filterStatus === k ? 1 : 0.68,
            },
            'data-cui-tip': k === 'all'
              ? bi('显示所有进行中、暂停与已完成任务线（已归档任务线收在最右侧筛选中）', 'Show active, paused and completed task lines (archived lines live in Archived tab)')
              : bi(`只看「${CUI_MISSION_STATUS_META[k].zh}」状态的任务线`, `Filter: ${CUI_MISSION_STATUS_META[k].en}`),
            onClick: () => setFilterStatus(k),
          }, k === 'all'
            ? bi('全部', 'All')
            : (k === 'archived' && archivedCount > 0
                ? `${bi(CUI_MISSION_STATUS_META[k].zh, CUI_MISSION_STATUS_META[k].en)} (${archivedCount})`
                : bi(CUI_MISSION_STATUS_META[k].zh, CUI_MISSION_STATUS_META[k].en))),
        ),
      ),
      h(
        'div',
        { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
        canSwapFresh
          ? h('button', {
              type: 'button',
              className: 'dnb-pill',
              style: { height: 23, padding: '0 8px', fontSize: 11 },
              'data-cui-tip-title': bi('换新对话继续工作', 'Continue in New Chat'),
              'data-cui-tip': bi('保留当前对话的任务看板、资料与协同连线，新开干净对话继续推进。', 'Start a new 0-history chat for the current line while preserving board, docs & links.'),
              onClick: () => patch({ missionSwapModalOpen: true }),
            }, bi('在新对话中继续', '↪ Continue in New Chat'))
          : null,
        typeof onExpandMainPage === 'function'
          ? h('button', {
              type: 'button',
              className: 'dnb-pill',
              'data-cui-mission-expand': '1',
              style: { height: 23, padding: '0 8px', fontSize: 11 },
              'data-cui-tip': bi('在主区域大屏展开任务线视图', 'Expand Task Lines in full main view'),
              onClick: onExpandMainPage,
            }, bi('大屏展开 ↗', 'Full View ↗'))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          'aria-label': bi('刷新任务线列表', 'Refresh task lines'),
          'data-cui-tip': bi('刷新任务线与实时运行状态', 'Refresh task lines and live session status'),
          style: { height: 23, padding: '0 7px', fontSize: 11 },
          onClick: () => void listMissionsApi(currentSid),
        }, '↻'),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          style: { height: 23, padding: '0 9px', fontSize: 11 },
          'data-cui-tip': bi('创建一条新的独立任务线', 'Create a new independent task line'),
          onClick: () => patch({ missionNewOpen: !newOpen }),
        }, newOpen ? bi('收起', 'Close') : bi('＋ 新建', '＋ New')),
      ),
    ),

    // New Mission Composer
    newOpen
      ? h(
          'div',
          {
            style: {
              padding: 11,
              borderRadius: 10,
              border: '1px solid var(--dnb-border, rgba(148,163,184,0.25))',
              background: 'var(--dnb-card, rgba(255,255,255,0.04))',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
            },
          },
          h('input', {
            type: 'text',
            className: 'dnb-input',
            value: newTitle,
            placeholder: bi('任务线名称（例：v3.0.0 主线开发）', 'Task Line Title'),
            onChange: e => patch({ missionNewTitle: e.target.value }),
          }),
          h('input', {
            type: 'text',
            className: 'dnb-input',
            value: newCwd,
            placeholder: bi('工作文件夹路径（可留空，自动沿用当前项目）', 'Workspace folder (optional)'),
            onChange: e => patch({ missionNewCwd: e.target.value }),
          }),
          h('textarea', {
            className: 'dnb-textarea',
            rows: 2,
            value: newObj,
            placeholder: bi('核心目标描述（可选）', 'Goal description (optional)'),
            onChange: e => patch({ missionNewObj: e.target.value }),
          }),
          h(
            'div',
            { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' } },
            h('button', {
              type: 'button',
              className: 'dnb-pill',
              disabled: busyId === '__new__',
              'data-cui-tip': bi('先建好任务线卡片，稍后可随时绑定对话或启动', 'Create card only; bind a chat later anytime'),
              onClick: async () => {
                setBusyId('__new__')
                setErrMsg('')
                try {
                  const res = await createMissionApi({ title: newTitle, cwd: newCwd, objective: newObj, launchSession: false })
                  if (res && res.ok) {
                    patch({ missionNewTitle: '', missionNewObj: '', missionNewCwd: '', missionNewOpen: false })
                  } else {
                    setErrMsg((res && res.error) || bi('创建失败', 'Create failed'))
                  }
                } finally {
                  setBusyId('')
                }
              },
            }, bi('先建卡片（稍后开聊）', 'Create Card Only')),
            h('button', {
              type: 'button',
              className: 'dnb-primary-btn',
              disabled: busyId === '__new__',
              'data-cui-tip': bi('创建任务线并立刻新开一段对话开始推进', 'Create task line and immediately open a new chat'),
              onClick: async () => {
                setBusyId('__new__')
                setErrMsg('')
                try {
                  const res = await createMissionApi({ title: newTitle, cwd: newCwd, objective: newObj, launchSession: true })
                  if (res && res.ok) {
                    patch({ missionNewTitle: '', missionNewObj: '', missionNewCwd: '', missionNewOpen: false })
                  } else {
                    setErrMsg((res && res.error) || bi('创建并启动失败', 'Create & start failed'))
                  }
                } finally {
                  setBusyId('')
                }
              },
            }, bi('创建并开启对话', 'Create & Start')),
          ),
        )
      : null,

    errMsg ? h('div', { style: { fontSize: 12, color: '#ef4444' } }, errMsg) : null,

    // Minimalist Low-Cognitive-Load Mission Cards (Primary section on top)
    filtered.length === 0
      ? h(
          'div',
          {
            style: {
              padding: '18px 16px',
              textAlign: 'center',
              borderRadius: 'var(--cui-card-radius, 11px)',
              border: '1px dashed var(--dnb-border)',
              background: 'var(--dnb-card)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            },
          },
          h('div', { style: { fontSize: 13, fontWeight: 650, color: 'var(--dnb-text)' } },
            catalog.length ? bi('这个分类下没有任务线', 'No matching task lines') : bi('还没有任务线', 'No task lines yet')),
          h('div', { style: { fontSize: 11.5, lineHeight: 1.55, color: 'var(--dnb-text-2)' } },
            catalog.length ? bi('切换上方分类，查看其他任务线。', 'Select a different filter above.') : bi(
              '任务线能把进度带到新对话，不用重讲背景。点「新建」开始，或从下方选一个已有对话。',
              'When a long project chat gets heavy, a Task Line carries your progress into a new chat without re-explaining context. Click "+ New" above or attach a chat below.',
            )),
        )
      : h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          filtered.map(m => {
            const stMeta = CUI_MISSION_STATUS_META[m.status] || CUI_MISSION_STATUS_META.active
            const isCur = curMissionId && m.id === curMissionId
            const rawBs = m.boardSummary || {}
            const liveBoard = isCur && view && view.board && typeof view.board === 'object' ? view.board : null
            const liveTasks = liveBoard && Array.isArray(liveBoard.tasks) ? liveBoard.tasks : null
            const livePlan = liveBoard && Array.isArray(liveBoard.plan) ? liveBoard.plan : null
            const bs = liveBoard
              ? {
                  ...rawBs,
                  objective: liveBoard.objective || rawBs.objective || '',
                  cursorStep: (liveBoard.cursor && liveBoard.cursor.step) || rawBs.cursorStep || '',
                  planCount: livePlan ? livePlan.length : (Number(rawBs.planCount) || 0),
                  planDone: livePlan ? livePlan.filter(p => p && p.done).length : (Number(rawBs.planDone) || 0),
                  counts: liveTasks
                    ? {
                        done: liveTasks.filter(t => t && t.status === 'done').length,
                        doing: liveTasks.filter(t => t && t.status === 'doing').length,
                        blocked: liveTasks.filter(t => t && t.status === 'blocked').length,
                        todo: liveTasks.filter(t => t && t.status === 'todo').length,
                        total: liveTasks.length,
                      }
                    : (rawBs.counts || {}),
                  activeTasks: liveTasks
                    ? liveTasks.filter(t => t && t.status !== 'done').slice(0, 6)
                    : (Array.isArray(rawBs.activeTasks) ? rawBs.activeTasks : []),
                }
              : rawBs
            const counts = bs.counts || {}
            const activeTasks = Array.isArray(bs.activeTasks) ? bs.activeTasks : []
            const objectiveText = bs.objective || m.objective || ''
            const liveState = m.liveState || {}
            const isLiveRunning = Boolean(liveState.running)
            const hostEntry = m.activeSessionId && hostSess.hasHostSnap ? hostSess.byId[m.activeSessionId] : null
            const activeAvailable = Boolean(m.activeSessionId && (!hostSess.hasHostSnap || hostSess.isAvailable(m.activeSessionId)))
            const isBlankActive = Boolean(
              m.activeSessionId && !isLiveRunning && ((hostEntry && hostEntry.blank === true) || m.activeSessionBlank === true),
            )
            const allSegments = cuiMissionResolveSegments(m, hostSess, liveState)
            const histExpanded = Boolean(expandedHistMap[m.id])
            const visibleSegments = (!histExpanded && allSegments.length > 4)
              ? allSegments.slice(-3)
              : allSegments
            const hiddenSegCount = Math.max(0, allSegments.length - visibleSegments.length)
            const team = cuiMissionResolveTeam(m, isCur, view)
            const permMeta = cuiMissionPermMeta(team.cfg.permissionMode)
            const runMeta = cuiMissionRunMeta(team.cfg.runMode)
            const swapCount = Math.max(
              0,
              Number.isFinite(Number(m.retiredCount)) ? Number(m.retiredCount) : Math.max(0, (Number(m.generation) || 1) - 1),
            )
            const doneN = Number(counts.done) || 0
            const doingN = Number(counts.doing) || 0
            const blockedN = Number(counts.blocked) || 0
            const todoN = Number(counts.todo) || 0
            const totalN = Math.max(doneN + doingN + blockedN + todoN, Number(counts.total) || 0)
            const hasTaskInfo = Boolean(
              totalN > 0 || Number(bs.planCount) > 0 || bs.cursorStep || activeTasks.length > 0,
            )
            const pctNum = totalN > 0
              ? Math.round((doneN / totalN) * 100)
              : (Number(bs.planCount) > 0 ? Math.round(((Number(bs.planDone) || 0) / Number(bs.planCount)) * 100) : 0)
            const menuOpen = openMenuId === m.id
            const canBindCurrent = Boolean(currentSid && !isCur && m.status !== 'completed' && m.status !== 'archived')
            const totalTeamMembers = team.subagents.length + team.peers.length + team.enrolledHarnesses.length
            const isArchivedLine = m.status === 'archived'
            const hasArchiveConflict = Boolean(archiveConflictMap[m.id])
            const commitRename = async () => {
              setErrMsg('')
              const res = await renameMissionApi(m.id, renameDraft)
              if (res && res.ok) {
                setEditingId('')
              } else {
                setErrMsg((res && res.error) || bi('重命名失败，请输入有效名称', 'Rename failed, enter a valid title'))
              }
            }
            const openHandoverDoc = (archiveId, targetSid = '') => {
              const focusKey = 'session:' + String(archiveId || '')
              const openSid = String(targetSid || m.activeSessionId || '').trim()
              if (openSid && openSid !== currentSid && (!hostSess.hasHostSnap || hostSess.isAvailable(openSid))) {
                v300OpenSession(openSid)
              }
              patch({ tab: 'archive', mainPageMode: 'workbench', archiveTabScope: 'session', archiveFocusKey: focusKey })
            }

            return h(
              'div',
              {
                key: m.id,
                className: 'cui-msn-card',
                'data-current': isCur ? '1' : '0',
                'data-running': isLiveRunning ? '1' : '0',
              },
              // ── Layer 1: Header + Objective + Visual Progress Bar ──────────
              h(
                'div',
                { className: 'cui-msn-head' },
                h(
                  'div',
                  { className: 'cui-msn-title-row' },
                  h('span', {
                    'data-cui-tip': isLiveRunning
                      ? bi('当前有 AI 正在后台执行此任务线', 'AI is actively running on this task line')
                      : (isCur ? bi('当前正在查看这条任务线', 'Currently active task line') : bi(`状态：${stMeta.zh}`, `Status: ${stMeta.en}`)),
                    style: {
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: isLiveRunning ? '#10b981' : (isCur ? 'var(--cui-accent, #3b82f6)' : stMeta.tone),
                      boxShadow: isLiveRunning ? '0 0 0 3px rgba(16,185,129,0.22)' : undefined,
                    },
                  }),
                  editingId === m.id
                    ? h('input', {
                        type: 'text',
                        className: 'dnb-input',
                        value: renameDraft,
                        style: { flex: 1, minWidth: 0, height: 24, fontSize: 12 },
                        onChange: e => setRenameDraft(e.target.value),
                        onKeyDown: e => {
                          if (e.key === 'Enter') {
                            void commitRename()
                          } else if (e.key === 'Escape') {
                            setEditingId('')
                          }
                        },
                      })
                    : h('span', {
                        className: 'cui-msn-title',
                        'data-cui-tip': m.title || m.id,
                      }, m.title || m.id),
                  m.status !== 'active'
                    ? h('span', {
                        className: 'cui-msn-status-pill',
                        style: { color: stMeta.tone, background: stMeta.bg },
                      }, bi(stMeta.zh, stMeta.en))
                    : null,
                  isLiveRunning
                    ? h('span', {
                        className: 'cui-msn-live-pill',
                        'data-cui-mission-live': '1',
                        'data-cui-tip': liveState.lastTool ? bi(`正在执行：${liveState.lastTool}`, `Running tool: ${liveState.lastTool}`) : bi('正在运行中', 'Running'),
                      }, liveState.lastTool ? `● ${cuiMissionHumanToolLabel(liveState.lastTool)}` : bi('● 运行中', '● Running'))
                    : null,
                ),
                h(
                  'div',
                  { style: { display: 'flex', gap: 4, flexShrink: 0, alignItems: 'center' } },
                  editingId === m.id
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-pill',
                        style: { fontSize: 10.5, height: 22, padding: '0 7px' },
                        onClick: () => void commitRename(),
                      }, bi('保存', 'Save'))
                    : (isArchivedLine
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            disabled: busyId === `status:${m.id}`,
                            style: { fontSize: 10.5, height: 22, padding: '0 8px' },
                            'data-cui-tip': bi('重新开启这条已归档任务线，并尝试还原对应主对话窗口', 'Reopen this archived task line and restore its host chat'),
                            onClick: () => void handleStatusChange(m, 'active'),
                          }, bi('恢复开启', 'Restore'))
                        : (isCur
                            ? h('span', { className: 'cui-msn-cur-tag' }, bi('当前', 'Current'))
                            : (activeAvailable
                                ? h('button', {
                                    type: 'button',
                                    className: 'dnb-pill',
                                    style: { fontSize: 10.5, height: 22, padding: '0 8px' },
                                    'data-cui-tip': bi('切换到这条任务线最新活跃的主对话窗口', 'Switch to the active chat of this task line'),
                                    onClick: () => v300OpenSession(m.activeSessionId, {
                                      toast: isBlankActive
                                        ? bi(`已切到第 ${m.generation || 1} 段新对话，可直接发消息继续`, `Opened new chat #${m.generation || 1}`)
                                        : bi(`已切换至「${m.title || m.id}」`, `Opened "${m.title || m.id}"`),
                                    }),
                                  }, bi('切换', 'Switch'))
                                : (canBindCurrent
                                    ? h('button', {
                                        type: 'button',
                                        className: 'dnb-pill',
                                        disabled: busyId === `bind:${m.id}`,
                                        style: { fontSize: 10.5, height: 22, padding: '0 8px' },
                                        'data-cui-tip': bi('把当前打开的对话接入到这条待命任务线中继续推进', 'Attach your currently open chat to this task line'),
                                        onClick: async () => {
                                          setBusyId(`bind:${m.id}`)
                                          setErrMsg('')
                                          try {
                                            const bRes = await bindSessionToMissionApi(m.id, currentSid, false)
                                            if (!bRes || !bRes.ok) {
                                              setErrMsg((bRes && bRes.error) || bi('绑定当前对话失败', 'Failed to attach chat'))
                                            }
                                          } finally {
                                            setBusyId('')
                                          }
                                        },
                                      }, bi('绑定当前对话', 'Attach Chat'))
                                    : null)))),
                  h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    'aria-label': bi('更多任务线操作', 'More task line options'),
                    'data-cui-tip': bi('重命名、暂停、完成标定或归档收起', 'Rename, pause, mark complete or archive'),
                    style: { fontSize: 11, height: 22, padding: '0 6px' },
                    onClick: () => setOpenMenuId(prev => (prev === m.id ? '' : m.id)),
                  }, '···'),
                ),
              ),

              objectiveText
                ? h('div', { className: 'cui-msn-obj', 'data-cui-tip': objectiveText }, objectiveText)
                : null,

              hasArchiveConflict
                ? h(
                    'div',
                    {
                      className: 'dnb-risk-box',
                      style: {
                        padding: '7px 9px',
                        borderColor: 'rgba(245,158,11,0.45)',
                        background: 'rgba(245,158,11,0.09)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      },
                    },
                    h('span', { style: { fontSize: 11, fontWeight: 600, color: '#f59e0b' } },
                      bi('⚠ 该任务线有对话正在运行，直接归档被宿主拒绝', '⚠ Active chat is still running; stop before archiving')),
                    h(
                      'div',
                      { style: { display: 'flex', gap: 5 } },
                      h('button', {
                        type: 'button',
                        className: 'cui-msn-mini-act',
                        'data-tone': 'accent',
                        disabled: busyId === `status:${m.id}`,
                        'data-cui-tip': bi('中止正在运行的生成任务并将对应对话同步归档到右侧历史', 'Stop running activity and archive host session(s)'),
                        onClick: () => void handleStatusChange(m, 'archived', { stopActivity: true }),
                      }, bi('停止运行并归档', 'Stop & Archive')),
                      h('button', {
                        type: 'button',
                        className: 'cui-msn-mini-act',
                        onClick: () => setArchiveConflictMap(prev => {
                          const nxt = { ...prev }
                          delete nxt[m.id]
                          return nxt
                        }),
                      }, bi('暂不处理', 'Dismiss')),
                    ),
                  )
                : null,

              hasTaskInfo
                ? h(
                    'div',
                    { className: 'cui-msn-progress-wrap', 'data-cui-mission-tasks': '1' },
                    totalN > 0 || Number(bs.planCount) > 0
                      ? h(
                          'div',
                          { className: 'cui-msn-prog-bar', role: 'progressbar', 'aria-valuenow': pctNum, 'aria-valuemin': 0, 'aria-valuemax': 100 },
                          totalN > 0
                            ? [
                                doneN > 0 ? h('span', { key: 'done', className: 'cui-msn-prog-seg', 'data-kind': 'done', style: { width: `${(doneN / totalN) * 100}%` } }) : null,
                                doingN > 0 ? h('span', { key: 'doing', className: 'cui-msn-prog-seg', 'data-kind': 'doing', style: { width: `${(doingN / totalN) * 100}%` } }) : null,
                                blockedN > 0 ? h('span', { key: 'blocked', className: 'cui-msn-prog-seg', 'data-kind': 'blocked', style: { width: `${(blockedN / totalN) * 100}%` } }) : null,
                                todoN > 0 ? h('span', { key: 'todo', className: 'cui-msn-prog-seg', 'data-kind': 'todo', style: { width: `${(todoN / totalN) * 100}%` } }) : null,
                              ]
                            : h('span', {
                                className: 'cui-msn-prog-seg',
                                'data-kind': 'done',
                                style: { width: `${pctNum}%` },
                              }),
                        )
                      : null,
                    h(
                      'div',
                      { className: 'cui-msn-task-stats' },
                      h('span', { className: 'cui-msn-pct' }, `${pctNum}%`),
                      doingN > 0 ? h('span', { style: { color: '#3b82f6', fontWeight: 600 } }, bi(`推进 ${doingN}`, `${doingN} doing`)) : null,
                      blockedN > 0 ? h('span', { style: { color: '#ef4444', fontWeight: 600 } }, bi(`受阻 ${blockedN}`, `${blockedN} blocked`)) : null,
                      todoN > 0 ? h('span', null, bi(`待办 ${todoN}`, `${todoN} todo`)) : null,
                      doneN > 0 ? h('span', { style: { color: '#10b981' } }, bi(`完成 ${doneN}`, `${doneN} done`)) : null,
                      Number(bs.planCount) > 0
                        ? h('span', { style: { color: 'var(--cui-muted, var(--dnb-text-3))' } }, bi(`计划 ${bs.planDone || 0}/${bs.planCount}`, `Plan ${bs.planDone || 0}/${bs.planCount}`))
                        : null,
                      bs.cursorStep ? h('span', { style: { color: 'var(--cui-muted, var(--dnb-text-3))' } }, `▸ ${bs.cursorStep}`) : null,
                    ),
                    activeTasks.slice(0, 2).filter(t => t && t.status === 'blocked').map(t =>
                      h('div', { key: t.id || t.title, className: 'cui-msn-blocker-pill' },
                        `⚠ ${bi('卡点：', 'Blocked: ')}${t.title}`),
                    ),
                  )
                : null,

              // ── Layer 2: Conversation Relay Timeline ──────────────────────
              h(
                'div',
                { className: 'cui-msn-section', 'data-cui-mission-history': '1' },
                h(
                  'div',
                  { className: 'cui-msn-sec-hd' },
                  h(
                    'div',
                    { className: 'cui-msn-sec-title' },
                    h(Icon, { name: 'message', size: 12 }),
                    h('span', null, bi('对话接力', 'Chat Relay')),
                    h('span', { className: 'cui-msn-sec-cnt' },
                      allSegments.length > 0 ? bi(`${allSegments.length} 段`, `${allSegments.length}`) : bi('待绑定', 'Unbound')),
                  ),
                  h(
                    'div',
                    { style: { display: 'flex', gap: 4, alignItems: 'center' } },
                    hiddenSegCount > 0 || (histExpanded && allSegments.length > 4)
                      ? h('button', {
                          type: 'button',
                          className: 'cui-msn-mini-act',
                          'data-cui-tip': histExpanded ? bi('只显示最近 3 段对话', 'Show recent 3 segments') : bi(`展开更早的 ${hiddenSegCount} 段历史对话`, `Show ${hiddenSegCount} older chats`),
                          onClick: () => setExpandedHistMap(prev => ({ ...prev, [m.id]: !histExpanded })),
                        }, histExpanded ? bi('收起历史', 'Less') : bi(`更早 ${hiddenSegCount} 段`, `+${hiddenSegCount} older`))
                      : null,
                    isCur && canSwapFresh
                      ? h('button', {
                          type: 'button',
                          className: 'cui-msn-mini-act',
                          'data-tone': 'accent',
                          'data-cui-tip': bi('保留任务板与资料，再开一段空白新对话接力推进', 'Open a new chat while inheriting this task line state'),
                          onClick: () => patch({ missionSwapModalOpen: true }),
                        }, bi('在新对话中继续', '↪ Continue in New Chat'))
                      : null,
                  ),
                ),
                allSegments.length === 0
                  ? h('div', { className: 'cui-msn-empty-row' },
                      bi('尚未绑定对话窗口 · 点右上「绑定当前对话」即可开始接力', 'No chat attached yet · Click "Attach Chat" above'))
                  : h(
                      'div',
                      { className: 'cui-msn-timeline' },
                      visibleSegments.map((seg, idx) => {
                        const segIsBlank = Boolean(seg.isActive && isBlankActive)
                        const segIsCurOpen = Boolean(currentSid && seg.sessionId === currentSid)
                        const segIsHostArchived = Boolean(seg.hostArchived || hostSess.archivedSet.has(seg.sessionId))
                        const isLastSeg = idx === visibleSegments.length - 1
                        return h(
                          'div',
                          {
                            key: `${seg.sessionId}-${seg.generation}`,
                            className: 'cui-msn-seg-row',
                            'data-active': seg.isActive ? '1' : '0',
                            'data-last': isLastSeg ? '1' : '0',
                          },
                          h('span', {
                            className: 'cui-msn-seg-dot',
                            'data-active': seg.isActive ? '1' : '0',
                            'data-running': seg.running ? '1' : '0',
                            'data-cui-tip': seg.isActive
                              ? bi(`第 ${seg.generation} 段 · 当前活跃主对话`, `Segment #${seg.generation} · Active chat`)
                              : bi(`第 ${seg.generation} 段 · 历史对话（只读回看）`, `Segment #${seg.generation} · Retired (read-only)`),
                          }, String(seg.generation || idx + 1)),
                          h(
                            'div',
                            { className: 'cui-msn-seg-main' },
                            h(
                              'div',
                              { className: 'cui-msn-seg-top' },
                              h('span', { className: 'cui-msn-seg-title', 'data-cui-tip': seg.displayTitle }, seg.displayTitle),
                              segIsCurOpen
                                ? h('span', { className: 'cui-msn-seg-tag', 'data-tone': 'accent' }, bi('正打开', 'Open'))
                                : (segIsBlank
                                    ? h('span', { className: 'cui-msn-seg-tag', 'data-tone': 'ok' }, bi('待开场', 'Ready'))
                                    : (!seg.isActive
                                        ? h('span', { className: 'cui-msn-seg-tag', 'data-tone': 'muted' }, seg.available ? bi('只读', 'Read-only') : bi('已归档', 'Archived'))
                                        : null)),
                              seg.running
                                ? h('span', { className: 'cui-msn-seg-tag', 'data-tone': 'ok' },
                                    seg.lastTool ? `● ${cuiMissionHumanToolLabel(seg.lastTool)}` : bi('● 运行中', '● Live'))
                                : null,
                            ),
                          ),
                          h(
                            'div',
                            { className: 'cui-msn-seg-acts' },
                            segIsBlank && seg.available
                              ? h('button', {
                                  type: 'button',
                                  className: 'cui-msn-mini-act',
                                  'data-tone': 'ok',
                                  disabled: busyId === `kick:${m.id}`,
                                  'data-cui-tip': bi('自动把上一段进度摘要发给这段新对话并唤醒 AI', 'Send handover summary and start AI in this new chat'),
                                  onClick: async () => {
                                    setBusyId(`kick:${m.id}`)
                                    try {
                                      const kr = await kickoffMissionApi(m.id, seg.sessionId, '', {
                                        title: m.title,
                                        objective: objectiveText,
                                        generation: m.generation,
                                        handoffArchiveId: m.latestHandoffArchiveId,
                                      })
                                      if (!kr || !kr.ok) {
                                        patch({ notice: `⚠️ ${(kr && kr.error) || bi('启动对话失败', 'Failed')}` })
                                      }
                                    } finally {
                                      setBusyId('')
                                    }
                                  },
                                }, busyId === `kick:${m.id}` ? bi('启动中…', 'Starting…') : bi('▶ 发送交接并开始', '▶ Start'))
                              : null,
                            seg.handoffArchiveId
                              ? h('button', {
                                  type: 'button',
                                  className: 'cui-msn-mini-act',
                                  'data-cui-tip': bi('跳转到「资料」页查看本段自动保存的交接摘要', 'Inspect saved handover summary in Docs tab'),
                                  onClick: () => openHandoverDoc(seg.handoffArchiveId, seg.available ? seg.sessionId : ''),
                                }, bi('交接摘要', 'Handover'))
                              : null,
                            seg.available && !segIsCurOpen
                              ? h('button', {
                                  type: 'button',
                                  className: 'cui-msn-mini-act',
                                  'data-cui-tip': seg.isActive
                                    ? bi('切进这个对话窗口继续聊', 'Switch into this active chat')
                                    : bi('切到这个历史对话只读回看', 'Open this retired segment read-only'),
                                  onClick: () => v300OpenSession(seg.sessionId, {
                                    toast: seg.isActive
                                      ? bi(`已切换至「${seg.displayTitle}」`, `Opened "${seg.displayTitle}"`)
                                      : bi(`已切到第 ${seg.generation || '?'} 段历史对话（只读回看）`, `Opened retired #${seg.generation || '?'} (read-only)`),
                                  }),
                                }, seg.isActive ? bi('切入', 'Open') : bi('回看', 'View'))
                              : null,
                            !seg.isActive && seg.available
                              ? h('button', {
                                  type: 'button',
                                  className: 'cui-msn-mini-act',
                                  disabled: busyId === `seg-arch:${seg.sessionId}`,
                                  'data-cui-tip': bi('从 DSH 左侧对话列表收起归档这段历史对话（记录保留可随时还原）', 'Archive this retired chat out of the DSH sidebar list'),
                                  onClick: async () => {
                                    setBusyId(`seg-arch:${seg.sessionId}`)
                                    try {
                                      await archiveHostSessionApi(seg.sessionId)
                                    } finally {
                                      setBusyId('')
                                    }
                                  },
                                }, bi('归档', 'Archive'))
                              : (!seg.available && segIsHostArchived
                                  ? h('button', {
                                      type: 'button',
                                      className: 'cui-msn-mini-act',
                                      disabled: busyId === `seg-unarch:${seg.sessionId}`,
                                      'data-cui-tip': bi('从 DSH 已归档列表中还原这段对话，方便切回去查看', 'Unarchive this chat back into workspace list'),
                                      onClick: async () => {
                                        setBusyId(`seg-unarch:${seg.sessionId}`)
                                        try {
                                          await unarchiveHostSessionApi(seg.sessionId)
                                        } finally {
                                          setBusyId('')
                                        }
                                      },
                                    }, bi('还原', 'Restore'))
                                  : null),
                          ),
                        )
                      }),
                    ),
              ),

              // ── Layer 3: Visual Subagent Team & Config Topology ───────────
              h(
                'div',
                { className: 'cui-msn-section', 'data-cui-mission-team': '1' },
                h(
                  'div',
                  { className: 'cui-msn-sec-hd' },
                  h(
                    'div',
                    { className: 'cui-msn-sec-title' },
                    h(Icon, { name: 'users', size: 12 }),
                    h('span', null, bi('团队与配置', 'Team & Config')),
                    h('span', { className: 'cui-msn-sec-cnt' },
                      totalTeamMembers > 0
                        ? bi(
                            `主对话${team.subagents.length > 0 ? ` + ${team.subagents.length} 子代理` : ''}${team.peers.length > 0 ? ` · ${team.peers.length} 外协` : ''}${team.enrolledHarnesses.length > 0 ? ` · ${team.enrolledHarnesses.length} 工具` : ''}`,
                            `Lead${team.subagents.length > 0 ? ` + ${team.subagents.length} subagent(s)` : ''}${team.peers.length > 0 ? ` · ${team.peers.length} peer(s)` : ''}${team.enrolledHarnesses.length > 0 ? ` · ${team.enrolledHarnesses.length} harness(es)` : ''}`,
                          )
                        : bi('主对话单兵', 'Solo Lead')),
                  ),
                  h('button', {
                    type: 'button',
                    className: 'cui-msn-mini-act',
                    disabled: !isCur && !activeAvailable,
                    'data-cui-tip': isCur
                      ? bi('前往「协同」页调整本任务线子代理编制、权限与外协团队', 'Open Peers tab to configure subagents & squad')
                      : (activeAvailable
                          ? bi('切换到此任务线并打开「协同」页配置团队', 'Switch to this task line and open Peers config')
                          : bi('该任务线暂无活跃窗口，请先绑定当前对话或恢复开启后再配置团队', 'Attach or restore an active chat first to configure team')),
                    onClick: () => {
                      if (!isCur && !activeAvailable) return
                      if (!isCur && activeAvailable) {
                        v300OpenSession(m.activeSessionId)
                      }
                      patch({ tab: 'peers', mainPageMode: 'workbench' })
                    },
                  }, bi('协同配置 ↗', 'Squad ↗')),
                ),

                // Config Strip Pills
                h(
                  'div',
                  { className: 'cui-msn-cfg-strip' },
                  h('span', {
                    className: 'cui-msn-cfg-pill',
                    'data-tone': permMeta.tone,
                    'data-cui-tip': bi(
                      `当前任务线助手权限为「${permMeta.code} ${permMeta.zh}」，值守模式为「${runMeta.zh}」`,
                      `Permission: ${permMeta.code} ${permMeta.en} · Run mode: ${runMeta.en}`,
                    ),
                  }, `${permMeta.code} ${bi(permMeta.zh, permMeta.en)} · ${bi(runMeta.zh, runMeta.en)}`),
                  team.cfg.leadModel
                    ? h('span', {
                        className: 'cui-msn-cfg-pill',
                        'data-cui-tip': bi(`主对话当前使用模型：${team.cfg.leadModel}`, `Lead chat model: ${team.cfg.leadModel}`),
                      }, `${bi('主', 'Lead')}: ${team.cfg.leadModel}`)
                    : null,
                  h('span', {
                    className: 'cui-msn-cfg-pill',
                    'data-tone': team.cfg.advisorEnabled ? 'sky' : 'muted',
                    'data-cui-tip': team.cfg.advisorEnabled
                      ? bi(`已启用独立顾问把关（${team.cfg.advisorModel || '跟随主对话'}）`, `Advisor active: ${team.cfg.advisorModel || 'follows Lead'}`)
                      : bi('本任务线未开启独立顾问把关', 'Advisor disabled for this task line'),
                  }, team.cfg.advisorEnabled
                    ? `${bi('顾问', 'Adv')}: ${team.cfg.advisorModel || bi('跟随', 'Auto')}`
                    : bi('顾问关', 'Adv Off')),
                  h('span', {
                    className: 'cui-msn-cfg-pill',
                    'data-cui-tip': bi(
                      `主/团队思考深度：${cuiMissionEffortShort(team.cfg.thinkingEffort)} · 执行前安全护栏：${team.cfg.safetyGuard ? '开启' : '关闭'}`,
                      `Thinking effort: ${cuiMissionEffortShort(team.cfg.thinkingEffort)} · Safety guard: ${team.cfg.safetyGuard ? 'On' : 'Off'}`,
                    ),
                  }, `${bi('思考', 'Effort')}:${cuiMissionEffortShort(team.cfg.thinkingEffort)} · ${team.cfg.safetyGuard ? bi('护栏开', 'Guard On') : bi('护栏关', 'Guard Off')}`),
                ),

                // Visual Tree of Lead + Subagents + Peers + Enrolled Harnesses
                h(
                  'div',
                  { className: 'cui-msn-tree' },
                  h(
                    'div',
                    { className: 'cui-msn-tree-root' },
                    h('span', { className: 'cui-msn-node-dot', 'data-state': isLiveRunning ? 'running' : 'idle' }),
                    h('span', { style: { fontWeight: 600 } }, bi('@主对话', '@Lead')),
                    team.cfg.squadLocked
                      ? h('span', {
                          className: 'cui-msn-seg-tag',
                          'data-tone': 'amber',
                          'data-cui-tip': bi('该任务线的外协与子代理阵容已锁定', 'Squad roster locked for this task line'),
                        }, bi('编队已锁', 'Locked'))
                      : null,
                  ),
                  (team.subagents.length > 0 || team.peers.length > 0 || team.enrolledHarnesses.length > 0)
                    ? h(
                        'div',
                        { className: 'cui-msn-tree-children' },
                        team.subagents.map(ag => {
                          const agName = String(ag.name || '')
                          const isNested = agName.includes('/')
                          const agShort = isNested ? agName.split('/').pop() : agName
                          const parentShort = isNested ? agName.split('/').slice(0, -1).join('/') : ''
                          const stKey = ag.stale ? 'stale' : (ag.status === 'running' ? 'running' : 'idle')
                          const tipParts = [
                            `@${agName}`,
                            stKey === 'running' ? bi('运行中', 'Running') : (stKey === 'stale' ? bi('历史缓存/未活跃', 'Stale') : bi('待命中', 'Standby')),
                            ag.reasoningEffort ? `${bi('思考', 'Effort')}: ${cuiMissionEffortShort(ag.reasoningEffort)}${ag.effortLocked ? ' 🔒' : ''}` : '',
                            ag.tasksCount > 0 ? bi(`负责 ${ag.tasksCount} 项任务`, `${ag.tasksCount} tasks`) : '',
                            ag.description || '',
                          ].filter(Boolean)
                          return h(
                            'div',
                            {
                              key: `sub-${ag.id || agName}`,
                              className: 'cui-msn-tree-branch',
                              'data-nested': isNested ? '1' : '0',
                            },
                            h(
                              'div',
                              { className: 'cui-msn-agent-chip', 'data-state': stKey, 'data-cui-tip': tipParts.join(' · ') },
                              h('span', { className: 'cui-msn-node-dot', 'data-state': stKey }),
                              isNested ? h('span', { className: 'cui-msn-parent-tag' }, `${parentShort}/`) : null,
                              h('span', { className: 'cui-msn-agent-name' }, `@${agShort}`),
                              ag.reasoningEffort
                                ? h('span', { className: 'cui-msn-agent-meta' },
                                    `${cuiMissionEffortShort(ag.reasoningEffort)}${ag.effortLocked ? '🔒' : ''}`)
                                : null,
                              ag.tasksCount > 0
                                ? h('span', { className: 'cui-msn-agent-cnt' }, bi(`${ag.tasksCount}项`, `${ag.tasksCount}`))
                                : null,
                            ),
                          )
                        }),
                        team.peers.map(pr =>
                          h(
                            'div',
                            { key: `peer-${pr.sessionId || pr.name}`, className: 'cui-msn-tree-branch' },
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'cui-msn-agent-chip cui-msn-peer-chip',
                                'data-state': pr.running ? 'running' : 'idle',
                                'data-cui-tip': [
                                  bi('跨窗口协同队友（点击切换窗口）', 'Linked peer chat (click to switch)'),
                                  pr.title || pr.name,
                                  pr.cursorStep,
                                  pr.progressSummary,
                                ].filter(Boolean).join('\n'),
                                onClick: () => {
                                  if (pr.sessionId) v300OpenSession(pr.sessionId)
                                },
                              },
                              h('span', { className: 'cui-msn-node-dot', 'data-state': pr.running ? 'running' : 'idle' }),
                              h('span', { className: 'cui-msn-peer-badge' }, bi('协同', 'Peer')),
                              h('span', { className: 'cui-msn-agent-name' }, pr.name || shortSession(pr.sessionId)),
                            ),
                          ),
                        ),
                        team.enrolledHarnesses.map(hz =>
                          h(
                            'div',
                            { key: `hz-${hz.provider}`, className: 'cui-msn-tree-branch' },
                            h(
                              'div',
                              {
                                className: 'cui-msn-agent-chip cui-msn-peer-chip',
                                'data-state': hz.running ? 'running' : 'idle',
                                'data-cui-tip': [hz.label || hz.provider, hz.role].filter(Boolean).join(' · '),
                              },
                              h('span', { className: 'cui-msn-node-dot', 'data-state': hz.running ? 'running' : 'idle' }),
                              h('span', { className: 'cui-msn-peer-badge' }, bi('外协', 'CLI')),
                              h('span', { className: 'cui-msn-agent-name' }, hz.label || hz.provider),
                            ),
                          ),
                        ),
                      )
                    : h('div', { className: 'cui-msn-tree-solo' },
                        bi('主对话单兵推进 · 点右上「协同配置 ↗」可派发子代理或接入外协', 'Solo Lead mode · Click "Squad ↗" to dispatch subagents or link peers')),
                  team.archivedSubagentsCount > 0
                    ? h('div', { className: 'cui-msn-archived-note' },
                        bi(`另有 ${team.archivedSubagentsCount} 名已归档历史子代理`, `${team.archivedSubagentsCount} archived subagent(s)`))
                    : null,
                ),
              ),

              // ── Footer Strip ──────────────────────────────────────────────
              h(
                'div',
                { className: 'cui-msn-foot' },
                m.cwd ? h('span', { 'data-cui-tip': m.cwd }, cuiMissionShortCwd(m.cwd)) : null,
                m.updatedAt ? h('span', null, cuiMissionFmtAgo(m.updatedAt)) : null,
                swapCount > 0 ? h('span', null, bi(`切换对话 ${swapCount} 次`, `${swapCount} swaps`)) : null,
              ),

              // ── Collapsible ··· Menu Drawer ───────────────────────────────
              menuOpen
                ? h(
                    'div',
                    {
                      style: {
                        marginTop: 2,
                        paddingTop: 6,
                        borderTop: '1px solid var(--dnb-border, rgba(148,163,184,0.14))',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      },
                    },
                    h(
                      'div',
                      { style: { display: 'flex', gap: 5, flexWrap: 'wrap' } },
                      m.latestHandoffArchiveId
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('查看上一次换对话时自动生成的交接摘要', 'View handover summary from last new chat'),
                            onClick: () => openHandoverDoc(m.latestHandoffArchiveId),
                          }, bi('查看交接摘要', 'Handoff'))
                        : null,
                      canBindCurrent && activeAvailable
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            disabled: busyId === `bind:${m.id}`,
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('把当前窗口的对话并入这条任务线作为最新一段', 'Attach currently open chat as the active segment of this task line'),
                            onClick: async () => {
                              setBusyId(`bind:${m.id}`)
                              setErrMsg('')
                              try {
                                const bRes = await bindSessionToMissionApi(m.id, currentSid, true)
                                if (bRes && bRes.ok) setOpenMenuId('')
                                else setErrMsg((bRes && bRes.error) || bi('接入当前对话失败', 'Failed to attach current chat'))
                              } finally {
                                setBusyId('')
                              }
                            },
                          }, bi('接入当前对话', 'Attach Current'))
                        : null,
                      h('button', {
                        type: 'button',
                        className: 'dnb-pill',
                        style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                        'data-cui-tip': bi('修改这条任务线的显示名称', 'Rename this task line'),
                        onClick: () => { setEditingId(m.id); setRenameDraft(m.title || ''); setOpenMenuId('') },
                      }, bi('重命名', 'Rename')),
                      m.status !== 'paused' && m.status !== 'archived' && m.status !== 'completed'
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('暂停这条任务线，稍后可随时恢复', 'Pause this task line'),
                            onClick: () => void handleStatusChange(m, 'paused'),
                          }, bi('暂停', 'Pause'))
                        : null,
                      (m.status === 'paused' || m.status === 'completed' || m.status === 'archived')
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('重新设为推进中状态（若主对话已归档会一并还原）', 'Reopen as active task line (also unarchives chat if archived)'),
                            onClick: () => void handleStatusChange(m, 'active'),
                          }, m.status === 'paused' ? bi('恢复', 'Resume') : bi('重新开启', 'Reopen'))
                        : null,
                      m.status !== 'completed'
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('标记这条任务线已全部完成', 'Mark this task line as completed'),
                            onClick: () => void handleStatusChange(m, 'completed'),
                          }, bi('标为完成', 'Mark Done'))
                        : null,
                      h('button', {
                        type: 'button',
                        className: 'dnb-pill',
                        style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                        'data-cui-distill-sop': '1',
                        disabled: busyId === `sop:${m.id}`,
                        'data-cui-tip': bi('从这条任务线提炼结构化规程草案（存为 AI 待采用卡片，可一键确认或回滚）', 'Distill a structured SOP draft into Chief memory (pending your approval)'),
                        onClick: async () => {
                          setErrMsg('')
                          setBusyId(`sop:${m.id}`)
                          try {
                            const sRes = await distillSopMemoryApi({ missionId: m.id, title: m.title })
                            if (!sRes || !sRes.ok) {
                              setErrMsg((sRes && sRes.error) || bi('提炼规程草案失败', 'Failed to distill SOP draft'))
                            }
                          } finally {
                            setBusyId('')
                          }
                        },
                      }, bi('沉淀规程', 'Distill SOP')),
                      m.status !== 'archived'
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                            'data-cui-tip': bi('归档收起任务线卡片，并同步归档旗下对话窗口（保留记录可随时恢复）', 'Archive task line and sync-archive its host chat windows (reversible)'),
                            onClick: () => void handleStatusChange(m, 'archived'),
                          }, bi('归档', 'Archive'))
                        : null,
                      (isArchivedLine || m.status === 'completed' || !activeAvailable)
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: {
                              fontSize: 10.5,
                              height: 21,
                              padding: '0 7px',
                              color: confirmRemoveId === m.id ? '#ef4444' : undefined,
                              borderColor: confirmRemoveId === m.id ? 'rgba(239,68,68,0.55)' : undefined,
                            },
                            'data-cui-tip': confirmRemoveId === m.id
                              ? bi('3 秒内再次点击将清除此任务线卡片索引（不删除 DSH 原始聊天文件）', 'Click again within 3s to remove this task line card index (keeps chat files)')
                              : bi('仅从任务线中清除这条索引记录，不会删除 DSH 原始对话文件', 'Remove this task line index card only (original chat files stay safe)'),
                            onClick: async () => {
                              if (confirmRemoveId === m.id) {
                                setConfirmRemoveId('')
                                setErrMsg('')
                                const rRes = await removeMissionApi(m.id, { archiveHostSessions: false })
                                if (rRes && rRes.ok) {
                                  setOpenMenuId('')
                                } else {
                                  setErrMsg((rRes && rRes.error) || bi('移除任务线记录失败', 'Failed to remove task line record'))
                                }
                              } else {
                                setConfirmRemoveId(m.id)
                              }
                            },
                          }, confirmRemoveId === m.id ? bi('确认移除？', 'Confirm Remove?') : bi('移除记录', 'Remove'))
                        : null,
                    ),
                  )
                : null,
            )
          }),
        ),

    // Unmapped ordinary chats below mission cards
    unmappedLive.length > 0
      ? h(
          'div',
          {
            'data-cui-live-sessions': '1',
            style: {
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid var(--dnb-border, rgba(148,163,184,0.18))',
              background: 'var(--dnb-card, rgba(255,255,255,0.025))',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            },
          },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
            h(
              'div',
              { style: { minWidth: 0 } },
              h('div', { style: { fontSize: 11, fontWeight: 600, color: 'var(--dnb-text-3)' } },
                bi(`未纳入任务线的对话 (${unmappedLive.length})`, `Unlinked Chats (${unmappedLive.length})`)),
              h('div', { style: { fontSize: 10, color: 'var(--dnb-text-3)', opacity: 0.8 } },
                bi('点「＋任务线」纳入后即可支持换新对话继续工作', 'Click "+Line" so you can continue this work in a new chat later')),
            ),
            unmappedLive.length > 3
              ? h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  style: { fontSize: 10, height: 19, padding: '0 6px', flexShrink: 0 },
                  onClick: () => setLiveShowAll(prev => !prev),
                }, liveShowAll ? bi('收起', 'Less') : bi(`其余 ${unmappedLive.length - 3} 条`, `+${unmappedLive.length - 3}`))
              : null,
          ),
          visibleLive.map(s => {
            const bs = s.boardSummary || {}
            const openTasks = Number(bs.openTasks) || 0
            return h(
              'div',
              {
                key: s.sessionId,
                'data-cui-tip': [s.title, bs.objective, s.cwd].filter(Boolean).join('\n') || undefined,
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  minHeight: 24,
                },
              },
              h(
                'div',
                { style: { minWidth: 0, flex: 1, display: 'flex', alignItems: 'center', gap: 6 } },
                h('span', {
                  'data-cui-tip': s.running
                    ? bi('后台运行中', 'Running in background')
                    : (s.isCurrent ? bi('当前正在查看', 'Current chat') : bi('空闲对话', 'Idle chat')),
                  style: {
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    flexShrink: 0,
                    background: s.running ? '#10b981' : (s.isCurrent ? 'var(--cui-accent, #3b82f6)' : 'rgba(148,163,184,0.55)'),
                  },
                }),
                h('span', {
                  style: { fontSize: 12, color: 'var(--dnb-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                }, s.title || shortSession(s.sessionId)),
                s.running
                  ? h('span', { style: { fontSize: 10.5, color: '#10b981', flexShrink: 0 } },
                      s.lastTool ? `· ${cuiMissionHumanToolLabel(s.lastTool)}` : bi('· 运行中', '· Running'))
                  : (openTasks > 0
                      ? h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', flexShrink: 0 } }, bi(`· ${openTasks} 任务`, `· ${openTasks}`))
                      : null),
              ),
              h(
                'div',
                { style: { display: 'flex', gap: 4, flexShrink: 0 } },
                !s.isCurrent
                  ? h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                      'data-cui-tip': bi('切换到这个对话窗口', 'Switch to this chat window'),
                      onClick: () => v300OpenSession(s.sessionId, {
                        toast: bi(`已切换至「${s.title || shortSession(s.sessionId)}」`, `Opened "${s.title || shortSession(s.sessionId)}"`),
                      }),
                    }, bi('切换', 'Open'))
                  : h('span', { style: { fontSize: 10, color: 'var(--cui-accent, #3b82f6)', padding: '0 4px', alignSelf: 'center' } }, bi('当前', 'Cur')),
                h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  'data-cui-tip': bi('把这段对话升级纳入任务线，随时可在新对话中继续', 'Track this chat as a Task Line so you can continue in a new chat'),
                  disabled: busyId === s.sessionId,
                  style: { fontSize: 10.5, height: 21, padding: '0 7px' },
                  onClick: async () => {
                    setBusyId(s.sessionId)
                    try {
                      await createIndependentMissionApi(s.sessionId, s.title || '')
                    } finally {
                      setBusyId('')
                    }
                  },
                }, bi('＋任务线', '+Line')),
              ),
            )
          }),
        )
      : null,
  )
}
