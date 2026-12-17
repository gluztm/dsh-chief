import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { call } from '../api/transport.js'
import { store, patch } from '../store.js'

export function CuiReceiptSummary({ view, expert }) {
  const [open, setOpen] = React.useState('')
  const [draft, setDraft] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState('')
  const meta = view.chiefMeta
  const { latest, question, results, delivery, workflowGate, workflowReviews, attentionBill } = meta.receipts
  const sid = view.sessionId
  const id = question?.id || latest?.id
  const editing = open && open === id
  const labels = {
    failed: bi('检查失败', 'Check failed'), unknown: bi('尚未验证', 'Unverified'),
    stale: bi('需重新验证', 'Recheck needed'), passed: bi('已观察的检查通过', 'Observed checks passed'),
  }
  const send = async () => {
    if (busy || !draft.trim() || !editing || sid !== store.sessionId) return
    setBusy(true)
    try {
      const out = await call('missions', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: sid, op: question ? 'answer' : 'revision', id, text: draft }) })
      if (!out?.ok) throw new Error(out?.error)
      setOpen('')
      setDraft('')
      setNotice(out.sent === out.expected ? bi('已送达', 'Delivered') : bi('部分未送达，请核对后再继续', 'Check outstanding deliveries'))
      const snapshot = await call('snapshot?session=' + encodeURIComponent(sid))
      if (store.sessionId === sid && snapshot.chiefMeta) {
        patch({ chiefMeta: { ...store.chiefMeta, receipts: snapshot.chiefMeta.receipts } })
      }
    } catch {
      setNotice(bi('请刷新核对投递状态，未自动重发', 'Refresh to check delivery. No automatic retry.'))
    } finally { setBusy(false) }
  }
  const incomplete = delivery && delivery.sent < delivery.expected
  if (meta.receipts.unavailable) return h('span', { role: 'status' }, bi('回执暂不可读', 'Receipts unavailable'))
  const { unconfirmed, peerStatus, total } = meta.receipts
  const testMutations = Array.isArray(latest?.recentTestMutations) && latest.recentTestMutations.length
    ? latest.recentTestMutations
    : (Array.isArray(latest?.testMutations) ? latest.testMutations : [])
  const hasTestMutation = Boolean(latest?.testMutated || testMutations.length > 0)
  const hasWeakenedThreshold = testMutations.some(m => m && m.thresholdWeakened)
  if (!question && !latest && !results?.length && !incomplete && !unconfirmed && !(Array.isArray(workflowReviews) && workflowReviews.length > 0)) return null
  const needsAttention = Boolean(
    question
    || incomplete
    || unconfirmed > 0
    || hasTestMutation
    || latest?.status === 'failed'
    || latest?.status === 'stale'
    || peerStatus === 'failed'
    || peerStatus === 'stale'
    || workflowGate?.status === 'blocked'
    || workflowGate?.status === 'changes_requested'
    || attentionBill?.verdict === 'needs_attention',
  )
  if (!needsAttention && !editing && !notice && !expert) return null
  const isQuietExpert = Boolean(expert && !needsAttention && !editing && !notice)
  const counts = peerStatus ? bi('协作回执 ', 'Peer receipts ') + total + ' · ' + labels[peerStatus] : ''
  const summaryText = question
    ? bi('待决定 ', 'Decision ') + question.text + ' · ' + question.count + bi(' 项等待', ' waiting')
    : [counts, latest && (counts ? bi('本窗口 ', 'Here ') : '') + labels[latest.status]].filter(Boolean).join(' · ')
  return h('div', isQuietExpert
    ? {
        className: 'cui-receipt-quiet',
        'data-cui-receipt-quiet': '1',
        style: {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          padding: '3px 12px',
          fontSize: 11,
          color: 'var(--cui-muted)',
          borderBottom: '1px solid color-mix(in srgb, var(--cui-border) 55%, transparent)',
          overflowWrap: 'anywhere',
        },
      }
    : { className: 'cui-banner', style: { flexWrap: 'wrap', gap: 6, overflowWrap: 'anywhere' } },
    h('span', { style: isQuietExpert ? { opacity: 0.88 } : { flex: '1 1 140px' } }, summaryText || bi('已就绪', 'Ready')),
    hasTestMutation && h('span', {
      role: 'status',
      style: { color: '#ff6b6b', fontWeight: 600 },
    }, hasWeakenedThreshold
      ? bi(`⚠️ 验收脚本被修改 ${testMutations.length} 次（含断言/阈值下调）`, `⚠️ Test script mutated ${testMutations.length}x (threshold weakened)`)
      : bi(`⚠️ 验收脚本被修改 ${testMutations.length} 次`, `⚠️ Test script mutated ${testMutations.length}x`)),
    unconfirmed > 0 && h('span', { role: 'status' }, bi('派单待核对 ', 'Unconfirmed dispatches ') + unconfirmed),
    incomplete && h('span', { role: 'status' }, bi('已确认送达 ', 'Delivered ') + delivery.sent + '/' + delivery.expected),
    id && !editing && h('button', {
      type: 'button',
      className: isQuietExpert ? 'cui-simple-fold-btn' : 'cui-btn',
      style: isQuietExpert ? { fontSize: 11, opacity: 0.85, marginLeft: 'auto' } : undefined,
      disabled: busy || meta.stopped,
      onClick: () => { setOpen(id); setNotice(''); setDraft('') },
    }, question ? bi('答复', 'Answer') : bi('提出修改', 'Request changes')),
    editing && h('div', { style: { width: '100%' } },
      h('textarea', { value: draft, maxLength: 1600, style: { width: '100%', color: 'inherit', background: 'transparent' },
        placeholder: question ? bi('只回复工程取舍，不授予权限', 'Decision only, no permissions') : bi('写下希望修改的地方', 'Describe the change'),
        onChange: e => setDraft(e.target.value) }),
      h('button', { type: 'button', className: 'cui-btn', disabled: busy || meta.stopped || !draft.trim(), onClick: send }, bi('发送', 'Send')),
      h('button', { type: 'button', className: 'cui-btn', disabled: busy, onClick: () => setOpen('') }, bi('稍后', 'Later'))),
    notice && h('span', { role: 'status' }, notice),
    expert && h('details', { style: isQuietExpert ? { fontSize: 11 } : { width: '100%' } },
      h('summary', { style: isQuietExpert ? { cursor: 'pointer', opacity: 0.82 } : undefined }, bi('查看证据', 'Evidence')),
      latest && h('div', null, bi('触达文件 ', 'Touched ') + latest.touched.join(', ') + (latest.truncated ? '…' : '')),
      ...Object.entries(latest?.checks || {}).map(([name, c]) => h('div', { key: name }, name + ' · ' + labels[c.status])),
      ...testMutations.map((m, idx) => h('div', { key: `tm-${idx}`, style: { color: '#ff8787' } },
        `${bi('⚠️ 改卷记录 ', '⚠️ Test edit ')}${m.file}${m.thresholdWeakened ? bi('（阈值/断言变动）', ' (weakened)') : ''}`
        + (m.oldSnippet || m.newSnippet ? ` · ${m.oldSnippet || ''} → ${m.newSnippet || ''}` : ''))),
      ...(Array.isArray(workflowReviews) && workflowReviews.length > 0
        ? [
            h('div', { key: 'wf-gate', 'data-cui-workflow-gate': workflowGate?.status || 'pending' },
              `${bi('📋 团队评审门禁', '📋 Workflow Gate')} · ${workflowGate?.summary || `${workflowReviews.length}`}`),
          ]
        : []),
      ...(attentionBill
        ? [
            h('div', { key: 'att-bill', 'data-cui-attention-bill': attentionBill.verdict || 'clean', style: { color: attentionBill.verdict === 'needs_attention' ? '#ff8787' : 'var(--cui-muted)' } },
              `${bi('🧾 注意力账单', '🧾 Attention Bill')} · ${attentionBill.verdict} · Q=${attentionBill.questionsAsked}/M=${attentionBill.questionsMerged}(S=${attentionBill.semanticMerged})/Re=${attentionBill.reasks}/Dup=${attentionBill.duplicateDispatches}`),
          ]
        : []),
      ...(results || []).map(r => h('div', { key: r.task + r.at }, r.task + ' · ' + labels[r.status]))))
}
