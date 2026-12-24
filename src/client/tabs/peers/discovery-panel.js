/**
 * src/client/tabs/peers/discovery-panel.js — External tool one-click dispatch bar, live streams & standby pill dock.
 * Extracted from src/client/tabs/peers.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { shortSession, colorForRootSession } from '../../utils.js'
import { dispatchBubbleHarness, copyText } from '../../api.js'
import { Icon } from '../../components/common.js'
import { HarnessLogoIcon } from './topology.js'

export function renderPeersDiscoveryPanel({ data, drag, dispatch, chain, actions }) {
  const { selfRootId, bubble, bubbleLocked, pending, inspectOnly, squad, hasRightAllies, hasStandby, refreshingDock, actionBusy, readyStandbyHarnesses, harnessWing } = data
  const { dragOverZone, setDragOverZone, beginDragItem, endDragItem, handleZoneDragOver, handleStandbyDrop } = drag
  const { dispatchHarnessMeta, dispatchTarget, setDispatchTarget, dispatchText, setDispatchText, allowEdits, setAllowEdits, sending, setSending, dispatchError, setDispatchError, selectedStreamKey, setSelectedStreamKey } = dispatch
  const { chainExpanded, setChainExpanded, chainNextProvider, setChainNextProvider, chainInstruction, setChainInstruction } = chain
  const { selectHarness, handleRefreshDock, performJoin } = actions
  return h(
    React.Fragment,
    null,
        // Inline External Tool One-Click Dispatch Bar (+ Collapsible 2-Hop Chain Relay)
        dispatchTarget
          ? h(
              'form',
              {
                className: 'dnb-bubble-dispatch-bar',
                style: { flexWrap: 'wrap' },
                onSubmit: async (e) => {
                  e.preventDefault()
                  const txt = dispatchText.trim()
                  if (!txt || pending.current) return
                  if (inspectOnly && bubble.supportsCodexReadOnly !== true) {
                    setDispatchError(bi('后端尚未支持只读派单。请重启 DSH 后重试。', 'Restart DSH to load read-only dispatch support.'))
                    return
                  }
                  const p = dispatchTarget
                  const nextChain = (!inspectOnly && chainNextProvider && chainNextProvider !== p)
                    ? { provider: chainNextProvider, instruction: chainInstruction.trim() }
                    : null
                  pending.current = true
                  setSending(true)
                  setDispatchError('')
                  try {
                    const result = await dispatchBubbleHarness(p, txt, '', nextChain, inspectOnly)
                    if (!result?.ok) {
                      setDispatchError(result?.error || bi('未确认发送，请先查看运行记录。', 'Check runs before retrying.'))
                      return
                    }
                    setDispatchText('')
                    setDispatchTarget('')
                    setAllowEdits(false)
                    setChainNextProvider('')
                    setChainInstruction('')
                    setChainExpanded(false)
                  } finally {
                    pending.current = false
                    setSending(false)
                  }
                },
              },
              h(HarnessLogoIcon, { provider: dispatchTarget, size: 16 }),
              h('span', { className: 'dnb-dispatch-target-tag' }, '@' + ((dispatchHarnessMeta && dispatchHarnessMeta.label) || dispatchTarget)),
              h('input', {
                type: 'text',
                className: 'dnb-input',
                style: { flex: 1, minWidth: 160, height: 28, fontSize: 11.5 },
                value: dispatchText,
                disabled: sending,
                placeholder: bi('输入任务内容', 'Describe the task'),
                onChange: e => setDispatchText(e.target.value),
              }),
              h('button', {
                type: 'submit',
                className: 'dnb-pill dnb-pill-accent',
                style: { height: 28, padding: '0 10px', fontSize: 11 },
                disabled: sending || !dispatchText.trim(),
              }, sending ? bi('发送中…', 'Sending…') : bi('发送任务', 'Send task')),
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 28, padding: '0 8px', fontSize: 11 },
                disabled: sending,
                onClick: () => {
                  setAllowEdits(false)
                  setDispatchError('')
                  setDispatchText('')
                  setDispatchTarget('')
                  setChainNextProvider('')
                  setChainInstruction('')
                  setChainExpanded(false)
                },
              }, bi('取消', 'Cancel')),
              dispatchTarget === 'codex'
                ? h('label', { style: { width: '100%', fontSize: 12 } },
                    h('input', {
                      type: 'checkbox', checked: allowEdits, disabled: sending,
                      onChange: e => {
                        setAllowEdits(e.target.checked)
                        setChainNextProvider('')
                        setChainExpanded(false)
                      },
                    }),
                    bi('允许修改文件', 'Allow edits'),
                    inspectOnly ? bi('（默认只读，不转交）', ' (read-only, no relay)') : null)
                : h('span', { className: 'dnb-muted' }, bi('按外部工具权限执行，可能修改文件。', 'External tools may edit files.')),
              dispatchError ? h('div', { role: 'alert', style: { width: '100%', overflowWrap: 'anywhere' } }, dispatchError) : null,
              !inspectOnly && (() => {
                const chainCandidates = [...harnessWing, ...readyStandbyHarnesses]
                  .filter((it, idx, arr) => it && it.provider && it.provider !== dispatchTarget && arr.findIndex(x => x && x.provider === it.provider) === idx)
                if (!chainCandidates.length) return null
                if (!chainExpanded && !chainNextProvider) {
                  return h('div', { style: { width: '100%', display: 'flex', justifyContent: 'flex-start' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-text-filter-btn',
                      style: { fontSize: 10.5, padding: '2px 4px' },
                      'data-cui-tip': bi('可选：设置当前外部工具做完后自动把结果转交给下一个工具复核', 'Optional: auto-chain output to another tool when finished'),
                      disabled: sending,
                      onClick: () => setChainExpanded(true),
                    }, bi('+ 完成后自动转交给其他工具', '+ Chain to another tool after finish')))
                }
                return h(
                  'div',
                  { className: 'dnb-chain-row' },
                  h('span', { style: { fontWeight: 600, whiteSpace: 'nowrap' } }, bi('🔗 完工自动转交：', '🔗 Chain after finish:')),
                  h(
                    'select',
                    {
                      className: 'dnb-input',
                      style: { width: 'auto', height: 24, fontSize: 10.5, padding: '0 6px' },
                      disabled: sending,
                      value: chainNextProvider,
                      onChange: e => setChainNextProvider(e.target.value),
                    },
                    h('option', { value: '' }, bi('做完即止（不转交）', 'Single run (no chain)')),
                    chainCandidates.map(c =>
                      h('option', { key: c.provider, value: c.provider }, '@' + (c.label || c.provider))),
                  ),
                  chainNextProvider
                    ? h('input', {
                        type: 'text',
                        className: 'dnb-input',
                        style: { flex: 1, minWidth: 140, height: 24, fontSize: 10.5 },
                        disabled: sending,
                        value: chainInstruction,
                        placeholder: bi(`交接给 @${chainNextProvider} 后需要执行的任务（如：复核改动并补单测）…`, `Instruction for @${chainNextProvider}…`),
                        onChange: e => setChainInstruction(e.target.value),
                      })
                    : null,
                )
              })(),
            )
          : null,

        // Live & Recent External Tool Output Streams
        (() => {
          const liveArr = Array.isArray(bubble.liveStreams) ? bubble.liveStreams : []
          const recentArr = Array.isArray(bubble.recentRuns) ? bubble.recentRuns : []
          const streamEntries = [
            ...liveArr.map(r => ({ ...r, _live: true })),
            ...recentArr.filter(r => !liveArr.some(l => l.runId === r.runId)).map(r => ({ ...r, _live: false })),
          ]
          if (!streamEntries.length) return null
          const activeStream = streamEntries.find(r => r.runId === selectedStreamKey) || streamEntries[0]
          return h(
            'div',
            { className: 'dnb-stream-box' },
            h(
              'div',
              { className: 'dnb-stream-head' },
              h(
                'div',
                { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
                activeStream._live
                  ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: 'var(--cui-green)' } })
                  : h('span', {
                      'data-cui-tip': activeStream.status === 'error' ? bi('本次执行报错结束', 'Finished with error') : bi('本次执行已完成', 'Finished'),
                      style: { width: 7, height: 7, borderRadius: '50%', background: activeStream.status === 'error' ? 'var(--cui-red)' : 'var(--cui-green)' },
                    }),
                h('span', null, bi('📡 外部工具实时输出', '📡 External Tool Output')),
                activeStream.chainNextProvider
                  ? h('span', { style: { fontSize: 11, color: 'var(--nav-ink)', fontWeight: 500 } }, `→ @${activeStream.chainNextProvider}`)
                  : null,
              ),
              activeStream.tail
                ? h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    style: { height: 20, padding: '0 7px', fontSize: 10 },
                    'data-cui-tip': bi('复制当前日志输出内容', 'Copy output log'),
                    onClick: () => copyText(activeStream.tail, bi('📋 已复制输出日志', '📋 Copied stream output')),
                  }, bi('复制', 'Copy'))
                : null,
            ),
            streamEntries.length > 1
              ? h(
                  'div',
                  { className: 'dnb-stream-tabs' },
                  streamEntries.slice(0, 5).map(item =>
                    h('button', {
                      key: item.runId,
                      type: 'button',
                      className: 'dnb-stream-tab',
                      'data-active': item.runId === activeStream.runId ? '1' : '0',
                      'data-cui-tip': bi(`切换查看 @${item.provider} 的输出日志`, `Switch to @${item.provider} output`),
                      onClick: () => setSelectedStreamKey(item.runId),
                    }, `@${item.provider} · ${item._live ? bi('运行中', 'Live') : (item.status === 'error' ? bi('出错', 'Err') : bi('完成', 'Done'))}`)),
                )
              : null,
            h(
              'pre',
              { className: 'dnb-stream-pre' },
              activeStream.tail || (activeStream._live ? bi('等待外部进程返回首段输出…', 'Waiting for external process output…') : bi('（该次运行无文本输出）', '(No text output recorded)')),
            ),
          )
        })(),

        // Compact Standby Pill Dock (Strictly ONLY locally installed Harnesses & open DSH windows)
        h(
          'div',
          {
            className: 'dnb-liquid-dock',
            'data-dragover': dragOverZone === 'outside' ? '1' : '0',
            onDragOver: e => handleZoneDragOver(e, 'inside', 'outside'),
            onDragLeave: () => { if (dragOverZone === 'outside') setDragOverZone('') },
            onDrop: handleStandbyDrop,
          },
          h(
            'div',
            { className: 'dnb-dock-head' },
            h(
              'span',
              { className: 'dnb-dock-title' },
              h('span', { className: 'dnb-dock-dot' }),
              bi('已发现的工具和窗口', 'Detected tools and chats'),
              (readyStandbyHarnesses.length + squad.standbySessions.length) > 0
                ? h('span', { className: 'dnb-acc-count', style: { fontSize: 10 } }, String(readyStandbyHarnesses.length + squad.standbySessions.length))
                : null,
            ),
            h(
              'div',
              { className: 'dnb-dock-head-right' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dnb-dock-refresh-btn',
                  disabled: refreshingDock,
                  'data-cui-tip': bi(
                    '重新扫描本机外部 AI 工具与未切出的历史会话',
                    'Rescan local external AI tools & dormant sessions',
                  ),
                  onClick: handleRefreshDock,
                },
                h(Icon, { name: 'refresh', size: 11, className: refreshingDock ? 'dnb-spin' : '' }),
                h('span', null, bi(refreshingDock ? '扫描中…' : '刷新', refreshingDock ? 'Scanning…' : 'Refresh')),
              ),
            ),
          ),
          hasStandby
            ? h(
                'div',
                { className: 'dnb-dock-flow' },
                readyStandbyHarnesses.map((hItem) => {
                  const roleText = hItem.roleHint || hItem.role || bi('本机外部执行引擎', 'Local external tool')
                  const isSelTarget = dispatchTarget === hItem.provider
                  const joining = actionBusy === 'join:' + hItem.provider
                  return h(
                    'div',
                    {
                      key: 'harness:' + hItem.provider,
                      className: 'dnb-dock-pill',
                      role: 'button',
                      tabIndex: 0,
                      'aria-disabled': joining ? 'true' : undefined,
                      'data-kind': 'standby-harness',
                      'data-uid': 'standby-harness:' + hItem.provider,
                      'data-provider': hItem.provider,
                      draggable: !joining,
                      'data-cui-tip': `${hItem.label || hItem.provider}（${hItem.configLabel || bi('已安装', 'Ready')}）\n${roleText}${hItem.binaryPath ? '\n' + hItem.binaryPath : ''}`,
                      onDragStart: e => beginDragItem(e, { fromZone: 'outside', kind: 'standby-harness', id: hItem.provider, item: hItem }),
                      onDragEnd: endDragItem,
                      onClick: () => { if (!joining) performJoin({ kind: 'standby-harness', id: hItem.provider, item: hItem }) },
                      onKeyDown: (e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (!joining) performJoin({ kind: 'standby-harness', id: hItem.provider, item: hItem })
                        }
                      },
                    },
                    h(HarnessLogoIcon, { provider: hItem.provider, size: 14 }),
                    h('span', { className: 'dnb-dock-pill-name' }, hItem.label || hItem.provider,
                      hItem.configured ? bi(' · 待验证', ' · Unverified') : bi(' · 检查配置', ' · Check setup')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-dock-bolt-btn',
                      'data-active': isSelTarget ? '1' : '0',
                      'aria-label': bi('给 ', 'Send task to ') + (hItem.label || hItem.provider) + bi(' 派单', ''),
                      'data-cui-tip': bi('填写任务并选择权限', 'Prepare task and permissions'),
                      onClick: (e) => {
                        e.stopPropagation()
                        selectHarness(hItem.provider)
                      },
                    }, '⚡'),
                    h('span', {
                      className: 'dnb-dock-plus',
                      'data-cui-tip': bubbleLocked ? bi('协作中暂禁加入', 'Locked while active') : bi('点击或拖拽加入协同编队', 'Click or drag to join squad'),
                    }, bubbleLocked ? '🔒' : '+'),
                  )
                }),
                squad.standbySessions.map((sess) => {
                  const col = colorForRootSession(sess.id, selfRootId)
                  const sessTitle = sess.name || shortSession(sess.id)
                  const desc = sess.objective || sess.progressSummary || (sess.dormant
                    ? bi('休眠历史会话，入队或发消息时将自动唤醒（无需逐个切换激活）', 'Dormant session; wakes automatically when linked or messaged')
                    : bi('已打开的独立会话窗口，可拖拽或点击入队', 'Standalone window ready to join'))
                  return h(
                    'div',
                    {
                      key: 'sess:' + sess.id,
                      className: 'dnb-dock-pill',
                      role: 'button',
                      tabIndex: 0,
                      'data-kind': 'standby-session',
                      'data-uid': 'standby-sess:' + sess.id,
                      draggable: true,
                      'data-cui-tip': `${sessTitle}${sess.dormant ? bi('（休眠 · 连线即唤醒）', ' (Dormant · auto-wakes)') : ''}\n${desc}`,
                      onDragStart: e => beginDragItem(e, { fromZone: 'outside', kind: 'standby-session', id: sess.id, item: sess }),
                      onDragEnd: endDragItem,
                      onClick: () => performJoin({ kind: 'standby-session', id: sess.id, item: sess }),
                      onKeyDown: (e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          performJoin({ kind: 'standby-session', id: sess.id, item: sess })
                        }
                      },
                    },
                    h('span', { className: 'dnb-squad-dot', style: { background: col.dot, width: 7, height: 7 } }),
                    h('span', { className: 'dnb-dock-pill-name' }, sessTitle),
                    h('span', {
                      className: 'dnb-dock-plus',
                      'data-cui-tip': bubbleLocked ? bi('协作中暂禁加入', 'Locked while active') : bi('点击或拖拽加入协同编队', 'Click or drag to join squad'),
                    }, bubbleLocked ? '🔒' : '+'),
                  )
                }),
              )
            : h(
                'div',
                { className: 'dnb-dock-empty' },
                hasRightAllies
                  ? bi('已检测到的本机外部工具与独立窗口均已入队。', 'All detected local tools and standalone windows are enrolled.')
                  : bi('暂未检测到其他可加入的本机外部工具或独立窗口。', 'No standby local tools or standalone windows detected.'),
              ),
        ),
  )
}
