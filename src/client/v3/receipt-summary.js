import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { call } from '../api/transport.js'
import { triggerAdvisorConsultApi } from '../api/chief.js'
import { store, patch } from '../store.js'

const rcptBaseName = (fp) => {
  const s = String(fp || '').trim()
  if (!s) return ''
  const parts = s.split(/[\\/]/)
  return parts[parts.length - 1] || s
}

export function CuiReceiptSummary({ view, expert }) {
  const [open, setOpen] = React.useState('')
  const [mutOpen, setMutOpen] = React.useState(true)
  const [openSnippetIdx, setOpenSnippetIdx] = React.useState({})
  const [advisorChecking, setAdvisorChecking] = React.useState(false)
  const [draft, setDraft] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState('')
  const draftInputRef = React.useRef(null)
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
      if (store.sessionId === sid && snapshot && snapshot.chiefMeta) {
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
  const hasAfterGateMutation = testMutations.some(m => m && m.afterGate)
  const mutRiskLevel = hasWeakenedThreshold ? 'high' : (hasAfterGateMutation ? 'warn' : 'info')
  const mutSummaryBadge = hasWeakenedThreshold
    ? bi(`⚠️ 验收条件可能被放宽 ${testMutations.length} 处`, `⚠️ Pass condition may be relaxed (${testMutations.length})`)
    : (hasAfterGateMutation
        ? bi(`⚠️ 检查后改动了测试脚本 ${testMutations.length} 处`, `⚠️ Test script changed after check (${testMutations.length})`)
        : bi(`ℹ️ 新增/调整了测试脚本 ${testMutations.length} 处`, `ℹ️ Test script added/edited (${testMutations.length})`))
  const mutGuideExplain = hasWeakenedThreshold
    ? bi(
        '测试的通过标准变了。即使测试通过，原来的问题也可能还在。可以先让顾问核查，再决定是否还原。',
        'Why this alert: AI changed test pass criteria, which may weaken verification. Ask Advisor to review or request a revert.',
      )
    : (hasAfterGateMutation
        ? bi(
            '【发生了什么 · 为什么提醒】AI 在跑完一轮检查后又改了测试文件，需要确认这是补充测试，而不是为了跳过报错。可以请顾问复核原因，或让 AI 解释并重跑验证。',
            'Why this alert: AI edited test files after a check ran. Confirm it is legitimate coverage rather than bypassing a failure.',
          )
        : bi(
            '【发生了什么 · 为什么提醒】AI 新建或调整了验收测试脚本（任务里补充新测试很常见），目前还没有最新一轮重跑通过的完整证明。你可以让顾问顺手看一眼，或让 AI 跑完并解释改动目的。',
            'Why this alert: AI added or adjusted a test script (common when adding tests), without a fresh pass proof yet. Ask Advisor to glance over or ask AI to explain & rerun.',
          ))
  const uniqueMutNames = Array.from(new Set(testMutations.map(m => rcptBaseName(m && m.file)).filter(Boolean))).slice(0, 3)
  const prefillChangeRequest = (txt) => {
    setOpen(id)
    setNotice('')
    setDraft(txt)
    setTimeout(() => { try { draftInputRef.current?.focus() } catch {} }, 0)
  }
  const askAdvisorAboutMutations = async () => {
    if (advisorChecking || busy || meta.stopped) return
    setAdvisorChecking(true)
    setNotice('')
    try {
      const mutFilesList = Array.from(new Set(testMutations.map(m => m && m.file).filter(Boolean))).slice(0, 5)
      const qPrompt = bi(
        `请帮非程序员用户独立核查本轮被新建或修改的验收脚本（${mutFilesList.join('、') || '测试脚本'}）：1) 是正常补测试还是存在放宽断言/跳过报错风险；2) 用通俗大白话告诉用户是否需要还原或补充哪项真实验证。`,
        `Please independently inspect modified test scripts (${mutFilesList.join(', ') || 'tests'}): verify if assertions were relaxed vs legitimate test additions, and advise in plain language whether to revert or re-run checks.`,
      )
      const res = await triggerAdvisorConsultApi({ stage: 'before_done', sessionId: sid, question: qPrompt })
      if (res && res.ok !== false) {
        setNotice(bi('已请顾问独立核查，意见见下方顾问复核卡片', 'Advisor review requested — see Advisor card below'))
      }
    } finally {
      setAdvisorChecking(false)
    }
  }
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
    ? (question.related ? bi('相似问题，需单独决定 · ', 'Similar question, separate decision · ') : bi('待决定 ', 'Decision ')) + question.text + ' · ' + question.count + bi(' 项等待', ' waiting')
    : [counts, latest && (counts ? bi('本窗口 ', 'Here ') : '') + labels[latest.status]].filter(Boolean).join(' · ')
  const headline = question ? bi('等你答复', 'Reply needed')
    : hasWeakenedThreshold ? (latest?.status === 'failed'
      ? bi('检查失败 · 验收条件可能被放宽', 'Check failed · criteria may be weaker')
      : bi('验收条件可能被放宽', 'Pass criteria may be weaker'))
      : hasTestMutation ? bi('测试有改动', 'Tests changed')
        : workflowGate?.status === 'blocked' || workflowGate?.status === 'changes_requested' ? bi('复核未通过', 'Review needs work')
          : incomplete || unconfirmed ? bi('有任务待核对', 'Check delivery')
            : summaryText || bi('查看检查结果', 'Review results')
  return h('details', { className: 'cui-notice', 'data-priority': needsAttention ? 'decision' : 'normal', key: id || sid },
    h('summary', { title: summaryText }, headline),
    h('div', isQuietExpert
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
    hasTestMutation && h('button', {
      type: 'button',
      className: 'cui-rcpt-mut-btn',
      'data-cui-test-mutation-toggle': '1',
      'data-risk': mutRiskLevel,
      'data-weakened': hasWeakenedThreshold ? '1' : '0',
      'aria-expanded': mutOpen ? 'true' : 'false',
      title: bi('点此看清改动原因、你可做的操作及 AI 怎么帮你核查', 'Click to see why this happened, what you can do, and how Advisor helps'),
      onClick: () => setMutOpen(v => !v),
    },
      h('span', null, mutSummaryBadge),
      h('span', { className: 'cui-rcpt-mut-caret' }, mutOpen ? '▴' : '▾')),
    unconfirmed > 0 && h('span', { role: 'status' }, bi('派单待核对 ', 'Unconfirmed dispatches ') + unconfirmed),
    incomplete && h('span', { role: 'status' }, bi('已确认送达 ', 'Delivered ') + delivery.sent + '/' + delivery.expected),
    id && !editing && h('button', {
      type: 'button',
      className: isQuietExpert ? 'cui-simple-fold-btn' : 'cui-btn',
      'data-tone': hasTestMutation ? 'accent' : undefined,
      style: isQuietExpert ? { fontSize: 11, opacity: 0.85, marginLeft: 'auto' } : undefined,
      disabled: busy || meta.stopped,
      onClick: () => {
        setOpen(id)
        setNotice('')
        setDraft('')
        if (hasTestMutation) setMutOpen(true)
        setTimeout(() => { try { draftInputRef.current?.focus() } catch {} }, 0)
      },
    }, question ? bi('答复', 'Answer') : bi('提出修改', 'Request changes')),
    hasTestMutation && mutOpen && h('div', {
      className: 'cui-rcpt-mut-list',
      'data-cui-test-mutation-list': '1',
    },
      h('div', {
        className: 'cui-rcpt-guide',
        'data-cui-rcpt-guide': '1',
        'data-risk': mutRiskLevel,
      },
        h('div', { className: 'cui-rcpt-guide-desc' }, mutGuideExplain),
        h('div', { className: 'cui-btn-group' },
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            'data-cui-mut-ask-advisor': '1',
            disabled: advisorChecking || busy || meta.stopped,
            onClick: () => void askAdvisorAboutMutations(),
          }, advisorChecking ? bi('顾问核查中…', 'Reviewing…') : bi('🩺 让顾问帮我核查', '🩺 Ask Advisor to Check')),
          (!question && id) && h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'accent',
            disabled: busy || meta.stopped,
            onClick: () => prefillChangeRequest(bi(
              `请用通俗语言说明新增或修改测试脚本（${uniqueMutNames.join('、') || '相关文件'}）的目的，确认没有调低通过标准，并重新跑一次完整验证。`,
              `Explain in plain words why test script(s) (${uniqueMutNames.join(', ') || 'tests'}) were edited, confirm pass criteria were not relaxed, and re-run verification.`,
            )),
          }, bi('⚡ 让 AI 解释并补跑', '⚡ Explain & Rerun')),
          (!question && id) && h('button', {
            type: 'button',
            className: 'cui-btn',
            disabled: busy || meta.stopped,
            onClick: () => prefillChangeRequest(bi(
              `请还原测试脚本（${uniqueMutNames.join('、') || '相关文件'}）的改动，保持原有验收条件不变，修复业务代码后再重跑验证。`,
              `Revert edits to test script(s) (${uniqueMutNames.join(', ') || 'tests'}), keep original criteria intact, fix implementation and re-run.`,
            )),
          }, bi('↩ 要求还原', '↩ Request Revert')),
        ),
      ),
      testMutations.slice(-8).reverse().map((m, idx) => {
        const isAddedScript = !m.oldSnippet && Boolean(m.newSnippet)
        const roleTag = m.thresholdWeakened
          ? bi('疑似放宽过关条件', 'Weakened threshold')
          : (m.afterGate
              ? bi('检查后修改', 'Edited after check')
              : (isAddedScript ? bi('新建测试脚本', 'New test script') : bi('修改测试脚本', 'Test edited')))
        const hasSnippet = Boolean(m.oldSnippet || m.newSnippet)
        const snippetOpen = Boolean(openSnippetIdx[idx])
        return h('div', {
          key: `mut-${m.file || idx}-${idx}`,
          className: 'cui-rcpt-mut-item',
        },
          h('div', { className: 'cui-rcpt-mut-head' },
            h('span', { className: 'cui-rcpt-mut-file', title: m.file || '' }, rcptBaseName(m.file) || bi('未知脚本', 'Unknown file')),
            h('span', {
              className: 'cui-rcpt-mut-tag',
              'data-risk': m.thresholdWeakened ? 'high' : (m.afterGate ? 'warn' : 'info'),
            }, roleTag),
            h('div', { className: 'cui-rcpt-mut-ops' },
              hasSnippet && h('button', {
                type: 'button',
                className: 'cui-mini-chip-btn',
                onClick: () => setOpenSnippetIdx(prev => ({ ...prev, [idx]: !prev[idx] })),
              }, snippetOpen ? bi('收起代码 ▴', 'Hide code ▴') : bi('查看代码 ▾', 'Code ▾')),
              (!question && id) && h('button', {
                type: 'button',
                className: 'cui-mini-chip-btn',
                disabled: busy || meta.stopped,
                onClick: () => {
                  const fname = m.file || bi('该验收脚本', 'this test script')
                  prefillChangeRequest(bi(
                    `请还原测试脚本 ${fname} 的修改，保持原有验收条件不变，修复业务代码后重新运行验证。`,
                    `Revert edits to ${fname}, keep original assertions intact, fix code and re-run verification.`,
                  ))
                },
              }, bi('要求还原', 'Revert')),
            ),
          ),
          hasSnippet && snippetOpen && h('div', { className: 'cui-rcpt-mut-diff' },
            m.oldSnippet ? h('div', { className: 'cui-rcpt-mut-old' }, `- ${m.oldSnippet}`) : null,
            m.newSnippet ? h('div', { className: 'cui-rcpt-mut-new' }, `+ ${m.newSnippet}`) : null),
        )
      }),
      testMutations.length > 8
        ? h('div', { className: 'cui-rcpt-mut-more' }, bi(`仅展示最近 8 条（共 ${testMutations.length} 条）`, `Showing latest 8 of ${testMutations.length}`))
        : null,
    ),
    editing && (() => {
      const fileHint = uniqueMutNames.length ? `（${uniqueMutNames.join('、')}）` : ''
      const quickTemplates = question
        ? []
        : (hasTestMutation
            ? [
                {
                  label: bi('还原脚本并重跑', 'Revert tests & rerun'),
                  text: bi(`请还原测试脚本${fileHint}的改动，保持原验收条件不变，修复实现后重跑完整验证。`, `Revert test edits${fileHint}, keep criteria intact, fix code and re-run full checks.`),
                },
                {
                  label: bi('解释改动并重跑验证', 'Explain & rerun checks'),
                  text: bi(`请说明修改测试脚本${fileHint}的原因，确认没有放宽通过条件，并附上重跑验证输出。`, `Explain changes to${fileHint}, confirm pass criteria were not relaxed, and attach fresh check output.`),
                },
              ]
            : [
                ...(latest?.status === 'failed'
                  ? [{
                      label: bi('修复失败项并重验', 'Fix failures & recheck'),
                      text: bi('请先定位并修复当前失败的检查项，再重新运行验证并附上真实结果。', 'Fix the failing checks and re-run verification with full output.'),
                    }]
                  : []),
                {
                  label: bi('补跑完整验证', 'Run full verification'),
                  text: bi('请补充运行对应的构建、单测与回归检查，确认全部通过后再收口。', 'Please run the required build, unit tests, and regression gates before finishing.'),
                },
              ])
      return h('div', {
        className: 'cui-rcpt-editor',
        'data-cui-rcpt-editor': '1',
      },
        quickTemplates.length > 0 && h('div', { className: 'cui-rcpt-quick-row' },
          h('span', { className: 'cui-rcpt-quick-label' }, bi('快捷说明：', 'Quick:')),
          quickTemplates.map(tpl => h('button', {
            key: tpl.label,
            type: 'button',
            className: 'cui-mini-chip-btn',
            disabled: busy || meta.stopped,
            onClick: () => prefillChangeRequest(tpl.text),
          }, tpl.label)),
        ),
        h('textarea', {
          ref: draftInputRef,
          className: 'cui-well-textarea cui-rcpt-textarea',
          rows: 3,
          value: draft,
          maxLength: 1600,
          placeholder: question
            ? bi('只回复工程取舍，不授予权限', 'Decision only, no permissions')
            : bi('用大白话告诉 AI 你希望修改什么，或点上方快捷说明自动填入…', 'Describe in plain words what to change, or pick a quick template above…'),
          onChange: e => setDraft(e.target.value),
          onKeyDown: e => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen('')
              return
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault()
              void send()
            }
          },
        }),
        h('div', { className: 'cui-rcpt-editor-foot' },
          h('span', { className: 'cui-rcpt-editor-hint' }, bi('Ctrl+Enter 发送 · Esc 收起', 'Ctrl+Enter send · Esc close')),
          h('div', { className: 'cui-rcpt-editor-btns' },
            h('button', { type: 'button', className: 'cui-btn', disabled: busy, onClick: () => setOpen('') }, bi('稍后', 'Later')),
            h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-tone': 'primary',
              disabled: busy || meta.stopped || !draft.trim(),
              onClick: send,
            }, busy ? bi('发送中…', 'Sending…') : bi('发送给主对话', 'Send')),
          ),
        ),
      )
    })(),
    notice && h('span', { role: 'status' }, notice),
    expert && h('details', { style: isQuietExpert ? { fontSize: 11 } : { width: '100%' } },
      h('summary', { style: isQuietExpert ? { cursor: 'pointer', opacity: 0.82 } : undefined }, bi('查看证据', 'Evidence')),
      Array.isArray(latest?.touched) && latest.touched.length > 0 && h('div', null, bi('相关文件 ', 'Touched ') + latest.touched.join(', ') + (latest.truncated ? '…' : '')),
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
      ...(meta.waitingCenter && meta.waitingCenter.counts && (meta.waitingCenter.counts.waiting + meta.waitingCenter.counts.blocked + meta.waitingCenter.counts.unknown) > 0
        ? [
            h('div', { key: 'wc-sum', 'data-cui-waiting-summary': String(meta.waitingCenter.counts.waiting + meta.waitingCenter.counts.blocked + meta.waitingCenter.counts.unknown), style: { color: meta.waitingCenter.counts.unknown > 0 ? 'var(--cui-amber)' : 'var(--cui-muted)' } },
              `${bi('⏳ 等待中心', '⏳ Waiting Center')} · ${meta.waitingCenter.counts.waiting + meta.waitingCenter.counts.blocked} ${bi('待办', 'open')}${meta.waitingCenter.counts.unknown > 0 ? ` / ${meta.waitingCenter.counts.unknown} ${bi('未知', 'unk')}` : ''}`),
          ]
        : []),
      ...(results || []).map(r => h('div', { key: r.task + r.at }, r.task + ' · ' + labels[r.status])))))
}
