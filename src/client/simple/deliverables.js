// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, focusSecInput } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { copyText } from '../api/board.js'
import { saveBlobDownload } from './download-fallback.js'
import { Icon } from '../components/common.js'
import { c4HumanizeError } from './console-state.js'

const c4DeliverIconByKind = {
  web: 'globe',
  image: 'image',
  doc: 'fileText',
  data: 'layers',
  code: 'fileText',
  file: 'fileText',
}

function c4DeliverKindLabel(kind) {
  if (kind === 'web') return bi('网页', 'Web')
  if (kind === 'image') return bi('图片', 'Image')
  if (kind === 'doc') return bi('文档', 'Doc')
  if (kind === 'data') return bi('数据', 'Data')
  if (kind === 'code') return bi('代码', 'Code')
  return bi('文件', 'File')
}

function c4DeliverFormatMtime(mtimeMs) {
  const ts = Number(mtimeMs) || 0
  if (ts <= 0) return { label: '', isFresh: false }
  const diff = Date.now() - ts
  const isFresh = diff >= 0 && diff < 180_000
  if (diff >= 0 && diff < 60_000) return { label: bi('刚刚', 'Just now'), isFresh }
  if (diff >= 0 && diff < 3_600_000) {
    const mins = Math.max(1, Math.floor(diff / 60_000))
    return { label: bi(`${mins} 分钟前`, `${mins}m ago`), isFresh }
  }
  const d = new Date(ts)
  const nowD = new Date()
  if (d.getFullYear() === nowD.getFullYear() && d.getMonth() === nowD.getMonth() && d.getDate() === nowD.getDate()) {
    return { label: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), isFresh }
  }
  return { label: `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, isFresh }
}

function c4DeliverFormatSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0)
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
  return (n / (1024 * 1024)).toFixed(2) + ' MB'
}

function c4DeliverDecodeBase64(b64) {
  const bin = atob(String(b64 || ''))
  const len = bin.length
  const out = new Uint8Array(len)
  for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i)
  return out
}

function c4DefaultAppOption() {
  return { id: 'default', label: bi('用默认应用打开', 'Open with default app'), icon: 'globe', isDefault: true }
}

export function C4DeliveredFilesCard({ view, files, showActions = false }) {
  const [busyPath, setBusyPath] = React.useState('')
  const [errMsg, setErrMsg] = React.useState('')
  const [okMsg, setOkMsg] = React.useState('')
  const [openMenuPath, setOpenMenuPath] = React.useState('')
  const [openMenuPos, setOpenMenuPos] = React.useState(null)
  const [appsByPath, setAppsByPath] = React.useState({})
  const cardRef = React.useRef(null)

  const list = Array.isArray(files) ? files.filter(f => f && f.relPath && f.name) : []

  React.useEffect(() => {
    if (!okMsg) return undefined
    const timer = setTimeout(() => setOkMsg(''), 4000)
    return () => clearTimeout(timer)
  }, [okMsg])

  React.useLayoutEffect(() => {
    if (!openMenuPath) return
    const menu = cardRef.current?.querySelector('.c4-deliver-menu')
    menu?.querySelector('button')?.focus({ preventScroll: true })
    menu?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [openMenuPath])
  React.useEffect(() => {
    if (!openMenuPath) return undefined
    const onPointerDown = e => {
      if (!cardRef.current?.querySelector('.c4-deliver-menu')?.contains(e.target)
          && !cardRef.current?.querySelector('.c4-deliver-caret-btn[aria-expanded="true"]')?.contains(e.target)) {
        setOpenMenuPath('')
      }
    }
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        cardRef.current?.querySelector('.c4-deliver-caret-btn[aria-expanded="true"]')?.focus()
        setOpenMenuPath('')
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [openMenuPath])

  if (!list.length) return null

  const openWithApp = async (file, appId = 'default') => {
    setOpenMenuPath('')
    setBusyPath(file.relPath)
    setErrMsg('')
    setOkMsg('')
    try {
      const res = await callChiefAction(view.sessionId, 'deliver_file_open', {
        relPath: file.relPath,
        action: 'open',
        appId,
      })
      if (!res?.ok) {
        setErrMsg(res?.error || bi('暂时无法打开该文件', 'Could not open file'))
        return
      }
      const msg = bi(`已打开：${file.name}`, `Opened: ${file.name}`)
      setOkMsg(msg)
      patch({ notice: msg })
    } catch (err) {
      setErrMsg(c4HumanizeError(err, bi('打开失败，请稍后重试', 'Open failed — please retry')))
    } finally {
      setBusyPath('')
    }
  }

  const revealFile = async file => {
    setOpenMenuPath('')
    setBusyPath(file.relPath)
    setErrMsg('')
    setOkMsg('')
    try {
      const res = await callChiefAction(view.sessionId, 'deliver_file_open', {
        relPath: file.relPath,
        action: 'reveal',
      })
      if (!res?.ok) {
        setErrMsg(res?.error || bi('暂时无法打开文件所在位置', 'Could not reveal file'))
        return
      }
      setOkMsg(bi(`已在文件夹中定位：${file.name}`, `Revealed: ${file.name}`))
    } catch (err) {
      setErrMsg(c4HumanizeError(err, bi('定位失败，请稍后重试', 'Reveal failed — please retry')))
    } finally {
      setBusyPath('')
    }
  }

  const downloadFile = async file => {
    setOpenMenuPath('')
    setBusyPath(file.relPath)
    setErrMsg('')
    setOkMsg('')
    try {
      const res = await callChiefAction(view.sessionId, 'deliver_file', {
        relPath: file.relPath,
        saveToDownloads: true,
      })
      if (!res?.ok || (!res.savedPath && !res.file?.contentBase64)) {
        setErrMsg(res?.error || bi('暂时无法下载该文件', 'Could not download file'))
        return
      }
      if (res.savedPath) {
        const displayName = res.savedName || res.file?.name || file.name
        setOkMsg(bi(`已保存到下载文件夹：${displayName}`, `Saved to Downloads: ${displayName}`))
        patch({ notice: bi(`已保存到下载文件夹：${displayName}`, `Saved to Downloads: ${displayName}`) })
        return
      }
      const bytes = c4DeliverDecodeBase64(res.file.contentBase64)
      const blob = new Blob([bytes], { type: res.file.mime || 'application/octet-stream' })
      saveBlobDownload(blob, res.file.name || file.name)
      setOkMsg(bi(`已触发下载：${res.file.name || file.name}`, `Download started: ${res.file.name || file.name}`))
    } catch (err) {
      setErrMsg(c4HumanizeError(err, bi('下载失败，请稍后重试', 'Download failed — please retry')))
    } finally {
      setBusyPath('')
    }
  }

  const reviseFile = file => {
    setOpenMenuPath('')
    const prefix = bi(`继续修改 ${file.relPath}：`, `Update ${file.relPath}: `)
    if (!view.secInput?.startsWith(prefix)) patch({ secInput: prefix + (view.secInput || '') })
    focusSecInput()
  }

  const reviseBatch = () => {
    setOpenMenuPath('')
    const prefix = bi('继续调整刚才交付的成品：', 'Refine the delivered files: ')
    if (!view.secInput?.startsWith(prefix)) patch({ secInput: prefix + (view.secInput || '') })
    focusSecInput()
  }

  const toggleMenu = async (file, e) => {
    if (openMenuPath === file.relPath) {
      setOpenMenuPath('')
      setOpenMenuPos(null)
      return
    }
    if (e && e.currentTarget && typeof e.currentTarget.getBoundingClientRect === 'function') {
      const rect = e.currentTarget.getBoundingClientRect()
      const rootEl = cardRef.current && typeof cardRef.current.closest === 'function'
        ? cardRef.current.closest('.c4-root')
        : null
      const rawRootRect = rootEl && typeof rootEl.getBoundingClientRect === 'function'
        ? rootEl.getBoundingClientRect()
        : null
      const rootRect = rawRootRect && rawRootRect.width > 0 && rawRootRect.height > 0 ? rawRootRect : null
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720
      const right = Math.max(8, Math.round((rootRect ? rootRect.right : vw) - rect.right))
      const spaceBelow = (rootRect ? rootRect.bottom : vh) - rect.bottom
      const spaceAbove = rect.top - (rootRect ? rootRect.top : 0)
      const openUp = spaceBelow < 250 && spaceAbove > 250
      setOpenMenuPos(openUp
        ? { right, bottom: Math.max(8, Math.round((rootRect ? rootRect.bottom : vh) - rect.top + 6)), top: 'auto' }
        : { right, top: Math.max(8, Math.round(rect.bottom - (rootRect ? rootRect.top : 0) + 6)), bottom: 'auto' })
    } else {
      setOpenMenuPos(null)
    }
    setOpenMenuPath(file.relPath)
    if (Array.isArray(appsByPath[file.relPath])) return
    try {
      const res = await callChiefAction(view.sessionId, 'deliver_file_apps', {
        relPath: file.relPath,
      })
      if (res?.ok && Array.isArray(res.apps) && res.apps.length) {
        setAppsByPath(prev => ({ ...prev, [file.relPath]: res.apps }))
      }
    } catch {}
  }

  return h('section', {
    ref: cardRef,
    className: 'c4-deliver-card',
    'data-c4-delivered-files': '1',
    'aria-label': bi('已交付成品文件', 'Delivered files'),
  },
  h('div', { className: 'c4-deliver-head' },
    h('span', { className: 'c4-deliver-head-main' },
      h(Icon, { name: 'fileText', size: 14 }),
      h('strong', null, bi('已交付成品文件', 'Delivered files'))),
    h('div', { className: 'c4-deliver-head-actions' },
      h('button', {
        type: 'button',
        className: 'c4-deliver-head-btn',
        'data-c4-deliver-open-dir': '1',
        disabled: Boolean(busyPath),
        title: bi('打开成品所在文件夹', 'Open output folder'),
        onClick: () => void revealFile(list[0]),
      }, h(Icon, { name: 'folderOpen', size: 13 }), h('span', null, bi('打开目录', 'Open folder'))),
      h('span', { className: 'c4-tag', 'data-tone': 'ok' }, bi(`${list.length} 份`, `${list.length}`)))),
  errMsg && h('div', { className: 'c4-deliver-err', role: 'alert' }, errMsg),
  okMsg && h('div', { className: 'c4-deliver-ok', role: 'status' }, okMsg),
  h('div', { className: 'c4-deliver-list' },
    list.map((file, idx) => {
      const iconName = c4DeliverIconByKind[file.kind] || 'fileText'
      const kindLabel = c4DeliverKindLabel(file.kind)
      const mtimeMeta = c4DeliverFormatMtime(file.mtimeMs)
      const isBusy = busyPath === file.relPath
      const menuOpen = openMenuPath === file.relPath
      const appList = Array.isArray(appsByPath[file.relPath]) && appsByPath[file.relPath].length
        ? appsByPath[file.relPath]
        : [c4DefaultAppOption()]
      return h('div', {
        key: file.relPath,
        className: 'c4-deliver-row',
        'data-kind': file.kind || 'file',
        'data-primary': idx === 0 ? '1' : '0',
      },
        h('a', {
          href: '#',
          className: 'c4-deliver-link',
          'data-c4-deliver-link': '1',
          title: bi(`点击打开 ${file.relPath}`, `Click to open ${file.relPath}`),
          onClick: e => {
            e.preventDefault()
            if (!isBusy) void openWithApp(file, 'default')
          },
        },
        h('span', { className: 'c4-deliver-ico', 'aria-hidden': 'true' }, h(Icon, { name: iconName, size: 16 })),
        h('span', { className: 'c4-deliver-text' },
          h('span', { className: 'c4-deliver-name' },
            file.name,
            mtimeMeta.isFresh && h('span', { className: 'c4-tag', 'data-tone': 'ok', style: { marginLeft: 6 } }, bi('刚刚更新', 'Updated'))),
          h('small', { className: 'c4-deliver-subline' },
            isBusy
              ? bi('正在打开…', 'Opening…')
              : [kindLabel, c4DeliverFormatSize(file.size), mtimeMeta.label].filter(Boolean).join(' · ')))),
        h('div', { className: 'c4-deliver-split' },
          h('button', {
            type: 'button',
            className: 'c4-deliver-open-btn',
            disabled: isBusy,
            title: bi('用默认应用打开', 'Open with default app'),
            'aria-label': bi('用默认应用打开', 'Open with default app'),
            onClick: () => void openWithApp(file, 'default'),
          }, h(Icon, { name: file.kind === 'web' ? 'globe' : 'eye', size: 14 }), bi('默认打开', 'Open')),
          h('span', { className: 'c4-deliver-split-sep', 'aria-hidden': 'true' }),
          h('button', {
            type: 'button',
            className: 'c4-deliver-caret-btn',
            disabled: isBusy,
            'aria-expanded': menuOpen,
            'aria-haspopup': 'menu',
            'aria-label': bi('选择打开方式与文件操作', 'Open with & file actions'),
            onClick: e => void toggleMenu(file, e),
          }, h('span', { className: 'c4-deliver-caret-glyph', 'aria-hidden': 'true' }, h(Icon, { name: 'chevron', size: 12 })))),
        menuOpen && h('div', {
          className: 'c4-deliver-menu',
          role: 'menu',
          'data-c4-deliver-menu': '1',
          'aria-label': file.name,
          style: openMenuPos
            ? { position: 'fixed', right: openMenuPos.right, top: openMenuPos.top, bottom: openMenuPos.bottom, zIndex: 9999 }
            : { position: 'fixed', right: 16, top: 80, zIndex: 9999 },
          onKeyDown: e => {
            const options = Array.from(e.currentTarget.querySelectorAll('button'))
            const index = options.indexOf(e.target)
            const next = { Home: 0, End: options.length - 1, ArrowDown: index + 1, ArrowUp: index - 1 }[e.key]
            if (next == null) return
            e.preventDefault()
            e.stopPropagation()
            options[(next + options.length) % options.length]?.focus()
          },
        },
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'reveal',
          onClick: () => void revealFile(file),
        }, h(Icon, { name: 'folderOpen', size: 14 }), h('span', null, bi('显示文件位置', 'Show in folder'))),
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'download',
          onClick: () => void downloadFile(file),
        }, h(Icon, { name: 'download', size: 14 }), h('span', null, bi('保存到下载文件夹', 'Save to Downloads'))),
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'copy',
          onClick: () => { setOpenMenuPath(''); copyText(file.relPath, bi('已复制路径', 'Path copied')) },
        }, h(Icon, { name: 'copy', size: 14 }), h('span', null, bi('复制路径', 'Copy path'))),
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'revise',
          onClick: () => reviseFile(file),
        }, h(Icon, { name: 'edit', size: 14 }), h('span', null, bi('继续修改', 'Revise'))),
        h('hr'),
        appList.map(app => h('button', {
          key: app.id,
          type: 'button',
          role: 'menuitem',
          'data-c4-open-app': app.id,
          onClick: () => void openWithApp(file, app.id),
        }, h(Icon, { name: app.icon === 'open' ? 'globe' : (app.icon || 'fileText'), size: 14 }), h('span', null, app.label)))))
    })),
  showActions && list.length >= 1 && h('div', { className: 'c4-file-actions', role: 'group', 'aria-label': list.length === 1 ? list[0].name : bi('成品快捷操作', 'Deliverable actions') },
    (list.length === 1
      ? [
          ['edit', bi('继续修改', 'Revise'), () => reviseFile(list[0])],
          ['folderOpen', bi('显示文件位置', 'Show in folder'), () => void revealFile(list[0])],
          ['download', bi('保存到下载文件夹', 'Save to Downloads'), () => void downloadFile(list[0])],
        ]
      : [
          ['edit', bi('继续调整这批成品', 'Refine delivered files'), reviseBatch],
          ['folderOpen', bi('打开成品目录', 'Open output folder'), () => void revealFile(list[0])],
        ]
    ).map(([icon, label, run], idx) => h('button', {
      type: 'button',
      key: String(icon),
      'data-primary': idx === 0 ? '1' : '0',
      disabled: Boolean(busyPath),
      onClick: run,
    }, h(Icon, { name: icon, size: 17 }), label))))
}
