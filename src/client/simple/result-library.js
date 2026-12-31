// @ts-check
import { bi } from '../i18n.js'
import { Icon } from '../components/common.js'
import { React, h } from '../react-runtime.js'
import { store, patch, focusSecInput } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { saveBlobDownload } from './download-fallback.js'
import { resultSlice, resultDocument } from './result-output.js'

const RESULT_EXT_MIME = { csv: 'text/csv', md: 'text/markdown', html: 'text/html' }
const CTX_MENU_WIDTH = 196
const CTX_MENU_HEIGHT_EST = 320

function buildLibrarySummaryFromBooks(books) {
  const list = Array.isArray(books) ? books : []
  const curatedFilePaths = []
  const seen = new Set()
  for (const b of list) {
    const rel = b?.bookKind === 'file' ? String(b?.fileRef?.relPath || '').trim() : ''
    if (rel && !seen.has(rel)) {
      seen.add(rel)
      curatedFilePaths.push(rel)
    }
  }
  return { count: list.length, curatedFilePaths }
}

function patchLibrarySummary(nextSummary) {
  if (!nextSummary) return {}
  return {
    chiefMeta: { ...(store.chiefMeta || {}), librarySummary: nextSummary },
    ...(store.secView ? { secView: { ...store.secView, librarySummary: nextSummary } } : {}),
  }
}

function formatLibraryFileSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0)
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
  return (n / (1024 * 1024)).toFixed(2) + ' MB'
}

function libraryFileIcon(kind) {
  if (kind === 'web') return 'globe'
  if (kind === 'image') return 'image'
  if (kind === 'data') return 'layers'
  return 'fileText'
}

let librarySeq = 0

/**
 * @param {string} action
 * @param {any} [book]
 * @param {number} [version]
 * @param {any} [state]
 * @param {{ title?: string, relPath?: string, openForEdit?: boolean }} [extra]
 */
export async function accessResults(action, book, version, state, extra) {
  const sid = store.sessionId, epoch = store.sessionEpoch
  if (!sid || store.chiefMeta?.sessionEnabled === false || store.uiExperienceMode === 'expert') return false
  const seq = ++librarySeq
  const current = () => seq === librarySeq && sid === store.sessionId && epoch === store.sessionEpoch &&
    store.chiefMeta?.sessionEnabled !== false && store.uiExperienceMode !== 'expert'
  try {
    /** @type {Record<string, any>} */
    const payload = { action, id: book?.id, revision: book?.revision, version, state }
    if (action === 'rename' && extra?.title !== undefined) payload.title = extra.title
    if (action === 'curate_file') {
      payload.relPath = extra?.relPath || ''
      if (extra?.title !== undefined) payload.title = extra.title
    }
    if (action === 'uncurate_file') {
      payload.relPath = extra?.relPath || ''
    }
    let res
    try {
      res = await callChiefAction(sid, 'result_library', { library: payload })
    } catch (primaryErr) {
      if (action !== 'uncurate_file' || primaryErr?.status !== 400) throw primaryErr
      res = { ok: false, error: primaryErr && typeof primaryErr === 'object' && 'message' in primaryErr ? String(primaryErr.message) : String(primaryErr) }
    }
    if (!current()) return false
    if (action === 'uncurate_file' && !res?.ok && res?.error === '不支持的作品操作') {
      const targetRel = String(extra?.relPath || '').trim().replace(/\\/g, '/').replace(/^\.\//, '')
      if (!targetRel || targetRel.split('/').some(part => !part || part === '.' || part === '..')) throw Error('文件路径无效')
      const listRes = await callChiefAction(sid, 'result_library', { library: { action: 'list' } })
      if (!current()) return false
      if (!listRes?.ok) throw Error(listRes?.error || res?.error || '无法读取作品库')
      if (!Array.isArray(listRes.books)) throw Error('无法读取作品库')
      let books = listRes.books
      const matches = books.filter(b => b && b.bookKind === 'file' && String(b.fileRef?.relPath || '').trim().replace(/\\/g, '/').replace(/^\.\//, '') === targetRel)
      for (const m of matches) {
        const delRes = await callChiefAction(sid, 'result_library', {
          library: { action: 'delete', id: m.id, revision: m.revision, version: m.head },
        })
        if (!current()) return false
        if (!delRes?.ok) throw Error(delRes?.error || '无法移出作品')
        if (Array.isArray(delRes.books)) books = delRes.books
        else books = books.filter(x => x?.id !== m.id)
      }
      res = { ok: true, books, removed: matches.length > 0 }
    }
    if (!res?.ok) throw Error(res?.error || '无法读取作品库')
    if (action === 'list') {
      const books = Array.isArray(res.books) ? res.books : []
      patch({
        c4Shelf: { sid, books },
        ...patchLibrarySummary(buildLibrarySummaryFromBooks(books)),
      })
      return true
    }
    if (action === 'curate_file') {
      const books = Array.isArray(res.books) ? res.books : []
      const nextPatch = /** @type {Record<string, any>} */ ({
        ...patchLibrarySummary(buildLibrarySummaryFromBooks(books)),
        notice: res.alreadyCurated ? bi('已更新作品库收录', 'Library entry updated') : bi('已收入作品库', 'Saved to library'),
      })
      if (store.c4Shelf?.sid === sid) {
        nextPatch.c4Shelf = { sid, books }
      }
      patch(nextPatch)
      return true
    }
    if (action === 'uncurate_file') {
      const books = Array.isArray(res.books) ? res.books : []
      const nextPatch = /** @type {Record<string, any>} */ ({
        ...patchLibrarySummary(buildLibrarySummaryFromBooks(books)),
        notice: bi('已移出作品库', 'Removed from library'),
      })
      if (store.c4Shelf?.sid === sid) {
        nextPatch.c4Shelf = { sid, books }
      }
      patch(nextPatch)
      return true
    }
    if (action === 'rename') {
      const books = Array.isArray(res.books) ? res.books : (store.c4Shelf?.books || [])
      const nextPatch = /** @type {Record<string, any>} */ ({
        c4Shelf: { sid, books },
        notice: '已重命名作品',
      })
      if (store.c4Output?.book?.id === book?.id && res.book) {
        nextPatch.c4Output = {
          ...store.c4Output,
          book: res.book,
          spec: store.c4Output.spec ? { ...store.c4Output.spec, title: res.book.title } : store.c4Output.spec,
        }
      }
      patch(nextPatch)
      return true
    }
    if (action === 'delete') {
      const books = Array.isArray(res.books) ? res.books : []
      const nextPatch = /** @type {Record<string, any>} */ ({
        c4Shelf: { sid, books },
        ...patchLibrarySummary(buildLibrarySummaryFromBooks(books)),
        notice: book?.bookKind === 'file' ? bi('已移出作品库', 'Removed from library') : '已删除作品',
      })
      if (store.c4Output?.book?.id === book?.id) {
        nextPatch.c4Output = null
      }
      patch(nextPatch)
      return true
    }
    if (action === 'open' && res.bookKind === 'file' && res.fileRef?.relPath) {
      await callChiefAction(sid, 'deliver_file_open', { relPath: res.fileRef.relPath, action: 'open', appId: 'default' })
      if (!current()) return false
      patch({ notice: bi(`已打开：${res.fileRef.name || res.book?.title || ''}`, `Opened: ${res.fileRef.name || res.book?.title || ''}`) })
      return true
    }
    const openForEdit = Boolean(action === 'open' && extra?.openForEdit)
    patch({
      c4Shelf: null,
      c4Output: {
        sid,
        id: Date.now(),
        book: res.book,
        version: res.version,
        trace: res.trace,
        comparison: res.comparison,
        focus: res.intent?.focus,
        journey: res.intent?.journey,
        spec: res.spec,
        state: res.state,
        edit: openForEdit,
      },
    })
    if (openForEdit) focusSecInput()
    return true
  } catch (e) {
    const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e)
    if (current()) {
      if (action === 'rename' || action === 'delete' || action === 'curate_file' || action === 'uncurate_file') {
        patch({ notice: msg || '操作失败，请重试' })
      } else {
        patch({ notice: msg, c4Shelf: { sid, error: '操作失败，请重新打开作品库。已有版本未被覆盖。', books: [] } })
      }
    }
    return false
  }
}

/**
 * @param {any} book
 */
export async function exportShelfBook(book) {
  const sid = store.sessionId
  if (!sid || !book?.id || store.chiefMeta?.sessionEnabled === false || store.uiExperienceMode === 'expert') return false
  try {
    const opened = await callChiefAction(sid, 'result_library', {
      library: { action: 'open', id: book.id, revision: book.revision, version: book.head },
    })
    if (!opened?.ok || !opened.spec) throw Error(opened?.error || '无法读取作品内容')
    const spec = opened.spec
    const st = opened.state || {}
    const format = ['html', 'csv', 'md'].includes(st.format) ? st.format : (['html', 'csv', 'md'].includes(spec.format) ? spec.format : 'html')
    const view = st.view && spec.views?.includes(st.view) ? st.view : (spec.views?.[0] || 'table')
    const slice = resultSlice(spec, st.filter || '', st.order || 0, st.selected || [], st.group || '')
    const trail = opened.intent?.journey || []
    const content = resultDocument(spec, slice, format, view, trail)
    const safeStem = String(spec.title || book.title || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/^[.\s]+/, '').trim().slice(0, 40) || 'chief-result'
    const filename = safeStem + '.' + format
    try {
      const saved = await callChiefAction(sid, 'export_result_file', { filename, content })
      if (saved?.ok && saved.savedName) {
        patch({ notice: '已保存到下载文件夹：' + saved.savedName })
        return true
      }
    } catch {}
    saveBlobDownload(new Blob([content], { type: (RESULT_EXT_MIME[format] || 'text/plain') + ';charset=utf-8' }), filename)
    patch({ notice: '已导出文件：' + filename })
    return true
  } catch (e) {
    const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e)
    patch({ notice: '导出失败：' + msg })
    return false
  }
}

/**
 * @param {string} text
 */
async function copyBookTitle(text) {
  const clean = String(text || '').trim()
  if (!clean) return
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(clean)
      patch({ notice: '已复制作品标题' })
      return
    }
  } catch {}
  try {
    const ta = document.createElement('textarea')
    ta.value = clean
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    patch({ notice: '已复制作品标题' })
  } catch {
    patch({ notice: '无法访问剪贴板' })
  }
}

/**
 * @param {number} rawX
 * @param {number} rawY
 */
function clampMenuCoords(rawX, rawY) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720
  const x = Math.max(8, Math.min(rawX, vw - CTX_MENU_WIDTH - 8))
  const y = Math.max(8, Math.min(rawY, vh - CTX_MENU_HEIGHT_EST - 8))
  return { x, y }
}

export function ResultShelf({ shelf, deliveredFiles = [], v3Theme = '', onClose = null }) {
  const [search, setSearch] = React.useState('')
  const [menu, setMenu] = React.useState(/** @type {{ id: string, x: number, y: number } | null} */ (null))
  const [confirmDeleteId, setConfirmDeleteId] = React.useState('')
  const [renamingId, setRenamingId] = React.useState('')
  const [renameDraft, setRenameDraft] = React.useState('')
  const [busyId, setBusyId] = React.useState('')
  const [curatingAll, setCuratingAll] = React.useState(false)
  const backdropRef = React.useRef(/** @type {HTMLDivElement | null} */ (null))
  const menuRef = React.useRef(/** @type {HTMLDivElement | null} */ (null))
  const renameInputRef = React.useRef(/** @type {HTMLInputElement | null} */ (null))

  const handleClose = React.useCallback(() => {
    if (typeof onClose === 'function') onClose()
    else patch({ c4Shelf: null })
  }, [onClose])

  React.useLayoutEffect(() => {
    const el = /** @type {any} */ (backdropRef.current)
    if (!el || typeof el.showPopover !== 'function') return undefined
    try {
      if (!el.matches || !el.matches(':popover-open')) el.showPopover()
    } catch {}
    return () => {
      try {
        if (typeof el.hidePopover === 'function' && (!el.matches || el.matches(':popover-open'))) el.hidePopover()
      } catch {}
    }
  }, [])

  React.useEffect(() => {
    if (menu || typeof document === 'undefined') return undefined
    const onEsc = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleClose()
      }
    }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [menu, handleClose])

  const closeMenu = React.useCallback(() => {
    setMenu(null)
    setConfirmDeleteId('')
  }, [])

  React.useEffect(() => {
    if (!menu || typeof document === 'undefined') return undefined
    const onMouseDown = (/** @type {MouseEvent} */ e) => {
      const target = /** @type {Node | null} */ (e.target)
      if (menuRef.current && target && menuRef.current.contains(target)) return
      if (target && typeof /** @type {any} */ (target).closest === 'function' && /** @type {Element} */ (target).closest('.c4-entry-more')) return
      closeMenu()
    }
    const onKeyDown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeMenu()
      }
    }
    const onScroll = () => closeMenu()
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [menu, closeMenu])

  React.useLayoutEffect(() => {
    const el = /** @type {any} */ (menuRef.current)
    if (!menu || !el || typeof el.showPopover !== 'function') return undefined
    try {
      if (!el.matches || !el.matches(':popover-open')) el.showPopover()
    } catch {}
    return () => {
      try {
        if (typeof el.hidePopover === 'function' && (!el.matches || el.matches(':popover-open'))) el.hidePopover()
      } catch {}
    }
  }, [Boolean(menu), menu?.id])

  React.useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [renamingId])

  const openMenuAt = (/** @type {any} */ book, /** @type {number} */ rawX, /** @type {number} */ rawY) => {
    const pos = clampMenuCoords(rawX, rawY)
    setConfirmDeleteId('')
    setMenu({ id: book.id, x: pos.x, y: pos.y })
  }

  const startRename = (/** @type {any} */ book) => {
    closeMenu()
    setRenamingId(book.id)
    setRenameDraft(String(book.title || ''))
  }

  const cancelRename = () => {
    setRenamingId('')
    setRenameDraft('')
  }

  const submitRename = async (/** @type {any} */ book) => {
    const clean = String(renameDraft || '').replace(/\s+/g, ' ').trim()
    if (!clean) return
    if (clean === book.title) {
      cancelRename()
      return
    }
    setBusyId(book.id)
    const ok = await accessResults('rename', book, book.head, undefined, { title: clean })
    setBusyId('')
    if (ok) cancelRename()
  }

  const books = shelf.books.filter(b => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const hist = Array.isArray(b?.history) ? b.history : []
    const rel = b?.fileRef?.relPath || ''
    return String(b?.title || '').toLowerCase().includes(q)
      || String(rel).toLowerCase().includes(q)
      || hist.some(v => String(v?.title || '').toLowerCase().includes(q))
  })
  const curatedRelSet = new Set(shelf.books.filter(b => b?.bookKind === 'file' && b?.fileRef?.relPath).map(b => b.fileRef.relPath))
  const pendingDelivered = (Array.isArray(deliveredFiles) ? deliveredFiles : []).filter(f => f && f.relPath && f.name && !curatedRelSet.has(f.relPath))
  const menuBook = menu ? shelf.books.find(b => b.id === menu.id) : null
  const isFileMenuBook = Boolean(menuBook && menuBook.bookKind === 'file' && menuBook.fileRef?.relPath)

  const handleCurateOne = async (/** @type {any} */ f) => {
    if (!f?.relPath) return
    const sid = store.sessionId
    const epoch = store.sessionEpoch
    setBusyId(f.relPath)
    try {
      await accessResults('curate_file', null, undefined, undefined, { relPath: f.relPath, title: f.name })
    } finally {
      if (sid === store.sessionId && epoch === store.sessionEpoch) setBusyId('')
    }
  }

  const handleCurateAll = async () => {
    if (!pendingDelivered.length || curatingAll) return
    const { sessionId, sessionEpoch } = store
    setCuratingAll(true)
    for (const f of pendingDelivered) {
      if (sessionId !== store.sessionId || sessionEpoch !== store.sessionEpoch) break
      if (!await accessResults('curate_file', null, undefined, undefined, { relPath: f.relPath, title: f.name })) break
    }
    setCuratingAll(false)
  }

  const openFileAction = async (/** @type {any} */ relPath, /** @type {'open' | 'reveal' | 'download'} */ op, /** @type {string} */ fallbackName = '') => {
    const sid = store.sessionId
    const epoch = store.sessionEpoch
    if (!sid || !relPath) return
    const isCurrent = () => sid === store.sessionId && epoch === store.sessionEpoch
    try {
      if (op === 'download') {
        const res = await callChiefAction(sid, 'deliver_file', { relPath, saveToDownloads: true })
        if (!isCurrent()) return
        if (res?.ok && res.savedName) patch({ notice: bi(`已保存到下载文件夹：${res.savedName}`, `Saved to Downloads: ${res.savedName}`) })
        else if (!res?.ok) patch({ notice: res?.error || bi('保存失败', 'Save failed') })
      } else {
        const res = await callChiefAction(sid, 'deliver_file_open', { relPath, action: op, appId: 'default' })
        if (!isCurrent()) return
        if (!res?.ok) patch({ notice: res?.error || bi('打开失败', 'Open failed') })
        else if (op === 'reveal') patch({ notice: bi(`已在文件夹中定位：${fallbackName || relPath}`, `Revealed: ${fallbackName || relPath}`) })
      }
    } catch (err) {
      if (isCurrent()) patch({ notice: String((err && err.message) || err || bi('操作失败', 'Action failed')) })
    }
  }

  return h('div', {
    ref: backdropRef,
    popover: 'manual',
    className: 'c4-shelf-backdrop',
    'data-c4-shelf-modal': '1',
    'data-cui-theme': v3Theme || '',
    onClick: e => { if (e.target === e.currentTarget) handleClose() },
  },
  h('section', { className: 'c4-shelf c4-shelf-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': bi('本对话的作品', 'Session library') },
    h('div', { className: 'c4-shelf-head' },
      h('strong', { className: 'c4-shelf-title' }, bi('本对话的作品 · ' + shelf.books.length, 'Session library · ' + shelf.books.length)),
      h('button', {
        type: 'button',
        className: 'c4-shelf-back',
        'aria-label': bi('关闭作品库', 'Close library'),
        title: bi('关闭 (Esc)', 'Close (Esc)'),
        onClick: handleClose,
      }, h(Icon, { name: 'x', size: 15 }))),
    !shelf.error && pendingDelivered.length > 0 && h('div', { className: 'c4-shelf-curate-bar', 'data-c4-shelf-curate-bar': '1' },
      h('div', { className: 'c4-shelf-curate-head' },
        h('span', null, bi(`本对话有 ${pendingDelivered.length} 份已交付成品尚未收录`, `${pendingDelivered.length} delivered file(s) not yet saved`)),
        h('button', {
          type: 'button',
          className: 'c4-shelf-curate-all',
          'data-c4-shelf-curate-all': '1',
          disabled: Boolean(curatingAll || busyId),
          onClick: () => void handleCurateAll(),
        }, curatingAll ? bi('收录中…', 'Saving…') : bi('全部收录', 'Save all'))),
      h('div', { className: 'c4-shelf-curate-chips' },
        pendingDelivered.slice(0, 6).map(f => h('button', {
          key: f.relPath,
          type: 'button',
          className: 'c4-shelf-curate-chip',
          disabled: Boolean(curatingAll || busyId === f.relPath),
          title: bi(`收录 ${f.relPath}`, `Save ${f.relPath}`),
          onClick: () => void handleCurateOne(f),
        }, h(Icon, { name: libraryFileIcon(f.kind), size: 12 }), h('span', null, f.name), h('em', null, bi('收录', 'Save')))))),
    shelf.error
      ? h('p', { role: 'alert', className: 'c4-shelf-empty' }, shelf.error)
      : (!shelf.books.length
          ? h('p', { className: 'c4-shelf-empty' }, pendingDelivered.length > 0 ? bi('点击上方「全部收录」或单文件即可收录', 'Use the button above to save delivered files here') : bi('还没有保存的通用作品', 'No saved works yet'))
          : h('input', {
              type: 'search',
              className: 'c4-shelf-search',
              'aria-label': bi('按作品名搜索', 'Search works'),
              placeholder: bi('按作品名搜索', 'Search works'),
              value: search,
              onChange: e => setSearch(e.target.value),
            })),
    h('div', { className: 'c4-shelf-list', role: 'list' },
      books.map(b => {
        const isRenaming = renamingId === b.id
        const isMenuOpen = Boolean(menu && menu.id === b.id)
        const isBusy = busyId === b.id
        const updatedAt = b.history?.at(-1)?.at
        const dateStr = updatedAt ? new Date(updatedAt).toLocaleDateString() : ''
        const isFileBook = Boolean(b.bookKind === 'file' && b.fileRef?.relPath)
        const entryIcon = isFileBook ? libraryFileIcon(b.fileRef.kind) : 'fileText'
        const entrySub = isFileBook
          ? [bi('成品文件', 'File'), formatLibraryFileSize(b.fileRef.size), b.fileRef.relPath !== b.title ? b.fileRef.relPath : ''].filter(Boolean).join(' · ')
          : ('V' + b.head + ' · ' + bi((Array.isArray(b.history) ? b.history.length : 0) + ' 个版本', (Array.isArray(b.history) ? b.history.length : 0) + ' versions'))
        return h('div', {
          key: b.id,
          role: 'listitem',
          className: 'c4-entry-row',
          'data-menu-open': isMenuOpen ? '1' : '0',
          'data-busy': isBusy ? '1' : '0',
          onContextMenu: e => {
            if (isRenaming) return
            e.preventDefault()
            e.stopPropagation()
            openMenuAt(b, e.clientX, e.clientY)
          },
        },
        isRenaming
          ? h('form', {
              className: 'c4-entry-rename',
              onSubmit: e => {
                e.preventDefault()
                void submitRename(b)
              },
            },
            h('span', { className: 'c4-entry-icon', 'aria-hidden': 'true' }, h(Icon, { name: entryIcon, size: 15 })),
            h('input', {
              ref: renameInputRef,
              type: 'text',
              className: 'c4-entry-rename-input',
              'aria-label': bi('重命名作品', 'Rename work'),
              value: renameDraft,
              maxLength: 120,
              disabled: isBusy,
              onChange: e => setRenameDraft(e.target.value),
              onKeyDown: e => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  cancelRename()
                }
              },
            }),
            h('button', { type: 'submit', className: 'c4-entry-rename-btn', 'data-primary': '1', disabled: isBusy || !renameDraft.trim() }, bi('保存', 'Save')),
            h('button', { type: 'button', className: 'c4-entry-rename-btn', disabled: isBusy, onClick: cancelRename }, bi('取消', 'Cancel')))
          : h(React.Fragment, null,
              h('button', {
                type: 'button',
                className: 'c4-entry',
                title: isFileBook ? bi('点击打开文件，右键查看更多选项', 'Click to open file') : bi('点击打开，右键查看更多选项', 'Click to open; right-click for more'),
                onClick: () => {
                  if (isFileBook) void openFileAction(b.fileRef.relPath, 'open', b.fileRef.name)
                  else void accessResults('open', b, b.head)
                },
              },
              h('span', { className: 'c4-entry-icon', 'aria-hidden': 'true' }, h(Icon, { name: entryIcon, size: 15 })),
              h('span', { className: 'c4-entry-body' },
                h('span', { className: 'c4-entry-title' }, b.title),
                h('small', { title: entrySub }, entrySub)),
              h('time', null, dateStr)),
              isFileBook && h('button', {
                type: 'button',
                className: 'c4-entry-remove',
                'data-c4-shelf-remove': '1',
                disabled: isBusy,
                title: bi('移出作品库', 'Remove from library'),
                'aria-label': bi('移出作品库：' + b.title, 'Remove from library: ' + b.title),
                onClick: async e => {
                  e.stopPropagation()
                  setBusyId(b.id)
                  await accessResults('delete', b, b.head)
                  setBusyId('')
                },
              }, bi('移出', 'Remove')),
              h('button', {
                type: 'button',
                className: 'c4-entry-more',
                'aria-label': bi('作品选项：' + b.title, 'Work options: ' + b.title),
                'aria-haspopup': 'menu',
                'aria-expanded': isMenuOpen,
                title: bi('更多选项（也可右键条目）', 'More options (or right-click)'),
                onClick: e => {
                  e.stopPropagation()
                  if (isMenuOpen) {
                    closeMenu()
                    return
                  }
                  const rect = e.currentTarget.getBoundingClientRect()
                  openMenuAt(b, rect.right - CTX_MENU_WIDTH, rect.bottom + 4)
                },
              }, h(Icon, { name: 'more', size: 14 }))))
      })),
    !shelf.error && shelf.books.length > 0 && !books.length && h('p', { role: 'status', className: 'c4-shelf-empty' }, bi('没有匹配的作品', 'No matching works')),
    menuBook && h('div', {
      ref: menuRef,
      role: 'menu',
      popover: 'manual',
      className: 'c4-shelf-ctx',
      'aria-label': bi('作品快捷操作', 'Work actions'),
      style: { left: menu.x + 'px', top: menu.y + 'px' },
      onContextMenu: e => e.preventDefault(),
    },
    isFileMenuBook
      ? h(React.Fragment, null,
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const ref = menuBook.fileRef
              closeMenu()
              void openFileAction(ref.relPath, 'open', ref.name)
            },
          }, h(Icon, { name: libraryFileIcon(menuBook.fileRef.kind), size: 14 }), h('span', null, bi('用默认应用打开', 'Open with default app'))),
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const ref = menuBook.fileRef
              closeMenu()
              void openFileAction(ref.relPath, 'reveal', ref.name)
            },
          }, h(Icon, { name: 'folderOpen', size: 14 }), h('span', null, bi('显示文件位置', 'Show in folder'))),
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const ref = menuBook.fileRef
              closeMenu()
              void openFileAction(ref.relPath, 'download', ref.name)
            },
          }, h(Icon, { name: 'download', size: 14 }), h('span', null, bi('保存到下载文件夹', 'Save to Downloads'))),
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const rel = menuBook.fileRef.relPath
              closeMenu()
              patch({ c4Shelf: null, secInput: bi(`继续修改 ${rel}：`, `Update ${rel}: `) + (store.secInput || '') })
              focusSecInput()
            },
          }, h(Icon, { name: 'edit', size: 14 }), h('span', null, bi('继续修改', 'Revise'))))
      : h(React.Fragment, null,
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const target = menuBook
              closeMenu()
              void accessResults('open', target, target.head)
            },
          }, h(Icon, { name: 'fileText', size: 14 }), h('span', null, bi('打开作品', 'Open work'))),
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const target = menuBook
              closeMenu()
              void accessResults('open', target, target.head, undefined, { openForEdit: true })
            },
          }, h(Icon, { name: 'edit', size: 14 }), h('span', null, bi('继续修改', 'Revise'))),
          h('button', {
            type: 'button',
            role: 'menuitem',
            onClick: () => {
              const target = menuBook
              closeMenu()
              void exportShelfBook(target)
            },
          }, h(Icon, { name: 'download', size: 14 }), h('span', null, bi('导出成品', 'Export')))),
    h('hr', null),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => startRename(menuBook),
    }, h(Icon, { name: 'edit', size: 14 }), h('span', null, bi('重命名', 'Rename'))),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const title = menuBook.title
        closeMenu()
        void copyBookTitle(title)
      },
    }, h(Icon, { name: 'copy', size: 14 }), h('span', null, bi('复制标题', 'Copy title'))),
    h('hr', null),
    h('button', {
      type: 'button',
      role: 'menuitem',
      'data-tone': 'danger',
      'data-confirming': confirmDeleteId === menuBook.id ? '1' : '0',
      onClick: () => {
        if (confirmDeleteId !== menuBook.id) {
          setConfirmDeleteId(menuBook.id)
          return
        }
        const target = menuBook
        closeMenu()
        void accessResults('delete', target, target.head)
      },
    }, h(Icon, { name: 'trash', size: 14 }), h('span', null, confirmDeleteId === menuBook.id ? bi('再次点击确认删除', 'Click again to delete') : (isFileMenuBook ? bi('移出作品库', 'Remove from library') : bi('删除作品', 'Delete work')))))))
}

export function ResultHistory({ output, state }) {
  const { book, version } = output
  if (!book) return null
  const hist = Array.isArray(book.history) ? book.history : []
  const rollback = version === book.head && hist[version - 1]?.rollback
  const change = action => accessResults(action, book, version, state)
  return h('div', { className: 'out-row' },
    h('select', { 'aria-label': bi('版本历史', 'Version history'), value: version, onChange: e => accessResults('open', book, +e.target.value) },
      [...hist].reverse().map(v => h('option', { key: v.version, value: v.version },
        'V' + v.version + (v.version === book.head ? bi(' · 当前', ' · Current') : '') + (v.parent ? ' ← V' + v.parent : '') + (v.kind === 'linked' ? ' · ' + v.title : '') + (v.kind === 'snapshot' ? bi(' · 视图', ' · View') : '')))),
    rollback && h('button', { type: 'button', title: bi('恢复整组到 V' + rollback, 'Restore group to V' + rollback), onClick: () => accessResults('restore', book, rollback) }, bi('整体回退', 'Rollback group')),
    version !== book.head && h('button', { type: 'button', onClick: () => change('restore') }, bi('恢复此版', 'Restore')),
    h('button', { type: 'button', title: bi('将当前筛选、排序和勾选保存为新版本', 'Save current filters, sorting, and selection as a new version'), onClick: () => change('snapshot') }, bi('保存视图', 'Save view')),
    h('button', { type: 'button', onClick: () => accessResults('list') }, bi('作品库', 'Library')))
}
