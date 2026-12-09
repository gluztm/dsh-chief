/**
 * PortabilityPanel.js
 *
 * Progressive-disclosure UI for Three-Domain Observability, single-click selective
 * export (`.chief-bundle.zip`, zero-privacy diagnostics `.zip`, AI snapshot), and
 * focused 2-step safe import + 3-slot rolling rollback for DSH Chief v2.5.0.
 */

import { React, h } from '../react-runtime.js'
import { COMPACT_MODES_META } from '../constants.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import {
  fetchDiagnosticsSnapshotApi,
  exportChiefBundleApi,
  previewChiefBundleImportApi,
  importChiefBundleApi,
  rollbackChiefBundleApi,
  retireSubagentsApi,
  runColdCompactApi,
  updateSecConfig,
  cuiFormatColdCompactFeedback,
  cuiFormatRetireSubagentsFeedback,
  copyText,
} from '../api.js'
import { Icon } from './common.js'
import { CuiSatellitesCard } from '../v3/extension-slots.js'

export const CUI_PORTABILITY_SCOPE_OPTIONS = [
  {
    key: 'config',
    zhShort: '配置与防线',
    enShort: 'Config & Guards',
    zhTitle: '全局配置与安全防线',
    enTitle: 'Config & Guardrails',
    zhHint: '包含偏好、主题、共享红线、物理防线与提示词，导前自动脱敏全部密钥。',
    enHint: 'Settings, themes, pinned bounds, guard walls & prompts (secrets redacted).',
  },
  {
    key: 'vault',
    zhShort: '记忆与档案',
    enShort: 'Memory & Vault',
    zhTitle: '记忆与知识资产库',
    enTitle: 'Memory & Archives Vault',
    zhHint: '包含长期记忆、画像、日记、语音手记、档案柜与冷库；保持 0 字节隔离。',
    enHint: 'Memory, profile, diary, voice inbox, archives & cold vault (0-byte isolated).',
  },
  {
    key: 'runtime',
    zhShort: '运行日志',
    enShort: 'Runtime Logs',
    zhTitle: '运行态与排障日志（只读脱敏）',
    enTitle: 'Runtime & Diagnostics Logs',
    zhHint: '只勾此项时自动导出零隐私排障日志；导入时严格忽略，不改本地配置。',
    enHint: 'Selecting only this exports a zero-privacy diagnostics zip; ignored on import.',
  },
]

export function cuiPortabilityPlanExport(scopesMap) {
  const m = scopesMap && typeof scopesMap === 'object' ? scopesMap : {}
  const selected = ['config', 'vault', 'runtime'].filter(k => Boolean(m[k]))
  const mode = selected.length === 1 && selected[0] === 'runtime' ? 'diagnostics' : 'full'
  let labelZh = '导出所选备份 (.zip)'
  let labelEn = 'Export Selected (.zip)'
  if (selected.length === 0) {
    labelZh = '请至少勾选一项导出内容'
    labelEn = 'Select at least 1 item'
  } else if (mode === 'diagnostics') {
    labelZh = '导出排障日志 (.zip)'
    labelEn = 'Export Diagnostics (.zip)'
  } else if (selected.length === 1 && selected[0] === 'config') {
    labelZh = '导出仅配置 (.zip)'
    labelEn = 'Export Config Only (.zip)'
  } else if (selected.length === 1 && selected[0] === 'vault') {
    labelZh = '导出仅记忆库 (.zip)'
    labelEn = 'Export Vault Only (.zip)'
  } else if (selected.length === 2 && !m.runtime) {
    labelZh = '导出换机备份 (.zip)'
    labelEn = 'Export Backup (.zip)'
  } else if (selected.length === 3) {
    labelZh = '导出全量备份 (.zip)'
    labelEn = 'Export Full Backup (.zip)'
  }
  return {
    selected,
    mode,
    disabled: selected.length === 0,
    labelZh,
    labelEn,
    label: bi(labelZh, labelEn),
  }
}

function cuiPortabilityFormatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0)
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB'
  if (n >= 1024) return (n / 1024).toFixed(1) + ' KB'
  return `${n} B`
}

function cuiPortabilityFormatTime(ts) {
  const n = Number(ts) || 0
  if (!n) return '—'
  try {
    return new Date(n).toLocaleString()
  } catch {
    return String(n)
  }
}

function cuiPortabilityRunModeLabel(rm) {
  if (rm === 'managed') return bi('托管', 'Managed')
  if (rm === 'patrol') return bi('巡检', 'Patrol')
  return bi('待命', 'Standby')
}

function cuiPortabilityPermLabel(perm) {
  if (perm === 'chief') return bi('L3 参谋长', 'L3 Chief')
  if (perm === 'strategist') return bi('L2 参谋', 'L2 Strategist')
  if (perm === 'assistant') return bi('L1 助手', 'L1 Assistant')
  return bi('L0 顾问', 'L0 Advisor')
}

export function cuiPortabilityDownloadBase64Zip(base64, filename) {
  if (typeof document === 'undefined' || typeof window === 'undefined' || !base64) return false
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || 'dsh-chief-export.chief-bundle.zip'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => {
    try { URL.revokeObjectURL(url) } catch {}
  }, 1500)
  return true
}

async function cuiPortabilityFileToBase64(file) {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function PortabilityPanel({ view, themeId = '' }) {
  const [diagInfo, setDiagInfo] = React.useState(null)
  const [busyAction, setBusyAction] = React.useState('')
  const [overviewOpen, setOverviewOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(true)
  const [exportHelpOpen, setExportHelpOpen] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(true)
  const [strategyOpen, setStrategyOpen] = React.useState(false)
  const [rollbackOpen, setRollbackOpen] = React.useState(false)
  const [exportScopes, setExportScopes] = React.useState({
    config: true,
    vault: true,
    runtime: false,
  })
  const [snapshotOpen, setSnapshotOpen] = React.useState(false)
  const [isDragging, setIsDragging] = React.useState(false)
  const [importB64, setImportB64] = React.useState('')
  const [importFileName, setImportFileName] = React.useState('')
  const [importFileBytes, setImportFileBytes] = React.useState(0)
  const [configMode, setConfigMode] = React.useState('overwrite')
  const [vaultMode, setVaultMode] = React.useState('merge')
  const [previewData, setPreviewData] = React.useState(null)
  const [secConfirmChecked, setSecConfirmChecked] = React.useState(false)
  const [statusBanner, setStatusBanner] = React.useState('')
  const [statusBannerDetail, setStatusBannerDetail] = React.useState('')
  const [hygieneFeedback, setHygieneFeedback] = React.useState(null)
  const [errorMsg, setErrorMsg] = React.useState('')

  const reportHygieneResult = (tone, text, opts = {}) => {
    const cleanText = String(text || '').trim()
    setHygieneFeedback({
      tone: tone || 'ok',
      text: cleanText,
      detail: opts.detail || '',
      canForceColdCompact: Boolean(opts.canForceColdCompact),
    })
    if (tone === 'err') {
      setStatusBanner('')
      setStatusBannerDetail('')
      setErrorMsg(cleanText)
    } else {
      setErrorMsg('')
      setStatusBanner(cleanText)
      setStatusBannerDetail(opts.detail || '')
    }
    if (cleanText) patch({ notice: cleanText })
  }

  const executePortabilityColdCompact = async (forceFlag = false) => {
    setBusyAction(forceFlag ? 'cold-compact-force' : 'cold-compact')
    setErrorMsg('')
    try {
      const res = await runColdCompactApi({
        sessionId,
        force: Boolean(forceFlag),
        trigger: forceFlag ? 'portability_force_btn' : 'portability_btn',
      })
      await refreshDiag()
      const fb = cuiFormatColdCompactFeedback(res)
      reportHygieneResult(fb.tone, fb.text, { canForceColdCompact: fb.canForce })
    } finally {
      setBusyAction('')
    }
  }

  const sessionId = (view && view.sessionId) || ''

  const refreshDiag = React.useCallback(async () => {
    setBusyAction(prev => prev || 'refresh')
    try {
      const res = await fetchDiagnosticsSnapshotApi({ sessionId })
      if (res && res.ok) {
        setDiagInfo(res)
        setErrorMsg('')
      } else {
        setErrorMsg((res && res.error) || bi('加载数据概览失败', 'Failed to load overview'))
      }
    } finally {
      setBusyAction('')
    }
  }, [sessionId])

  React.useEffect(() => {
    void refreshDiag()
  }, [refreshDiag])

  const runPreview = async (b64, nextCfgMode = configMode, nextVaultMode = vaultMode) => {
    if (!b64) return
    setBusyAction('preview')
    setErrorMsg('')
    setSecConfirmChecked(false)
    try {
      const res = await previewChiefBundleImportApi({
        base64: b64,
        configMode: nextCfgMode,
        vaultMode: nextVaultMode,
      })
      if (res && res.ok) {
        setPreviewData(res)
        setExportOpen(false)
        setImportOpen(true)
        setStatusBanner('')
        setStatusBannerDetail('')
      } else {
        setPreviewData(null)
        setErrorMsg((res && res.error) || bi('校验备份包失败', 'Invalid bundle'))
      }
    } finally {
      setBusyAction('')
    }
  }

  const processSelectedFile = async file => {
    if (!file) return
    setImportFileName(file.name)
    setImportFileBytes(Number(file.size) || 0)
    try {
      const b64 = await cuiPortabilityFileToBase64(file)
      setImportB64(b64)
      await runPreview(b64, configMode, vaultMode)
    } catch (err) {
      setErrorMsg(String((err && err.message) || err || '读取文件失败'))
    }
  }

  const handleFileChange = async event => {
    const file = event && event.target && event.target.files && event.target.files[0]
    await processSelectedFile(file)
  }

  const clearSelectedFile = () => {
    setImportB64('')
    setImportFileName('')
    setImportFileBytes(0)
    setPreviewData(null)
    setStrategyOpen(false)
    setSecConfirmChecked(false)
    setExportOpen(true)
  }

  const handleExportSelected = async () => {
    const plan = cuiPortabilityPlanExport(exportScopes)
    if (plan.disabled) return
    setBusyAction(plan.mode)
    setErrorMsg('')
    try {
      const res = await exportChiefBundleApi({ mode: plan.mode, scopes: plan.selected, sessionId })
      if (!res || !res.ok || !res.base64) {
        setErrorMsg((res && res.error) || bi('导出失败', 'Export failed'))
        return
      }
      cuiPortabilityDownloadBase64Zip(res.base64, res.filename)
      setStatusBannerDetail(res.sha256 ? `SHA-256 ${res.sha256}` : '')
      setStatusBanner(
        bi(
          `已导出 ${res.filename}（${cuiPortabilityFormatBytes(res.bytes)} · 已脱敏）`,
          `Exported ${res.filename} (${cuiPortabilityFormatBytes(res.bytes)} · sanitized)`,
        ),
      )
    } finally {
      setBusyAction('')
    }
  }

  const handleCopySnapshot = async () => {
    setBusyAction('snap')
    setErrorMsg('')
    try {
      const res = await fetchDiagnosticsSnapshotApi({ sessionId })
      if (!res || !res.ok || !res.markdown) {
        setErrorMsg((res && res.error) || bi('生成 AI 体检快照失败', 'Failed to generate snapshot'))
        return
      }
      setDiagInfo(res)
      copyText(res.markdown)
      setStatusBannerDetail('')
      setStatusBanner(
        bi(
          `已复制 AI 体检快照（约 ${res.estimatedTokens || 0} tokens · 已脱敏）`,
          `Copied AI snapshot (~${res.estimatedTokens || 0} tokens · sanitized)`,
        ),
      )
    } finally {
      setBusyAction('')
    }
  }

  const handleApplyImport = async () => {
    if (!importB64 || !previewData || !previewData.hasImportableData) return
    if (previewData.requiresSecurityConfirm && !secConfirmChecked) return
    setBusyAction('import')
    setErrorMsg('')
    try {
      const res = await importChiefBundleApi({
        base64: importB64,
        configMode,
        vaultMode,
        confirmSecurityChanges: Boolean(secConfirmChecked),
        _byUserClick: true,
      })
      if (!res || !res.ok) {
        setErrorMsg((res && res.error) || bi('导入失败', 'Import failed'))
        return
      }
      setStatusBannerDetail('')
      setStatusBanner(
        bi(
          `导入完成！已留存导入前备份 ${res.rollbackId || ''}，随时可一键撤销`,
          `Imported cleanly! Saved pre-import rollback ${res.rollbackId || ''}`,
        ),
      )
      setPreviewData(null)
      setImportB64('')
      setImportFileName('')
      setImportFileBytes(0)
      setStrategyOpen(false)
      setSecConfirmChecked(false)
      setRollbackOpen(true)
      await refreshDiag()
    } finally {
      setBusyAction('')
    }
  }

  const handleRollback = async rollbackId => {
    setBusyAction('rollback')
    setErrorMsg('')
    try {
      const res = await rollbackChiefBundleApi({ rollbackId })
      if (!res || !res.ok) {
        setErrorMsg((res && res.error) || bi('回滚失败', 'Rollback failed'))
        return
      }
      setStatusBannerDetail('')
      setStatusBanner(
        bi(
          `已回滚至 ${res.restoredId}（本机原有配置、密钥与档案已还原）`,
          `Restored rollback ${res.restoredId}`,
        ),
      )
      await refreshDiag()
    } finally {
      setBusyAction('')
    }
  }

  const rs = (diagInfo && diagInfo.runtimeStatus) || {}
  const cnt = (diagInfo && diagInfo.counts) || {}
  const rollbacks = (diagInfo && Array.isArray(diagInfo.rollbacks)) ? diagInfo.rollbacks : []
  const exportPlan = cuiPortabilityPlanExport(exportScopes)
  const modeLabel = cuiPortabilityRunModeLabel(rs.runMode)
  const permLabel = cuiPortabilityPermLabel(rs.permissionCeiling)
  const summaryLine = diagInfo
    ? bi(
        `当前数据 · 防线 ${cnt.guardWalls || 0} · 记忆 ${cnt.memoryItems || 0} · 档案 ${cnt.globalArchives || 0} · 运行态 ${modeLabel}`,
        `Data · Guards ${cnt.guardWalls || 0} · Memory ${cnt.memoryItems || 0} · Archives ${cnt.globalArchives || 0} · ${modeLabel}`,
      )
    : bi('正在读取当前数据概览…', 'Loading data overview…')

  const hiddenFileInput = h('input', {
    type: 'file',
    accept: '.zip,.chief-bundle.zip',
    'data-cui-import-file': '1',
    onChange: handleFileChange,
    style: {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      opacity: 0,
      cursor: 'pointer',
      margin: 0,
    },
  })

  return h(
    'div',
    {
      className: 'cui-port-root',
      'data-cui-portability': '1',
      'data-cui-theme': themeId,
    },

    // Dismissible Toast Notice (never locks screen space permanently)
    statusBanner
      ? h(
          'div',
          {
            className: 'cui-port-toast',
            'data-cui-portability-banner': '1',
            title: statusBannerDetail || undefined,
            'data-cui-tip': statusBannerDetail || undefined,
          },
          h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, statusBanner),
          h(
            'button',
            {
              type: 'button',
              className: 'cui-port-toast-close',
              'aria-label': bi('关闭提示', 'Dismiss notice'),
              onClick: () => {
                setStatusBanner('')
                setStatusBannerDetail('')
              },
            },
            h(Icon, { name: 'x', size: 12 }),
          ),
        )
      : null,

    errorMsg
      ? h(
          'div',
          {
            className: 'cui-port-toast',
            'data-tone': 'error',
            'data-cui-portability-error': '1',
          },
          h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, errorMsg),
          h(
            'button',
            {
              type: 'button',
              className: 'cui-port-toast-close',
              'aria-label': bi('关闭错误提示', 'Dismiss error'),
              onClick: () => setErrorMsg(''),
            },
            h(Icon, { name: 'x', size: 12 }),
          ),
        )
      : null,

    // Layer 0: Compact 1-Line Overview Strip (Three-Domain Grid collapsed by default)
    h(
      'div',
      { className: 'cui-port-card', 'data-open': overviewOpen ? '1' : '0' },
      h(
        'div',
        { className: 'cui-port-overview-bar' },
        h('span', { className: 'cui-port-overview-text', title: summaryLine }, summaryLine),
        h(
          'div',
          { className: 'cui-port-overview-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'cui-port-ghost-btn',
              'data-cui-portability-refresh': '1',
              'aria-label': bi('刷新当前数据概览', 'Refresh data overview'),
              'data-cui-tip': bi('刷新统计与快照摘要', 'Refresh counts & snapshot'),
              disabled: Boolean(busyAction),
              onClick: () => void refreshDiag(),
            },
            h(Icon, { name: 'refresh', size: 12, className: 'cui-port-refresh-ico' }),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'cui-port-ghost-btn',
              'data-cui-overview-toggle': '1',
              'data-open': overviewOpen ? '1' : '0',
              onClick: () => setOverviewOpen(v => !v),
            },
            h('span', null, bi('详情', 'Details')),
            h(Icon, { name: 'chevron', size: 11.5, className: 'cui-port-chevron' }),
          ),
        ),
      ),
      overviewOpen
        ? h(
            'div',
            { className: 'cui-port-domain-grid' },
            h(
              'div',
              {
                className: 'cui-port-domain-cell',
                'data-cui-domain-card': 'runtime',
                'data-cui-tip': bi('仅用于体检或排障，导入时严格忽略、永不覆盖本地状态。', 'Read-only status & redacted audit logs; never written on import.'),
              },
              h(
                'div',
                { className: 'cui-port-domain-head' },
                h('span', null, bi('运行态', 'Runtime')),
                h('span', { className: 'cui-port-domain-tag' }, 'Runtime'),
              ),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-text-2, var(--dnb-text-2))' } }, `${modeLabel} · ${permLabel}`),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-faint, var(--dnb-text-3))' } }, bi(`审计 ${cnt.auditLines || 0} · 拦截 ${cnt.blockedAuditCount || 0}`, `Audit ${cnt.auditLines || 0} · Blocked ${cnt.blockedAuditCount || 0}`)),
            ),
            h(
              'div',
              {
                className: 'cui-port-domain-cell',
                'data-cui-domain-card': 'config',
                'data-cui-tip': bi('偏好、主题、红线与物理防线，不含对话记录且凭据自动脱敏。', 'Settings, bounds & walls; excludes chat history and redacts secrets.'),
              },
              h(
                'div',
                { className: 'cui-port-domain-head' },
                h('span', null, bi('全局配置', 'Config')),
                h('span', { className: 'cui-port-domain-tag' }, 'Config'),
              ),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-text-2, var(--dnb-text-2))' } }, bi(`防线 ${cnt.guardWalls || 0} 条 · 红线 ${cnt.pinnedBounds || 0} 条`, `Walls ${cnt.guardWalls || 0} · Bounds ${cnt.pinnedBounds || 0}`)),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-faint, var(--dnb-text-3))' } }, bi('凭据自动脱敏 · 无会话上下文', 'Redacted · Zero chat leak')),
            ),
            h(
              'div',
              {
                className: 'cui-port-domain-cell',
                'data-cui-domain-card': 'vault',
                'data-cui-tip': bi('记忆、锁定画像、日记、手记、档案柜与冷库（0 字节隔离，约 ' + (diagInfo?.estimatedTokens || 0) + ' tokens）。', 'Memory, profile, diary, archives & cold vault (~' + (diagInfo?.estimatedTokens || 0) + ' tokens snapshot).'),
              },
              h(
                'div',
                { className: 'cui-port-domain-head' },
                h('span', null, bi('知识资产库', 'Vault')),
                h('span', { className: 'cui-port-domain-tag' }, 'Vault'),
              ),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-text-2, var(--dnb-text-2))' } }, bi(`记忆 ${cnt.memoryItems || 0} · 档案 ${cnt.globalArchives || 0} · 冷库 ${cnt.precipitatedEntries || 0}`, `Mem ${cnt.memoryItems || 0} · Arch ${cnt.globalArchives || 0} · Cold ${cnt.precipitatedEntries || 0}`)),
              h('div', { style: { fontSize: 10.5, color: 'var(--cui-faint, var(--dnb-text-3))' } }, bi(`锁栏 ${cnt.lockedProfileSections || 0} · 快照约 ${diagInfo?.estimatedTokens || 0} T`, `Locked ${cnt.lockedProfileSections || 0} · ~${diagInfo?.estimatedTokens || 0} tok`)),
            ),
          )
        : null,
      (() => {
        const fp = diagInfo?.footprint || view?.chiefMeta?.hygieneStatus?.footprint || null
        const coldMeta = view?.chiefMeta?.coldResume || {}
        const fpBytes = fp?.storage?.totalChiefBytes || 0
        const fpRetirable = fp?.agents?.completedRetirableCount ?? fp?.agents?.completedAllCount ?? 0
        const fpArchived = fp?.agents?.archivedCount ?? (Array.isArray(view?.chiefMeta?.archivedSubagents) ? view.chiefMeta.archivedSubagents.length : 0)
        const fpCacheState = fp?.cache?.cacheState || coldMeta.cacheState || 'unknown'
        const portSmartOn = Boolean(view?.chiefMeta?.tacticalModes?.smartCompact)
        const portSmartMeta = COMPACT_MODES_META.smart
        const portColdMeta = COMPACT_MODES_META.cold
        return h(
          React.Fragment,
          null,
          h(
            'div',
            { className: 'cui-port-footprint-strip', 'data-cui-footprint-strip': '1' },
            h('span', { className: 'cui-port-fp-metrics' },
              bi(
                `体积体检：助手存储 ${cuiPortabilityFormatBytes(fpBytes)} · 子代理待沉淀 ${fpRetirable}/已归档 ${fpArchived} · 前缀缓存 ${fpCacheState}`,
                `Footprint: ${cuiPortabilityFormatBytes(fpBytes)} · Subagents ${fpRetirable} retirable/${fpArchived} archived · Cache ${fpCacheState}`,
              )),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                'data-cui-action-retire-subagents': '1',
                'data-cui-tip-title': bi('📦 沉淀已完成子代理', '📦 Archive Completed Subagents'),
                'data-cui-tip': bi('把已完工子代理的关键结论提炼存入本局档案柜并从主队列收纳，绝不改写 DSH 原生 JSONL 日志。', 'Distills completed subagents into Session Cabinet cleanly without touching host JSONL logs.'),
                disabled: Boolean(busyAction),
                onClick: async () => {
                  setBusyAction('retire')
                  setErrorMsg('')
                  try {
                    const res = await retireSubagentsApi({ sessionId })
                    await refreshDiag()
                    const fb = cuiFormatRetireSubagentsFeedback(res)
                    reportHygieneResult(fb.tone, fb.text)
                  } finally { setBusyAction('') }
                },
              }, busyAction === 'retire' ? bi('沉淀中…', 'Archiving…') : bi('📦 沉淀子代理', '📦 Archive Subagents')),
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                'data-cui-port-smart-compact': '1',
                'data-tone': portSmartOn ? 'accent' : undefined,
                'data-cui-tip-title': bi(portSmartMeta.tipTitleZh, portSmartMeta.tipTitleEn),
                'data-cui-tip-meta': bi(portSmartMeta.tipMetaZh, portSmartMeta.tipMetaEn),
                'data-cui-tip': bi(portSmartMeta.tipZh, portSmartMeta.tipEn),
                disabled: Boolean(busyAction),
                onClick: async () => {
                  const nextSmart = !portSmartOn
                  await updateSecConfig({
                    tacticalModes: {
                      smartCompact: nextSmart,
                      ...(nextSmart ? { autoCompact: true } : {}),
                    },
                  })
                  reportHygieneResult(
                    'ok',
                    nextSmart
                      ? bi('✦ 已开启「智选压缩」：活跃期任务收口将自动先存档再压缩', '✦ Smart Compact enabled for active turns')
                      : bi('已关闭「智选压缩」偏好', 'Smart Compact disabled'),
                  )
                },
              }, portSmartOn ? bi('✦ 智选压缩：开', '✦ Smart: ON') : bi(portSmartMeta.labelZh, portSmartMeta.labelEn)),
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                'data-cui-action-cold-compact': '1',
                'data-cui-tip-title': bi(portColdMeta.tipTitleZh, portColdMeta.tipTitleEn),
                'data-cui-tip-meta': bi(portColdMeta.tipMetaZh, portColdMeta.tipMetaEn),
                'data-cui-tip': bi(portColdMeta.tipZh, portColdMeta.tipEn),
                disabled: Boolean(busyAction),
                onClick: () => void executePortabilityColdCompact(false),
              }, (busyAction === 'cold-compact' || busyAction === 'cold-compact-force')
                ? bi('瘦身中…', 'Compacting…')
                : bi(portColdMeta.labelZh, portColdMeta.labelEn)),
            ),
          ),
          hygieneFeedback && hygieneFeedback.text
            ? h(
                'div',
                {
                  className: 'cui-port-hygiene-feedback',
                  'data-cui-hygiene-feedback': '1',
                  'data-tone': hygieneFeedback.tone || 'ok',
                },
                h('span', { className: 'cui-port-hygiene-feedback-text' }, hygieneFeedback.text),
                h(
                  'div',
                  { className: 'cui-port-hygiene-feedback-actions' },
                  hygieneFeedback.canForceColdCompact
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        'data-tone': 'accent',
                        'data-cui-action-cold-compact-force': '1',
                        disabled: Boolean(busyAction),
                        onClick: () => void executePortabilityColdCompact(true),
                      }, busyAction === 'cold-compact-force' ? bi('强压中…', 'Compacting…') : bi('仍要立即强压', 'Force Now'))
                    : null,
                  h('button', {
                    type: 'button',
                    className: 'cui-port-toast-close',
                    'aria-label': bi('关闭操作反馈', 'Dismiss feedback'),
                    onClick: () => setHygieneFeedback(null),
                  }, h(Icon, { name: 'x', size: 11.5 })),
                ),
              )
            : null,
        )
      })(),
    ),

    // Layer 1: Clean Export Card (1-row 3 compact checkboxes, collapsible help, high-contrast button, aux snapshot bar)
    h(
      'div',
      { className: 'cui-port-card', 'data-open': exportOpen ? '1' : '0' },
      h(
        'div',
        {
          className: 'cui-port-card-head',
          'data-open': exportOpen ? '1' : '0',
          onClick: () => setExportOpen(v => !v),
        },
        h(
          'div',
          { className: 'cui-port-card-title-row' },
          h(Icon, { name: 'chevron', size: 12.5, className: 'cui-port-chevron cui-port-card-chevron' }),
          h('span', { className: 'cui-port-card-title' }, bi('导出备份', 'Export Backup')),
          !exportOpen
            ? h('span', { className: 'cui-port-card-sub' }, `· ${exportPlan.label}`)
            : null,
        ),
        exportOpen
          ? h(
              'button',
              {
                type: 'button',
                className: 'cui-port-ghost-btn',
                'data-cui-export-help-toggle': '1',
                'data-open': exportHelpOpen ? '1' : '0',
                onClick: e => {
                  e.stopPropagation()
                  setExportHelpOpen(v => !v)
                },
              },
              h('span', null, bi('说明', 'Info')),
              h(Icon, { name: 'chevron', size: 11, className: 'cui-port-chevron' }),
            )
          : h('span', { className: 'cui-port-card-sub' }, bi(`已选 ${exportPlan.selected.length}/3 项`, `${exportPlan.selected.length}/3 selected`)),
      ),
      exportOpen
        ? h(
            'div',
            { className: 'cui-port-card-body' },
            h(
              'div',
              { className: 'cui-port-scope-row' },
              CUI_PORTABILITY_SCOPE_OPTIONS.map(opt => {
                const checked = Boolean(exportScopes[opt.key])
                return h(
                  'label',
                  {
                    key: opt.key,
                    className: 'cui-port-scope-chip',
                    'data-checked': checked ? '1' : '0',
                    'data-cui-tip': bi(opt.zhHint, opt.enHint),
                    title: bi(opt.zhHint, opt.enHint),
                  },
                  h('input', {
                    type: 'checkbox',
                    'data-cui-export-opt': opt.key,
                    checked,
                    onChange: e => {
                      const on = Boolean(e && e.target && e.target.checked)
                      setExportScopes(prev => ({ ...prev, [opt.key]: on }))
                    },
                    style: {
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      opacity: 0,
                      cursor: 'pointer',
                      margin: 0,
                    },
                  }),
                  h(
                    'span',
                    { className: 'cui-port-chk', 'aria-hidden': true },
                    checked ? h(Icon, { name: 'check', size: 10, style: { strokeWidth: 2.5 } }) : null,
                  ),
                  h('span', null, bi(opt.zhShort, opt.enShort)),
                )
              }),
            ),
            exportHelpOpen
              ? h(
                  'div',
                  { className: 'cui-port-help-box' },
                  CUI_PORTABILITY_SCOPE_OPTIONS.map(opt =>
                    h('div', { key: opt.key }, `• ${bi(opt.zhShort, opt.enShort)}：${bi(opt.zhHint, opt.enHint)}`),
                  ),
                )
              : null,
            h(
              'button',
              {
                type: 'button',
                className: 'cui-port-primary-btn',
                'data-cui-export-selected': '1',
                disabled: Boolean(busyAction) || exportPlan.disabled,
                onClick: () => void handleExportSelected(),
              },
              h(Icon, { name: 'trayOut', size: 13.5 }),
              h('span', null, exportPlan.label),
            ),
            h(
              'div',
              { className: 'cui-port-aux-bar' },
              h('span', null, bi('排障辅助（零隐私脱敏）', 'Diagnostics Helper')),
              h(
                'div',
                { className: 'cui-port-aux-links' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'cui-port-aux-link',
                    'data-cui-copy-snapshot': '1',
                    disabled: Boolean(busyAction),
                    onClick: () => void handleCopySnapshot(),
                  },
                  h(Icon, { name: 'copy', size: 11.5 }),
                  h('span', null, bi('复制 AI 体检快照', 'Copy AI Snapshot')),
                ),
                diagInfo && diagInfo.markdown
                  ? h(
                      React.Fragment,
                      null,
                      h('span', { 'aria-hidden': true }, '·'),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'cui-port-aux-link',
                          'data-cui-snapshot-toggle': '1',
                          'data-open': snapshotOpen ? '1' : '0',
                          onClick: () => setSnapshotOpen(v => !v),
                        },
                        h('span', null, snapshotOpen ? bi('收起文本', 'Hide Text') : bi('预览文本', 'Preview Text')),
                        h(Icon, { name: 'chevron', size: 11, className: 'cui-port-chevron' }),
                      ),
                    )
                  : null,
              ),
            ),
            snapshotOpen && diagInfo && diagInfo.markdown
              ? h(
                  'pre',
                  {
                    className: 'cui-port-snapshot-pre',
                    'data-cui-snapshot-preview': '1',
                  },
                  diagInfo.markdown,
                )
              : null,
          )
        : null,
    ),

    // Layer 2: Progressive Import & Restore Card (Clean Dropzone -> Auto-Focused Preview -> Strategy on Demand -> 3-Slot Rollback Footer)
    h(
      'div',
      { className: 'cui-port-card', 'data-open': importOpen ? '1' : '0' },
      h(
        'div',
        {
          className: 'cui-port-card-head',
          'data-open': importOpen ? '1' : '0',
          onClick: () => setImportOpen(v => !v),
        },
        h(
          'div',
          { className: 'cui-port-card-title-row' },
          h(Icon, { name: 'chevron', size: 12.5, className: 'cui-port-chevron cui-port-card-chevron' }),
          h('span', { className: 'cui-port-card-title' }, bi('导入与恢复', 'Import & Restore')),
        ),
        h('span', { className: 'cui-port-card-sub' }, importFileName || bi('导前自动留存快照，最多 3 份', 'Up to 3 auto rollback points')),
      ),
      importOpen
        ? h(
            'div',
            { className: 'cui-port-card-body' },
            !importFileName && !previewData
              ? h(
                  'div',
                  {
                    className: 'cui-port-dropzone',
                    'data-cui-dropzone': '1',
                    'data-drag': isDragging ? '1' : '0',
                    onDragOver: e => {
                      e.preventDefault()
                      if (!isDragging) setIsDragging(true)
                    },
                    onDragLeave: () => setIsDragging(false),
                    onDrop: e => {
                      e.preventDefault()
                      setIsDragging(false)
                      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]
                      if (f) void processSelectedFile(f)
                    },
                  },
                  hiddenFileInput,
                  h(Icon, { name: 'trayIn', size: 18, className: 'cui-port-drop-icon' }),
                  h('div', { style: { fontSize: 12, fontWeight: 500, color: 'var(--cui-text, var(--dnb-text))' } },
                    bi('点击选择或拖入 .chief-bundle.zip 备份包', 'Click or drop a .chief-bundle.zip bundle here')),
                  h('div', { style: { fontSize: 10.5, color: 'var(--cui-muted, var(--dnb-text-3))' } },
                    bi('导入前会展示变更差异，并自动保留本机原有配置回滚点', 'Shows full diff first & auto-saves a local rollback snapshot')),
                )
              : h(
                  'div',
                  { className: 'cui-port-file-bar' },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
                    h(Icon, { name: 'archive', size: 13.5, className: 'cui-port-file-icon' }),
                    h('span', {
                      style: { fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
                      title: importFileName,
                    }, importFileName),
                    importFileBytes > 0
                      ? h('span', { style: { fontSize: 10.5, color: 'var(--cui-muted, var(--dnb-text-3))', flexShrink: 0 } }, cuiPortabilityFormatBytes(importFileBytes))
                      : null,
                  ),
                  h(
                    'div',
                    { style: { display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 } },
                    h(
                      'label',
                      { className: 'cui-port-ghost-btn', style: { position: 'relative', overflow: 'hidden' } },
                      hiddenFileInput,
                      h('span', null, bi('更换', 'Replace')),
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'cui-port-ghost-btn',
                        'aria-label': bi('移除所选文件', 'Clear file'),
                        onClick: clearSelectedFile,
                      },
                      h(Icon, { name: 'x', size: 12 }),
                    ),
                  ),
                ),

            previewData
              ? h(
                  'div',
                  { className: 'cui-port-preview-box', 'data-cui-import-preview': '1' },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                    h('span', { style: { fontWeight: 600, color: 'var(--cui-text, var(--dnb-text))' } },
                      bi(`差异预览 · 来源 v${(previewData.manifest && previewData.manifest.coreVersion) || '?'}`, `Diff Preview · From v${(previewData.manifest && previewData.manifest.coreVersion) || '?'}`)),
                    h('span', { style: { fontSize: 10.5, color: 'var(--cui-muted, var(--dnb-text-3))' } },
                      bi('运行日志已忽略', 'Logs ignored')),
                  ),
                  h('div', { style: { color: 'var(--cui-text-2, var(--dnb-text-2))', lineHeight: 1.45 } },
                    bi(
                      `配置将更新 ${(previewData.config && previewData.config.updatedConfigKeys ? previewData.config.updatedConfigKeys.length : 0)} 项；已保护 ${(previewData.config && previewData.config.preservedSecretKeys ? previewData.config.preservedSecretKeys.length : 0)} 项本机真密钥不被占位符覆盖。`,
                      `Config keys: ${(previewData.config && previewData.config.updatedConfigKeys ? previewData.config.updatedConfigKeys.length : 0)}; preserved ${(previewData.config && previewData.config.preservedSecretKeys ? previewData.config.preservedSecretKeys.length : 0)} local secrets.`,
                    )),
                  h('div', { style: { color: 'var(--cui-text-2, var(--dnb-text-2))', lineHeight: 1.45 } },
                    bi(
                      `记忆 +${previewData.vault.memoryAdded}（去重跳过 ${previewData.vault.memorySkipped}），档案 +${previewData.vault.globalArchiveAdded}，冷库 +${previewData.vault.precipitatedAdded}；已保护锁定画像 ${previewData.vault.protectedProfileSections.length} 栏。`,
                      `Vault: +${previewData.vault.memoryAdded} mem, +${previewData.vault.globalArchiveAdded} archives, +${previewData.vault.precipitatedAdded} cold; ${previewData.vault.protectedProfileSections.length} locked profile sections untouched.`,
                    )),

                  // Strategy Foldout (Hidden cleanly behind 1-line summary until clicked)
                  h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 2 } },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                      h('span', { style: { fontSize: 11, color: 'var(--cui-muted, var(--dnb-text-3))' } },
                        bi(
                          `导入策略：${configMode === 'fill_missing' ? '仅补缺项' : '覆盖更新'} · ${vaultMode === 'replace' ? '清空替换' : '智能合并'}`,
                          `Strategy: ${configMode === 'fill_missing' ? 'Fill Missing' : 'Overwrite'} · ${vaultMode === 'replace' ? 'Replace' : 'Merge'}`,
                        )),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'cui-port-ghost-btn',
                          'data-cui-import-strategy-toggle': '1',
                          'data-open': strategyOpen ? '1' : '0',
                          onClick: () => setStrategyOpen(v => !v),
                        },
                        h('span', null, bi('修改', 'Change')),
                        h(Icon, { name: 'chevron', size: 11, className: 'cui-port-chevron' }),
                      ),
                    ),
                    strategyOpen
                      ? h(
                          'div',
                          { style: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' } },
                          h(
                            'div',
                            { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
                            h('span', { style: { fontSize: 11, color: 'var(--cui-muted, var(--dnb-text-3))' } }, bi('配置：', 'Config:')),
                            h(
                              'div',
                              { className: 'cui-port-seg' },
                              h('button', {
                                type: 'button',
                                className: 'cui-port-seg-btn',
                                'data-active': configMode === 'overwrite' ? '1' : '0',
                                onClick: () => {
                                  setConfigMode('overwrite')
                                  if (importB64) void runPreview(importB64, 'overwrite', vaultMode)
                                },
                              }, bi('覆盖更新', 'Overwrite')),
                              h('button', {
                                type: 'button',
                                className: 'cui-port-seg-btn',
                                'data-active': configMode === 'fill_missing' ? '1' : '0',
                                onClick: () => {
                                  setConfigMode('fill_missing')
                                  if (importB64) void runPreview(importB64, 'fill_missing', vaultMode)
                                },
                              }, bi('仅补缺项', 'Fill Missing')),
                            ),
                          ),
                          h(
                            'div',
                            { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
                            h('span', { style: { fontSize: 11, color: 'var(--cui-muted, var(--dnb-text-3))' } }, bi('知识库：', 'Vault:')),
                            h(
                              'div',
                              { className: 'cui-port-seg' },
                              h('button', {
                                type: 'button',
                                className: 'cui-port-seg-btn',
                                'data-active': vaultMode === 'merge' ? '1' : '0',
                                onClick: () => {
                                  setVaultMode('merge')
                                  if (importB64) void runPreview(importB64, configMode, 'merge')
                                },
                              }, bi('智能合并', 'Smart Merge')),
                              h('button', {
                                type: 'button',
                                className: 'cui-port-seg-btn',
                                'data-danger': '1',
                                'data-active': vaultMode === 'replace' ? '1' : '0',
                                onClick: () => {
                                  setVaultMode('replace')
                                  if (importB64) void runPreview(importB64, configMode, 'replace')
                                },
                              }, bi('清空替换', 'Replace')),
                            ),
                          ),
                        )
                      : null,
                  ),

                  previewData.requiresSecurityConfirm
                    ? h(
                        'label',
                        { className: 'cui-port-sec-confirm' },
                        h('input', {
                          type: 'checkbox',
                          'data-cui-import-sec-confirm': '1',
                          checked: secConfirmChecked,
                          onChange: e => setSecConfirmChecked(Boolean(e && e.target && e.target.checked)),
                          style: { marginTop: 2 },
                        }),
                        h('span', { style: { fontSize: 11, color: 'var(--cui-text, var(--dnb-text))' } },
                          bi(
                            `安全防线变更确认：${(previewData.securityConfirmReasons || []).join('；')}。勾选同意后允许写入。`,
                            `Security confirmation required: ${(previewData.securityConfirmReasons || []).join('; ')}.`,
                          )),
                      )
                    : null,

                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'cui-port-primary-btn',
                      'data-cui-import-apply': '1',
                      disabled: Boolean(busyAction) || !previewData.hasImportableData || (previewData.requiresSecurityConfirm && !secConfirmChecked),
                      onClick: () => void handleApplyImport(),
                    },
                    h('span', null, bi('确认安全导入（自动备份当前状态）', 'Confirm Import (Auto-Backup)')),
                  ),
                )
              : null,

            // Progressive Rollback Footer
            h(
              'div',
              { className: 'cui-port-rb-foot', 'data-cui-rollback-list': '1' },
              rollbacks.length === 0
                ? h('div', { style: { fontSize: 11, color: 'var(--cui-muted, var(--dnb-text-3))' } },
                    bi('自动回滚点 0/3 · 首次安全导入前自动创建', 'Auto-rollbacks 0/3 · Created before first import'))
                : h(
                    React.Fragment,
                    null,
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                      h('span', { style: { fontSize: 11, fontWeight: 500, color: 'var(--cui-text-2, var(--dnb-text-2))' } },
                        bi(`自动回滚点（${rollbacks.length}/3）· 最新 ${cuiPortabilityFormatTime(rollbacks[0]?.createdAt)}`, `Auto-rollbacks (${rollbacks.length}/3) · Latest ${cuiPortabilityFormatTime(rollbacks[0]?.createdAt)}`)),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'cui-port-ghost-btn',
                          'data-cui-rollback-toggle': '1',
                          'data-open': rollbackOpen ? '1' : '0',
                          onClick: () => setRollbackOpen(v => !v),
                        },
                        h('span', null, rollbackOpen ? bi('收起', 'Hide') : bi('管理', 'Manage')),
                        h(Icon, { name: 'chevron', size: 11, className: 'cui-port-chevron' }),
                      ),
                    ),
                    rollbackOpen
                      ? rollbacks.map(rb =>
                          h(
                            'div',
                            {
                              key: rb.id,
                              className: 'cui-port-rb-row',
                            },
                            h('span', { style: { color: 'var(--cui-text-2, var(--dnb-text-2))' } },
                              `${rb.id} · ${cuiPortabilityFormatTime(rb.createdAt)} · ${cuiPortabilityFormatBytes(rb.bytes)}`),
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              'data-cui-rollback-btn': rb.id,
                              disabled: Boolean(busyAction),
                              onClick: () => void handleRollback(rb.id),
                            }, bi('一键还原', 'Restore')),
                          ),
                        )
                      : null,
                  ),
            ),
          )
        : null,
    ),

    h(CuiSatellitesCard, { view }),
  )
}
