// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, focusSecInput } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { copyText } from '../api/board.js'
import { saveBlobDownload } from './download-fallback.js'
import { Icon } from '../components/common.js'
import { c4HumanizeError } from './console-state.js'
import { accessResults } from './result-library.js'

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

export function computeDeliverMenuPosition(triggerRect, rootRect = null, viewport = { width: 1280, height: 720 }, estHeight = 320) {
  const bounds = (rootRect && rootRect.width > 0 && rootRect.height > 0)
    ? rootRect
    : { top: 0, left: 0, right: Number(viewport?.width) || 1280, bottom: Number(viewport?.height) || 720 }
  const right = Math.max(8, Math.round(bounds.right - triggerRect.right))
  const spaceBelow = bounds.bottom - triggerRect.bottom - 12
  const spaceAbove = triggerRect.top - bounds.top - 12
  const openUp = spaceBelow < estHeight && spaceAbove > spaceBelow
  if (openUp) {
    return {
      right,
      bottom: Math.max(8, Math.round(bounds.bottom - triggerRect.top + 6)),
      top: 'auto',
      maxHeight: Math.max(160, Math.min(360, Math.floor(spaceAbove))),
    }
  }
  return {
    right,
    top: Math.max(8, Math.round(triggerRect.bottom - bounds.top + 6)),
    bottom: 'auto',
    maxHeight: Math.max(160, Math.min(360, Math.floor(spaceBelow))),
  }
}

export function findFixedContainingRect(el) {
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null
  let cur = el.parentElement
  while (cur && cur !== document.documentElement) {
    const cs = window.getComputedStyle(cur)
    const hasTransform = Boolean(cs && cs.transform && cs.transform !== 'none')
    const webkitBackdrop = cs && typeof cs.getPropertyValue === 'function' ? cs.getPropertyValue('-webkit-backdrop-filter') : ''
    const hasBackdrop = Boolean(cs && ((cs.backdropFilter && cs.backdropFilter !== 'none') || (webkitBackdrop && webkitBackdrop !== 'none')))
    const hasFilter = Boolean(cs && cs.filter && cs.filter !== 'none')
    const hasPerspective = Boolean(cs && cs.perspective && cs.perspective !== 'none')
    const hasContain = Boolean(cs && cs.contain && /(?:layout|paint|strict|content)/i.test(cs.contain))
    const hasWillChange = Boolean(cs && cs.willChange && /(?:transform|filter|backdrop-filter|perspective|contain)/i.test(cs.willChange))
    if (hasTransform || hasBackdrop || hasFilter || hasPerspective || hasContain || hasWillChange) {
      const rect = typeof cur.getBoundingClientRect === 'function' ? cur.getBoundingClientRect() : null
      if (rect && rect.width > 0 && rect.height > 0) return rect
    }
    cur = cur.parentElement
  }
  return null
}

function canUseTopLayerPopover(el) {
  return Boolean(el && typeof el.showPopover === 'function')
}

export function C4DeliveredFilesCard({ view, files, showActions = false, isFinal = true }) {
  const [busyPath, setBusyPath] = React.useState('')
  const [curateBusy, setCurateBusy] = React.useState(false)
  const [errMsg, setErrMsg] = React.useState('')
  const [okMsg, setOkMsg] = React.useState('')
  const [openMenuPath, setOpenMenuPath] = React.useState('')
  const [openMenuPos, setOpenMenuPos] = React.useState(null)
  const [appsByPath, setAppsByPath] = React.useState({})
  const cardRef = React.useRef(null)
  const menuRef = React.useRef(null)
  const triggerBtnRef = React.useRef(null)

  const list = Array.isArray(files) ? files.filter(f => f && f.relPath && f.name) : []
  const openFile = openMenuPath ? list.find(f => f.relPath === openMenuPath) || null : null
  const appsKey = fileRel => `${view?.sessionId || ''}:${fileRel}`
  const openAppList = openFile && Array.isArray(appsByPath[appsKey(openFile.relPath)]) && appsByPath[appsKey(openFile.relPath)].length
    ? appsByPath[appsKey(openFile.relPath)]
    : [c4DefaultAppOption()]

  const summaryPaths = view?.secView?.librarySummary?.curatedFilePaths
    ?? view?.chiefMeta?.librarySummary?.curatedFilePaths
    ?? []
  const curatedSet = new Set(Array.isArray(summaryPaths) ? summaryPaths : [])

  React.useEffect(() => {
    if (!okMsg) return undefined
    const timer = setTimeout(() => setOkMsg(''), 4000)
    return () => clearTimeout(timer)
  }, [okMsg])

  React.useLayoutEffect(() => {
    if (!openMenuPath) return undefined
    const menuEl = menuRef.current || cardRef.current?.querySelector('.c4-deliver-menu')
    if (!menuEl) return undefined
    const usingTopLayer = canUseTopLayerPopover(menuEl)
    if (usingTopLayer) {
      try {
        if (!menuEl.matches || !menuEl.matches(':popover-open')) menuEl.showPopover()
      } catch {}
    }
    const triggerEl = triggerBtnRef.current || cardRef.current?.querySelector('.c4-deliver-caret-btn[aria-expanded="true"]')
    if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
      const rect = triggerEl.getBoundingClientRect()
      const containerRect = usingTopLayer ? null : findFixedContainingRect(triggerEl)
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720
      const realHeight = Math.max(160, Math.min(360, Number(menuEl.scrollHeight) || 320))
      const nextPos = computeDeliverMenuPosition(rect, containerRect, { width: vw, height: vh }, realHeight)
      setOpenMenuPos(prev => {
        if (prev && prev.top === nextPos.top && prev.bottom === nextPos.bottom && prev.right === nextPos.right && prev.maxHeight === nextPos.maxHeight) {
          return prev
        }
        return nextPos
      })
    }
    menuEl.querySelector?.('button')?.focus({ preventScroll: true })
    return () => {
      if (usingTopLayer) {
        try {
          if (typeof menuEl.hidePopover === 'function' && (!menuEl.matches || menuEl.matches(':popover-open'))) menuEl.hidePopover()
        } catch {}
      }
    }
  }, [openMenuPath, openAppList.length])

  React.useEffect(() => {
    if (!openMenuPath) return undefined
    const onPointerDown = e => {
      const menuEl = menuRef.current || cardRef.current?.querySelector('.c4-deliver-menu')
      const triggerEl = triggerBtnRef.current || cardRef.current?.querySelector('.c4-deliver-caret-btn[aria-expanded="true"]')
      if (!menuEl?.contains(e.target) && !triggerEl?.contains(e.target)) {
        setOpenMenuPath('')
      }
    }
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        const triggerEl = triggerBtnRef.current || cardRef.current?.querySelector('.c4-deliver-caret-btn[aria-expanded="true"]')
        triggerEl?.focus?.()
        setOpenMenuPath('')
      }
    }
    const onScrollOrResize = e => {
      if (e?.type === 'resize') {
        setOpenMenuPath('')
        return
      }
      const menuEl = menuRef.current || cardRef.current?.querySelector('.c4-deliver-menu')
      if (menuEl && menuEl.contains(e?.target)) return
      const target = e?.target
      const affectsCard = !target
        || target === document
        || target === window
        || (cardRef.current && typeof target.contains === 'function' && target.contains(cardRef.current))
      if (affectsCard) setOpenMenuPath('')
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
    }
  }, [openMenuPath])

  if (!list.length) return null

  const curateFile = async file => {
    setOpenMenuPath('')
    const isCurated = curatedSet.has(file.relPath)
    setCurateBusy(true)
    setErrMsg('')
    setOkMsg('')
    try {
      if (isCurated) {
        const ok = await accessResults('uncurate_file', null, undefined, undefined, { relPath: file.relPath })
        if (!ok) {
          setErrMsg(bi('未能移出作品库，请稍后重试', 'Could not remove from library'))
        }
      } else {
        const ok = await accessResults('curate_file', null, undefined, undefined, { relPath: file.relPath, title: file.name })
        if (!ok) {
          setErrMsg(bi('未能收入作品库，请稍后重试', 'Could not save to library'))
        }
      }
    } catch (err) {
      setErrMsg(c4HumanizeError(err, isCurated ? bi('移出失败，请稍后重试', 'Remove failed') : bi('收录失败，请稍后重试', 'Save to library failed')))
    } finally {
      setCurateBusy(false)
    }
  }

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
    triggerBtnRef.current = e?.currentTarget || null
    if (e && e.currentTarget && typeof e.currentTarget.getBoundingClientRect === 'function') {
      const rect = e.currentTarget.getBoundingClientRect()
      const knownApps = Array.isArray(appsByPath[appsKey(file.relPath)]) ? appsByPath[appsKey(file.relPath)].length : 1
      const estHeight = Math.max(180, Math.min(360, knownApps * 32 + 195))
      const topLayerAvailable = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype?.showPopover === 'function'
      const containerRect = topLayerAvailable ? null : findFixedContainingRect(e.currentTarget)
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720
      setOpenMenuPos(computeDeliverMenuPosition(rect, containerRect, { width: vw, height: vh }, estHeight))
    } else {
      setOpenMenuPos(null)
    }
    setOpenMenuPath(file.relPath)
    const cacheKey = appsKey(file.relPath)
    if (Array.isArray(appsByPath[cacheKey])) return
    try {
      const reqSid = view.sessionId
      const res = await callChiefAction(reqSid, 'deliver_file_apps', {
        relPath: file.relPath,
      })
      if (res?.ok && Array.isArray(res.apps) && res.apps.length) {
        setAppsByPath(prev => ({ ...prev, [cacheKey]: res.apps }))
      }
    } catch {}
  }

  return h('section', {
    ref: cardRef,
    className: 'c4-deliver-card',
    'data-c4-delivered-files': '1',
    'data-final': isFinal ? '1' : '0',
    'aria-label': isFinal ? bi('已交付成品文件', 'Delivered files') : bi('制作中的文件', 'Work-in-progress files'),
  },
  h('div', { className: 'c4-deliver-head' },
    h('span', { className: 'c4-deliver-head-main' },
      h(Icon, { name: 'fileText', size: 14 }),
      h('strong', null, isFinal ? bi('已交付成品文件', 'Delivered files') : bi('制作中的文件', 'Work-in-progress files'))),
    h('div', { className: 'c4-deliver-head-actions' },
      h('button', {
        type: 'button',
        className: 'c4-deliver-head-btn',
        'data-c4-deliver-open-dir': '1',
        disabled: Boolean(busyPath),
        title: bi('打开成品所在文件夹', 'Open output folder'),
        onClick: () => void revealFile(list[0]),
      }, h(Icon, { name: 'folderOpen', size: 13 }), h('span', null, bi('打开目录', 'Open folder'))),
      h('span', { className: 'c4-tag', 'data-tone': isFinal ? 'ok' : 'active' }, bi(`${list.length} 份`, `${list.length}`)))),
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
        'data-menu-open': menuOpen ? '1' : '0',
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
              : [kindLabel, c4DeliverFormatSize(file.size), mtimeMeta.isFresh ? '' : mtimeMeta.label].filter(Boolean).join(' · ')))),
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
          }, h('span', { className: 'c4-deliver-caret-glyph', 'aria-hidden': 'true' }, h(Icon, { name: 'chevron', size: 12 }))))
      )
    })),
  openFile && h('div', {
    ref: menuRef,
    popover: 'manual',
    className: 'c4-deliver-menu',
    role: 'menu',
    'data-c4-deliver-menu': '1',
    'aria-label': openFile.name,
    style: openMenuPos
      ? {
          position: 'fixed',
          right: openMenuPos.right,
          top: openMenuPos.top,
          bottom: openMenuPos.bottom,
          ...(openMenuPos.maxHeight ? { maxHeight: openMenuPos.maxHeight } : {}),
          zIndex: 9999,
        }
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
    onClick: () => void revealFile(openFile),
  }, h(Icon, { name: 'folderOpen', size: 14 }), h('span', null, bi('显示文件位置', 'Show in folder'))),
  h('button', {
    type: 'button',
    role: 'menuitem',
    'data-c4-deliver-action': 'download',
    onClick: () => void downloadFile(openFile),
  }, h(Icon, { name: 'download', size: 14 }), h('span', null, bi('保存到下载文件夹', 'Save to Downloads'))),
  h('button', {
    type: 'button',
    role: 'menuitem',
    'data-c4-deliver-action': 'copy',
    onClick: () => { setOpenMenuPath(''); copyText(openFile.relPath, bi('已复制路径', 'Path copied')) },
  }, h(Icon, { name: 'copy', size: 14 }), h('span', null, bi('复制路径', 'Copy path'))),
  h('button', {
    type: 'button',
    role: 'menuitem',
    'data-c4-deliver-action': 'revise',
    onClick: () => reviseFile(openFile),
  }, h(Icon, { name: 'edit', size: 14 }), h('span', null, bi('继续修改', 'Revise'))),
  curatedSet.has(openFile.relPath)
    ? h(React.Fragment, null,
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'uncurate',
          onClick: () => void curateFile(openFile),
        }, h(Icon, { name: 'trash', size: 14 }), h('span', null, bi('移出作品库', 'Remove from library'))),
        h('button', {
          type: 'button',
          role: 'menuitem',
          'data-c4-deliver-action': 'open-library',
          onClick: () => { setOpenMenuPath(''); void accessResults('list') },
        }, h(Icon, { name: 'layers', size: 14 }), h('span', null, bi('打开作品库', 'Open library'))))
    : h('button', {
        type: 'button',
        role: 'menuitem',
        'data-c4-deliver-action': 'curate',
        onClick: () => void curateFile(openFile),
      }, h(Icon, { name: 'layers', size: 14 }), h('span', null, bi('入选作品库', 'Save to library'))),
  h('hr'),
  openAppList.map(app => h('button', {
    key: app.id,
    type: 'button',
    role: 'menuitem',
    'data-c4-open-app': app.id,
    onClick: () => void openWithApp(openFile, app.id),
  }, h(Icon, { name: app.icon === 'open' ? 'globe' : (app.icon || 'fileText'), size: 14 }), h('span', null, app.label)))),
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
