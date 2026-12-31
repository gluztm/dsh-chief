// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, store } from '../store.js'
import { Icon } from '../components/common.js'
import { deriveSimpleConsoleState } from './console-state.js'
import {
  ensureSimpleSession,
  updateSecConfig,
  applyScenarioPreset,
  toggleBubbleHarness,
  refreshBubbleDiscovery,
  togglePeerSessionLink,
  loadChiefModels,
} from '../api/chief.js'
import {
  listMissionsApi,
  createIndependentMissionApi,
  bindSessionToMissionApi,
  pitStopSwapMissionApi,
} from '../api/v300.js'

export function c4CollabIsAwayManaged(view) {
  return deriveSimpleConsoleState({ view }).isAway
}

export function C4AutonomySwitch({ view, compact = false, variant = '', onStopManaged = null }) {
  const sid = view?.sessionId || ''
  const meta = view?.chiefMeta || {}
  const enabled = meta.sessionEnabled !== false
  const isAway = Boolean(sid && c4CollabIsAwayManaged(view))
  const isManualOff = Boolean(sid && !isAway && meta.runMode === 'off')
  const [busy, setBusy] = React.useState(false)

  const pickCollab = async () => {
    if (!enabled || busy) return
    if (sid && !isAway && meta.permissionMode === 'strategist' && meta.runMode === 'patrol') return
    setBusy(true)
    try {
      if (!sid) {
        const ensured = await ensureSimpleSession()
        if (!ensured || !ensured.ok) return
      }
      if (isAway && onStopManaged) {
        const epoch = store.sessionEpoch
        const result = await onStopManaged()
        if (result === null || result?.ok === false || sid !== store.sessionId || epoch !== store.sessionEpoch) return
      }
      await applyScenarioPreset('collab')
    } finally {
      setBusy(false)
    }
  }

  const pickAway = async () => {
    if (!enabled || busy || isAway) return
    if (!sid) {
      setBusy(true)
      try {
        const ensured = await ensureSimpleSession()
        if (!ensured || !ensured.ok) return
      } finally {
        setBusy(false)
      }
    }
    patch({ awayPresetModalOpen: true, awayPresetAgreed: false })
  }

  if (variant === 'cards') {
    return h('div', {
      className: 'c4-welcome-tiers',
      role: 'radiogroup',
      'aria-label': bi('选择协作方式', 'Choose work mode'),
      'data-c4-welcome-tiers': '1',
      'data-away': isAway ? '1' : '0',
    },
    h('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': !isAway,
      'data-autonomy': 'collab',
      className: 'c4-tier-card',
      disabled: !enabled || busy,
      onClick: () => void pickCollab(),
    },
      h('strong', { className: 'c4-tier-title' }, bi('人机协作', 'Collab Mode')),
      h('span', { className: 'c4-tier-desc' }, bi('关键写操作先请你确认', 'Asks before key actions'))),
    h('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': isAway,
      'data-autonomy': 'away',
      className: 'c4-tier-card',
      disabled: !enabled || busy,
      onClick: () => void pickAway(),
    },
      h('strong', { className: 'c4-tier-title' }, bi('离桌托管', 'Away Mode')),
      h('span', { className: 'c4-tier-desc' }, bi('自动推进免确认，守住安全线', 'Auto-runs with safety guardrails'))))
  }

  const group = h('div', {
    className: 'c4-autonomy' + (compact ? ' is-compact' : ''),
    role: 'radiogroup',
    'aria-label': bi('协作模式', 'Autonomy mode'),
    'data-c4-autonomy-switch': '1',
    'data-away': isAway ? '1' : '0',
    'data-manual': isManualOff ? '1' : '0',
  },
  h('button', {
    type: 'button',
    role: 'radio',
    'aria-checked': !isAway,
    'data-autonomy': 'collab',
    className: 'c4-autonomy-btn',
    disabled: !enabled || busy,
    title: isManualOff
      ? bi('当前为手动响应模式（自动巡检已关闭）；点击可切回标准人机协作', 'Manual response mode (auto-patrol off); click to switch to standard Collab')
      : bi('人机协作：关键写操作与派单先请你确认', 'Human-in-the-loop: confirms key actions'),
    onClick: () => void pickCollab(),
  }, busy && isAway ? bi('切换中…', 'Switching…') : bi('人机协作', 'Collab')),
  h('button', {
    type: 'button',
    role: 'radio',
    'aria-checked': isAway,
    'data-autonomy': 'away',
    className: 'c4-autonomy-btn',
    disabled: !enabled || busy,
    title: bi('离桌托管：自动推进无需每步确认（保留安全红线，遇死循环或硬阻塞自动暂停）', 'Away mode: auto-runs with safety guardrails; pauses on loops or blockers'),
    onClick: () => void pickAway(),
  }, bi('离桌托管', 'Away')))

  if (compact) return group

  return h('div', { className: 'c4-autonomy-block', 'data-away': isAway ? '1' : '0', 'data-manual': isManualOff ? '1' : '0' },
    group,
    h('div', { className: 'c4-autonomy-desc' },
      isAway
        ? bi('当前自动推进中，关键动作无需逐项弹窗确认；安全红线、预算上限与空闲休眠仍生效。', 'Auto-running without step prompts; safety rules, budget cap, and idle sleep remain active.')
        : (isManualOff
            ? bi('当前处于手动响应模式（仅在你发话时配合，不做自动巡检）；点击「人机协作」可启用自动巡检协作。', 'Manual mode (responds only when prompted, auto-patrol off); click Collab to enable auto-patrol.')
            : bi('默认档位：参谋拆解并推进，涉及写文件或对外派单时会先请你确认。', 'Default mode: Chief handles work and asks before file writes or external dispatches.'))),
    isAway && h('button', {
      type: 'button',
      className: 'c4-collab-mini-btn',
      'data-c4-stop-away': '1',
      disabled: busy,
      onClick: () => void pickCollab(),
    }, bi('结束托管并切回协作', 'End managed mode and return to Collab')))
}

function c4CollabStateSummary(view) {
  return deriveSimpleConsoleState({ view }).capabilities
}

export function C4CollabRibbon({ view, onOpenCollab, compact = false }) {
  const st = c4CollabStateSummary(view)
  const openSec = sec => { if (onOpenCollab) onOpenCollab(sec) }
  const chips = [
    {
      id: 'advisor',
      label: bi('顾问', 'Advisor'),
      val: st.advisorOn ? bi('开启', 'On') : bi('已关', 'Off'),
      active: st.advisorOn,
      muted: !st.advisorOn,
    },
    {
      id: 'harness',
      label: bi('外部协同', 'External'),
      val: st.autoHarnessOn
        ? (st.enrolled.length > 0 ? bi(`自主 · ${st.enrolled.length}`, `Auto · ${st.enrolled.length}`) : bi('自主', 'Auto'))
        : bi('关闭', 'Off'),
      active: st.autoHarnessOn,
    },
    {
      id: 'sessions',
      label: bi('多窗协同', 'Multi-Chat'),
      val: st.linkedCount > 0 ? bi(`已连 ${st.linkedCount}`, `${st.linkedCount} linked`) : (st.multiSessionOn ? bi('已开', 'On') : bi('单窗', 'Single')),
      active: st.multiSessionOn || st.linkedCount > 0,
    },
    {
      id: 'mission',
      label: bi('任务线', 'Mission'),
      val: st.missionBound ? bi(`第${st.missionMeta.generation || 1}段`, `Gen ${st.missionMeta.generation || 1}`) : bi('未启', 'Off'),
      active: st.missionBound,
    },
  ]

  return h('div', {
    className: 'c4-collab-ribbon' + (compact ? ' is-compact' : ''),
    'data-c4-collab-ribbon': '1',
    role: 'group',
    'aria-label': bi('协同能力状态', 'Collaboration controls'),
  },
  chips.map(ch => h('button', {
    key: ch.id,
    type: 'button',
    className: 'c4-collab-chip',
    'data-collab-chip': ch.id,
    'data-active': ch.active ? '1' : '0',
    'data-muted': ch.muted ? '1' : '0',
    onClick: () => openSec(ch.id),
  },
  h('span', { className: 'c4-collab-chip-dot', 'aria-hidden': 'true' }),
  h('span', { className: 'c4-collab-chip-k' }, ch.label),
  h('span', { className: 'c4-collab-chip-v' }, ch.val))))
}

export function C4CollabDrawer({ view, open, focusSection = '', onClose, onStopManaged = null }) {
  const sid = view?.sessionId || ''
  const [missions, setMissions] = React.useState([])
  const [missionsLoading, setMissionsLoading] = React.useState(false)
  const [missionTitle, setMissionTitle] = React.useState('')
  const [busyKey, setBusyKey] = React.useState('')
  const [feedback, setFeedback] = React.useState('')
  const drawerRef = React.useRef(null)

  const st = c4CollabStateSummary(view)

  React.useEffect(() => {
    if (!open) return undefined
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (onClose) onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const loadMissions = React.useCallback(async () => {
    if (!sid) {
      setMissions([])
      return
    }
    setMissionsLoading(true)
    try {
      const res = await listMissionsApi(sid)
      const list = Array.isArray(res?.missions) ? res.missions : (Array.isArray(res) ? res : [])
      setMissions(list.filter(m => m && m.status !== 'archived'))
    } catch {
      setMissions([])
    } finally {
      setMissionsLoading(false)
    }
  }, [sid])

  React.useEffect(() => {
    if (!open) return undefined
    setFeedback('')
    void loadMissions()
    if (focusSection && drawerRef.current) {
      const secEl = drawerRef.current.querySelector(`[data-collab-sec="${focusSection}"]`)
      if (secEl && typeof secEl.scrollIntoView === 'function') {
        secEl.scrollIntoView({ block: 'nearest' })
      }
    }
    return undefined
  }, [open, focusSection, loadMissions])

  if (!open) return null

  const ensureReadySid = async () => {
    if (sid) return sid
    const r = await ensureSimpleSession()
    if (!r || !r.ok || !r.sessionId) {
      throw new Error((r && r.error) || bi('暂时无法自动新建对话，请先点击左侧「新会话」', 'Could not create a chat automatically'))
    }
    return r.sessionId
  }

  const runAction = async (key, fn, okMsg = '') => {
    setBusyKey(key)
    setFeedback('')
    try {
      const out = await fn()
      if (out === false || out === null || (out && typeof out === 'object' && (out.ok === false || out.deferred === true))) {
        if (out && typeof out === 'object' && out.error) setFeedback(String(out.error))
        return out
      }
      if (okMsg) setFeedback(okMsg)
      return out
    } catch (err) {
      setFeedback((err && err.message) ? String(err.message) : bi('操作未完成，请稍后重试', 'Action failed — please retry'))
      return null
    } finally {
      setBusyKey('')
    }
  }

  const toggleRow = (id, title, desc, on, disabled, onToggle) => h('div', { className: 'c4-collab-row' },
    h('div', { className: 'c4-collab-row-copy' },
      h('strong', null, title),
      h('small', null, desc)),
    h('button', {
      type: 'button',
      role: 'switch',
      'aria-checked': on,
      'data-collab-toggle': id,
      className: 'c4-switch',
      disabled: disabled || busyKey === id,
      onClick: onToggle,
    }, h('span', { className: 'c4-switch-knob', 'aria-hidden': 'true' }), on ? bi('已开', 'On') : bi('已关', 'Off')))

  const allHarnesses = [
    ...st.enrolled.map(x => ({ ...x, joined: true })),
    ...st.available.filter(a => !st.enrolled.some(e => e.provider === a.provider)).map(x => ({ ...x, joined: false })),
  ]

  return h('div', {
    className: 'c4-collab-backdrop',
    onClick: e => { if (e.target === e.currentTarget && onClose) onClose() },
  },
  h('aside', {
    ref: drawerRef,
    className: 'c4-collab-drawer',
    role: 'dialog',
    'aria-modal': 'false',
    'aria-label': bi('能力与协同设置', 'Capabilities and collaboration'),
    'data-c4-collab-drawer': '1',
  },
  h('header', { className: 'c4-collab-head' },
    h('div', { className: 'c4-collab-head-title' },
      h(Icon, { name: 'network', size: 15 }),
      h('strong', null, bi('能力与协同', 'Capabilities'))),
    h('button', { type: 'button', className: 'c4-collab-close', 'aria-label': bi('关闭', 'Close'), onClick: onClose },
      h(Icon, { name: 'x', size: 15 }))),
  (feedback || !sid) && h('div', { className: 'c4-collab-feedback', role: 'status' },
    feedback || bi('当前为新任务准备态，点任意协同开关会自动建好对话并生效。', 'Ready for a new chat — toggling any option will create one automatically.')),
  h('div', { className: 'c4-collab-body' },
    h('section', { className: 'c4-collab-sec', 'data-collab-sec': 'mode', 'data-focused': focusSection === 'mode' ? '1' : '0' },
      h('div', { className: 'c4-collab-row' },
        h('div', { className: 'c4-collab-row-copy' },
          h('strong', null, bi('工作模式', 'Work mode')),
          h('small', null, bi('随时在「需确认」与「免确认托管」之间切换', 'Switch between confirmed collaboration and hands-free away mode')))),
      h(C4AutonomySwitch, { view, compact: false, onStopManaged })),
    h('section', { className: 'c4-collab-sec', 'data-collab-sec': 'advisor', 'data-focused': focusSection === 'advisor' ? '1' : '0' },
      toggleRow(
        'advisorReview',
        bi('顾问独立复核', 'Advisor review'),
        bi('关闭后由主路由与本机核验交付，更省额度', 'When off, routing and local checks still deliver'),
        st.advisorOn,
        false,
        () => void runAction(
          'advisorReview',
          async () => {
            await ensureReadySid()
            return updateSecConfig({
              tacticalModes: { advisorReviewEnabled: !st.advisorOn },
              ...(!st.advisorOn && st.advisorSessionOff ? { advisorDisabled: false } : {}),
              ...(!st.advisorOn && st.advisorGlobalOff ? { advisorEnabled: true } : {}),
            })
          },
          !st.advisorOn ? bi('已开启顾问复核', 'Advisor review enabled') : bi('已关闭顾问复核', 'Advisor review disabled'),
        ),
      ),
      h('button', {
        type: 'button',
        className: 'c4-collab-link-btn',
        onClick: () => {
          if (onClose) onClose()
          patch({ secModelMenuOpen: true, secModelMenuSlot: 'advisor', secModelMenuPos: null })
          void loadChiefModels(true)
        },
      }, h(Icon, { name: 'sliders', size: 13 }), bi('选择顾问模型与思考深度', 'Choose advisor model'))),
    h('section', { className: 'c4-collab-sec', 'data-collab-sec': 'harness', 'data-focused': focusSection === 'harness' ? '1' : '0' },
      toggleRow(
        'autoExternalHarness',
        bi('自主外部 Harness 协同', 'Auto external harnesses'),
        bi('按需把专项任务派给本机外部工具协作', 'Let Chief enlist detected external tools when helpful'),
        st.autoHarnessOn,
        false,
        () => void runAction(
          'autoExternalHarness',
          async () => {
            await ensureReadySid()
            return updateSecConfig({ tacticalModes: { autoExternalHarness: !st.autoHarnessOn } })
          },
          !st.autoHarnessOn ? bi('已允许自主外部协同', 'Auto external collaboration enabled') : bi('已关闭自主外部协同', 'Auto external collaboration disabled'),
        ),
      ),
      h('div', { className: 'c4-collab-subhead' },
        h('span', null, bi('本机工具列表', 'Detected tools')),
        h('button', {
          type: 'button',
          className: 'c4-collab-mini-btn',
          disabled: busyKey === 'refresh-bubble',
          onClick: () => void runAction('refresh-bubble', () => refreshBubbleDiscovery(), bi('已刷新工具列表', 'Refreshed')),
        }, h(Icon, { name: 'refresh', size: 12 }), bi('刷新', 'Refresh'))),
      allHarnesses.length > 0
        ? h('div', { className: 'c4-collab-list' },
            allHarnesses.map(item => h('div', { key: item.provider, className: 'c4-collab-item' },
              h('div', { className: 'c4-collab-item-main' },
                h('span', { className: 'c4-collab-item-name' }, item.label || item.provider),
                h('small', null, item.running ? bi('执行中', 'Running') : (item.joined ? bi('已加入协同', 'Joined') : bi('待命可用', 'Available')))),
              h('button', {
                type: 'button',
                className: 'c4-collab-mini-btn',
                'data-on': item.joined ? '1' : '0',
                disabled: busyKey === 'h-' + item.provider,
                onClick: () => void runAction('h-' + item.provider, async () => {
                  await ensureReadySid()
                  return toggleBubbleHarness(item.provider, !item.joined)
                }),
              }, item.joined ? bi('移出', 'Remove') : bi('加入', 'Join')))))
        : h('p', { className: 'c4-collab-empty' }, bi('暂未检测到可用的外部工具，点右上刷新再试。', 'No external tools detected yet.'))),
    h('section', { className: 'c4-collab-sec', 'data-collab-sec': 'sessions', 'data-focused': focusSection === 'sessions' ? '1' : '0' },
      toggleRow(
        'multiSessionCollab',
        bi('多开会话联合推进', 'Multi-session collaboration'),
        bi('互联多个会话窗口，并行推进并汇总进度', 'Link multiple chat sessions to collaborate on one goal'),
        st.multiSessionOn,
        false,
        () => void runAction(
          'multiSessionCollab',
          async () => {
            await ensureReadySid()
            return updateSecConfig({ tacticalModes: { multiSessionCollab: !st.multiSessionOn } })
          },
          !st.multiSessionOn ? bi('已开启多会话协同', 'Multi-session collaboration enabled') : bi('已关闭多会话协同', 'Multi-session collaboration disabled'),
        ),
      ),
      st.otherSessions.length > 0
        ? h('div', { className: 'c4-collab-list' },
            st.otherSessions.slice(0, 8).map(sess => h('div', { key: sess.id, className: 'c4-collab-item' },
              h('div', { className: 'c4-collab-item-main' },
                h('span', { className: 'c4-collab-item-name' }, sess.name || bi('其他会话', 'Session')),
                h('small', null, sess.status === 'running' ? bi('运行中', 'Running') : (sess.linked ? bi('已连接', 'Linked') : bi('未连接', 'Not linked')))),
              h('button', {
                type: 'button',
                className: 'c4-collab-mini-btn',
                'data-on': sess.linked ? '1' : '0',
                disabled: busyKey === 'p-' + sess.id,
                onClick: () => void runAction('p-' + sess.id, async () => {
                  await ensureReadySid()
                  return togglePeerSessionLink(sess.id, !sess.linked)
                }),
              }, sess.linked ? bi('断开', 'Unlink') : bi('连接', 'Link')))))
        : h('p', { className: 'c4-collab-empty' }, bi('在左侧再打开一个会话，即可在这里一键联合推进。', 'Open another chat in the sidebar to link and collaborate.'))),
    h('section', { className: 'c4-collab-sec', 'data-collab-sec': 'mission', 'data-focused': focusSection === 'mission' ? '1' : '0' },
      h('div', { className: 'c4-collab-row' },
        h('div', { className: 'c4-collab-row-copy' },
          h('strong', null, bi('任务线 · 换对话续跑', 'Mission · Continue across chats')),
          h('small', null, bi('将目标与进度沉淀为任务线，换新对话也能无缝接力', 'Carry progress into a fresh chat without losing context')))),
      st.missionBound
        ? h('div', { className: 'c4-mission-active' },
            h('div', { className: 'c4-mission-active-info' },
              h('strong', null, st.missionMeta.title || bi('当前任务线', 'Active mission')),
              h('small', null, bi(`第 ${st.missionMeta.generation || 1} 段 · 进度自动同步`, `Segment ${st.missionMeta.generation || 1} · auto-synced`))),
            h('button', {
              type: 'button',
              className: 'c4-collab-primary-btn',
              disabled: busyKey === 'swap',
              onClick: () => void runAction(
                'swap',
                async () => {
                  const res = await pitStopSwapMissionApi({
                    missionId: st.missionMeta.missionId,
                    sessionId: sid,
                    autoStart: true,
                  })
                  if (res?.ok && onClose) onClose()
                  return res
                },
                bi('已切换新对话续跑', 'Continued in a new chat'),
              ),
            }, h(Icon, { name: 'refresh', size: 13 }), bi('换新对话续跑', 'Continue in new chat')))
        : h('div', { className: 'c4-mission-create' },
            h('input', {
              type: 'text',
              className: 'c4-collab-input',
              value: missionTitle,
              placeholder: bi('输入任务线名称（可选）', 'Mission name (optional)'),
              onChange: e => setMissionTitle(e.target.value),
            }),
            h('button', {
              type: 'button',
              className: 'c4-collab-primary-btn',
              disabled: busyKey === 'create-mission',
              onClick: () => void runAction(
                'create-mission',
                async () => {
                  const effSid = await ensureReadySid()
                  const res = await createIndependentMissionApi(effSid, missionTitle.trim())
                  if (res && res.ok !== false) {
                    setMissionTitle('')
                    await loadMissions()
                  }
                  return res
                },
                bi('已开启任务线，支持随时换对话续跑', 'Mission created'),
              ),
            }, bi('开启任务线', 'Start mission'))),
      !missionsLoading && missions.filter(m => m.id !== st.missionMeta?.missionId).length > 0 && h('div', { className: 'c4-collab-list' },
        missions.filter(m => m.id !== st.missionMeta?.missionId).slice(0, 5).map(m => h('div', { key: m.id, className: 'c4-collab-item' },
          h('div', { className: 'c4-collab-item-main' },
            h('span', { className: 'c4-collab-item-name' }, m.title || bi('未命名任务线', 'Untitled mission')),
            h('small', null, bi(`第 ${m.generation || 1} 段`, `Segment ${m.generation || 1}`))),
          h('button', {
            type: 'button',
            className: 'c4-collab-mini-btn',
            disabled: busyKey === 'bind-' + m.id,
            onClick: () => void runAction(
              'bind-' + m.id,
              async () => {
                const effSid = await ensureReadySid()
                const res = await bindSessionToMissionApi(m.id, effSid, true)
                if (res && res.ok !== false) await loadMissions()
                return res
              },
              bi('已接入任务线', 'Joined mission'),
            ),
          }, bi('接入', 'Join')))))))))
}
