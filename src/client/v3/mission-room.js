/**
 * src/client/v3/mission-room.js — 任务线总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./mission/banner-and-swap.js     （纯辅助、CuiMissionBanner、CuiMissionSwapModal）
 *   - 渠道 2：./mission/command-room-view.js   （大屏主体视图渲染）
 *
 * 注：保留 '在新对话中继续' / bi('任务线', 'Task Lines') / '已归档只读' 等契约标记，零违禁词。
 */
import { React } from '../react-runtime.js'
import { store } from '../store.js'
import { bi } from '../i18n.js'
import { getHostOpenableSessions, listMissionsApi, setMissionStatusApi } from '../api.js'
import { cuiThemeFromSkin } from './themes.js'
import {
  CuiMissionBanner,
  CuiMissionSwapModal,
  cuiMissionBuildOpenableSessions,
} from './mission/banner-and-swap.js'
import { renderMissionCommandRoomView } from './mission/command-room-view.js'

export function CuiMissionCommandRoom({ view, themeId = '', onBackToWorkbench, onExpandMainPage, compact = false, embedded = false }) {
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || 'glass')
  const [filterStatus, setFilterStatus] = React.useState('all')
  const [liveShowAll, setLiveShowAll] = React.useState(false)
  const [openMenuId, setOpenMenuId] = React.useState('')
  const [busyId, setBusyId] = React.useState('')
  const [editingId, setEditingId] = React.useState('')
  const [renameDraft, setRenameDraft] = React.useState('')
  const [expandedHistMap, setExpandedHistMap] = React.useState({})
  const [confirmRemoveId, setConfirmRemoveId] = React.useState('')
  const [archiveConflictMap, setArchiveConflictMap] = React.useState({})
  const [errMsg, setErrMsg] = React.useState('')

  React.useEffect(() => {
    if (!confirmRemoveId) return undefined
    const t = setTimeout(() => setConfirmRemoveId(''), 3000)
    return () => clearTimeout(t)
  }, [confirmRemoveId])

  const handleStatusChange = async (mission, nextStatus, opts = {}) => {
    if (!mission || !mission.id) return
    setOpenMenuId('')
    setErrMsg('')
    setBusyId(`status:${mission.id}`)
    try {
      const res = await setMissionStatusApi(mission.id, nextStatus, opts)
      if (!res || !res.ok) {
        setErrMsg((res && res.error) || bi('更新任务线状态失败', 'Failed to update task line status'))
      } else if (res.hostUnarchiveFailed) {
        setErrMsg(bi(`任务线已开启，但宿主对话还原失败：${res.hostUnarchiveError || '未知原因'}`, `Task Line reopened, but host chat restore failed: ${res.hostUnarchiveError || 'unknown error'}`))
      }
      if (res && res.hostArchiveBlocked) {
        setArchiveConflictMap(prev => ({ ...prev, [mission.id]: true }))
      } else {
        setArchiveConflictMap(prev => {
          if (!prev[mission.id]) return prev
          const nxt = { ...prev }
          delete nxt[mission.id]
          return nxt
        })
      }
    } finally {
      setBusyId('')
    }
  }

  const newOpen = Boolean(view && view.missionNewOpen)
  const newTitle = String((view && view.missionNewTitle) || '')
  const newCwd = String((view && view.missionNewCwd) || '')
  const newObj = String((view && view.missionNewObj) || '')

  const catalog = Array.isArray(view && view.missionsCatalog) ? view.missionsCatalog : []
  const livePulse = Array.isArray(view && view.liveSessionsPulse) ? view.liveSessionsPulse : []
  const hostSess = getHostOpenableSessions()
  const meta = (view && view.chiefMeta) || {}
  const mm = meta.missionMeta || null
  const curMissionId = (mm && mm.missionId) || ''
  const currentSid = String((view && view.sessionId) || store.sessionId || '').trim()
  const canSwapFresh = Boolean(currentSid && !(mm && mm.retired))

  React.useEffect(() => {
    void listMissionsApi(currentSid)
  }, [currentSid])

  const archivedCount = catalog.filter(m => m && m.status === 'archived').length
  const visibleCatalogCount = catalog.length - archivedCount
  const filtered = catalog.filter(m => {
    if (!m) return false
    if (filterStatus === 'all') return m.status !== 'archived'
    return m.status === filterStatus
  })
  const totalActive = catalog.filter(m => m && m.status === 'active').length
  const totalSwaps = catalog.reduce((acc, m) => acc + Math.max(0, (Number(m && m.generation) || 1) - 1), 0)
  const hasPaused = catalog.some(m => m && m.status === 'paused')
  const hasArchived = archivedCount > 0
  const unmappedLive = cuiMissionBuildOpenableSessions({
    hostSess,
    livePulse,
    missionsCatalog: catalog,
    currentSid,
  })
  const runningCount = unmappedLive.filter(s => s && s.running).length
    + catalog.filter(m => m && m.liveState && m.liveState.running).length
  const visibleLive = liveShowAll ? unmappedLive : unmappedLive.slice(0, 3)


  return renderMissionCommandRoomView({
    view, meta,
    theme: { themeId, resolvedTheme, compact, embedded },
    callbacks: { onBackToWorkbench, onExpandMainPage, handleStatusChange },
    ui: {
      filterStatus, setFilterStatus, liveShowAll, setLiveShowAll,
      openMenuId, setOpenMenuId, busyId, setBusyId, editingId, setEditingId,
      renameDraft, setRenameDraft, expandedHistMap, setExpandedHistMap,
      confirmRemoveId, setConfirmRemoveId, archiveConflictMap, setArchiveConflictMap,
      errMsg, setErrMsg, newOpen, newTitle, newCwd, newObj,
    },
    data: {
      catalog, hostSess, curMissionId, currentSid, canSwapFresh, archivedCount,
      visibleCatalogCount, filtered, totalActive, totalSwaps, hasPaused, hasArchived,
      unmappedLive, runningCount, visibleLive,
    },
  })
}

export {
  CuiMissionBanner,
  CuiMissionSwapModal,
}
