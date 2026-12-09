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
  searchColdArchives,
  searchArchivesRemoteApi,
} from '../api.js'
import { Icon } from '../components/common.js'
import { ArchiveEditorCard } from '../tabs/archives-cards.js'
import { ArchiveTab } from '../tabs/archives.js'
import { CUI_DEFAULT_THEME } from './themes.js'
import { CuiPageLeadBand } from './page-chrome.js'
import { CuiDocsListRenderer } from './item-renderers.js'

const CUI_DOC_SCOPE_TIPS = {
  all: {
    zh: '一屏汇总本局与全局的全部有效资料（由近及远排序；桌面在用已固定显示在顶部）。',
    en: 'All active playbooks ordered near to far (Pinned Desk docs appear at top).',
  },
  session: {
    zh: '只看当前对话或仓库的阶段资料、端口坐标与临时契约，不污染其他项目。',
    en: 'Scoped to this conversation/repo; keeps other workspaces clean.',
  },
  global: {
    zh: '所有项目通用的可复现经验、环境基线与硬避坑清单，随时可放上桌面或递给主对话。',
    en: 'Cross-repo reusable playbooks, environment facts & pitfall checklists.',
  },
  wiki: {
    zh: '正交筛选开关：只看多份同类经验自动汇总而成的专题 Wiki 手册（可与本局/全局自由组合）。',
    en: 'Orthogonal filter: show only synthesized topic Wiki handbooks.',
  },
  cold: {
    zh: '已沉淀封存的老项目与历史档案，平时 0 干扰隐藏，需要翻旧账时点此打开。',
    en: 'Zero-clutter cold archive for completed projects; toggle anytime.',
  },
}

const CUI_DESK_PRESETS = [
  { maxItems: 6, tokenBudget: 2400, zh: '标准', en: 'Standard' },
  { maxItems: 10, tokenBudget: 4000, zh: '宽敞', en: 'Roomy' },
  { maxItems: 16, tokenBudget: 6400, zh: '大桌', en: 'Wide' },
  { maxItems: 24, tokenBudget: 9600, zh: '巨幕', en: 'Max' },
]

function cuiDocTierRank(it) {
  if (!it) return 9
  if (it.takenOut) return 0
  if (it.dossierKind === 'wiki') return 3
  return it._scope === 'session' ? 1 : 2
}

export function CuiDocsView({ board, view, themeId = CUI_DEFAULT_THEME, onTelemetry, addSignal = 0 }) {
  const isBoundSession = Boolean(view.sessionId && !view.archiveUnboundSession)
  const [scopeFilter, setScopeFilter] = React.useState(() => {
    if (view.archiveTabScope === 'global') return 'global'
    if (view.archiveTabScope === 'session' && isBoundSession) return 'session'
    return 'all'
  })
  const [wikiOnly, setWikiOnly] = React.useState(false)
  const [showCold, setShowCold] = React.useState(() => view.archiveTabScope === 'precipitated' || view.archiveTabScope === 'archived')
  const [expandedId, setExpandedId] = React.useState('')
  const [showOld, setShowOld] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [deskSettingsOpen, setDeskSettingsOpen] = React.useState(() => Boolean(view && view.archiveOpenDeskSettings))
  const [deskSettingsBusy, setDeskSettingsBusy] = React.useState(false)
  const [remoteHits, setRemoteHits] = React.useState(null)

  const query = String(view.archiveQuery || '').trim()

  React.useEffect(() => {
    void loadArchives(false, '', 'global')
    if (view.sessionId) void loadArchives(false, '', 'session')
    void searchColdArchives('')
  }, [view.sessionId])

  React.useEffect(() => {
    if (view.archiveTabScope === 'notes') {
      patch({ archiveTabScope: 'all' })
    } else if (view.archiveTabScope === 'precipitated' || view.archiveTabScope === 'archived') {
      setShowCold(true)
    } else if (view.archiveTabScope === 'session' && isBoundSession) {
      setShowCold(false)
      setScopeFilter('session')
    } else if (view.archiveTabScope === 'global') {
      setShowCold(false)
      setScopeFilter('global')
    }
  }, [view.archiveTabScope, isBoundSession])

  React.useEffect(() => {
    if (!isBoundSession && scopeFilter === 'session') setScopeFilter('all')
  }, [isBoundSession, scopeFilter])

  React.useEffect(() => {
    const focusKey = String((view && view.archiveFocusKey) || '').trim()
    if (!focusKey) return
    const sepIdx = focusKey.indexOf(':')
    const focusScope = sepIdx > 0 ? focusKey.slice(0, sepIdx) : 'session'
    const focusDocId = sepIdx > 0 ? focusKey.slice(sepIdx + 1) : focusKey
    setShowCold(false)
    setScopeFilter('all')
    setExpandedId(`${focusScope}:${focusDocId}`)
    if (focusDocId) {
      void loadArchiveDetail(focusDocId, false, { scope: focusScope })
    }
    patch({ archiveFocusKey: '' })
  }, [view && view.archiveFocusKey])

  React.useEffect(() => {
    if (!moreOpen || typeof document === 'undefined') return undefined
    const close = () => setMoreOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [moreOpen])

  React.useEffect(() => {
    if (!view || !view.archiveOpenDeskSettings) return
    setShowCold(false)
    setDeskSettingsOpen(true)
    patch({ archiveOpenDeskSettings: false })
  }, [view && view.archiveOpenDeskSettings])

  React.useEffect(() => {
    if (!deskSettingsOpen || typeof document === 'undefined') return undefined
    const onKey = e => {
      if (e.key === 'Escape') setDeskSettingsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [deskSettingsOpen])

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
      if (wikiOnly && it.dossierKind !== 'wiki') return false
      if (!qLower) return true
      if (remoteHits && remoteHits.has(it.id)) return true
      const hay = `${it.title || ''} ${it.summary || ''} ${it.hookCue || ''} ${(it.tags || []).join(' ')}`.toLowerCase()
      return hay.includes(qLower)
    })
  }, [mergedDocs, scopeFilter, wikiOnly, query, remoteHits])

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

  const switchScope = nextVal => {
    setShowCold(false)
    setScopeFilter(nextVal)
    if (nextVal === 'global') patch({ archiveTabScope: 'global' })
    else if (nextVal === 'session') patch({ archiveTabScope: 'session' })
    else patch({ archiveTabScope: 'all' })
  }

  const toggleColdVault = () => {
    const next = !showCold
    setShowCold(next)
    patch({ archiveTabScope: next ? 'precipitated' : scopeFilter })
  }

  const folderOptions = (Array.isArray(view.archiveFolders) && view.archiveFolders.length)
    ? view.archiveFolders
    : (Array.isArray(view.globalVaultFolders) ? view.globalVaultFolders : [])

  const desktopDocs = React.useMemo(() => mergedDocs.filter(it => !it.supersededBy && Boolean(it.takenOut)), [mergedDocs])
  const activeDocsTotal = React.useMemo(() => mergedDocs.filter(it => !it.supersededBy).length, [mergedDocs])
  const desktopMeta = (view.archiveDesktop && typeof view.archiveDesktop === 'object') ? view.archiveDesktop : {}
  const deskMaxItems = Math.max(1, Number(desktopMeta.maxItems) || 6)
  const deskTokenBudget = Math.max(200, Number(desktopMeta.tokenBudget) || 2400)
  const deskTokenByKey = React.useMemo(() => {
    const map = new Map()
    const pinnedDocs = Array.isArray(desktopMeta.pinnedDocuments) ? desktopMeta.pinnedDocuments : []
    for (const p of pinnedDocs) {
      if (!p || !p.id) continue
      const sc = p.vaultScope === 'global' ? 'global' : 'session'
      map.set(`${sc}:${p.id}`, Number(p.estimatedTokens) || 0)
    }
    for (const di of (Array.isArray(view.archiveDeskItems) ? view.archiveDeskItems : [])) {
      if (!di || !di.id) continue
      const sc = di.scope === 'global' ? 'global' : 'session'
      const k = `${sc}:${di.id}`
      if (!map.has(k) && Number(di.tokens) > 0) map.set(k, Number(di.tokens))
    }
    return map
  }, [desktopMeta.pinnedDocuments, view.archiveDeskItems])
  const getDocDeskTokens = d => {
    const k = `${d._scope}:${d.id}`
    const cached = deskTokenByKey.get(k)
    if (cached > 0) return cached
    const detail = view.archiveDetails && view.archiveDetails[d.id]
    const rawLen = String(d.title || '').length + String(d.summary || '').length + String((detail && detail.body) || d.body || '').length
    return Math.max(24, Math.round(rawLen / 2.6))
  }
  const deskPinnedList = Array.isArray(desktopMeta.pinnedDocuments) ? desktopMeta.pinnedDocuments : []
  const deskUsedTokens = (deskPinnedList.length === desktopDocs.length && Number(desktopMeta.usedTokens) > 0)
    ? Number(desktopMeta.usedTokens)
    : desktopDocs.reduce((acc, d) => acc + getDocDeskTokens(d), 0)
  const deskUsagePct = Math.min(100, Math.round((deskUsedTokens / deskTokenBudget) * 100))

  const applyDeskCapacity = async (nextMax, nextBudget, toastMsg) => {
    if (!isBoundSession || deskSettingsBusy) return
    setDeskSettingsBusy(true)
    try {
      await mutateArchiveApi(
        { op: 'setDesktopCapacity', vaultScope: 'session', maxItems: nextMax, tokenBudget: nextBudget },
        toastMsg,
      )
    } finally {
      setDeskSettingsBusy(false)
    }
  }

  const handleClearDesktop = async () => {
    if (!desktopDocs.length || deskSettingsBusy) return
    setDeskSettingsBusy(true)
    try {
      for (const d of desktopDocs.slice()) {
        await mutateArchiveApi({ op: 'putBack', archiveId: d.id, vaultScope: d._scope })
      }
      patch({ notice: bi('已全部撤下认知桌面', 'Removed all from Desk') })
    } finally {
      setDeskSettingsBusy(false)
    }
  }
  const scopeCounts = React.useMemo(() => {
    const valid = mergedDocs.filter(it => !it.supersededBy)
    const wikiBase = valid.filter(it => (
      scopeFilter === 'session' ? it._scope === 'session' : (scopeFilter === 'global' ? it._scope === 'global' : true)
    ))
    return {
      all: valid.length,
      session: valid.filter(it => it._scope === 'session').length,
      global: valid.filter(it => it._scope === 'global').length,
      wiki: wikiBase.filter(it => it.dossierKind === 'wiki').length,
      precipitated: Array.isArray(view.precipitatedItems) ? view.precipitatedItems.length : 0,
    }
  }, [mergedDocs, scopeFilter, view.precipitatedItems])

  // CleanUI Orthogonal Toolbar: Search + Cold Toggle + New + Actions
  const topToolbar = h(
    'div',
    { className: 'cui-toolbar', style: { position: 'relative' }, onClick: e => e.stopPropagation() },
    h('input', {
      className: 'cui-well-input',
      placeholder: bi('检索可复现经验、避坑指南、Wiki 或标签…', 'Search playbooks, pitfalls, Wikis & tags…'),
      value: view.archiveQuery || '',
      onFocus: () => setMoreOpen(false),
      onChange: e => patch({ archiveQuery: e.target.value }),
    }),
    (showCold || scopeCounts.precipitated > 0)
      ? h('button', {
          type: 'button',
          className: 'cui-btn cui-cold-toggle',
          'data-active': showCold ? '1' : '0',
          'data-cui-tip-title': bi('冷藏库（历史封存）', 'Cold Archive Vault'),
          'data-cui-tip': bi(CUI_DOC_SCOPE_TIPS.cold.zh, CUI_DOC_SCOPE_TIPS.cold.en),
          onClick: toggleColdVault,
        },
        h(Icon, { name: 'archive', size: 12 }),
        showCold ? bi('返回在用', 'Active') : `${bi('冷藏', 'Cold')} ${scopeCounts.precipitated}`)
      : null,
    h('button', {
      type: 'button',
      className: 'cui-sq-btn',
      'aria-label': bi('新建项目资料', 'New Archive'),
      'data-cui-tip-title': bi('新建可复现经验 / 避坑档案', 'New Playbook / Archive'),
      'data-cui-tip': bi('手动记录一套验证过的工程步骤、环境坐标或避坑清单；默认写入当前作用域，可随时放到桌面或递给主对话。', 'Create a verified playbook, coordinate anchor, or pitfall note.'),
      onClick: () => {
        setMoreOpen(false)
        setShowCold(false)
        patch({
          archiveTabScope: scopeFilter,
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
      'data-cui-tip': bi('让助手把杂乱笔记重拆为结构化要点、从本局对话自动收割经验，或强制刷新档案柜。', 'Let Chief split messy notes into crisp points, harvest this chat, or refresh.'),
      onClick: () => setMoreOpen(v => !v),
    }, '⋯'),
    moreOpen
      ? h(
          'div',
          { className: 'cui-popover', style: { top: 'calc(100% + 4px)', right: 0, width: 196 } },
          h('button', {
            type: 'button',
            className: 'cui-pop-item',
            'data-cui-tip-title': bi('AI 重拆整理档案', 'Organize Current Docs'),
            'data-cui-tip': bi('由助手重新归类抽屉、生成亮金/银/暗铜重要度，并把长文本拆成可折叠要点。', 'Re-classify drawers, paperclips & structured points via Chief LLM.'),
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
              if (view.sessionId) void loadArchives(true, '', 'session')
            },
          }, bi('↻ 刷新档案列表', '↻ Refresh')),
        )
      : null,
  )

  const showScopeFilterPills = activeDocsTotal >= 5 || scopeFilter !== 'all' || Boolean(String(view.archiveQuery || '').trim())
  const showWikiChip = showScopeFilterPills || wikiOnly || scopeCounts.wiki > 0
  const showScopeBar = !showCold && (showScopeFilterPills || showWikiChip)
  const scopeChipBar = showScopeBar
    ? h(
        'div',
        { className: 'cui-chips cui-docs-scope-bar' },
        showScopeFilterPills
          ? h(
              React.Fragment,
              null,
              h('button', {
                type: 'button',
                className: 'cui-chip',
                'data-active': scopeFilter === 'all' ? '1' : '0',
                'data-cui-tip-title': bi('全部有效资料', 'All Active Docs'),
                'data-cui-tip-meta': `${scopeCounts.all} ${bi('卷', 'docs')}`,
                'data-cui-tip': bi(CUI_DOC_SCOPE_TIPS.all.zh, CUI_DOC_SCOPE_TIPS.all.en),
                onClick: () => switchScope('all'),
              }, `${bi('全部', 'All')} ${scopeCounts.all}`),
              isBoundSession
                ? h('button', {
                    type: 'button',
                    className: 'cui-chip',
                    'data-active': scopeFilter === 'session' ? '1' : '0',
                    'data-cui-tip-title': bi('本局档案', 'Session Archive'),
                    'data-cui-tip-meta': `${scopeCounts.session} ${bi('卷', 'docs')}`,
                    'data-cui-tip': bi(CUI_DOC_SCOPE_TIPS.session.zh, CUI_DOC_SCOPE_TIPS.session.en),
                    onClick: () => switchScope('session'),
                  }, h(Icon, { name: 'folder', size: 11.5 }), `${bi('本局', 'Session')} ${scopeCounts.session}`)
                : null,
              h('button', {
                type: 'button',
                className: 'cui-chip',
                'data-active': scopeFilter === 'global' ? '1' : '0',
                'data-cui-tip-title': bi('全局经验', 'Global Archive'),
                'data-cui-tip-meta': `${scopeCounts.global} ${bi('卷', 'docs')}`,
                'data-cui-tip': bi(CUI_DOC_SCOPE_TIPS.global.zh, CUI_DOC_SCOPE_TIPS.global.en),
                onClick: () => switchScope('global'),
              }, h(Icon, { name: 'globe', size: 11.5 }), `${bi('全局', 'Global')} ${scopeCounts.global}`),
              h('span', { className: 'cui-scope-divider', 'aria-hidden': 'true' }),
            )
          : null,
        showWikiChip
          ? h('button', {
              type: 'button',
              className: 'cui-chip',
              'data-active': wikiOnly ? '1' : '0',
              'data-cui-tip-title': bi('只看专题 Wiki', 'Topic Wikis Only'),
              'data-cui-tip-meta': `${scopeCounts.wiki} ${bi('份', 'wikis')}`,
              'data-cui-tip': bi(CUI_DOC_SCOPE_TIPS.wiki.zh, CUI_DOC_SCOPE_TIPS.wiki.en),
              onClick: () => setWikiOnly(v => !v),
            }, h(Icon, { name: 'fileText', size: 11.5 }), `${bi('仅看 Wiki', 'Wiki Only')} ${scopeCounts.wiki}`)
          : null,
      )
    : null

  if (showCold) {
    return h(
      'div',
      { className: 'cui-page-wrap', 'data-cui-page': 'archive', 'data-cui-theme': themeId },
      h(CuiPageLeadBand, {
        themeId,
        code: '07 ARCHIVE',
        titleZh: '经验与档案柜 · 冷藏库',
        titleEn: 'Cold Archive Vault',
        subZh: '已沉淀封存的老项目与历史卷宗 · 默认 0 干扰隐藏',
        subEn: 'Archived & superseded dossiers · 0-clutter unless opened',
        metaText: bi(`${scopeCounts.precipitated} 卷冷藏`, `${scopeCounts.precipitated} cold`),
        metaTipTitle: bi('冷藏库容量', 'Cold Storage'),
        metaTip: bi('封存在此的历史资料完全不占主对话上下文，随时可搜索翻出或恢复启用。', 'Cold storage consumes 0 prompt tokens; search or restore anytime.'),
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
      subZh: '共享可复现经验、避坑清单与专题 Wiki（与助手记忆 0 串台）',
      subEn: 'Shared playbooks, pitfalls & Wikis (orthogonal to Memory)',
      metaText: bi(`${activeDocsTotal} 卷 · ${desktopDocs.length} 桌面`, `${activeDocsTotal} docs · ${desktopDocs.length} desk`),
      metaTipTitle: bi('档案体量与桌面热存', 'Vault & Active Desk'),
      metaTip: bi(`当前有效共 ${activeDocsTotal} 卷（未上桌部分对主对话占 0 字节）；其中 ${desktopDocs.length} 卷已「放上桌面」，主对话每轮自动可见。`, `${activeDocsTotal} active dossiers (0 bytes injected until pinned); ${desktopDocs.length} currently pinned on Desk.`),
      tone: 'accent',
    }),
    h(
      'section',
      {
        className: 'cui-desk-stage cui-desk-strip',
        'data-cui-desk-stage': '1',
        'data-empty': desktopDocs.length === 0 ? '1' : '0',
      },
      h(
        'div',
        { className: 'cui-desk-stage-head' },
        h(
          'div',
          { className: 'cui-desk-stage-title-row' },
          h('span', {
            className: 'cui-desk-label cui-desk-stage-title',
            'data-cui-tip-title': bi('认知桌面（Core RAM 热存）', 'Cognitive Desk (Shared Hot Context)'),
            'data-cui-tip': bi(`摆在桌面上的资料主对话每轮都能直接看见（当前上限 ${deskMaxItems} 份 / ${deskTokenBudget}T）；不用时点右上角 × 撤回即可省回上下文。`, `Pinned docs stay visible to @lead every turn (up to ${deskMaxItems} docs / ${deskTokenBudget}T). Unpin anytime to free context.`),
          },
            h(Icon, { name: 'pinStamp', size: 13 }),
            bi('认知桌面', 'Cognitive Desk')),
          h('span', { className: 'cui-desk-status-tag', 'data-active': desktopDocs.length > 0 ? '1' : '0' },
            desktopDocs.length > 0 ? bi('桌面在用 · 主对话自动可见', 'Active · Auto-visible to @lead') : bi('当前空置 · 0 字节', 'Empty · 0 bytes')),
        ),
        h(
          'div',
          { className: 'cui-desk-head-right' },
          h(
            'div',
            {
              className: 'cui-desk-budget',
              'data-cui-tip-title': bi('桌面槽位与上下文预算', 'Desk Slots & Token Budget'),
              'data-cui-tip': bi(`已占用 ${desktopDocs.length}/${deskMaxItems} 个桌面槽位，约 ${deskUsedTokens}/${deskTokenBudget} Tokens（${deskUsagePct}%）。`, `Using ${desktopDocs.length}/${deskMaxItems} slots, ~${deskUsedTokens}/${deskTokenBudget} tokens (${deskUsagePct}%).`),
            },
            h('span', { className: 'cui-desk-budget-text' }, `${desktopDocs.length}/${deskMaxItems} · ${deskUsedTokens}/${deskTokenBudget}T`),
            h('span', { className: 'cui-desk-meter', 'aria-hidden': 'true' },
              h('span', {
                className: 'cui-desk-meter-fill',
                'data-warn': deskUsagePct >= 80 ? '1' : '0',
                style: { width: `${deskUsagePct}%` },
              })),
          ),
          h('button', {
            type: 'button',
            className: 'cui-desk-cfg-btn',
            'data-cui-desk-settings-btn': '1',
            'data-active': deskSettingsOpen ? '1' : '0',
            'aria-expanded': deskSettingsOpen ? 'true' : 'false',
            'aria-label': bi('认知桌面设置', 'Cognitive Desk Settings'),
            'data-cui-tip-title': bi('认知桌面容量与批量操作', 'Desk Capacity & Quick Actions'),
            'data-cui-tip': bi('在此直接切换容量预设（6–24 份）、步进调节槽位与 Token 上限，或批量递交 / 清空桌面。', 'Adjust slot presets (6–24), tune slot/token caps, relay all, or clear Desk.'),
            onClick: () => setDeskSettingsOpen(v => !v),
          },
            h(Icon, { name: 'sliders', size: 11.5 }),
            bi('设置', 'Tune')),
        ),
      ),
      deskSettingsOpen
        ? h(
            'div',
            { className: 'cui-desk-settings', 'data-cui-desk-settings': '1' },
            h(
              'div',
              { className: 'cui-desk-settings-row' },
              h('span', { className: 'cui-desk-settings-lbl' }, bi('桌面规模', 'Presets')),
              h(
                'div',
                { className: 'cui-desk-presets' },
                CUI_DESK_PRESETS.map(p => {
                  const isCur = deskMaxItems === p.maxItems && deskTokenBudget === p.tokenBudget
                  const tokLabel = `${(p.tokenBudget / 1000).toFixed(1).replace(/\.0$/, '')}kT`
                  return h('button', {
                    key: p.maxItems,
                    type: 'button',
                    className: 'cui-desk-preset-btn',
                    'data-cui-desk-preset': String(p.maxItems),
                    'data-active': isCur ? '1' : '0',
                    disabled: !isBoundSession || deskSettingsBusy,
                    onClick: () => void applyDeskCapacity(
                      p.maxItems,
                      p.tokenBudget,
                      bi(`认知桌面已调为 ${p.maxItems} 份 / ${p.tokenBudget}T`, `Desk capacity set to ${p.maxItems} / ${p.tokenBudget}T`),
                    ),
                  }, `${bi(p.zh, p.en)} ${p.maxItems}份·${tokLabel}`)
                }),
              ),
            ),
            h(
              'div',
              { className: 'cui-desk-steppers' },
              h(
                'div',
                { className: 'cui-desk-stepper-group' },
                h('span', { className: 'cui-desk-settings-lbl' }, bi('槽位上限', 'Max slots')),
                h(
                  'div',
                  { className: 'cui-desk-stepper-ctrl' },
                  h('button', {
                    type: 'button',
                    className: 'cui-desk-step-btn',
                    'data-cui-desk-step': 'maxItems-dec',
                    disabled: !isBoundSession || deskSettingsBusy || deskMaxItems <= 4,
                    'aria-label': bi('减少槽位上限', 'Decrease max slots'),
                    onClick: () => void applyDeskCapacity(
                      Math.max(4, deskMaxItems - 2),
                      deskTokenBudget,
                      bi(`槽位上限已调为 ${Math.max(4, deskMaxItems - 2)} 份`, `Max slots set to ${Math.max(4, deskMaxItems - 2)}`),
                    ),
                  }, '−'),
                  h('span', { className: 'cui-desk-step-val' }, `${deskMaxItems} ${bi('份', 'docs')}`),
                  h('button', {
                    type: 'button',
                    className: 'cui-desk-step-btn',
                    'data-cui-desk-step': 'maxItems-inc',
                    disabled: !isBoundSession || deskSettingsBusy || deskMaxItems >= 24,
                    'aria-label': bi('增加槽位上限', 'Increase max slots'),
                    onClick: () => void applyDeskCapacity(
                      Math.min(24, deskMaxItems + 2),
                      deskTokenBudget,
                      bi(`槽位上限已调为 ${Math.min(24, deskMaxItems + 2)} 份`, `Max slots set to ${Math.min(24, deskMaxItems + 2)}`),
                    ),
                  }, '+'),
                ),
              ),
              h(
                'div',
                { className: 'cui-desk-stepper-group' },
                h('span', { className: 'cui-desk-settings-lbl' }, bi('Token 预算', 'Token cap')),
                h(
                  'div',
                  { className: 'cui-desk-stepper-ctrl' },
                  h('button', {
                    type: 'button',
                    className: 'cui-desk-step-btn',
                    'data-cui-desk-step': 'tokenBudget-dec',
                    disabled: !isBoundSession || deskSettingsBusy || deskTokenBudget <= 1200,
                    'aria-label': bi('减少 Token 预算', 'Decrease token cap'),
                    onClick: () => void applyDeskCapacity(
                      deskMaxItems,
                      Math.max(1200, deskTokenBudget - 800),
                      bi(`Token 预算已调为 ${Math.max(1200, deskTokenBudget - 800)}T`, `Token budget set to ${Math.max(1200, deskTokenBudget - 800)}T`),
                    ),
                  }, '−'),
                  h('span', { className: 'cui-desk-step-val' }, `${deskTokenBudget}T`),
                  h('button', {
                    type: 'button',
                    className: 'cui-desk-step-btn',
                    'data-cui-desk-step': 'tokenBudget-inc',
                    disabled: !isBoundSession || deskSettingsBusy || deskTokenBudget >= 12000,
                    'aria-label': bi('增加 Token 预算', 'Increase token cap'),
                    onClick: () => void applyDeskCapacity(
                      deskMaxItems,
                      Math.min(12000, deskTokenBudget + 800),
                      bi(`Token 预算已调为 ${Math.min(12000, deskTokenBudget + 800)}T`, `Token budget set to ${Math.min(12000, deskTokenBudget + 800)}T`),
                    ),
                  }, '+'),
                ),
              ),
            ),
            (!isBoundSession || desktopDocs.length > 0)
              ? h(
                  'div',
                  { className: 'cui-desk-settings-foot' },
                  !isBoundSession
                    ? h('span', { className: 'cui-desk-settings-note' },
                        bi('绑定到具体会话后即可调节本局桌面容量上限。', 'Bind to a conversation session to adjust Desk capacity.'))
                    : null,
                  desktopDocs.length > 0
                    ? h(
                        'div',
                        { className: 'cui-desk-settings-actions' },
                        h('button', {
                          type: 'button',
                          className: 'cui-desk-action-btn',
                          'data-cui-desk-action': 'relayAll',
                          disabled: deskSettingsBusy,
                          onClick: () => openArchiveRelayModal(desktopDocs.map(d => ({
                            id: d.id,
                            vaultScope: d._scope,
                            title: d.title,
                          }))),
                        }, h(Icon, { name: 'send', size: 11 }), bi('一起递主对话', 'Relay All')),
                        h('button', {
                          type: 'button',
                          className: 'cui-desk-action-btn',
                          'data-tone': 'danger',
                          'data-cui-desk-action': 'clearAll',
                          disabled: deskSettingsBusy,
                          onClick: () => void handleClearDesktop(),
                        }, h(Icon, { name: 'x', size: 11 }), bi('全部撤下桌面', 'Clear Desk')),
                      )
                    : null,
                )
              : null,
          )
        : null,
      desktopDocs.length > 0
        ? h(
            'div',
            { className: 'cui-desk-grid' },
            desktopDocs.slice(0, deskMaxItems).map(d => {
              const dk = `${d._scope}:${d.id}`
              const estTok = getDocDeskTokens(d)
              return h(
                'div',
                {
                  key: dk,
                  className: 'cui-desk-slot-card cui-desk-pill',
                  'data-active': expandedId === dk ? '1' : '0',
                  'data-scope': d._scope,
                  role: 'button',
                  tabIndex: 0,
                  'data-cui-tip-title': d.title || d.id,
                  'data-cui-tip-meta': bi('桌面在用', 'On Desk'),
                  'data-cui-tip': d.summary || bi('点击定位并展开该桌面卷宗；右上角 × 可一键撤回档案柜。', 'Click to jump and expand; click × to remove from Desk.'),
                  onClick: () => handleToggleExpand(d),
                  onKeyDown: e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleToggleExpand(d)
                    }
                  },
                },
                h(
                  'div',
                  { className: 'cui-desk-slot-top' },
                  h('span', { className: 'cui-desk-slot-scope', 'data-scope': d._scope },
                    d._scope === 'global' ? bi('全局', 'Global') : bi('本局', 'Sess')),
                  h(
                    'div',
                    { className: 'cui-desk-slot-right' },
                    h('span', { className: 'cui-desk-slot-tok' }, `~${estTok}T`),
                    h('button', {
                      type: 'button',
                      className: 'cui-desk-slot-unpin',
                      'aria-label': bi('撤出桌面', 'Remove from Desk'),
                      'data-cui-tip-title': bi('撤出认知桌面', 'Unpin from Desk'),
                      'data-cui-tip': bi('收回档案柜释放桌面名额，资料本身会保留。', 'Return to vault and free desk quota without deleting.'),
                      onClick: e => {
                        e.stopPropagation()
                        void mutateArchiveApi(
                          { op: 'putBack', archiveId: d.id, vaultScope: d._scope },
                          bi('已撤出认知桌面', 'Removed from Desk'),
                        )
                      },
                    }, h(Icon, { name: 'x', size: 10.5 })),
                  ),
                ),
                h('div', { className: 'cui-desk-slot-title' }, clampTitle(d.title || d.id, 30)),
              )
            }),
          )
        : h(
            'div',
            { className: 'cui-desk-empty-slot' },
            h('span', { className: 'cui-desk-empty-dots', 'aria-hidden': 'true' },
              h('span', { className: 'cui-desk-empty-dot' }),
              h('span', { className: 'cui-desk-empty-dot' }),
              h('span', { className: 'cui-desk-empty-dot' })),
            h('span', { className: 'cui-desk-empty-hint' },
              isBoundSession
                ? bi('点下方任意卷宗右上角的「上桌」，即可摊开到这里让主对话每轮自动看见。', 'Click "Pin" on any playbook below to keep it visible to @lead every turn.')
                : bi('绑定到具体会话后，可将全局经验固定到这里供主对话每轮自动读取。', 'Bind to a session first to pin global playbooks onto the active Desk.')),
          ),
    ),

    topToolbar,
    scopeChipBar,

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
            if (!it) return
            const label = `《${clampTitle(it.title, 24)}》`
            if (it._scope === 'global') {
              patch({
                precipitateModal: {
                  op: 'items',
                  vaultScope: 'global',
                  cabinetId: '',
                  ids: [it.id],
                  label,
                  clearSource: false,
                },
              })
              return
            }
            patch({
              distillGlobalModal: {
                ids: [it.id],
                clearSource: false,
                instruction: '',
              },
              notice: bi(
                `${label} 属于本局档案：需先存到全局档案柜，才能进一步转入长期冷藏库`,
                `${label} is a session doc: save to Global Vault first before moving to Cold Vault`,
              ),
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
