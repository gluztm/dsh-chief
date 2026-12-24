/**
 * src/client/v3/docs-subviews.js — CleanUI V3 经验与档案柜收编子视图
 *
 *   1. `CuiArchiveEditorCard` — 新建/编辑本局与全局档案
 *   2. `CuiColdVaultView`     — 冷藏库（统一 CleanUI V3 卡片流）
 *   3. `CuiVoiceNotesView`    — 语音手记收件箱与已归档文稿（复用 CuiDocsListRenderer）
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { store, patch } from '../store.js'
import { clampTitle, timeLabel } from '../utils.js'
import {
  loadArchives,
  loadArchiveDetail,
  mutateArchiveApi,
  openArchiveRelayModal,
  fetchVoiceInboxApi,
  deleteVoiceInboxApi,
  dreamDigestVoiceInboxApi,
} from '../api.js'
import { Icon } from '../components/common.js'
import { CuiMarkdownBody } from './markdown.js'
import { CuiDocsListRenderer } from './item-renderers.js'

function cuiIsVoiceNoteArchive(it) {
  if (!it || typeof it !== 'object') return false
  if (String(it.title || '').includes('语音手记')) return true
  return Array.isArray(it.tags) && it.tags.some(t => /语音手记|^手记$/.test(String(t || '').trim()))
}

const DEFAULT_COLD_DRAWER_LABELS = {
  coords: () => bi('工程坐标与部署锚点', 'Coordinates & Deploy'),
  incidents: () => bi('排障实录与硬事实', 'Incidents & Facts'),
  ops: () => bi('运维链路与机器环境', 'Ops & Environment'),
  inbox: () => bi('待整理便签', 'Inbox'),
}

function cuiResolveColdDrawerLabel(folderId, folders) {
  const id = String(folderId || '').trim()
  if (!id) return ''
  const hit = Array.isArray(folders) ? folders.find(f => f && f.id === id) : null
  if (hit && hit.label) return hit.label
  return DEFAULT_COLD_DRAWER_LABELS[id] ? DEFAULT_COLD_DRAWER_LABELS[id]() : id
}

function cuiDocMatchQuery(it, qLower) {
  if (!qLower) return true
  const tags = Array.isArray(it.tags) ? it.tags.join(' ') : ''
  const hooks = Array.isArray(it.hookKeywords) ? it.hookKeywords.join(' ') : ''
  const hay = `${it.title || ''} ${it.summary || ''} ${it.hookCue || ''} ${tags} ${hooks}`.toLowerCase()
  return hay.includes(qLower)
}

export function CuiArchiveEditorCard({ folders, editor, defaultScope = '' }) {
  if (!editor) return null
  const isEdit = Boolean(editor.id)
  const editorScope = editor.vaultScope === 'global' || defaultScope === 'global' ? 'global' : 'session'
  const isGlobalEditor = editorScope === 'global'
  const folderList = Array.isArray(folders) && folders.length
    ? folders
    : [
        { id: 'coords', label: bi('项目入口与配置', 'Coordinates & Config') },
        { id: 'incidents', label: bi('问题排查记录', 'Incidents & Fixes') },
        { id: 'inbox', label: bi('待整理便签', 'Inbox') },
      ]

  const updateField = patchObj => {
    patch({ archiveEditor: { ...editor, ...patchObj } })
  }

  const saveDossier = async () => {
    const title = String(editor.title || '').trim()
    const body = String(editor.body || '').trim()
    if (!title && !body) return
    const out = await mutateArchiveApi({
      op: 'save',
      vaultScope: editorScope,
      archiveId: editor.id || '',
      title,
      summary: String(editor.summary || '').trim(),
      folder: editor.folder || 'coords',
      paperclip: editor.paperclip || 'silver',
      tags: String(editor.tags || '').split(/[,，]/).map(s => s.trim()).filter(Boolean),
      body,
      upsertByTitle: !isEdit ? false : undefined,
    }, isEdit
      ? (isGlobalEditor ? bi('已更新全局档案', 'Updated global doc') : bi('已更新本局档案', 'Updated session doc'))
      : (isGlobalEditor ? bi('已存到全局档案', 'Saved to global vault') : bi('已存到本局档案', 'Saved to session vault')))
    if (out && out.ok) {
      const savedItem = out.item
      const nextOpenFolders = { ...(store.archiveOpenFolders || {}) }
      const nextOpenFiles = { ...(store.archiveOpenFiles || {}) }
      if (savedItem && savedItem.folder) {
        nextOpenFolders[isGlobalEditor ? ('global:' + savedItem.folder) : savedItem.folder] = true
      }
      if (savedItem && savedItem.id) nextOpenFiles[savedItem.id] = true
      patch({
        archiveEditor: null,
        archiveOpenFolders: nextOpenFolders,
        archiveOpenFiles: nextOpenFiles,
      })
    }
  }

  return h(
    'section',
    { className: 'cui-card cui-editor-card', 'data-cui-archive-editor': '1' },
    h(
      'div',
      { className: 'cui-editor-head' },
      h('span', { className: 'cui-editor-title' },
        isGlobalEditor
          ? (isEdit ? bi('编辑全局档案', 'Edit Global Doc') : bi('新建全局档案', 'New Global Doc'))
          : (isEdit ? bi('编辑本局档案', 'Edit Session Doc') : bi('新建本局档案', 'New Session Doc'))),
      h('button', {
        type: 'button',
        className: 'cui-sq-btn',
        'aria-label': bi('关闭编辑器', 'Close editor'),
        onClick: () => patch({ archiveEditor: null }),
      }, h(Icon, { name: 'x', size: 12 })),
    ),
    h(
      'div',
      { className: 'cui-editor-row' },
      h('select', {
        className: 'cui-well-input cui-editor-select',
        value: editor.folder || 'coords',
        onChange: e => updateField({ folder: e.target.value }),
      }, folderList.map(f => h('option', { key: f.id, value: f.id }, `${bi('抽屉', 'Drawer')}: ${f.label}`))),
      h('select', {
        className: 'cui-well-input cui-editor-select cui-editor-select-sm',
        value: editor.paperclip || 'silver',
        onChange: e => updateField({ paperclip: e.target.value }),
      },
        h('option', { value: 'gold' }, bi('重要度：核心', 'Priority: Core')),
        h('option', { value: 'silver' }, bi('重要度：常用', 'Priority: Normal')),
        h('option', { value: 'copper' }, bi('重要度：已过时', 'Priority: Outdated')),
      ),
    ),
    h('input', {
      className: 'cui-well-input cui-editor-title-input',
      placeholder: bi('输入档案标题…', 'Document title…'),
      value: editor.title || '',
      onChange: e => updateField({ title: e.target.value }),
    }),
    h('input', {
      className: 'cui-well-input',
      placeholder: bi('一句话简介（可不填）…', 'One-line summary (optional)…'),
      value: editor.summary || '',
      onChange: e => updateField({ summary: e.target.value }),
    }),
    h('textarea', {
      className: 'cui-well-input cui-editor-textarea',
      rows: 5,
      placeholder: bi('输入正文内容（支持 ## 小标题分段）…', 'Body content (Markdown supported)…'),
      value: editor.body || '',
      onChange: e => updateField({ body: e.target.value }),
    }),
    h('input', {
      className: 'cui-well-input',
      placeholder: bi('关键词标签，用逗号隔开…', 'Tags, comma-separated…'),
      value: editor.tags || '',
      onChange: e => updateField({ tags: e.target.value }),
    }),
    h(
      'div',
      { className: 'cui-editor-foot' },
      h('button', { type: 'button', className: 'cui-btn', onClick: () => patch({ archiveEditor: null }) }, bi('取消', 'Cancel')),
      h('button', {
        type: 'button',
        className: 'cui-btn',
        'data-tone': 'primary',
        disabled: !(editor.title || '').trim() && !(editor.body || '').trim(),
        onClick: () => void saveDossier(),
      }, isEdit ? bi('保存', 'Save') : bi('存到档案柜', 'Save to Vault')),
    ),
  )
}

export function CuiColdVaultView({ view, query = '', isBoundSession = false }) {
  const [expandedId, setExpandedId] = React.useState('')
  const [confirmDelId, setConfirmDelId] = React.useState('')

  React.useEffect(() => {
    void loadArchives(false, '', 'precipitated')
  }, [view.sessionId])

  React.useEffect(() => {
    if (!confirmDelId) return undefined
    const timer = setTimeout(() => setConfirmDelId(''), 3000)
    return () => clearTimeout(timer)
  }, [confirmDelId])

  const precipList = Array.isArray(view.archivePrecipitated) ? view.archivePrecipitated : []
  const folders = Array.isArray(view.globalVaultFolders) && view.globalVaultFolders.length
    ? view.globalVaultFolders
    : (Array.isArray(view.archiveFolders) ? view.archiveFolders : [])
  const flippedSet = React.useMemo(
    () => new Set(Array.isArray(view.flippedPrecipitatedIds) ? view.flippedPrecipitatedIds : []),
    [view.flippedPrecipitatedIds],
  )

  const qLower = String(query || '').trim().toLowerCase()
  const filtered = React.useMemo(() => {
    return precipList
      .filter(p => p && p.id && cuiDocMatchQuery(p, qLower))
      .slice()
      .sort((a, b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0))
  }, [precipList, qLower])

  const toggleExpand = p => {
    const opening = expandedId !== p.id
    setExpandedId(opening ? p.id : '')
    if (opening) {
      const detail = view.archiveDetails && view.archiveDetails[p.id]
      if (!detail) void loadArchiveDetail(p.id, false, { precipitated: true })
    }
  }

  const handleDelete = async p => {
    if (confirmDelId !== p.id) {
      setConfirmDelId(p.id)
      return
    }
    setConfirmDelId('')
    await mutateArchiveApi(
      { op: 'deletePrecipitated', id: p.id, vaultScope: 'precipitated' },
      bi(`已永久删除《${clampTitle(p.title, 20)}》`, `Deleted "${clampTitle(p.title, 20)}"`),
    )
  }

  if (!filtered.length) {
    return h(
      'div',
      { className: 'cui-empty', 'data-cui-cold-vault': '1' },
      h('div', { style: { fontSize: 12, color: 'var(--cui-muted)' } },
        precipList.length === 0
          ? bi('冷藏库还是空的。可以把全局档案里长期不改的经验转到这里。', 'Cold vault is empty. Archive long-term global docs here.')
          : bi('没有找到匹配的冷藏档案', 'No matching archived dossiers')),
    )
  }

  return h(
    'div',
    { className: 'cui-list cui-doc-list', 'data-cui-cold-vault': '1' },
    filtered.map(p => {
      const isExpanded = expandedId === p.id
      const isFlipped = flippedSet.has(p.id)
      const detail = (view.archiveDetails && view.archiveDetails[p.id]) || null
      const tags = (Array.isArray(p.hookKeywords) && p.hookKeywords.length
        ? p.hookKeywords
        : (Array.isArray(p.tags) ? p.tags : [])
      ).filter(Boolean).slice(0, 4)
      const drawerLabel = cuiResolveColdDrawerLabel(p.folder || p.category, folders)
      const preview = String(p.summary || p.hookCue || '').trim()
      const points = detail && Array.isArray(detail.points) ? detail.points : []
      const bodyText = String((detail && (detail.body || detail.summary)) || p.body || p.summary || '').trim()
      const isConfirmDel = confirmDelId === p.id

      return h(
        'article',
        {
          key: p.id,
          className: 'cui-card cui-doc-dossier',
          'data-cat': isFlipped ? 'desktop' : 'cold',
          'data-expanded': isExpanded ? '1' : '0',
          'data-cui-cold-card': p.id,
        },
        h(
          'div',
          { className: 'cui-doc-ribbon', onClick: () => toggleExpand(p) },
          h(
            'div',
            { className: 'cui-doc-ribbon-left' },
            h('span', { className: 'cui-doc-kind', 'data-cat': isFlipped ? 'desktop' : 'cold' },
              h('span', { className: 'cui-doc-kind-dot', 'data-cat': isFlipped ? 'desktop' : 'cold', 'aria-hidden': 'true' }),
              isFlipped ? bi('桌面在用', 'On Desk') : bi('冷藏', 'Cold')),
            drawerLabel ? h('span', { className: 'cui-doc-tag' }, drawerLabel) : null,
            tags.map(tg => h('span', { key: tg, className: 'cui-doc-tag' }, `#${tg}`)),
          ),
          h(
            'div',
            { className: 'cui-doc-ribbon-actions', onClick: e => e.stopPropagation() },
            h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-cui-tip': bi('单次递给主对话参考，不占桌面槽位', 'Relay to @lead once'),
              onClick: () => openArchiveRelayModal([{ id: p.id, vaultScope: 'precipitated', title: p.title }]),
            }, bi('递话', 'Relay')),
            h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-tone': isFlipped ? 'success' : 'cyan',
              disabled: !isFlipped && !isBoundSession,
              onClick: () => void mutateArchiveApi(
                { op: isFlipped ? 'sealBack' : 'flipOut', id: p.id, vaultScope: 'precipitated' },
                isFlipped ? bi('已放回冷藏库', 'Returned to Cold Vault') : bi('已放到认知桌面', 'Pinned to Desk'),
              ),
            }, isFlipped ? bi('放回冷库', 'Seal') : bi('放上桌面', 'Pin')),
          ),
        ),
        h(
          'div',
          { className: 'cui-card-head', style: { paddingTop: 7, cursor: 'pointer' }, onClick: () => toggleExpand(p) },
          h('div', { className: 'cui-card-title cui-doc-title' }, p.title || p.id),
          !isExpanded && preview ? h('div', { className: 'cui-doc-summary' }, preview) : null,
          (p.updatedAt || p.hookCue)
            ? h('div', { className: 'cui-doc-footmeta' },
                p.hookCue && p.hookCue !== preview ? h('span', null, p.hookCue) : null,
                p.updatedAt ? h('span', null, timeLabel(p.updatedAt)) : null)
            : null,
        ),
        isExpanded
          ? h(
              'div',
              { className: 'cui-well-box', onClick: e => e.stopPropagation() },
              !detail && !preview
                ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-faint)' } }, bi('正在读取冷藏卷宗…', 'Loading archived dossier…'))
                : points.length > 0
                  ? h('div', { className: 'cui-well-body cui-cold-points' },
                      points.map((pt, pidx) => h('div', { key: pidx, className: 'cui-cold-point' },
                        h('strong', null, `• ${pt.title}：`),
                        h('span', null, pt.detail || pt.cue || ''))))
                  : h(CuiMarkdownBody, {
                      text: bodyText,
                      className: 'cui-well-body',
                      dedupeTitle: p.title || '',
                      allowRawToggle: true,
                    }),
              h(
                'div',
                { className: 'cui-well-actions' },
                h(
                  'div',
                  { className: 'cui-btn-group' },
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': 'primary',
                    onClick: () => openArchiveRelayModal([{ id: p.id, vaultScope: 'precipitated', title: p.title }]),
                  }, bi('递给主对话', 'Relay')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': isFlipped ? 'success' : 'cyan',
                    disabled: !isFlipped && !isBoundSession,
                    onClick: () => void mutateArchiveApi(
                      { op: isFlipped ? 'sealBack' : 'flipOut', id: p.id, vaultScope: 'precipitated' },
                      isFlipped ? bi('已放回冷藏库', 'Returned to Cold Vault') : bi('已放到认知桌面', 'Pinned to Desk'),
                    ),
                  }, isFlipped ? bi('放回冷库', 'Seal Back') : bi('放上桌面', 'Pin Desk')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    onClick: () => void mutateArchiveApi(
                      { op: 'pullPrecipitated', id: p.id, targetScope: 'global', vaultScope: 'precipitated' },
                      bi('已恢复到全局档案柜', 'Restored to Global Vault'),
                    ),
                  }, bi('恢复到全局', 'To Global')),
                  isBoundSession
                    ? h('button', {
                        type: 'button',
                        className: 'cui-btn',
                        onClick: () => void mutateArchiveApi(
                          { op: 'pullPrecipitated', id: p.id, targetScope: 'session', vaultScope: 'precipitated' },
                          bi('已复制到本局档案柜', 'Copied to Session Vault'),
                        ),
                      }, bi('复制到本局', 'To Session'))
                    : null,
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': isConfirmDel ? 'danger' : undefined,
                    'data-cui-cold-delete': p.id,
                    onClick: () => void handleDelete(p),
                  }, isConfirmDel ? bi('确认删除?', 'Confirm?') : bi('删除', 'Delete')),
                ),
                p.updatedAt
                  ? h('span', { style: { fontSize: 10.5, fontFamily: 'var(--cui-font-mono)', color: 'var(--cui-faint)' } }, timeLabel(p.updatedAt))
                  : null,
              ),
            )
          : null,
      )
    }),
  )
}

export function CuiVoiceNotesView({
  view,
  themeId,
  isBoundSession = false,
  folderOptions = [],
  expandedId = '',
  onToggleExpand,
  onRelay,
  onToggleDesktop,
  onEdit,
  onArchive,
  onBack,
}) {
  const [busyDigest, setBusyDigest] = React.useState(false)
  const [showPath, setShowPath] = React.useState(false)

  React.useEffect(() => {
    void fetchVoiceInboxApi()
    void loadArchives(false, '', 'global')
    if (isBoundSession) void loadArchives(false, '', 'session')
  }, [view.sessionId, isBoundSession])

  const vData = (view.voiceInboxData && typeof view.voiceInboxData === 'object') ? view.voiceInboxData : null
  const vPending = Array.isArray(vData?.pending) ? vData.pending : []
  const vPendingCount = Number(vData?.pendingCount ?? vPending.length) || 0
  const vProcessedCount = Number(vData?.processedCount) || 0
  const qLower = String(view.archiveQuery || '').trim().toLowerCase()

  const noteDocs = React.useMemo(() => {
    const out = []
    const seen = new Set()
    const pushItem = (it, scopeName) => {
      if (!it || !it.id || it.supersededBy || !cuiIsVoiceNoteArchive(it)) return
      const key = `${scopeName}:${it.id}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({ ...it, _scope: scopeName })
    }
    const gList = Array.isArray(view.globalVaultItems) ? view.globalVaultItems : []
    const sList = isBoundSession && Array.isArray(view.archiveItems) ? view.archiveItems : []
    for (const it of gList) pushItem(it, 'global')
    for (const it of sList) pushItem(it, 'session')
    return out
      .filter(it => cuiDocMatchQuery(it, qLower))
      .sort((a, b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0))
  }, [view.globalVaultItems, view.archiveItems, isBoundSession, qLower])

  const runDreamDigest = async () => {
    if (busyDigest) return
    setBusyDigest(true)
    try {
      const res = await dreamDigestVoiceInboxApi()
      await Promise.all([
        fetchVoiceInboxApi(),
        loadArchives(true, '', 'global'),
        ...(isBoundSession ? [loadArchives(true, '', 'session')] : []),
      ])
      if (res && res.ok) {
        patch({
          notice: res.voiceProcessed > 0
            ? bi(`梦境整理完成：消化 ${res.voiceProcessed} 条语音手记`, `Digested ${res.voiceProcessed} voice note(s)`)
            : bi('当前没有待整理的语音手记', 'Voice Inbox is already clean'),
        })
      }
    } finally {
      setBusyDigest(false)
    }
  }

  return h(
    React.Fragment,
    null,
    h(
      'div',
      { className: 'cui-toolbar', 'data-cui-voice-toolbar': '1' },
      h('button', {
        type: 'button',
        className: 'cui-btn',
        onClick: onBack,
      }, bi('← 返回在用', '← Back')),
      h('input', {
        className: 'cui-well-input',
        placeholder: bi('检索语音手记文稿…', 'Search voice notes…'),
        value: view.archiveQuery || '',
        onChange: e => patch({ archiveQuery: e.target.value }),
      }),
      vPendingCount > 0
        ? h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            disabled: busyDigest,
            onClick: () => void runDreamDigest(),
          }, busyDigest ? bi('整理中…', 'Digesting…') : bi('梦境整理', 'Digest'))
        : null,
      h('button', {
        type: 'button',
        className: 'cui-btn',
        onClick: () => patch({
          archiveEditor: {
            mode: 'create',
            vaultScope: 'global',
            title: '',
            summary: '',
            folder: 'inbox',
            paperclip: 'silver',
            tags: '语音手记',
            body: '',
          },
        }),
      }, bi('+ 写手记', '+ Note')),
    ),

    view.archiveEditor
      ? h('div', { style: { marginBottom: 8 } },
          h(CuiArchiveEditorCard, {
            folders: folderOptions,
            editor: view.archiveEditor,
            defaultScope: 'global',
          }))
      : null,

    h(
      'section',
      { className: 'cui-card cui-voice-inbox-card', 'data-cui-voice-inbox': '1' },
      h(
        'div',
        { className: 'cui-voice-inbox-head' },
        h(
          'div',
          { className: 'cui-voice-inbox-title' },
          h(Icon, { name: 'mic', size: 13 }),
          h('strong', null, bi('待整理语音收件区', 'Pending Voice Inbox')),
          h('span', { className: 'cui-doc-tag' }, bi(`待整理 ${vPendingCount} · 已消化 ${vProcessedCount}`, `${vPendingCount} pending · ${vProcessedCount} done`)),
        ),
        vData && vData.dir
          ? h('button', {
              type: 'button',
              className: 'cui-btn',
              onClick: () => setShowPath(v => !v),
            }, showPath ? bi('隐藏路径', 'Hide path') : bi('文件位置', 'Folder'))
          : null,
      ),
      showPath && vData && vData.dir
        ? h('div', { className: 'cui-voice-inbox-path' }, `${bi('存放目录：', 'Directory: ')}${vData.dir}`)
        : null,
      vData && vData.lastDigest && vData.lastDigest.processedCount > 0
        ? h('div', { className: 'cui-voice-inbox-meta' },
            bi(`最近整理：消化 ${vData.lastDigest.processedCount} 条 → ${(vData.lastDigest.targets || []).join(' · ')}`,
              `Last digest: ${vData.lastDigest.processedCount} → ${(vData.lastDigest.targets || []).join(' · ')}`))
        : null,
      vPending.length > 0
        ? h(
            'div',
            { className: 'cui-voice-inbox-list' },
            vPending.map(row =>
              h(
                'div',
                { key: row.id, className: 'cui-voice-inbox-row' },
                h(
                  'div',
                  { className: 'cui-voice-inbox-body' },
                  h('div', { className: 'cui-voice-inbox-tags' },
                    h('span', { className: 'cui-doc-tag' }, row.mode === 'voice_chat' ? bi('语音唠嗑', 'Voice Chat') : bi('语音输入', 'Dictation')),
                    row.provider ? h('span', { className: 'cui-voice-inbox-provider' }, row.provider) : null),
                  h('div', { className: 'cui-voice-inbox-text' }, row.preview || ''),
                  row.replyPreview ? h('div', { className: 'cui-voice-inbox-reply' }, `↳ ${row.replyPreview}`) : null,
                ),
                h('button', {
                  type: 'button',
                  className: 'cui-btn',
                  'data-tone': 'danger',
                  'aria-label': bi('删除语音记录', 'Delete voice transcript'),
                  onClick: () => void deleteVoiceInboxApi(row.id),
                }, h(Icon, { name: 'trash', size: 12 })),
              )),
          )
        : h('div', { className: 'cui-voice-inbox-empty' },
            bi('暂无待整理语音；语音对话或听写内容暂存此处，整理后归入下方文稿。',
              'No pending transcripts. Voice memos queue here until digested below.')),
    ),

    h(
      'div',
      { className: 'cui-voice-section-head' },
      h('span', null, bi(`已归档手记文稿 (${noteDocs.length})`, `Voice Manuscripts (${noteDocs.length})`)),
    ),
    noteDocs.length === 0
      ? h('div', { className: 'cui-empty' },
          h('div', { style: { fontSize: 12, color: 'var(--cui-muted)' } },
            qLower
              ? bi('没有找到匹配的手记文稿', 'No matching voice manuscripts')
              : bi('暂无已归档语音手记；可通过语音对话后整理，或点「+ 写手记」新增。',
                  'No archived voice manuscripts yet.')))
      : h(CuiDocsListRenderer, {
          themeId,
          docs: noteDocs,
          detailsMap: view.archiveDetails || {},
          expandedId,
          isBoundSession,
          onToggleExpand,
          onRelay,
          onToggleDesktop,
          onEdit,
          onArchive,
        }),
  )
}
