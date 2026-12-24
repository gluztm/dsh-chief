// @ts-check
import { Icon } from '../components/common.js'
import { React, h } from '../react-runtime.js'
import { store, patch, focusSecInput } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { saveBlobDownload } from './download-fallback.js'
import { resultSlice, resultDocument } from './result-output.js'

const RESULT_EXT_MIME = { csv: 'text/csv', md: 'text/markdown', html: 'text/html' }
const CTX_MENU_WIDTH = 196
const CTX_MENU_HEIGHT_EST = 290

let librarySeq = 0

/**
 * @param {string} action
 * @param {any} [book]
 * @param {number} [version]
 * @param {any} [state]
 * @param {{ title?: string, openForEdit?: boolean }} [extra]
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
    const res = await callChiefAction(sid, 'result_library', { library: payload })
    if (!current()) return false
    if (!res?.ok) throw Error(res?.error || '无法读取作品库')
    if (action === 'list') {
      patch({ c4Shelf: { sid, books: res.books } })
      return true
    }
    if (action === 'rename') {
      const nextPatch = /** @type {Record<string, any>} */ ({
        c4Shelf: { sid, books: Array.isArray(res.books) ? res.books : (store.c4Shelf?.books || []) },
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
      const nextPatch = /** @type {Record<string, any>} */ ({
        c4Shelf: { sid, books: Array.isArray(res.books) ? res.books : [] },
        notice: '已删除作品',
      })
      if (store.c4Output?.book?.id === book?.id) {
        nextPatch.c4Output = null
      }
      patch(nextPatch)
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
      if (action === 'rename' || action === 'delete') {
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

export function ResultShelf({ shelf }) {
  const [search, setSearch] = React.useState('')
  const [menu, setMenu] = React.useState(/** @type {{ id: string, x: number, y: number } | null} */ (null))
  const [confirmDeleteId, setConfirmDeleteId] = React.useState('')
  const [renamingId, setRenamingId] = React.useState('')
  const [renameDraft, setRenameDraft] = React.useState('')
  const [busyId, setBusyId] = React.useState('')
  const menuRef = React.useRef(/** @type {HTMLDivElement | null} */ (null))
  const renameInputRef = React.useRef(/** @type {HTMLInputElement | null} */ (null))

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
    return String(b?.title || '').toLowerCase().includes(q) || hist.some(v => String(v?.title || '').toLowerCase().includes(q))
  })
  const menuBook = menu ? shelf.books.find(b => b.id === menu.id) : null

  return h('section', { className: 'c4-shelf', 'aria-label': '本对话的作品' },
    h('div', { className: 'c4-shelf-head' },
      h('strong', { className: 'c4-shelf-title' }, '本对话的作品 · ' + shelf.books.length),
      h('button', { type: 'button', className: 'c4-shelf-back', onClick: () => patch({ c4Shelf: null }) }, '返回对话')),
    shelf.error
      ? h('p', { role: 'alert', className: 'c4-shelf-empty' }, shelf.error)
      : (!shelf.books.length
          ? h('p', { className: 'c4-shelf-empty' }, '还没有保存的通用作品')
          : h('input', {
              type: 'search',
              className: 'c4-shelf-search',
              'aria-label': '按作品名搜索',
              placeholder: '按作品名搜索',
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
            h('span', { className: 'c4-entry-icon', 'aria-hidden': 'true' }, h(Icon, { name: 'fileText', size: 15 })),
            h('input', {
              ref: renameInputRef,
              type: 'text',
              className: 'c4-entry-rename-input',
              'aria-label': '重命名作品',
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
            h('button', { type: 'submit', className: 'c4-entry-rename-btn', 'data-primary': '1', disabled: isBusy || !renameDraft.trim() }, '保存'),
            h('button', { type: 'button', className: 'c4-entry-rename-btn', disabled: isBusy, onClick: cancelRename }, '取消'))
          : h(React.Fragment, null,
              h('button', {
                type: 'button',
                className: 'c4-entry',
                title: '点击打开，右键查看更多选项',
                onClick: () => void accessResults('open', b, b.head),
              },
              h('span', { className: 'c4-entry-icon', 'aria-hidden': 'true' }, h(Icon, { name: 'fileText', size: 15 })),
              h('span', { className: 'c4-entry-body' },
                h('span', { className: 'c4-entry-title' }, b.title),
                h('small', null, 'V' + b.head + ' · ' + (Array.isArray(b.history) ? b.history.length : 0) + ' 个版本')),
              h('time', null, dateStr)),
              h('button', {
                type: 'button',
                className: 'c4-entry-more',
                'aria-label': '作品选项：' + b.title,
                'aria-haspopup': 'menu',
                'aria-expanded': isMenuOpen,
                title: '更多选项（也可右键条目）',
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
    !shelf.error && shelf.books.length > 0 && !books.length && h('p', { role: 'status', className: 'c4-shelf-empty' }, '没有匹配的作品'),
    menuBook && h('div', {
      ref: menuRef,
      role: 'menu',
      popover: 'manual',
      className: 'c4-shelf-ctx',
      'aria-label': '作品快捷操作',
      style: { left: menu.x + 'px', top: menu.y + 'px' },
      onContextMenu: e => e.preventDefault(),
    },
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const target = menuBook
        closeMenu()
        void accessResults('open', target, target.head)
      },
    }, h(Icon, { name: 'fileText', size: 14 }), h('span', null, '打开作品')),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const target = menuBook
        closeMenu()
        void accessResults('open', target, target.head, undefined, { openForEdit: true })
      },
    }, h(Icon, { name: 'edit', size: 14 }), h('span', null, '继续修改')),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const target = menuBook
        closeMenu()
        void exportShelfBook(target)
      },
    }, h(Icon, { name: 'download', size: 14 }), h('span', null, '导出成品')),
    h('hr', null),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => startRename(menuBook),
    }, h(Icon, { name: 'edit', size: 14 }), h('span', null, '重命名')),
    h('button', {
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const title = menuBook.title
        closeMenu()
        void copyBookTitle(title)
      },
    }, h(Icon, { name: 'copy', size: 14 }), h('span', null, '复制标题')),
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
    }, h(Icon, { name: 'trash', size: 14 }), h('span', null, confirmDeleteId === menuBook.id ? '再次点击确认删除' : '删除作品'))))
}

export function ResultHistory({ output, state }) {
  const { book, version } = output
  if (!book) return null
  const hist = Array.isArray(book.history) ? book.history : []
  const rollback = version === book.head && hist[version - 1]?.rollback
  const change = action => accessResults(action, book, version, state)
  return h('div', { className: 'out-row' },
    h('select', { 'aria-label': '版本历史', value: version, onChange: e => accessResults('open', book, +e.target.value) },
      [...hist].reverse().map(v => h('option', { key: v.version, value: v.version },
        'V' + v.version + (v.version === book.head ? ' · 当前' : '') + (v.parent ? ' ← V' + v.parent : '') + (v.kind === 'linked' ? ' · ' + v.title : '') + (v.kind === 'snapshot' ? ' · 视图' : '')))),
    rollback && h('button', { type: 'button', title: '恢复整组到 V' + rollback, onClick: () => accessResults('restore', book, rollback) }, '整体回退'),
    version !== book.head && h('button', { type: 'button', onClick: () => change('restore') }, '恢复此版'),
    h('button', { type: 'button', title: '将当前筛选、排序和勾选保存为新版本', onClick: () => change('snapshot') }, '保存视图'),
    h('button', { type: 'button', onClick: () => accessResults('list') }, '作品库'))
}
