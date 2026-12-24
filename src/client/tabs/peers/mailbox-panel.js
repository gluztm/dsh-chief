/**
 * src/client/tabs/peers/mailbox-panel.js — Clean grouped card-stream collaboration mailbox.
 * Extracted from src/client/tabs/peers.js.
 */
import { h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch } from '../../store.js'
import { relativeTimeLabel } from '../../utils.js'
import { copyText } from '../../api.js'
import { Icon, AccCard } from '../../components/common.js'

export function renderPeersMailboxPanel({ view, meta, peers, mailbox, state }) {
  const { mailFilter, openDrawers, drawerList, hasDetachedMail, expandedMailIds, setExpandedMailIds, expandedMailDrawers = {}, setExpandedMailDrawers = null } = state
  const MAIL_DEFAULT_LIMIT = 6
  return     (() => {
      const visibleMailIds = drawerList
        .flatMap(d => d.items.slice(0, expandedMailDrawers[d.key] ? 15 : MAIL_DEFAULT_LIMIT))
        .map(m => m && m.id)
        .filter(Boolean)
      const allMailExpanded = visibleMailIds.length > 0 && visibleMailIds.every(id => Boolean(expandedMailIds[id]))
      return h(
        'div',
        { className: 'cui-home-zone', 'data-cui-home-zone': 'mail', 'data-dnb-section': 'peers-mail' },
        h(
          AccCard,
          {
            open: !view.peersMailCollapsed,
          onToggle: () => patch({ peersMailCollapsed: !view.peersMailCollapsed }),
          tone: 'indigo',
          icon: h(Icon, { name: 'mail', size: 12.5, style: { color: 'var(--dnb-text-2)' } }),
          title: bi('协同消息记录', 'Team Messages'),
          count: mailbox.length ? String(mailbox.length) : '',
          preview: drawerList.length ? bi(`${drawerList.length} 组对话`, `${drawerList.length} threads`) : bi('还没有消息记录', 'No messages yet'),
          actions: h(
            'div',
            { className: 'dnb-text-filter-bar dnb-qa-filter-quiet', style: { padding: 0, gap: 2 } },
            [
              { key: 'all', label: bi('全部', 'All'), tip: bi('查看全部协同消息', 'Show all messages') },
              { key: 'broadcast', label: bi('广播', 'Broadcast'), tip: bi('同时发给多个成员的消息', 'Messages broadcast to multiple members') },
              { key: 'cross', label: bi('跨窗', 'Cross'), tip: bi('来自联动窗口或外部工具的消息', 'Messages across windows or external tools') },
              { key: 'internal', label: bi('内部', 'Internal'), tip: bi('当前对话内主代理与子代理间消息', 'Internal messages in this chat') },
              ...(hasDetachedMail ? [{ key: 'detached', label: bi('已断开', 'Detached'), tip: bi('已移出编队的历史消息分组', 'History from detached members') }] : []),
            ].map(f =>
              h('button', {
                key: f.key,
                type: 'button',
                className: 'dnb-text-filter-btn',
                'data-active': mailFilter === f.key ? '1' : '0',
                'data-cui-tip': f.tip,
                onClick: () => patch({ mailChannelFilter: f.key }),
              }, f.label),
            ),
            visibleMailIds.length > 0
              ? h('span', { className: 'dnb-qa-filter-sep' }, '|')
              : null,
            visibleMailIds.length > 0
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dnb-text-filter-btn',
                    onClick: () => {
                      const next = { ...expandedMailIds }
                      for (const id of visibleMailIds) next[id] = !allMailExpanded
                      setExpandedMailIds(next)
                    },
                  },
                  allMailExpanded ? bi('全部收起', 'Collapse all') : bi('全部展开', 'Expand all'),
                )
              : null,
          ),
        },
        drawerList.length
          ? h(
              'div',
              { className: 'dnb-mail-threads' },
              drawerList.map(drawer => {
                const hasExplicit = Object.prototype.hasOwnProperty.call(openDrawers, drawer.key)
                const isOpen = hasExplicit ? Boolean(openDrawers[drawer.key]) : drawer.defaultOpen

                return h(
                  'div',
                  {
                    key: drawer.key,
                    className: 'dnb-mail-thread',
                    'data-open': isOpen ? '1' : '0',
                    'data-kind': drawer.kind,
                    'data-single': drawerList.length === 1 ? '1' : '0',
                  },
                  h(
                    'div',
                    {
                      className: 'dnb-mail-thread-head',
                      onClick: () => patch({
                        mailOpenDrawers: { ...openDrawers, [drawer.key]: !isOpen },
                      }),
                    },
                    h(
                      'div',
                      { className: 'dnb-mail-thread-meta' },
                      h(Icon, {
                        name: 'chevron',
                        size: 12,
                        style: {
                          color: 'var(--dnb-text-3)',
                          transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                          transition: 'transform 0.16s ease',
                          flexShrink: 0,
                        },
                      }),
                      drawer.channelTag
                        ? h('span', { className: 'dnb-mail-channel-pill', 'data-kind': drawer.kind }, drawer.channelTag)
                        : null,
                      h('span', { className: 'dnb-mail-thread-title' }, drawer.title),
                      h('span', { className: 'dnb-acc-count', style: { fontSize: 10 } }, `${drawer.items.length}`),
                    ),
                  ),
                  isOpen
                    ? h(
                        'div',
                        { className: 'dnb-mail-feed' },
                        drawer.items.slice(0, expandedMailDrawers[drawer.key] ? 15 : MAIL_DEFAULT_LIMIT).map(mail => {
                          const modeKey = mail.mode === 'steer' ? 'steer' : (mail.mode === 'silent' ? 'silent' : 'followup')
                          const modeLabel = modeKey === 'steer'
                            ? bi('插话', 'Steer')
                            : (modeKey === 'silent' ? bi('备忘', 'Silent') : bi('递话', 'Follow-up'))
                          const modeTip = modeKey === 'steer'
                            ? bi('插话：打断对方当前步骤立即注入提醒', 'Steer: interrupts current step immediately')
                            : (modeKey === 'silent'
                                ? bi('备忘：仅写入收件箱，不打断也不唤醒对方', 'Silent: logged without interrupting or waking')
                                : bi('递话：排在本轮说完后追加送达', 'Follow-up: delivered after current turn finishes'))
                          const rawFromName = String(mail.from || '').trim()
                          const lowFrom = rawFromName.toLowerCase()
                          const fromDisplay = (!rawFromName || lowFrom === 'agent' || lowFrom === 'lead')
                            ? bi('主对话', 'Main')
                            : rawFromName
                          const senderShort = fromDisplay.replace(/[（(]执行请求[）)]/g, '').trim() || fromDisplay
                          const toName = String(mail.to || 'lead')
                          const senderRole = drawer.kind === 'detached'
                            ? 'detached'
                            : (lowFrom.includes('助手') || lowFrom.includes('参谋') || lowFrom.includes('chief')
                                ? 'chief'
                                : (lowFrom.includes('claude') || lowFrom.includes('codex') || lowFrom.includes('harness') || lowFrom.includes('外协')
                                    ? 'harness'
                                    : (lowFrom.includes('lead') || lowFrom.includes('主对话') || lowFrom === 'agent'
                                        ? 'lead'
                                        : 'subagent')))
                          const cleanTo = String(toName || 'lead').replace(/^@+/, '')
                          const toDisplay = cleanTo.toLowerCase() === 'lead' ? bi('@主对话', '@Main') : `@${cleanTo}`
                          const rawBody = String(mail.text || '')
                          const trimmedBody = rawBody.trim()
                          const cleanSubject = String(mail.subject || '').trim()
                          const showSubject = Boolean(cleanSubject && !trimmedBody.startsWith(cleanSubject))
                          const firstBodyLine = trimmedBody.split(/\r?\n/).map(s => s.trim()).find(Boolean) || ''
                          const headline = cleanSubject || firstBodyLine || bi('协同消息', 'Message')
                          const afterHeadline = showSubject
                            ? trimmedBody
                            : trimmedBody.slice(firstBodyLine.length).trim()
                          const previewLine = afterHeadline.replace(/\s+/g, ' ').trim()
                          const isBodyExpanded = Boolean(expandedMailIds[mail.id])

                          return h(
                            'div',
                            {
                              key: mail.id,
                              className: 'dnb-mail-msg',
                              'data-role': senderRole,
                              'data-expanded': isBodyExpanded ? '1' : '0',
                            },
                            h(
                              'button',
                              {
                                type: 'button',
                                className: 'dnb-mail-row-btn',
                                'aria-expanded': isBodyExpanded ? 'true' : 'false',
                                onClick: () => setExpandedMailIds(prev => ({ ...prev, [mail.id]: !isBodyExpanded })),
                              },
                              h(
                                'div',
                                { className: 'dnb-mail-row-top' },
                                h(
                                  'div',
                                  { className: 'dnb-mail-row-left' },
                                  h('span', { className: 'dnb-mail-chevron' }, isBodyExpanded ? '▾' : '▸'),
                                  h('span', { className: 'dnb-mail-subject', title: headline }, headline),
                                ),
                                h(
                                  'div',
                                  { className: 'dnb-mail-row-right' },
                                  h('span', { className: 'dnb-mail-dot', 'data-role': senderRole }),
                                  h('span', {
                                    className: 'dnb-mail-route-quiet',
                                    title: `${fromDisplay} → ${toDisplay}`,
                                  }, `${senderShort} → ${toDisplay}`),
                                  h('span', { className: 'dnb-mail-mode', 'data-mode': modeKey, 'data-cui-tip': modeTip }, modeLabel),
                                  h('span', { className: 'dnb-mail-time' }, relativeTimeLabel(mail.at)),
                                ),
                              ),
                              !isBodyExpanded && previewLine
                                ? h('div', { className: 'dnb-mail-preview' }, previewLine)
                                : null,
                            ),
                            isBodyExpanded
                              ? h(
                                  'div',
                                  { className: 'dnb-mail-detail' },
                                  rawBody ? h('div', { className: 'dnb-mail-body' }, rawBody) : null,
                                  h(
                                    'div',
                                    { className: 'dnb-mail-detail-foot' },
                                    h('span', null, `${fromDisplay} → ${toDisplay}`),
                                    h(
                                      'div',
                                      { style: { display: 'inline-flex', alignItems: 'center', gap: 10 } },
                                      rawBody
                                        ? h('button', {
                                            type: 'button',
                                            className: 'dnb-mail-foot-btn',
                                            onClick: e => {
                                              e.stopPropagation()
                                              copyText(rawBody, bi('已复制消息内容', 'Message copied'))
                                            },
                                          }, bi('复制全文', 'Copy'))
                                        : null,
                                      h('button', {
                                        type: 'button',
                                        className: 'dnb-mail-foot-btn',
                                        onClick: () => setExpandedMailIds(prev => ({ ...prev, [mail.id]: false })),
                                      }, bi('收起', 'Collapse')),
                                    ),
                                  ),
                                )
                              : null,
                          )
                        }),
                        drawer.items.length > MAIL_DEFAULT_LIMIT && !expandedMailDrawers[drawer.key]
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-text-filter-btn',
                              'data-cui-mail-more': drawer.key,
                              style: { alignSelf: 'center', marginTop: 4, fontSize: 10.5 },
                              onClick: () => {
                                if (typeof setExpandedMailDrawers === 'function') {
                                  setExpandedMailDrawers(prev => ({ ...prev, [drawer.key]: true }))
                                }
                              },
                            }, bi(`展开其余 ${Math.min(drawer.items.length, 15) - MAIL_DEFAULT_LIMIT} 条${drawer.items.length > 15 ? `（共 ${drawer.items.length} 条）` : ''}`, `Show ${Math.min(drawer.items.length, 15) - MAIL_DEFAULT_LIMIT} more`))
                          : (drawer.items.length > 15
                              ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', textAlign: 'center', padding: '4px 0 2px' } },
                                  bi(`仅展示最近 15 条（该组共 ${drawer.items.length} 条）`, `Showing latest 15 of ${drawer.items.length} messages`))
                              : null),
                      )
                    : null,
                )
              }),
            )
          : h('div', { className: 'dnb-empty', style: { padding: '16px 12px' } }, bi('这个分类下还没有消息', 'No messages in this filter')),
        ),
      )
    })()
}
