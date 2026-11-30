/**
 * src/client/v3/docs-view.js — CleanUI V3 工程共享「资料」工作台 (`CuiDocsView`)
 *
 * 【核心职责】
 *   1. 与主对话 `@lead` 共享项目档案、专题汇总(Wiki)与认知桌面；
 *   2. 统一 CleanUI V3 扁平卡片流 + 内嵌搜索与单一下拉范围筛选（全部有效 / 本局 / 全局 / Wiki / 桌面 / 手记 / 冷藏）；
 *   3. 点击卡片翻开 CleanUI 深色内嵌凹槽，延迟拉取 `loadArchiveDetail` 展现完整摘要与要点，
 *      并提供 4 个利落动作：递给主对话 / 放上桌面 / 编辑 / 冷藏；
 *   4. 新建/编辑弹窗复用 `ArchiveEditorCard`，语音手记与冷藏库无缝委托给现有 `ArchiveTab` 子视图。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { clampTitle, timeLabel } from '../utils.js'
import {
  loadArchives,
  loadArchiveDetail,
  mutateArchiveApi,
  requestOrganizeArchives,
  harvestArchivesApi,
  openArchiveRelayModal,
  searchArchivesRemoteApi,
  fetchVoiceInboxApi,
} from '../api.js'
import { Icon } from '../components/common.js'
import { ArchiveEditorCard } from '../tabs/archives-cards.js'
import { ArchiveTab } from '../tabs/archives.js'
import { CUI_DEFAULT_THEME } from './themes.js'
import { CuiPageLeadBand } from './page-chrome.js'
import { CuiDocsListRenderer } from './item-renderers.js'

const CUI_DOC_SCOPE_OPTIONS = [
  {
    value: 'desktop',
    icon: '📌',
    zh: '桌面在用',
    en: 'Pinned Desk',
    badgeZh: '手边最热',
    badgeEn: 'Active Desk',
    subZh: '主对话每轮自动读到的手边重点',
    subEn: 'Pinned hot docs always visible to @lead',
    tipZh: '放上桌面的关键卷宗每轮都会提供给主对话参考（默认最多 6 份 / 2400T），做完可随时撤回省上下文。',
    tipEn: 'Pinned docs stay visible to @lead every turn (default cap 6 / 2400T). Unpin anytime to save context.',
  },
  {
    value: 'notes',
    icon: '🎙️',
    zh: '语音手记',
    en: 'Voice Notes',
    badgeZh: '口述草稿',
    badgeEn: 'Draft Inbox',
    subZh: '语音聊完暂存的灵感与待整理手记',
    subEn: 'Spoken notes waiting to be distilled',
    tipZh: '语音模式说过的想法先脱敏暂存这里，可经「梦境整理」拆入记忆、画像或正式经验档案。',
    tipEn: 'Voice snippets land here scrubbed and ready for Dream Roam digestion.',
  },
  {
    value: 'session',
    icon: '🗂',
    zh: '本局档案',
    en: 'Session Only',
    badgeZh: '当前会话',
    badgeEn: 'This Chat',
    subZh: '只跟着当前会话或项目走的阶段资料',
    subEn: 'Project anchors scoped to current chat',
    tipZh: '记录当前对话的端口坐标、阶段进度与临时契约，不会污染其他项目。',
    tipEn: 'Scoped to the active conversation/repo; keeps other projects clean.',
  },
  {
    value: 'global',
    icon: '🌐',
    zh: '全局经验',
    en: 'Global Only',
    badgeZh: '跨项目通用',
    badgeEn: 'Cross-Repo',
    subZh: '所有项目通用的可复现经验与避坑清单',
    subEn: 'Reusable playbooks & pitfalls across projects',
    tipZh: '跨窗口长期复用的排障方案、机器环境事实与硬避坑点，随时可放上桌面或递给主对话。',
    tipEn: 'Shared across all workspaces for proven workflows & pitfall checklists.',
  },
  {
    value: 'wiki',
    icon: '📘',
    zh: 'Wiki 汇总',
    en: 'Wikis Only',
    badgeZh: '专题合集',
    badgeEn: 'Compiled Wiki',
    subZh: '多份零散卷宗综合提炼的专题百科',
    subEn: 'Topic handbooks synthesized from dossiers',
    tipZh: '参谋把多份同类经验自动汇总成的专题手册（每柜最多 5 份），适合一眼看清全局架构。',
    tipEn: 'Synthesized topic handbooks (up to 5 per cabinet) for fast architectural grasp.',
  },
  {
    value: 'all',
    icon: '📚',
    zh: '全部有效',
    en: 'All Active',
    badgeZh: '默认全览',
    badgeEn: 'Default All',
    subZh: '合并浏览以上全部在用资料（默认视图）',
    subEn: 'Unified active view ordered near to far',
    tipZh: '一屏汇总桌面、本局、全局与 Wiki 的全部有效资料，并按由近及远、由小及大排列。',
    tipEn: 'Shows all active playbooks ordered from nearest/focused to broadest.',
  },
  {
    value: 'precipitated',
    icon: '🧊',
    zh: '冷藏与旧版',
    en: 'Cold Vault',
    badgeZh: '历史冷存',
    badgeEn: 'Cold Archive',
    subZh: '已沉淀封存的老项目与历史档案',
    subEn: 'Archived & superseded cold storage',
    tipZh: '平时 0 干扰隐藏的历史归档库，需要翻旧账时随时可搜回或重新启用。',
    tipEn: 'Zero-clutter cold storage for completed projects; searchable anytime.',
  },
]

function cuiDocTierRank(it) {
  if (!it) return 9
  if (it.takenOut) return 0
  if (it.dossierKind === 'wiki') return 3
  return it._scope === 'session' ? 1 : 2
}

export function CuiDocsView({ board, view, themeId = CUI_DEFAULT_THEME, onTelemetry, addSignal = 0 }) {
  const [scopeFilter, setScopeFilter] = React.useState(() => {
    if (view.archiveTabScope === 'notes') return 'notes'
    if (view.archiveTabScope === 'precipitated' || view.archiveTabScope === 'archived') return 'precipitated'
    return 'all'
  })
  const [expandedId, setExpandedId] = React.useState('')
  const [showOld, setShowOld] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [scopeMenuOpen, setScopeMenuOpen] = React.useState(false)
  const [remoteHits, setRemoteHits] = React.useState(null)

  const isBoundSession = Boolean(view.sessionId && !view.archiveUnboundSession)
  const query = String(view.archiveQuery || '').trim()

  React.useEffect(() => {
    void loadArchives(false, '', 'global')
    if (isBoundSession) void loadArchives(false, '', 'session')
    void fetchVoiceInboxApi()
  }, [view.sessionId])

  React.useEffect(() => {
    if ((!moreOpen && !scopeMenuOpen) || typeof document === 'undefined') return undefined
    const close = () => {
      setMoreOpen(false)
      setScopeMenuOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [moreOpen, scopeMenuOpen])

  React.useEffect(() => {
    if (!query) {
      setRemoteHits(null)
      return undefined
    }
    let cancelled = false
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const targetScope = scopeFilter === 'global' ? 'global' : (isBoundSession ? 'session' : 'global')
          const res = await searchArchivesRemoteApi(query, targetScope)
          if (!cancelled && res && res.ok && Array.isArray(res.items)) {
            setRemoteHits(new Set(res.items.map(x => x && x.id).filter(Boolean)))
          }
        } catch {}
      })()
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, scopeFilter, isBoundSession])

  React.useEffect(() => {
    if (addSignal > 0) {
      patch({
        archiveEditor: {
          mode: 'create',
          vaultScope: scopeFilter === 'global' || !isBoundSession ? 'global' : 'session',
          title: '',
          summary: '',
          body: '',
          tags: '',
          paperclip: 'silver',
          folder: 'coords',
        },
      })
    }
  }, [addSignal])

  const mergedDocs = React.useMemo(() => {
    const out = []
    const seen = new Set()
    const pushItem = (it, scopeName) => {
      if (!it || !it.id) return
      const key = `${scopeName}:${it.id}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({ ...it, _scope: scopeName })
    }
    const gList = Array.isArray(view.globalVaultItems) ? view.globalVaultItems : []
    const sList = isBoundSession && Array.isArray(view.archiveItems) ? view.archiveItems : []
    for (const it of sList) pushItem(it, 'session')
    for (const it of gList) pushItem(it, 'global')
    out.sort((a, b) => {
      const tierDiff = cuiDocTierRank(a) - cuiDocTierRank(b)
      if (tierDiff !== 0) return tierDiff
      return Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0)
    })
    return out
  }, [view.globalVaultItems, view.archiveItems, isBoundSession])

  const activeDocs = React.useMemo(() => {
    const qLower = query.toLowerCase()
    return mergedDocs.filter(it => {
      if (it.supersededBy) return false
      if (scopeFilter === 'session' && it._scope !== 'session') return false
      if (scopeFilter === 'global' && it._scope !== 'global') return false
      if (scopeFilter === 'wiki' && it.dossierKind !== 'wiki') return false
      if (scopeFilter === 'desktop' && !it.takenOut) return false
      if (!qLower) return true
      if (remoteHits && remoteHits.has(it.id)) return true
      const hay = `${it.title || ''} ${it.summary || ''} ${it.hookCue || ''} ${(it.tags || []).join(' ')}`.toLowerCase()
      return hay.includes(qLower)
    })
  }, [mergedDocs, scopeFilter, query, remoteHits])

  const oldDocs = React.useMemo(() => mergedDocs.filter(it => Boolean(it.supersededBy)), [mergedDocs])

  React.useEffect(() => {
    if (typeof onTelemetry === 'function') {
      const wikiCount = mergedDocs.filter(it => !it.supersededBy && it.dossierKind === 'wiki').length
      onTelemetry(wikiCount > 0 ? bi(`${mergedDocs.filter(it => !it.supersededBy).length} 份 / ${wikiCount} Wiki`, `${mergedDocs.length} docs`) : bi(`${mergedDocs.filter(it => !it.supersededBy).length} 份`, `${mergedDocs.length} docs`))
    }
  }, [mergedDocs.length])

  const handleToggleExpand = it => {
    const k = `${it._scope}:${it.id}`
    const opening = expandedId !== k
    setExpandedId(opening ? k : '')
    if (opening) {
      void loadArchiveDetail(it.id, false, { scope: it._scope })
    }
  }

  const handleOpenEdit = async it => {
    const detail = (view.archiveDetails && view.archiveDetails[it.id]) || (await loadArchiveDetail(it.id, false, { scope: it._scope }))
    const src = detail || it
    patch({
      archiveEditor: {
        id: src.id,
        vaultScope: it._scope,
        title: src.title || '',
        summary: src.summary || '',
        folder: src.folder || it.folder || 'coords',
        paperclip: src.paperclip || it.paperclip || 'silver',
        tags: (src.tags || []).join(', '),
        body: src.body || '',
      },
    })
  }

  const switchFilter = nextVal => {
    setScopeFilter(nextVal)
    setScopeMenuOpen(false)
    if (nextVal === 'notes') patch({ archiveTabScope: 'notes' })
    else if (nextVal === 'precipitated') patch({ archiveTabScope: 'precipitated' })
    else if (nextVal === 'global') patch({ archiveTabScope: 'global' })
    else if (nextVal === 'session') patch({ archiveTabScope: 'session' })
    else patch({ archiveTabScope: 'all' })
  }

  const folderOptions = (Array.isArray(view.archiveFolders) && view.archiveFolders.length)
    ? view.archiveFolders
    : (Array.isArray(view.globalVaultFolders) ? view.globalVaultFolders : [])

  const desktopDocs = React.useMemo(() => activeDocs.filter(it => Boolean(it.takenOut)), [activeDocs])
  const activeDocsTotal = React.useMemo(() => mergedDocs.filter(it => !it.supersededBy).length, [mergedDocs])
  const scopeCounts = React.useMemo(() => {
    const valid = mergedDocs.filter(it => !it.supersededBy)
    const vData = view.voiceInboxData || {}
    return {
      desktop: valid.filter(it => Boolean(it.takenOut)).length,
      notes: Number(vData.pendingCount || 0),
      session: valid.filter(it => it._scope === 'session').length,
      global: valid.filter(it => it._scope === 'global').length,
      wiki: valid.filter(it => it.dossierKind === 'wiki').length,
      all: valid.length,
      precipitated: Array.isArray(view.precipitatedItems) ? view.precipitatedItems.length : 0,
    }
  }, [mergedDocs, view.voiceInboxData, view.precipitatedItems])
  const curScopeOpt = CUI_DOC_SCOPE_OPTIONS.find(o => o.value === scopeFilter) || CUI_DOC_SCOPE_OPTIONS[5]

  // Shared CleanUI Top Search + Theme-Adaptive Scope Picker (Ordered Near -> Far, Small -> Large)
  const topToolbar = h(
    'div',
    { className: 'cui-toolbar', style: { position: 'relative' }, onClick: e => e.stopPropagation() },
    h('input', {
      className: 'cui-well-input',
      placeholder: bi('检索可复现经验、避坑指南、Wiki 或标签…', 'Search playbooks, pitfalls, Wikis & tags…'),
      value: view.archiveQuery || '',
      onFocus: () => {
        setScopeMenuOpen(false)
        setMoreOpen(false)
      },
      onChange: e => patch({ archiveQuery: e.target.value }),
    }),
    h(
      'div',
      { className: 'cui-scope-wrap' },
      h(
        'button',
        {
          type: 'button',
          className: 'cui-scope-btn',
          'data-scope-picker': '1',
          'data-open': scopeMenuOpen ? '1' : '0',
          'aria-haspopup': 'listbox',
          'aria-expanded': scopeMenuOpen ? 'true' : 'false',
          'data-cui-tip-title': `${curScopeOpt.icon} ${bi(curScopeOpt.zh, curScopeOpt.en)}`,
          'data-cui-tip-meta': bi(curScopeOpt.badgeZh, curScopeOpt.badgeEn),
          'data-cui-tip': bi(curScopeOpt.tipZh, curScopeOpt.tipEn),
          onClick: () => {
            setMoreOpen(false)
            setScopeMenuOpen(v => !v)
          },
        },
        h('span', { className: 'cui-scope-btn-lbl' }, `${curScopeOpt.icon} ${bi(curScopeOpt.zh, curScopeOpt.en)}`),
        h('span', { className: 'cui-scope-caret', 'aria-hidden': 'true' }, '▾'),
      ),
      scopeMenuOpen
        ? h(
            'div',
            { className: 'cui-scope-menu', role: 'listbox', 'aria-label': bi('筛选资料范围（由近及远）', 'Scope filter (near to far)') },
            CUI_DOC_SCOPE_OPTIONS.map(opt => {
              const isAct = scopeFilter === opt.value
              const cnt = scopeCounts[opt.value]
              return h(
                'button',
                {
                  key: opt.value,
                  type: 'button',
                  role: 'option',
                  className: 'cui-scope-opt',
                  'data-scope-opt': opt.value,
                  'data-active': isAct ? '1' : '0',
                  'aria-selected': isAct ? 'true' : 'false',
                  'data-cui-tip-title': `${opt.icon} ${bi(opt.zh, opt.en)}`,
                  'data-cui-tip-meta': bi(opt.badgeZh, opt.badgeEn),
                  'data-cui-tip': bi(opt.tipZh, opt.tipEn),
                  onClick: () => switchFilter(opt.value),
                },
                h(
                  'div',
                  { className: 'cui-scope-opt-top' },
                  h('span', { className: 'cui-scope-opt-name' }, `${opt.icon} ${bi(opt.zh, opt.en)}`),
                  h('span', { className: 'cui-scope-opt-badge' }, cnt > 0 ? `${bi(opt.badgeZh, opt.badgeEn)} · ${cnt}` : bi(opt.badgeZh, opt.badgeEn)),
                ),
                h('div', { className: 'cui-scope-opt-sub' }, bi(opt.subZh, opt.subEn)),
              )
            }),
          )
        : null,
    ),
    h('button', {
      type: 'button',
      className: 'cui-sq-btn',
      'aria-label': bi('新建项目资料', 'New Archive'),
      'data-cui-tip-title': bi('新建可复现经验 / 避坑档案', 'New Playbook / Archive'),
      'data-cui-tip': bi('手动记录一套验证过的工程步骤、环境坐标或避坑清单；默认写入当前作用域，可随时放到桌面或递给主对话。', 'Create a verified playbook, coordinate anchor, or pitfall note.'),
      onClick: () => {
        setScopeMenuOpen(false)
        setMoreOpen(false)
        patch({
          archiveEditor: {
            mode: 'create',
            vaultScope: scopeFilter === 'global' || !isBoundSession ? 'global' : 'session',
            title: '',
            summary: '',
            body: '',
            tags: '',
            paperclip: 'silver',
            folder: 'coords',
          },
        })
      },
    }, h(Icon, { name: 'plus', size: 13 })),
    h('button', {
      type: 'button',
      className: 'cui-sq-btn',
      'data-active': moreOpen ? '1' : '0',
      'aria-label': bi('更多资料操作', 'More Archive Actions'),
      'data-cui-tip-title': bi('档案整理与提炼工具', 'Organize & Harvest Tools'),
      'data-cui-tip': bi('让参谋把杂乱笔记重拆为结构化要点、从本局对话自动收割经验，或强制刷新档案柜。', 'Let Chief split messy notes into crisp points, harvest this chat, or refresh.'),
      onClick: () => {
        setScopeMenuOpen(false)
        setMoreOpen(v => !v)
      },
    }, '⋯'),
    moreOpen
      ? h(
          'div',
          { className: 'cui-popover', style: { top: 'calc(100% + 4px)', right: 0, width: 196 } },
          h('button', {
            type: 'button',
            className: 'cui-pop-item',
            'data-cui-tip-title': bi('AI 重拆整理档案', 'Organize Current Docs'),
            'data-cui-tip': bi('由参谋长重新归类抽屉、生成亮金/银/暗铜重要度，并把长文本拆成可折叠要点。', 'Re-classify drawers, paperclips & structured points via Chief LLM.'),
            onClick: () => {
              setMoreOpen(false)
              void requestOrganizeArchives({ scope: 'all', vaultScope: scopeFilter === 'global' ? 'global' : 'session' })
            },
          }, bi('✦ 整理当前资料', '✦ Organize Docs')),
          isBoundSession
            ? h('button', {
                type: 'button',
                className: 'cui-pop-item',
                'data-cui-tip-title': bi('从本局对话收割经验', 'Harvest From Session'),
                'data-cui-tip': bi('自动扫描当前对话里验证过的命令、路径与踩坑教训，一键提炼写入本局档案。', 'Extract verified commands, paths & pitfalls from the active conversation.'),
                onClick: () => {
                  setMoreOpen(false)
                  void harvestArchivesApi()
                },
              }, bi('⤒ 从本局提炼总结', '⤒ Harvest Session'))
            : null,
          h('button', {
            type: 'button',
            className: 'cui-pop-item',
            'data-cui-tip-title': bi('重新同步档案柜', 'Refresh Archive Vaults'),
            'data-cui-tip': bi('从本地磁盘重新读取本局、全局与后台梦境漫游刚生成的最新卷宗。', 'Reload session & global dossiers from disk.'),
            onClick: () => {
              setMoreOpen(false)
              void loadArchives(true, '', 'global')
              if (isBoundSession) void loadArchives(true, '', 'session')
            },
          }, bi('↻ 刷新档案列表', '↻ Refresh')),
        )
      : null,
  )

  if (scopeFilter === 'notes' || scopeFilter === 'precipitated') {
    return h(
      'div',
      { className: 'cui-page-wrap', 'data-cui-page': 'archive', 'data-cui-theme': themeId },
      h(CuiPageLeadBand, {
        themeId,
        code: '07 ARCHIVE',
        titleZh: '经验与档案柜',
        titleEn: 'Playbooks & Archives',
        subZh: '沉淀可复现经验、避坑清单与 Wiki · 可递主对话',
        subEn: 'Reusable playbooks, pitfalls & Wikis · Shared',
        metaText: bi(`${activeDocsTotal} 卷 · ${desktopDocs.length} 桌面`, `${activeDocsTotal} docs · ${desktopDocs.length} desk`),
        metaTipTitle: bi('档案体量与桌面热存', 'Vault & Active Desk'),
        metaTip: bi(`当前有效共 ${activeDocsTotal} 卷（未上桌部分对主对话占 0 字节）；其中 ${desktopDocs.length} 卷已「放上桌面」，主对话每轮自动可见。`, `${activeDocsTotal} active dossiers (0 bytes injected until pinned); ${desktopDocs.length} currently pinned on Desk.`),
        tone: 'accent',
      }),
      topToolbar,
      h(ArchiveTab, { board, view }),
    )
  }

  return h(
    'div',
    { className: 'cui-page-wrap', 'data-cui-page': 'archive', 'data-cui-theme': themeId },
    h(CuiPageLeadBand, {
      themeId,
      code: '07 ARCHIVE',
      titleZh: '经验与档案柜',
      titleEn: 'Playbooks & Archives',
      subZh: '沉淀可复现经验、避坑清单与 Wiki · 可递主对话',
      subEn: 'Reusable playbooks, pitfalls & Wikis · Shared',
      metaText: bi(`${activeDocsTotal} 卷 · ${desktopDocs.length} 桌面`, `${activeDocsTotal} docs · ${desktopDocs.length} desk`),
      metaTipTitle: bi('档案体量与桌面热存', 'Vault & Active Desk'),
      metaTip: bi(`当前有效共 ${activeDocsTotal} 卷（未上桌部分对主对话占 0 字节）；其中 ${desktopDocs.length} 卷已「放上桌面」，主对话每轮自动可见。`, `${activeDocsTotal} active dossiers (0 bytes injected until pinned); ${desktopDocs.length} currently pinned on Desk.`),
      tone: 'accent',
    }),
    topToolbar,

    desktopDocs.length > 0
      ? h(
          'div',
          { className: 'cui-desk-strip' },
          h('span', {
            className: 'cui-desk-label',
            'data-cui-tip-title': bi('📌 认知桌面（Core RAM 热存）', '📌 Active Desk (Shared Hot Context)'),
            'data-cui-tip': bi('摆在桌面上的资料主对话每轮都能直接看见（默认上限 6 份 / 2400T）；任务做完点「撤出桌面」即可省回上下文。', 'Pinned docs stay visible to @lead every turn (default 6 docs / 2400T). Unpin when done.'),
          }, bi('📌 桌面在用（主对话随时可读）', '📌 Desk (Shared with @lead)')),
          h(
            'div',
            { className: 'cui-desk-pills' },
            desktopDocs.slice(0, 6).map(d => {
              const dk = `${d._scope}:${d.id}`
              return h('button', {
                key: dk,
                type: 'button',
                className: 'cui-desk-pill',
                'data-active': expandedId === dk ? '1' : '0',
                'data-cui-tip-title': d.title || d.id,
                'data-cui-tip-meta': bi('桌面在用', 'On Desk'),
                'data-cui-tip': d.summary || bi('点击展开/收起该桌面卷宗，主对话本轮可直接读取它。', 'Click to expand or collapse this pinned dossier.'),
                onClick: () => handleToggleExpand(d),
              }, clampTitle(d.title || d.id, 18))
            }),
          ),
        )
      : null,

    view.archiveEditor
      ? h('div', { style: { marginBottom: 8 } },
          h(ArchiveEditorCard, {
            folders: folderOptions,
            editor: view.archiveEditor,
            defaultScope: scopeFilter === 'global' || !isBoundSession ? 'global' : 'session',
          }))
      : null,

    activeDocs.length === 0
      ? h(
          'div',
          { className: 'cui-empty' },
          h('div', { style: { fontSize: 12, color: 'var(--cui-muted)' } },
            query
              ? bi('没有找到匹配的可复现经验或 Wiki', 'No matching playbooks or documents')
              : bi('暂无经验档案。有价值的可复现步骤、踩坑教训与专题 Wiki 会沉淀在此，供主对话随时查阅。', 'No playbooks yet. Reusable workflows, pitfalls & Wikis shared with @lead live here.')),
        )
      : h(CuiDocsListRenderer, {
          themeId,
          docs: activeDocs,
          detailsMap: view.archiveDetails || {},
          expandedId,
          isBoundSession,
          onToggleExpand: handleToggleExpand,
          onRelay: it => openArchiveRelayModal([{ id: it.id, vaultScope: it._scope, title: it.title }]),
          onToggleDesktop: it => void mutateArchiveApi(
            { op: it.takenOut ? 'putBack' : 'takeOut', archiveId: it.id, vaultScope: it._scope },
            it.takenOut ? bi('已撤出桌面', 'Removed from Desk') : bi('已放到桌面', 'Pinned to Desk'),
          ),
          onEdit: it => void handleOpenEdit(it),
          onArchive: it => {
            patch({
              precipitateConfirm: {
                vaultScope: it._scope,
                cabinetId: '',
                ids: [it.id],
                label: `《${clampTitle(it.title, 24)}》`,
                clearSource: false,
              },
            })
          },
        }),

    oldDocs.length > 0
      ? h(
          'div',
          { style: { marginTop: 4 } },
          h('button', {
            type: 'button',
            className: 'cui-fold-link',
            'data-cui-tip-title': bi('已替代的过时档案', 'Superseded Documents'),
            'data-cui-tip': bi('这些旧卷宗已被更新结论覆盖或标为暗铜失效，默认折叠不占视野，搜索时也会温和降权避免误导主对话。', 'Outdated dossiers replaced by newer findings; hidden & demoted by default.'),
            onClick: () => setShowOld(v => !v),
          }, showOld ? `▾ ${bi('收起旧版资料', 'Hide superseded')} (${oldDocs.length})` : `▸ ${bi('已替代或旧版资料', 'Superseded docs')} (${oldDocs.length})`),
          showOld
            ? h(
                'div',
                { className: 'cui-list', style: { marginTop: 4 } },
                oldDocs.map(it =>
                  h(
                    'div',
                    { key: `old-${it._scope}:${it.id}`, className: 'cui-card', 'data-muted': '1' },
                    h(
                      'div',
                      { className: 'cui-card-head', onClick: () => handleToggleExpand(it) },
                      h(
                        'div',
                        { className: 'cui-card-top' },
                        h('div', { className: 'cui-card-title', style: { fontSize: 12 } }, it.title || it.id),
                        h('span', { style: { fontSize: 10.5, color: 'var(--cui-faint)' } }, bi('已替代', 'Superseded')),
                      ),
                    ),
                  )),
              )
            : null,
        )
      : null,
  )
}
