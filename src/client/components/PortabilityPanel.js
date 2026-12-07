/**
 * PortabilityPanel.js
 *
 * Three-domain observability (runtime / config / vault), 3 one-click exports
 * (`.chief-bundle.zip`, AI markdown snapshot, diagnostics-only log zip), and
 * 4-step rollback-guarded import UI for DSH Chief v2.5.0.
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import {
  fetchDiagnosticsSnapshotApi,
  exportChiefBundleApi,
  previewChiefBundleImportApi,
  importChiefBundleApi,
  rollbackChiefBundleApi,
  copyText,
} from '../api.js'
import { AccCard } from './common.js'

export const CUI_PORTABILITY_SCOPE_OPTIONS = [
  {
    key: 'config',
    zhTitle: '全局配置与安全防线',
    enTitle: 'Config & Guardrails',
    zhHint: '偏好设置、主题、共享红线、物理驻墙、自定义提示词（敏感凭据自动脱敏）',
    enHint: 'Global settings, themes, pinned bounds, guard walls & prompts (secrets redacted)',
  },
  {
    key: 'vault',
    zhTitle: '记忆与知识资产库',
    enTitle: 'Memory & Archives Vault',
    zhHint: '长期记忆、个人画像、日记、语音手记、全局工程档案柜与沉淀冷库',
    enHint: 'Long-term memory, profile, diary, voice inbox, global archives & cold vault',
  },
  {
    key: 'runtime',
    zhTitle: '运行态与排障日志（只读脱敏）',
    enTitle: 'Runtime & Diagnostics Logs (Sanitized)',
    zhHint: '仅勾此项时自动导出零隐私排障日志包；导入时自动忽略，绝不覆盖本地环境',
    enHint: 'Selecting only this exports a zero-privacy diagnostics zip; ignored on import',
  },
]

export function cuiPortabilityPlanExport(scopesMap) {
  const m = scopesMap && typeof scopesMap === 'object' ? scopesMap : {}
  const selected = ['config', 'vault', 'runtime'].filter(k => Boolean(m[k]))
  const mode = selected.length === 1 && selected[0] === 'runtime' ? 'diagnostics' : 'full'
  let labelZh = '📦 一键导出所选（自定义组合 .chief-bundle.zip）'
  let labelEn = '📦 Export Selected (Custom Bundle .zip)'
  if (selected.length === 0) {
    labelZh = '请至少勾选一项导出内容'
    labelEn = 'Select at least 1 item to export'
  } else if (mode === 'diagnostics') {
    labelZh = '📦 一键导出所选（零隐私排障日志包 .zip）'
    labelEn = '📦 Export Selected (Diagnostics Zip)'
  } else if (selected.length === 1 && selected[0] === 'config') {
    labelZh = '📦 一键导出所选（仅配置与防线 .zip）'
    labelEn = '📦 Export Selected (Config Only .zip)'
  } else if (selected.length === 1 && selected[0] === 'vault') {
    labelZh = '📦 一键导出所选（仅记忆与知识库 .zip）'
    labelEn = '📦 Export Selected (Vault Only .zip)'
  } else if (selected.length === 2 && !m.runtime) {
    labelZh = '📦 一键导出所选（换机迁移包 .chief-bundle.zip）'
    labelEn = '📦 Export Selected (Migration Bundle .zip)'
  } else if (selected.length === 3) {
    labelZh = '📦 一键导出所选（全量迁移 + 日志 .chief-bundle.zip）'
    labelEn = '📦 Export Selected (Full + Logs .zip)'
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
  const [exportScopes, setExportScopes] = React.useState({
    config: true,
    vault: true,
    runtime: false,
  })
  const [snapshotOpen, setSnapshotOpen] = React.useState(false)
  const [importB64, setImportB64] = React.useState('')
  const [importFileName, setImportFileName] = React.useState('')
  const [configMode, setConfigMode] = React.useState('overwrite')
  const [vaultMode, setVaultMode] = React.useState('merge')
  const [previewData, setPreviewData] = React.useState(null)
  const [secConfirmChecked, setSecConfirmChecked] = React.useState(false)
  const [statusBanner, setStatusBanner] = React.useState('')
  const [errorMsg, setErrorMsg] = React.useState('')
  const [domainsOpen, setDomainsOpen] = React.useState(true)
  const [exportOpen, setExportOpen] = React.useState(true)
  const [importOpen, setImportOpen] = React.useState(true)

  const sessionId = (view && view.sessionId) || ''

  const refreshDiag = React.useCallback(async () => {
    setBusyAction(prev => prev || 'refresh')
    try {
      const res = await fetchDiagnosticsSnapshotApi({ sessionId })
      if (res && res.ok) {
        setDiagInfo(res)
        setErrorMsg('')
      } else {
        setErrorMsg((res && res.error) || bi('加载运行态观测失败', 'Failed to load diagnostics'))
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
      } else {
        setPreviewData(null)
        setErrorMsg((res && res.error) || bi('校验迁移包失败', 'Invalid bundle'))
      }
    } finally {
      setBusyAction('')
    }
  }

  const handleFileChange = async event => {
    const file = event && event.target && event.target.files && event.target.files[0]
    if (!file) return
    setImportFileName(file.name)
    try {
      const b64 = await cuiPortabilityFileToBase64(file)
      setImportB64(b64)
      await runPreview(b64, configMode, vaultMode)
    } catch (err) {
      setErrorMsg(String((err && err.message) || err || '读取文件失败'))
    }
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
      setStatusBanner(
        bi(
          `已导出 ${res.filename}（${cuiPortabilityFormatBytes(res.bytes)} · 已完成密钥脱敏 · SHA-256 ${String(res.sha256 || '').slice(0, 12)}…）`,
          `Exported ${res.filename} (${cuiPortabilityFormatBytes(res.bytes)} · sanitized · SHA-256 ${String(res.sha256 || '').slice(0, 12)}…)`,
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
      setStatusBanner(
        bi(
          `已复制 AI 体检快照到剪贴板（约 ${res.estimatedTokens || 0} tokens，已脱敏零泄露）`,
          `Copied AI diagnostics snapshot (~${res.estimatedTokens || 0} tokens, sanitized)`,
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
      setStatusBanner(
        bi(
          `导入完成！已生成导入前自动回滚点 ${res.rollbackId || ''}（可随时一键撤销）`,
          `Imported cleanly! Auto-saved rollback point ${res.rollbackId || ''}`,
        ),
      )
      setPreviewData(null)
      setImportB64('')
      setImportFileName('')
      setSecConfirmChecked(false)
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
      setStatusBanner(
        bi(
          `已回滚至 ${res.restoredId}（原有本地配置、真密钥与档案已完整还原）`,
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

  return h(
    'div',
    {
      'data-cui-portability': '1',
      'data-cui-theme': themeId,
      style: { display: 'flex', flexDirection: 'column', gap: 9 },
    },
    statusBanner
      ? h(
          'div',
          {
            'data-cui-portability-banner': '1',
            style: {
              padding: '7px 10px',
              borderRadius: 10,
              fontSize: 11.5,
              background: 'color-mix(in srgb, var(--dnb-sage) 14%, transparent)',
              border: '1px solid color-mix(in srgb, var(--dnb-sage) 35%, transparent)',
              color: 'var(--dnb-text)',
            },
          },
          statusBanner,
        )
      : null,
    errorMsg
      ? h(
          'div',
          {
            'data-cui-portability-error': '1',
            style: {
              padding: '7px 10px',
              borderRadius: 10,
              fontSize: 11.5,
              background: 'color-mix(in srgb, var(--dnb-coral) 14%, transparent)',
              border: '1px solid color-mix(in srgb, var(--dnb-coral) 38%, transparent)',
              color: 'var(--dnb-coral)',
            },
          },
          errorMsg,
        )
      : null,

    // 1. Three-Domain Observability
    h(
      AccCard,
      {
        open: domainsOpen,
        onToggle: () => setDomainsOpen(v => !v),
        tone: 'accent',
        title: bi('三域实时观测（运行态 / 配置与防线 / 知识库）', 'Three-Domain Observability'),
        badges: h('span', { className: 'dnb-acc-badge' }, diagInfo ? `~${diagInfo.estimatedTokens || 0}T` : '…'),
        preview: `${bi('审计', 'Audit')} ${cnt.auditLines || 0} · ${bi('记忆', 'Mem')} ${cnt.memoryItems || 0} · ${bi('回滚点', 'Rollbacks')} ${rollbacks.length}/3`,
        actions: h('button', {
          type: 'button',
          className: 'dnb-pill',
          'data-cui-portability-refresh': '1',
          style: { height: 21, padding: '0 8px', fontSize: 10.5 },
          disabled: Boolean(busyAction),
          onClick: e => {
            e.stopPropagation()
            void refreshDiag()
          },
        }, bi('刷新观测', 'Refresh')),
        bodyStyle: { padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 7 },
      },
      h(
        'div',
        {
          style: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 6,
          },
        },
        h(
          'div',
          {
            className: 'dnb-cell',
            'data-cui-domain-card': 'runtime',
            'data-cui-tip-title': bi('运行态 Runtime（严格只读）', 'Runtime (Read-Only)'),
            'data-cui-tip': bi('采集当前模式、KV 缓存尾插与脱敏审计账本/告警流水；仅用于体检或提 Issue，导入时严格忽略永不回写。', 'Read-only status, KV prefix digest state & redacted logs. Never overwritten on import.'),
            style: { flexDirection: 'column', alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, border: '1px solid var(--dnb-border)', gap: 3 },
          },
          h('div', { style: { fontSize: 11, fontWeight: 600 } }, bi('🟢 Runtime（只读运行态）', '🟢 Runtime (Read-Only)')),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)' } }, `${rs.runMode || 'off'} · ${rs.permissionCeiling || 'advisor'}`),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi(`审计 ${cnt.auditLines || 0} 条 · 拦截 ${cnt.blockedAuditCount || 0} 次`, `Audit ${cnt.auditLines || 0} · Blocked ${cnt.blockedAuditCount || 0}`)),
        ),
        h(
          'div',
          {
            className: 'dnb-cell',
            'data-cui-domain-card': 'config',
            'data-cui-tip-title': bi('配置与防线 Config（全局剥离瞬态）', 'Config & Guardrails'),
            'data-cui-tip': bi('包含全局偏好、共享红线、物理驻墙与自定义提示词，已严格剥离各对话瞬态并在导出时对全部密钥打码。', 'Global settings, pinned bounds, guard walls & prompts with secrets redacted.'),
            style: { flexDirection: 'column', alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, border: '1px solid var(--dnb-border)', gap: 3 },
          },
          h('div', { style: { fontSize: 11, fontWeight: 600 } }, bi('🛡️ Config（全局配置与防线）', '🛡️ Config & Guardrails')),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)' } }, bi(`物理驻墙 ${cnt.guardWalls || 0} 条 · 红线 ${cnt.pinnedBounds || 0} 条`, `Walls ${cnt.guardWalls || 0} · Bounds ${cnt.pinnedBounds || 0}`)),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('密钥自动脱敏 · 绝不打包会话垃圾', 'Redacted · Zero session leak')),
        ),
        h(
          'div',
          {
            className: 'dnb-cell',
            'data-cui-domain-card': 'vault',
            'data-cui-tip-title': bi('知识库 Vault（0 字节隔离）', 'Vault (0-Byte Isolated)'),
            'data-cui-tip': bi('包含助手记忆、5 维画像（尊重已锁定栏）、日记、语音手记、全局工程档案柜与沉淀冷库。', 'Chief memory, profile, diary, voice inbox, global vault & cold precipitated vault.'),
            style: { flexDirection: 'column', alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, border: '1px solid var(--dnb-border)', gap: 3 },
          },
          h('div', { style: { fontSize: 11, fontWeight: 600 } }, bi('🗄️ Vault（记忆与档案资产库）', '🗄️ Vault (Memory & Archives)')),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)' } }, bi(`记忆 ${cnt.memoryItems || 0} · 档案 ${cnt.globalArchives || 0} · 冷库 ${cnt.precipitatedEntries || 0}`, `Mem ${cnt.memoryItems || 0} · Arch ${cnt.globalArchives || 0} · Cold ${cnt.precipitatedEntries || 0}`)),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi(`锁定画像 ${cnt.lockedProfileSections || 0} 栏 · 日记 ${cnt.diaryEntries || 0}`, `Locked ${cnt.lockedProfileSections || 0} · Diary ${cnt.diaryEntries || 0}`)),
        ),
      ),
    ),

    // 2. Selective One-Click Export + AI Snapshot
    h(
      AccCard,
      {
        open: exportOpen,
        onToggle: () => setExportOpen(v => !v),
        tone: 'emerald',
        title: bi('一键导出（自由勾选导出范围 · 换机迁移 / 排障日志）', 'One-Click Export (Select What to Export)'),
        preview: bi(`已选 ${exportPlan.selected.length}/3 项 · 强制脱敏`, `${exportPlan.selected.length}/3 selected · SecretRedactor`),
        bodyStyle: { padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 8 },
      },
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 5 } },
        CUI_PORTABILITY_SCOPE_OPTIONS.map(opt =>
          h(
            'label',
            {
              key: opt.key,
              style: {
                display: 'flex',
                alignItems: 'flex-start',
                gap: 7,
                padding: '6px 8px',
                borderRadius: 8,
                border: exportScopes[opt.key]
                  ? '1px solid color-mix(in srgb, var(--dnb-accent, #4c8df6) 45%, transparent)'
                  : '1px solid var(--dnb-border)',
                background: exportScopes[opt.key]
                  ? 'color-mix(in srgb, var(--dnb-accent, #4c8df6) 8%, transparent)'
                  : 'transparent',
                cursor: 'pointer',
              },
            },
            h('input', {
              type: 'checkbox',
              'data-cui-export-opt': opt.key,
              checked: Boolean(exportScopes[opt.key]),
              onChange: e => {
                const checked = Boolean(e && e.target && e.target.checked)
                setExportScopes(prev => ({ ...prev, [opt.key]: checked }))
              },
              style: { marginTop: 2 },
            }),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
              h('span', { style: { fontSize: 11.5, fontWeight: 600, color: 'var(--dnb-text)' } }, bi(opt.zhTitle, opt.enTitle)),
              h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi(opt.zhHint, opt.enHint)),
            ),
          ),
        ),
      ),
      h(
        'div',
        { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          'data-cui-export-selected': '1',
          disabled: Boolean(busyAction) || exportPlan.disabled,
          onClick: () => void handleExportSelected(),
          style: { fontSize: 11.5, padding: '6px 12px' },
        }, exportPlan.label),
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          'data-cui-copy-snapshot': '1',
          disabled: Boolean(busyAction),
          onClick: () => void handleCopySnapshot(),
          style: { fontSize: 11.5, padding: '6px 10px' },
        }, bi('📋 复制 AI 体检快照', '📋 Copy AI Snapshot')),
      ),
      diagInfo && diagInfo.markdown
        ? h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              style: { alignSelf: 'flex-start' },
              onClick: () => setSnapshotOpen(v => !v),
            }, snapshotOpen ? bi('收起 AI 体检快照预览', 'Hide Snapshot') : bi('展开查看 AI 体检快照 Markdown', 'Preview AI Snapshot Markdown')),
            snapshotOpen
              ? h('pre', {
                  'data-cui-snapshot-preview': '1',
                  style: {
                    margin: 0,
                    padding: '8px 10px',
                    borderRadius: 8,
                    fontSize: 10.5,
                    lineHeight: 1.45,
                    maxHeight: 200,
                    overflow: 'auto',
                    background: 'var(--dnb-surface-2, rgba(0,0,0,0.08))',
                    border: '1px solid var(--dnb-border)',
                    whiteSpace: 'pre-wrap',
                  },
                }, diagInfo.markdown)
              : null,
          )
        : null,
    ),

    // 3. Safe Import 4-Step Wizard + Rollbacks
    h(
      AccCard,
      {
        open: importOpen,
        onToggle: () => setImportOpen(v => !v),
        tone: 'amber',
        title: bi('安全导入与自动回滚（四步门禁 · 滚存 3 份备份）', 'Safe Import & 3-Slot Rollback'),
        preview: importFileName || bi('选择 .chief-bundle.zip 预览差异', 'Pick .zip bundle to diff'),
        bodyStyle: { padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 8 },
      },
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
        h('input', {
          type: 'file',
          accept: '.zip,.chief-bundle.zip',
          'data-cui-import-file': '1',
          onChange: handleFileChange,
          style: { fontSize: 11.5 },
        }),
        h(
          'div',
          { style: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 11 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 4 } },
            h('span', { style: { color: 'var(--dnb-text-2)' } }, bi('配置：', 'Config:')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': configMode === 'overwrite' ? 'accent' : undefined,
              onClick: () => {
                setConfigMode('overwrite')
                if (importB64) void runPreview(importB64, 'overwrite', vaultMode)
              },
            }, bi('覆盖更新', 'Overwrite')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': configMode === 'fill_missing' ? 'accent' : undefined,
              onClick: () => {
                setConfigMode('fill_missing')
                if (importB64) void runPreview(importB64, 'fill_missing', vaultMode)
              },
            }, bi('仅补缺项', 'Fill Missing')),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 4 } },
            h('span', { style: { color: 'var(--dnb-text-2)' } }, bi('知识库：', 'Vault:')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': vaultMode === 'merge' ? 'accent' : undefined,
              onClick: () => {
                setVaultMode('merge')
                if (importB64) void runPreview(importB64, configMode, 'merge')
              },
            }, bi('无损去重合', 'Merge')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': vaultMode === 'replace' ? 'accent' : undefined,
              onClick: () => {
                setVaultMode('replace')
                if (importB64) void runPreview(importB64, configMode, 'replace')
              },
            }, bi('清空替换', 'Replace')),
          ),
        ),
      ),

      previewData
        ? h(
            'div',
            {
              'data-cui-import-preview': '1',
              style: {
                padding: '8px 10px',
                borderRadius: 9,
                border: '1px solid var(--dnb-border)',
                background: 'var(--dnb-surface-2, rgba(0,0,0,0.06))',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                fontSize: 11,
              },
            },
            h('div', { style: { fontWeight: 600 } },
              bi(`差异预览 · 来源 v${(previewData.manifest && previewData.manifest.coreVersion) || '?'}`, `Dry-Run Diff · From v${(previewData.manifest && previewData.manifest.coreVersion) || '?'}`)),
            h('div', { style: { color: 'var(--dnb-text-2)' } },
              bi(
                `配置更新 ${(previewData.config && previewData.config.updatedConfigKeys ? previewData.config.updatedConfigKeys.length : 0)} 项；已保护 ${(previewData.config && previewData.config.preservedSecretKeys ? previewData.config.preservedSecretKeys.length : 0)} 项本机真密钥不被占位符覆盖。`,
                `Config keys: ${(previewData.config && previewData.config.updatedConfigKeys ? previewData.config.updatedConfigKeys.length : 0)}; preserved ${(previewData.config && previewData.config.preservedSecretKeys ? previewData.config.preservedSecretKeys.length : 0)} local secrets.`,
              )),
            h('div', { style: { color: 'var(--dnb-text-2)' } },
              bi(
                `知识库：记忆 +${previewData.vault.memoryAdded}（去重跳过 ${previewData.vault.memorySkipped}），全局档案 +${previewData.vault.globalArchiveAdded}，冷库 +${previewData.vault.precipitatedAdded}；已保护锁定画像 ${previewData.vault.protectedProfileSections.length} 栏。`,
                `Vault: +${previewData.vault.memoryAdded} mem, +${previewData.vault.globalArchiveAdded} archives, +${previewData.vault.precipitatedAdded} cold; ${previewData.vault.protectedProfileSections.length} locked profile sections untouched.`,
              )),
            h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
              (previewData.runtime && previewData.runtime.note) || bi('运行态日志已自动忽略。', 'Runtime logs ignored.')),
            previewData.requiresSecurityConfirm
              ? h(
                  'label',
                  {
                    style: {
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 6,
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: 'color-mix(in srgb, var(--dnb-coral) 12%, transparent)',
                      border: '1px solid color-mix(in srgb, var(--dnb-coral) 35%, transparent)',
                      cursor: 'pointer',
                    },
                  },
                  h('input', {
                    type: 'checkbox',
                    'data-cui-import-sec-confirm': '1',
                    checked: secConfirmChecked,
                    onChange: e => setSecConfirmChecked(Boolean(e && e.target && e.target.checked)),
                  }),
                  h('span', { style: { fontSize: 11, color: 'var(--dnb-text)' } },
                    bi(
                      `二次安全确认：${(previewData.securityConfirmReasons || []).join('；')}。勾选同意后才允许写入安全防线。`,
                      `Security confirmation required: ${(previewData.securityConfirmReasons || []).join('; ')}.`,
                    )),
                )
              : null,
            h(
              'div',
              { style: { display: 'flex', gap: 6, marginTop: 2 } },
              h('button', {
                type: 'button',
                className: 'dnb-primary-btn',
                'data-cui-import-apply': '1',
                disabled: Boolean(busyAction) || !previewData.hasImportableData || (previewData.requiresSecurityConfirm && !secConfirmChecked),
                onClick: () => void handleApplyImport(),
                style: { fontSize: 11.5, padding: '5px 12px' },
              }, bi('确认安全导入（自动备份当前状态）', 'Confirm Import (Auto-Backup)')),
            ),
          )
        : null,

      // Rollback 3-slot list
      h(
        'div',
        { 'data-cui-rollback-list': '1', style: { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 } },
        h('div', { style: { fontSize: 11, fontWeight: 600, color: 'var(--dnb-text-2)' } },
          bi(`最近导入前自动回滚备份（${rollbacks.length}/3）`, `Pre-Import Auto Rollbacks (${rollbacks.length}/3)`)),
        rollbacks.length === 0
          ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
              bi('暂无回滚点；首次执行安全导入前会自动生成。', 'No rollback snapshots yet; auto-created before any import.'))
          : rollbacks.map(rb =>
              h(
                'div',
                {
                  key: rb.id,
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    padding: '5px 8px',
                    borderRadius: 8,
                    border: '1px solid var(--dnb-border)',
                    fontSize: 10.5,
                  },
                },
                h('span', { style: { color: 'var(--dnb-text-2)' } },
                  `${rb.id} · ${cuiPortabilityFormatTime(rb.createdAt)} · ${cuiPortabilityFormatBytes(rb.bytes)}`),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-rollback-btn': rb.id,
                  disabled: Boolean(busyAction),
                  onClick: () => void handleRollback(rb.id),
                }, bi('撤销至此备份', 'Restore')),
              ),
            ),
      ),
    ),
  )
}
