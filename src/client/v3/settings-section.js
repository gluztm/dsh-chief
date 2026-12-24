/**
 * src/client/v3/settings-section.js — DSH 原生「设置 -> 助手」分页 (`ChiefSettingsSection`)
 *
 * 对齐 agent-crop 原生设置页设计：
 *   - 760px 居中单栏、12px 通透分区卡片、单选按钮卡、简洁阈值输入框与右下角浮动状态胶囊；
 *   - 复用 DSH `--dsw-alias-*` 与 `--dsh-skin-bubble-*` 变量，明暗主题与壁纸完全自适应；
 *   - 仅使用 React.useState / useEffect / useRef / useMemo，确保 Node 冒烟渲染兼容。
 */

import { React, h } from '../react-runtime.js'
import { EXPECTED_BACKEND_BUILD } from '../constants.js'
import { bi, getUiLangPref, presetList, chiefDisplayName, chiefShortName } from '../i18n.js'
import {
  useStoreSelector,
  patch,
  runtimeRefs,
  saveUiExperienceMode,
  saveUiSkin,
  saveHostGlass,
  saveFontScale,
  saveClaudeFont,
  savePlacementPref,
  openChiefInMainPage,
} from '../store.js'
import { rollChiefBrandNickname } from '../utils.js'
import {
  act,
  updateSecConfig,
  loadChiefModels,
  applyScenarioPreset,
  fetchChiefTtsStatusApi,
  probeChiefTtsApi,
  fetchRemotePagerStatusApi,
  fetchDiagnosticsSnapshotApi,
  exportChiefBundleApi,
  copyText,
} from '../api.js'
import {
  isTabTitleBadgeEnabled,
  setTabTitleBadgeEnabled,
  getNotificationPermissionState,
  requestNotificationPermission,
} from '../notify.js'
import { listBrowserSpeechVoices, playChiefAudioBase64, speakChiefText, stopChiefSpeech } from '../tts.js'
import { Style } from '../styles.js'
import { Icon, Switch } from '../components/common.js'
import {
  CUI_PORTABILITY_SCOPE_OPTIONS,
  cuiPortabilityDownloadBase64Zip,
  cuiPortabilityPlanExport,
} from '../components/PortabilityPanel.js'
import { CuiStyle } from './styles.js'
import { CUI_THEMES, CUI_THEME_ORDER, cuiThemeFromSkin, cuiSkinFromTheme, cuiSaveTheme } from './themes.js'
import { CuiSatellitesCard, renderChiefChildSlot } from './extension-slots.js'
import { CuiSttSettingsPanel } from './stt-settings.js'
import {
  renderCuiSessionSetup,
  renderCuiNicknameEditorBlock,
  renderCuiLanguageSelectorBlock,
  renderCuiPlacementSelectorBlock,
  renderCuiAdvisorSettingsBlock,
  renderCuiManagedBudgetCapBlock,
} from './settings-shared.js'

function cuiNsFmtTok(n) {
  const val = Math.max(0, Math.round(Number(n) || 0))
  if (val >= 1_000_000) return (val / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M'
  if (val >= 1_000) return (val / 1_000).toFixed(1).replace(/\.0$/, '') + 'K'
  return String(val)
}

function cuiNsSection(key, title, hint, children) {
  return h(
    'section',
    { key, id: `cui-ns-${key}`, className: 'cui-ns-section' },
    h(
      'div',
      { className: 'cui-ns-sec-head' },
      h('h3', null, title),
      hint ? h('p', null, hint) : null,
    ),
    h('div', { className: 'cui-ns-body' }, children),
  )
}

export function ChiefSettingsSection(props = {}) {
  const view = useStoreSelector(s => ({
    autoInject: s.autoInject,
    chiefMeta: s.chiefMeta,
    claudeFont: s.claudeFont,
    fontScale: s.fontScale,
    guardIdle: s.guardIdle,
    hostGlass: s.hostGlass,
    placementPref: s.placementPref,
    secModelsCatalog: s.secModelsCatalog,
    secView: s.secView,
    sessionId: s.sessionId,
    ttsPlayer: s.ttsPlayer,
    uiExperienceMode: s.uiExperienceMode,
    uiLangPref: s.uiLangPref,
    uiSkin: s.uiSkin,
  }))
  const meta = view.chiefMeta || {}
  const ledger = (view.secView && view.secView.llmLedger) || meta.llmLedgerSummary || {}
  const mr = ledger.managedRun || {}
  const activeSkin = (view && view.uiSkin) || 'glass'
  const v3Theme = cuiThemeFromSkin(activeSkin)

  const savedName = String(meta.chiefName || '').trim()
  const [nameDraft, setNameDraft] = React.useState(savedName)
  const [callsDraft, setCallsDraft] = React.useState(null)
  const [noteMsg, setNoteMsg] = React.useState('')
  const [ttsBusy, setTtsBusy] = React.useState(false)
  const [ttsProbeMsg, setTtsProbeMsg] = React.useState('')
  const [browserVoices, setBrowserVoices] = React.useState(() => listBrowserSpeechVoices())
  const [tabBadgeOn, setTabBadgeOn] = React.useState(() => isTabTitleBadgeEnabled())
  const [notifPerm, setNotifPerm] = React.useState(() => getNotificationPermissionState())
  const [nsExportScopes, setNsExportScopes] = React.useState({
    config: true,
    vault: true,
    runtime: false,
  })
  const [nsExportBusy, setNsExportBusy] = React.useState('')
  const simple = view.uiExperienceMode !== 'expert'
  const [saving, setSaving] = React.useState(false)
  const [advDetailsOpen, setAdvDetailsOpen] = React.useState(false)
  const noteTimerRef = React.useRef(null)
  const nsExportPlan = cuiPortabilityPlanExport(nsExportScopes)

  const jumpToNsSection = (id, openAdvanced = false) => e => {
    if (e && e.preventDefault) e.preventDefault()
    if (openAdvanced && !advDetailsOpen) setAdvDetailsOpen(true)
    if (typeof document === 'undefined') return
    setTimeout(() => {
      const target = document.getElementById(id)
      if (target && typeof target.scrollIntoView === 'function') {
        try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }) } catch {}
      }
    }, openAdvanced ? 40 : 0)
  }

  const flashNote = text => {
    setNoteMsg(text)
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => setNoteMsg(''), 2600)
  }

  React.useEffect(() => {
    setNameDraft(savedName)
  }, [savedName])

  React.useEffect(() => {
    if (view.sessionId && meta.sessionEnabled !== false) void loadChiefModels()
    if (simple) {
      return () => clearTimeout(noteTimerRef.current)
    }
    void fetchChiefTtsStatusApi()
    void fetchRemotePagerStatusApi()
    setBrowserVoices(listBrowserSpeechVoices())
    return () => {
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    }
  }, [simple, view.sessionId, meta.sessionEnabled])

  const uiLangVal = view.uiLangPref || meta.uiLang || getUiLangPref()
  const placementPref = (view && view.placementPref) || {
    placement: 'both',
    showComposerEntry: true,
    showCornerTrigger: false,
    autoOpenRightbar: false,
    hideInSubagent: true,
    subagentOpenMode: 'tab',
  }
  const placementMode = placementPref.placement || 'both'
  const hostGlassOn = Boolean(view.hostGlass)
  const fontScaleVal = view.fontScale || 'standard'
  const claudeFontVal = view.claudeFont || 'official'

  const perm = meta.permissionMode || 'advisor'
  const rm = meta.runMode || 'off'
  const activePreset = (perm === 'advisor' && rm === 'off')
    ? 'observer'
    : ((perm === 'strategist' && rm === 'patrol')
        ? 'collab'
        : ((perm === 'chief' && rm === 'managed') ? 'away' : ''))
  const presets = presetList()

  const savedTts = (meta.tts && typeof meta.tts === 'object') ? meta.tts : {}
  const ttsProv = savedTts.provider || 'deepseek'
  const ttsVoice = savedTts.voiceId || (ttsProv === 'deepseek' ? 'stella' : 'alloy')
  const ttsPlayer = view.ttsPlayer || {}

  const maxCalls = Number(meta.managedBudgetMaxCalls ?? (ledger.budget && ledger.budget.maxCalls) ?? 0)
  const maxTokens = Number(meta.managedBudgetMaxTokens ?? (ledger.budget && ledger.budget.maxTokens) ?? 0)

  const globalSafetyOn = meta.globalSafetyGuardEnabled !== false
  const sessionSafetyOn = meta.sessionSafetyGuardEnabled !== false
  const effectiveSafetyOn = Boolean(globalSafetyOn && sessionSafetyOn && (!meta.tacticalModes || meta.tacticalModes.safetyGuardEnabled !== false))

  const saveSec = async (body, msgZh, msgEn) => {
    const res = await updateSecConfig(body)
    if (res && res.ok !== false) flashNote(bi(msgZh, msgEn))
  }

  const nicknameEditor = renderCuiNicknameEditorBlock({
    variant: 'native',
    key: 'name',
    draft: nameDraft,
    savedName,
    onDraftChange: setNameDraft,
    onSave: () => void saveSec({ chiefName: nameDraft.trim() }, '称呼已保存', 'Nickname saved'),
    onRoll: () => {
      const rolled = rollChiefBrandNickname('', nameDraft)
      setNameDraft(rolled)
      void saveSec({ chiefName: rolled }, `已切换称呼：${rolled}`, `Name: ${rolled}`)
    },
    onReset: () => {
      setNameDraft('')
      void saveSec({ chiefName: '' }, '已恢复默认称呼', 'Reset nickname')
    },
  })
  const selectTheme = nextId => {
    cuiSaveTheme(nextId)
    saveUiSkin(cuiSkinFromTheme(nextId))
    const spec = CUI_THEMES[nextId]
    flashNote(bi(`已切换主题：${spec ? spec.nameZh : nextId}`, `Theme: ${spec ? spec.nameEn : nextId}`))
  }

  const commitCalls = () => {
    if (callsDraft === null) return
    const raw = Math.max(0, Math.round(Number(callsDraft) || 0))
    const val = raw === 0 ? 0 : Math.min(500, Math.max(3, raw))
    setCallsDraft(null)
    void saveSec({ managedBudgetMaxCalls: val }, '调用上限已保存', 'Call cap saved')
  }

  const runVoiceProbe = async () => {
    setTtsBusy(true)
    setTtsProbeMsg('')
    const sample = bi('你好，我是你的助手。语音与手记系统已就绪。', 'Hello from Chief. Voice playback is ready.')
    try {
      if (ttsProv === 'browser') {
        const res = await speakChiefText(sample, {
          itemId: 'probe:host-settings',
          label: bi('语音试听', 'Voice Test'),
          style: 'full',
          overrideConfig: savedTts,
        })
        setTtsProbeMsg(res && res.ok ? bi('正在使用本机系统语音试听…', 'Speaking via system voice…') : String((res && res.error) || 'Failed'))
        return
      }
      const res = await probeChiefTtsApi({ config: savedTts, text: sample })
      if (res && res.ok && res.audioBase64) {
        setTtsProbeMsg(`${bi('试听成功', 'Ready')} · ${res.latencyMs || 0}ms`)
        await playChiefAudioBase64(res.audioBase64, res.mimeType || 'audio/wav', {
          itemId: 'probe:host-settings',
          label: bi('语音试听', 'Voice Test'),
          provider: res.provider || ttsProv,
          speed: savedTts.speed || 1.0,
          volume: savedTts.volume ?? 0.9,
        })
      } else {
        setTtsProbeMsg(String((res && res.error) || bi('试听失败', 'Probe failed')))
      }
    } finally {
      void fetchChiefTtsStatusApi()
      setTtsBusy(false)
    }
  }

  const glassPreference = h(
    'div',
    { key: 'host-glass', className: 'cui-ns-row' },
    h('div', { className: 'cui-ns-row-text' },
      h('span', { className: 'cui-ns-label' }, bi('跟随宿主壁纸通透（毛玻璃融合）', 'Match DSH Wallpaper Frosted Glass')),
      h('span', { className: 'cui-ns-hint' }, bi('「晨雾琉璃」默认透底，开启后其余主题也同步透出壁纸。', 'Frosted Mist syncs blur by default; enable to apply subtle frosted transparency to all themes.'))),
    h(Switch, {
      checked: v3Theme === 'glass' || hostGlassOn,
      disabled: v3Theme === 'glass',
      onChange: on => {
        saveHostGlass(on)
        flashNote(on ? bi('已开启全局宿主通透模式', 'Host frosted glass enabled') : bi('已切回纯色底板', 'Solid surface restored'))
      },
    }),
  )
  const toggleMode = h('button', { type: 'button', className: 'dnb-pill',
    onClick: () => saveUiExperienceMode(simple ? 'expert' : 'simple') },
    simple ? bi('切到专家模式', 'Expert mode') : bi('切到精简模式', 'Simple mode'))
  if (simple) {
    const save = async payload => {
      if (saving) return
      setSaving(true)
      try {
        const result = await updateSecConfig(payload, { preserveAppearance: true })
        flashNote(result?.ok ? bi('已保存', 'Saved') : bi('未保存，请检查对话和权限。', 'Not saved. Check the chat and permissions.'))
      } finally { setSaving(false) }
    }
    return h(React.Fragment, null, h(Style), h(CuiStyle),
      h('div', { className: 'cui-host-settings', 'data-cui-host-settings': '1', 'data-cui-theme': v3Theme, 'data-dnb-skin': activeSkin },
        h('nav', { className: 'cui-ns-sticky-nav', 'aria-label': bi('设置分组导航', 'Settings sections') },
          h('a', { href: '#cui-ns-session', onClick: jumpToNsSection('cui-ns-session') }, bi('模型与权限', 'Models & access')),
          h('a', { href: '#cui-ns-general', onClick: jumpToNsSection('cui-ns-general') }, bi('全局偏好', 'Preferences')),
          toggleMode),
        h('div', { id: 'cui-ns-session' }, renderCuiSessionSetup({
          view,
          simple,
          save,
          saving,
          native: true,
          confirmAutonomy: () => void save({ permissionMode: 'chief' }),
          refresh: () => void loadChiefModels(true),
        })),
        h('div', { id: 'cui-ns-general', className: 'cui-setup-box', 'data-cui-advisor-settings': '1' },
          h('div', { className: 'cui-setup-row' }, bi('所有对话启用顾问复核', 'Advisor reviews for all chats'),
            h(Switch, { ariaLabel: bi('顾问复核总开关', 'Global advisor reviews'), disabled: saving, checked: meta.advisorEnabled !== false,
              onChange: on => save({ advisorEnabled: on }) })),
          h('span', { className: 'cui-setup-hint' }, bi('关闭后保留各对话选好的模型。', 'Pausing preserves model selections.'))),
        h('div', { className: 'cui-setup-box', 'data-cui-simple-safety-switch': '1' },
          h('div', { className: 'cui-setup-row' }, bi('安全保护（拦截删文件与高危命令）', 'Safety protection (block risky ops)'),
            h(Switch, {
              ariaLabel: bi('安全保护开关', 'Safety protection switch'),
              disabled: saving,
              checked: effectiveSafetyOn,
              onChange: on => {
                if (on) {
                  void save({
                    ...(!globalSafetyOn ? { globalSafetyGuardEnabled: true } : {}),
                    tacticalModes: { safetyGuardEnabled: true },
                  })
                } else {
                  void save({
                    tacticalModes: { safetyGuardEnabled: false },
                    confirmedDisableSafetyGuard: true,
                    safetyGuardDisableAck: {
                      acknowledged: true,
                      scope: 'session',
                      at: Date.now(),
                    },
                  })
                }
              },
            })),
          h('span', { className: 'cui-setup-hint' }, bi('显式开关：按需开启或关闭，不再隐式锁定。', 'Explicit switch: toggle protection whenever you need.'))),
        h('div', { className: 'cui-setup-box', 'data-cui-simple-clean-artifacts': '1' },
          h('div', { className: 'cui-setup-row' }, bi('交付时清理中间产物', 'Clean temp files on delivery'),
            h(Switch, {
              ariaLabel: bi('交付时清理中间产物开关', 'Clean intermediate artifacts switch'),
              disabled: saving,
              checked: meta.tacticalModes?.cleanIntermediateArtifacts !== false,
              onChange: on => void save({ tacticalModes: { cleanIntermediateArtifacts: on } }),
            })),
          h('span', { className: 'cui-setup-hint' }, bi('每次出成品前自动提醒模型清掉本次产生的临时脚本、截图与缓存。', 'Prompts the model to clean task-created temp scripts, screenshots, and caches before delivery.'))),
        h('details', { className: 'cui-ns-details' },
          h('summary', { className: 'cui-ns-details-sum' }, bi('称呼、字号、语音与主题', 'Name, size, voice and theme')),
          h('div', { className: 'cui-ns-details-body' }, nicknameEditor,
            renderCuiLanguageSelectorBlock({ variant: 'native', uiLangVal, onSelect: uiLang => save({ uiLang }) }),
            h('div', { className: 'cui-ns-row' },
              h('span', { className: 'cui-ns-label' }, bi('界面字号', 'Font Size')),
              h('div', { className: 'cui-ns-chips' },
                [
                  { key: 'compact', label: bi('紧凑', 'Compact') },
                  { key: 'standard', label: bi('标准', 'Standard') },
                  { key: 'large', label: bi('大字', 'Large') },
                ].map(opt => h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-ns-scale': opt.key,
                  'data-active': fontScaleVal === opt.key ? '1' : '0',
                  onClick: () => {
                    saveFontScale(opt.key)
                    flashNote(bi(`已切换字号：${opt.label}`, `Font size: ${opt.label}`))
                  },
                }, opt.label)))),
            h('div', { className: 'cui-ns-row' },
              h('span', { className: 'cui-ns-label' }, bi('自动朗读回复', 'Auto-read replies')),
              h(Switch, {
                ariaLabel: bi('自动朗读回复', 'Auto-read replies'),
                disabled: saving,
                checked: Boolean(meta.tts?.enabled && meta.tts?.autoSpeakReplies),
                onChange: on => save({ tts: { autoSpeakReplies: on, ...(on ? { enabled: true } : {}) } }),
              })),
            h('label', { className: 'cui-setup-field' }, bi('主题', 'Theme'),
              h('select', { value: v3Theme, onChange: e => selectTheme(e.target.value) },
                CUI_THEME_ORDER.map(id => h('option', { key: id, value: id }, bi(CUI_THEMES[id].nameZh, CUI_THEMES[id].nameEn))))),
            glassPreference,
            h('p', { className: 'cui-ns-hint', 'data-cui-ns-auto-maint-note': '1', style: { margin: '4px 0 0' } },
              bi('智选压缩与隔夜冷压已默认自动开启，通常无需手动调整。', 'Smart compact and cold-chat upkeep run automatically by default.')))),
        noteMsg && h('div', { className: 'cui-ns-note', role: 'status' }, noteMsg)))
  }
  return h(
    React.Fragment,
    null,
    h(Style, null),
    h(CuiStyle, null),
    h(
      'div',
      {
        className: 'cui-host-settings',
        'data-cui-host-settings': '1',
        'data-cui-theme': v3Theme,
        'data-dnb-skin': activeSkin,
      },
      h(
        'div',
        { className: 'cui-ns-head' },
        h('h2', null, `${chiefDisplayName(view)} · v${EXPECTED_BACKEND_BUILD}`),
        toggleMode,
        h('p', null, bi('全局偏好已并入 DSH 原生设置，进阶选项按需展开。', 'Global Chief preferences integrated directly into DSH Settings.')),
      ),

      h(
        'nav',
        { className: 'cui-ns-sticky-nav', 'aria-label': bi('设置分组导航', 'Settings Sections') },
        h('a', { href: '#cui-ns-appearance', onClick: jumpToNsSection('cui-ns-appearance') }, bi('外观与称呼', 'Appearance')),
        h('a', { href: '#cui-ns-presets', onClick: jumpToNsSection('cui-ns-presets') }, bi('情景预设', 'Presets')),
        h('a', { href: '#cui-ns-placement', onClick: jumpToNsSection('cui-ns-placement', true) }, bi('席位与入口', 'Placement')),
        h('a', { href: '#cui-ns-alerts-safety', onClick: jumpToNsSection('cui-ns-alerts-safety', true) }, bi('语音 · 传呼 · 预算', 'Voice & Caps')),
        h('a', { href: '#cui-ns-portability', onClick: jumpToNsSection('cui-ns-portability') }, bi('迁移与排障', 'Backup & Export')),
        h('a', { href: '#cui-ns-extensions', onClick: jumpToNsSection('cui-ns-extensions') }, bi('卫星扩展', 'Extensions')),
      ),

      // 1. Identity, Theme & Host Transparency (Always Open)
      cuiNsSection(
        'appearance',
        bi('身份与视觉质感', 'Identity & Visual Style'),
        bi('设置助手称呼、界面风格及宿主壁纸通透效果。', 'Configure Chief name, UI architecture, and frosted glass.'),
        [
          nicknameEditor,

          h(
            'div',
            { key: 'chatter', className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('交互频率（摸头切档）', 'Interaction Cadence (Head-Pat)')),
              h('span', { className: 'cui-ns-hint' }, bi('直接点击面板顶栏助手名字也可摸头循环切换三档发言节奏。', 'You can also click Chief’s name in the panel header to head-pat and cycle modes.'))),
            h(
              'div',
              { className: 'cui-ns-chip-row' },
              [
                { key: 'silent', zh: '🤫 沉默', en: '🤫 Silent', tipZh: '已切到沉默模式', tipEn: 'Silent mode enabled' },
                { key: 'keypoint', zh: '✦ 关键点插话', en: '✦ Keypoint', tipZh: '已切到关键点插话', tipEn: 'Keypoint mode enabled' },
                { key: 'chatty', zh: '💬 话痨', en: '💬 Chatty', tipZh: '已切到话痨模式', tipEn: 'Chatty mode enabled' },
              ].map(opt => {
                const curChatter = ['silent', 'keypoint', 'chatty'].includes(meta.chatterMode) ? meta.chatterMode : 'keypoint'
                return h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-chatter-opt': opt.key,
                  'data-active': curChatter === opt.key ? '1' : '0',
                  onClick: () => void saveSec({ chatterMode: opt.key, _quietToast: true }, opt.tipZh, opt.tipEn),
                }, bi(opt.zh, opt.en))
              }),
            ),
          ),

          renderCuiAdvisorSettingsBlock({
            variant: 'native',
            key: 'advisor-settings',
            meta,
            modelsCatalog: view.secModelsCatalog,
            onSave: saveSec,
          }),

          h(
            'div',
            { key: 'theme-grid', style: { display: 'grid', gap: 6 } },
            h('span', { className: 'cui-ns-label' }, bi('界面架构风格', 'Theme Architecture')),
            h(
              'div',
              { className: 'cui-ns-grid-2' },
              CUI_THEME_ORDER.map(tid => {
                const spec = CUI_THEMES[tid]
                if (!spec) return null
                const isSel = v3Theme === tid
                return h(
                  'button',
                  {
                    key: tid,
                    type: 'button',
                    className: 'cui-ns-option',
                    'data-active': isSel ? '1' : '0',
                    'data-ns-theme': tid,
                    onClick: () => selectTheme(tid),
                  },
                  h('span', { className: 'cui-ns-radio', 'aria-hidden': 'true' }),
                  h(
                    'span',
                    { className: 'cui-ns-opt-body' },
                    h(
                      'span',
                      { className: 'cui-ns-opt-head' },
                      h('b', null, bi(spec.nameZh, spec.nameEn)),
                      spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null,
                    ),
                    h('span', null, bi(spec.taglineZh, spec.taglineEn)),
                  ),
                )
              }),
            ),
          ),

          h(
            'div',
            { key: 'font-scale', className: 'cui-ns-row' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('界面字号', 'Font Size')),
              h('span', { className: 'cui-ns-hint' }, bi('调整正文字号与行距，不改变 2D/3D 星图画布缩放与命中坐标。', 'Adjust text readability globally without altering 2D/3D starfield canvas coordinates.'))),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [
                { key: 'compact', label: bi('紧凑', 'Compact') },
                { key: 'standard', label: bi('标准', 'Standard') },
                { key: 'large', label: bi('大字', 'Large') },
              ].map(opt =>
                h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-ns-scale': opt.key,
                  'data-active': fontScaleVal === opt.key ? '1' : '0',
                  onClick: () => {
                    saveFontScale(opt.key)
                    flashNote(bi(`已切换字号：${opt.label}`, `Font size: ${opt.label}`))
                  },
                }, opt.label),
              ),
            ),
          ),

          h(
            'div',
            { key: 'claude-font', className: 'cui-ns-row' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('温润纸感字体风格', 'Warm Paper Font Style')),
              h('span', { className: 'cui-ns-hint' }, bi('仅在「温润纸感」生效：默认衬线标题 + 无衬线控件，可切纯无衬线。', 'Applies in Warm Paper: editorial Serif headings + Sans UI by default, or all-Sans.'))),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [
                { key: 'official', label: bi('衬线混排', 'Serif Mix') },
                { key: 'system', label: bi('纯无衬线', 'All Sans') },
              ].map(opt =>
                h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-ns-claude-font': opt.key,
                  'data-active': claudeFontVal === opt.key ? '1' : '0',
                  onClick: () => {
                    saveClaudeFont(opt.key)
                    flashNote(bi(`已切换纸感字体：${opt.label}`, `Paper font: ${opt.label}`))
                  },
                }, opt.label),
              ),
            ),
          ),

          glassPreference,

          renderCuiLanguageSelectorBlock({
            variant: 'native',
            key: 'lang',
            uiLangVal,
            onSelect: k => void saveSec({ uiLang: k }, '语言偏好已更新', 'Language updated'),
          }),
        ],
      ),

      // 2. Scenario Presets (Always Open for 1-click daily setup)
      cuiNsSection(
        'presets',
        bi('场景运行节奏', 'Collaboration Presets'),
        bi('快速调整权限档位与后台巡检节奏（随时可在工作台切换）。', 'Quickly switch permission & background patrol presets.'),
        [
          h(
            'div',
            { key: 'preset-grid', className: 'cui-ns-grid-3' },
            presets.map(p =>
              h(
                'button',
                {
                  key: p.id,
                  type: 'button',
                  className: 'cui-ns-option',
                  'data-active': activePreset === p.id ? '1' : '0',
                  onClick: () => {
                    void applyScenarioPreset(p.id)
                    flashNote(bi(`已应用预设：${p.title}`, `Preset: ${p.title}`))
                  },
                },
                h('span', { className: 'cui-ns-radio', 'aria-hidden': 'true' }),
                h('span', { className: 'cui-ns-opt-body' },
                  h('b', null, p.title),
                  h('span', null, `${p.tag} · ${p.desc}`)),
              ),
            ),
          ),
        ],
      ),

      // 3-5. Progressive Disclosure Folded Advanced Sections
      h(
        'details',
        {
          className: 'cui-ns-details',
          open: advDetailsOpen,
          onToggle: e => setAdvDetailsOpen(Boolean(e && e.currentTarget && e.currentTarget.open)),
        },
        h(
          'summary',
          { className: 'cui-ns-details-sum' },
          h('span', null, bi('进阶配置：席位布局、语音引擎 (TTS/VAD)、提醒与托管预算上限', 'Advanced: Placement, Voice (TTS/VAD), Alerts & Managed Caps')),
          h('span', { className: 'cui-ns-details-tag' }, bi('按需展开', 'Expand')),
        ),
        h(
          'div',
          { className: 'cui-ns-details-body' },
          cuiNsSection(
            'placement',
            bi('工作区席位与入口', 'Workspace Placement & Entry'),
            bi('设置参谋长显示在右侧栏还是顶栏主页面，以及新对话是否自动启用。', 'Choose whether Chief lives in the right sidebar, top tab, or both.'),
            [
              renderCuiPlacementSelectorBlock({
                variant: 'native',
                key: 'place',
                placementMode,
                onSelect: k => {
                  savePlacementPref({ placement: k })
                  flashNote(bi('席位布局已更新', 'Placement saved'))
                },
              }),

              h(
                'div',
                { key: 'composer-btn', className: 'cui-ns-row' },
                h('span', { className: 'cui-ns-label' }, bi('输入框旁保留快捷按钮', 'Show button next to chat composer')),
                h(Switch, {
                  checked: placementPref.showComposerEntry !== false,
                  onChange: on => {
                    savePlacementPref({ showComposerEntry: on })
                    flashNote(bi('入口设置已更新', 'Entry updated'))
                  },
                }),
              ),

              h(
                'div',
                { key: 'corner-btn', className: 'cui-ns-row' },
                h('span', { className: 'cui-ns-label' }, bi('右下角保留浮动快捷钮', 'Show floating corner button')),
                h(Switch, {
                  checked: placementPref.showCornerTrigger === true,
                  onChange: on => {
                    savePlacementPref({ showCornerTrigger: on })
                    flashNote(bi('入口设置已更新', 'Entry updated'))
                  },
                }),
              ),

              h(
                'div',
                { key: 'auto-enable', className: 'cui-ns-row' },
                h('div', { className: 'cui-ns-row-text' },
                  h('span', { className: 'cui-ns-label' }, bi('新对话默认自动启用参谋长', 'Auto-enable Chief in new sessions')),
                  h('span', { className: 'cui-ns-hint' }, bi('推荐关闭：普通聊天保持零打扰，按需手动开启。', 'Recommended off: plain chats stay undisturbed.'))),
                h(Switch, {
                  checked: Boolean(meta.defaultAutoEnableSessions),
                  onChange: on => void saveSec({ defaultAutoEnableSessions: on }, '默认会话开关已更新', 'Default opt-in updated'),
                }),
              ),
            ],
          ),

      // 4. Voice & Hands-Free
      cuiNsSection(
        'voice',
        bi('语音面聊与播报', 'Voice Stage & TTS'),
        bi('口述暂存独立手记箱，与「资料」隔离，支持免提 VAD 自动收发。', 'Spoken notes queue in Voice Inbox; supports hands-free auto-VAD.'),
        [
          h(
            'div',
            { key: 'tts-engine', className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
            h('span', { className: 'cui-ns-label' }, bi('发音引擎', 'Speech Engine')),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [
                { key: 'deepseek', label: bi('DeepSeek 官方', 'DeepSeek API') },
                { key: 'openai-compat', label: bi('OpenAI 兼容', 'OpenAI Compat') },
                { key: 'browser', label: bi('本机系统语音', 'System Voice') },
              ].map(opt =>
                h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-active': ttsProv === opt.key ? '1' : '0',
                  onClick: () => void saveSec({
                    tts: {
                      ...savedTts,
                      provider: opt.key,
                      voiceId: opt.key === 'deepseek' ? 'stella' : (opt.key === 'openai-compat' ? 'alloy' : savedTts.voiceId),
                      format: opt.key === 'deepseek' ? 'wav' : (opt.key === 'openai-compat' ? 'mp3' : savedTts.format),
                      ...(opt.key === 'deepseek' && ttsProv !== 'deepseek' ? { baseUrl: '' } : {}),
                      ...(opt.key === 'openai-compat' && ttsProv !== 'openai-compat' && savedTts.provider === 'openai-compat' && savedTts.baseUrl
                        ? { baseUrl: savedTts.baseUrl }
                        : {}),
                    },
                  }, '发音引擎已保存', 'Speech engine saved'),
                }, opt.label),
              ),
            ),
          ),

          ttsProv === 'deepseek'
            ? h(
                'div',
                { key: 'ds-voice', className: 'cui-ns-row' },
                h('span', { className: 'cui-ns-label' }, bi('声线选择', 'Voice')),
                h(
                  'div',
                  { className: 'cui-ns-chips' },
                  [
                    { id: 'stella', label: bi('Stella · 女声', 'Stella · Female') },
                    { id: 'tide', label: bi('Tide · 男声', 'Tide · Male') },
                  ].map(v =>
                    h('button', {
                      key: v.id,
                      type: 'button',
                      className: 'cui-ns-chip',
                      'data-active': ttsVoice === v.id ? '1' : '0',
                      onClick: () => void saveSec({ tts: { ...savedTts, voiceId: v.id } }, '声线已切换', 'Voice updated'),
                    }, v.label),
                  ),
                ),
              )
            : (ttsProv === 'browser'
                ? h(
                    'div',
                    { key: 'sys-voice', className: 'cui-ns-row' },
                    h('span', { className: 'cui-ns-label' }, bi('系统声线', 'System Voice')),
                    h(
                      'select',
                      {
                        className: 'cui-ns-input',
                        style: { maxWidth: 260 },
                        value: savedTts.browserVoice || '',
                        onChange: e => void saveSec({ tts: { ...savedTts, browserVoice: e.target.value } }, '系统声线已保存', 'System voice saved'),
                      },
                      h('option', { value: '' }, bi('自动匹配中/英文', 'Auto-match language')),
                      browserVoices.map(v => h('option', { key: v.name, value: v.name }, v.name)),
                    ),
                  )
                : null),

          h(
            'div',
            { key: 'speed', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('朗读语速', 'Playback Speed')),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [0.85, 1.0, 1.15, 1.3].map(sp =>
                h('button', {
                  key: sp,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-active': Math.abs((Number(savedTts.speed) || 1.0) - sp) < 0.03 ? '1' : '0',
                  onClick: () => void saveSec({ tts: { ...savedTts, speed: sp } }, `语速 ${sp}x 已保存`, `Speed ${sp}x saved`),
                }, `${sp}x`),
              ),
            ),
          ),

          h(
            'div',
            { key: 'tts-auto', className: 'cui-ns-row' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('自动语音播报', 'Automatic Announcements')),
              h('span', { className: 'cui-ns-hint' }, bi('关键审批、拦截或语音模式回复后自动发声。', 'Speak automatically on key alerts or voice replies.'))),
            h(Switch, {
              checked: Boolean(savedTts.enabled),
              onChange: on => void saveSec({ tts: { ...savedTts, enabled: on } }, '自动播报设置已保存', 'Auto-speak saved'),
            }),
          ),

          h(
            'div',
            { key: 'vad', className: 'cui-ns-row' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('语音模式免提连续聊 (VAD)', 'Hands-free Auto-VAD')),
              h('span', { className: 'cui-ns-hint' }, bi('说完停顿后自动发送，播完回答自动继续聆听。', 'Auto-sends on pause and resumes listening after reply.'))),
            h(Switch, {
              checked: Boolean(savedTts.handsFreeVad),
              onChange: on => void saveSec({ tts: { ...savedTts, handsFreeVad: on } }, 'VAD 设置已保存', 'VAD setting saved'),
            }),
          ),

          h(
            'div',
            { key: 'wake-word', className: 'cui-ns-row', 'data-cui-wake-setting': '1' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi(`叫名唤醒（喊「${chiefShortName(view)}」）`, `Wake Word ("${chiefShortName(view)}")`)),
              h('span', { className: 'cui-ns-hint' }, bi('开启后后台待命，喊参谋名字即可自动进入语音对话。', 'Stand by in background and enter Voice Mode when called by name.'))),
            h(Switch, {
              checked: Boolean(view.voiceWakeEnabled),
              onChange: () => {
                if (typeof runtimeRefs.toggleWakeWord === 'function') void runtimeRefs.toggleWakeWord()
              },
            }),
          ),

          savedTts.handsFreeVad
            ? h(
                'div',
                { key: 'vad-ms', className: 'cui-ns-row' },
                h('span', { className: 'cui-ns-label' }, bi('停顿判定时长', 'Silence Threshold')),
                h(
                  'div',
                  { className: 'cui-ns-chips' },
                  [{ ms: 900, label: '0.9s' }, { ms: 1300, label: '1.3s' }, { ms: 2000, label: '2.0s' }].map(opt =>
                    h('button', {
                      key: opt.ms,
                      type: 'button',
                      className: 'cui-ns-chip',
                      'data-active': (Number(savedTts.vadSilenceMs) || 1300) === opt.ms ? '1' : '0',
                      onClick: () => void saveSec({ tts: { ...savedTts, vadSilenceMs: opt.ms } }, '停顿阈值已保存', 'Threshold saved'),
                    }, opt.label),
                  ),
                ),
              )
            : null,

          h(
            'div',
            { key: 'tts-probe', className: 'cui-ns-input-row' },
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              disabled: ttsBusy,
              onClick: () => void runVoiceProbe(),
            }, ttsBusy ? bi('合成中…', 'Testing…') : bi('试听语音链路', 'Test Voice')),
            (ttsPlayer.status === 'playing' || ttsPlayer.status === 'loading')
              ? h('button', {
                  type: 'button',
                  className: 'cui-ns-chip',
                  onClick: () => stopChiefSpeech(),
                }, bi('停止试听', 'Stop'))
              : null,
            ttsProbeMsg ? h('span', { className: 'cui-ns-hint' }, ttsProbeMsg) : null,
          ),
          h(CuiSttSettingsPanel, { key: 'open-stt', view, flashNote }),
        ],
      ),

      // 5. Alerts, Budget & Guards
      cuiNsSection(
        'alerts-safety',
        bi('提醒、用量上限与安全护栏', 'Alerts, Budget & Safety'),
        bi('配置通知、预算上限与安全总览；审计日志与远程传呼可在工作台查看。', 'Desktop alerts, managed budget circuit breakers & safety summary.'),
        [
          h(
            'div',
            { key: 'stat-strip', className: 'cui-ns-stat-strip' },
            h('div', { className: 'cui-ns-stat-cell' },
              h('span', { className: 'cui-ns-hint' }, bi('安全拦截总态', 'Safety Guard')),
              h('b', null, effectiveSafetyOn ? bi('保护开启', 'Active') : bi('已关闭', 'Off'))),
            h('div', { className: 'cui-ns-stat-cell' },
              h('span', { className: 'cui-ns-hint' }, bi('累计助手调用', 'Total Calls')),
              h('b', null, `${ledger.totalCalls || 0} / ${cuiNsFmtTok(ledger.totalTokens || 0)}`)),
            h('div', { className: 'cui-ns-stat-cell' },
              h('span', { className: 'cui-ns-hint' }, bi('本轮托管计数', 'Managed Run')),
              h('b', null, `${mr.calls || 0} / ${maxCalls > 0 ? maxCalls : '∞'}`)),
          ),

          h(
            'div',
            { key: 'desktop-notify', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('关键节点桌面通知', 'Desktop alerts on approvals & blocks')),
            h(Switch, {
              checked: meta.notifyEnabled !== false,
              onChange: async on => {
                if (on && notifPerm === 'default') setNotifPerm(await requestNotificationPermission())
                void saveSec({ notifyEnabled: on }, '桌面通知设置已更新', 'Alerts updated')
              },
            }),
          ),

          h(
            'div',
            { key: 'tab-badge', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('后台等待时闪烁标题角标', 'Flash tab badge when waiting')),
            h(Switch, {
              checked: tabBadgeOn,
              onChange: on => {
                setTabBadgeOn(setTabTitleBadgeEnabled(on))
                flashNote(bi('标题角标已更新', 'Tab badge updated'))
              },
            }),
          ),

          h(
            'div',
            { key: 'auto-summary', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('每轮对话自动附上进度摘要', 'Attach progress summary every turn')),
            h(Switch, {
              checked: Boolean(view.autoInject),
              onChange: on => {
                patch({ autoInject: on })
                void act({ action: 'settings.set', autoInject: on })
                flashNote(bi('摘要附带设置已保存', 'Auto-summary saved'))
              },
            }),
          ),

          h(
            'div',
            { key: 'idle-guard', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('AI 卡住或过短回复时自动提醒', 'Remind AI when stuck or brief')),
            h(Switch, {
              checked: Boolean(view.guardIdle),
              onChange: on => {
                patch({ guardIdle: on })
                void act({ action: 'settings.set', guardIdle: on })
                flashNote(bi('防卡住提醒已保存', 'Idle guard saved'))
              },
            }),
          ),

          renderCuiManagedBudgetCapBlock({
            variant: 'native',
            key: 'budget-caps',
            maxCalls,
            maxTokens,
            callsDraft,
            onCallsDraftChange: setCallsDraft,
            onCommitCalls: commitCalls,
            onSelectMaxTokens: (val, label) => void saveSec({ managedBudgetMaxTokens: val }, `Token 上限：${label}`, `Max tokens: ${label}`),
            onResetBudget: () => void saveSec({ resetManagedBudget: true }, '本轮托管计数已清零', 'Budget reset'),
          }),

          h(
            'div',
            { key: 'open-adv', className: 'cui-ns-input-row', style: { paddingTop: 4 } },
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              onClick: () => {
                patch({ tab: 'boundaries', settingsOpen: false })
                openChiefInMainPage()
              },
            }, bi('前往助手安全边界 →', 'Open Safety Guards →')),
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              onClick: () => {
                patch({ settingsOpen: true, settingsSubTab: 'notify' })
                openChiefInMainPage()
              },
            }, bi('配置手机远程传呼 →', 'Open Remote Pager →')),
          ),
        ],
      ),
        ),
      ),

      cuiNsSection(
        'portability',
        bi('备份导出与 AI 快照', 'Backup Export & Snapshot'),
        bi('选择导出范围一键下载（仅日志则导出无隐私排障包）；导入与回滚在右侧栏「备份与迁移」页签。', 'Pick domains to export (logs-only exports a zero-privacy zip). Import & rollback live in the Backup & Transfer tab.'),
        [
          h(
            'div',
            { key: 'port-options', className: 'cui-port-scope-row', style: { marginBottom: 8 } },
            CUI_PORTABILITY_SCOPE_OPTIONS.map(opt => {
              const checked = Boolean(nsExportScopes[opt.key])
              return h(
                'label',
                {
                  key: opt.key,
                  className: 'cui-port-scope-chip',
                  'data-checked': checked ? '1' : '0',
                  title: bi(opt.zhHint, opt.enHint),
                },
                h('input', {
                  type: 'checkbox',
                  'data-cui-ns-export-opt': opt.key,
                  checked,
                  onChange: e => {
                    const on = Boolean(e && e.target && e.target.checked)
                    setNsExportScopes(prev => ({ ...prev, [opt.key]: on }))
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
          h(
            'div',
            { key: 'port-actions', className: 'cui-ns-input-row', style: { flexWrap: 'wrap', gap: 8, alignItems: 'center' } },
            h(
              'button',
              {
                type: 'button',
                className: 'cui-port-primary-btn cui-port-primary-btn-inline',
                'data-cui-ns-export-selected': '1',
                disabled: Boolean(nsExportBusy) || nsExportPlan.disabled,
                onClick: async () => {
                  if (nsExportPlan.disabled) return
                  setNsExportBusy('export')
                  try {
                    const res = await exportChiefBundleApi({
                      mode: nsExportPlan.mode,
                      scopes: nsExportPlan.selected,
                      sessionId: (view && view.sessionId) || '',
                    })
                    if (res && res.ok && res.base64) {
                      cuiPortabilityDownloadBase64Zip(res.base64, res.filename || 'dsh-chief-export.chief-bundle.zip')
                      flashNote(bi(`已导出 ${res.filename}`, `Exported ${res.filename}`))
                    } else {
                      flashNote(String((res && res.error) || bi('导出失败', 'Export failed')))
                    }
                  } finally {
                    setNsExportBusy('')
                  }
                },
              },
              h(Icon, { name: 'trayOut', size: 13 }),
              h('span', null, nsExportPlan.label),
            ),
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              'data-cui-ns-copy-snapshot': '1',
              disabled: Boolean(nsExportBusy),
              onClick: async () => {
                setNsExportBusy('snap')
                try {
                  const res = await fetchDiagnosticsSnapshotApi({ sessionId: (view && view.sessionId) || '' })
                  if (res && res.ok && res.markdown) {
                    copyText(res.markdown)
                    flashNote(bi(`已复制 AI 快照（约 ${res.estimatedTokens || 0}T）`, `Copied (~${res.estimatedTokens || 0}T)`))
                  } else {
                    flashNote(String((res && res.error) || bi('生成失败', 'Failed')))
                  }
                } finally {
                  setNsExportBusy('')
                }
              },
            }, bi('复制 AI 体检快照', 'Copy AI Snapshot')),
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              onClick: () => {
                patch({ tab: 'portability', settingsOpen: false })
                openChiefInMainPage()
              },
            }, bi('导入与回滚 →', 'Import & Rollback →')),
          ),
          h(
            'details',
            { key: 'port-help', className: 'dnb-pipe-details', style: { marginTop: 8 } },
            h('summary', null, bi('查看各项导出范围说明（密钥均自动脱敏）', 'View scope details (secrets always redacted)')),
            h(
              'div',
              { style: { paddingTop: 4, display: 'flex', flexDirection: 'column', gap: 3, lineHeight: 1.5 } },
              CUI_PORTABILITY_SCOPE_OPTIONS.map(opt =>
                h('div', { key: opt.key }, `• ${bi(opt.zhShort, opt.enShort)}：${bi(opt.zhHint, opt.enHint)}`),
              ),
            ),
          ),
        ],
      ),

      cuiNsSection(
        'extensions',
        bi('卫星扩展与插件总线', 'Satellite Extensions'),
        bi('遵循 dsh-chief.extension/v1 契约的卫星插件、勿扰状态与统一总闸开关。', 'Manage dsh-chief.extension/v1 satellite plugins, presence DnD, and master kill switch.'),
        [
          h(CuiSatellitesCard, { key: 'sat-card', view }),
          renderChiefChildSlot(props && props.renderSlot, 'chief.settings.extensions', {
            view,
            meta,
            extensions: meta.extensionsMeta || {},
          }),
        ],
      ),

      (() => {
        const tm = meta.tacticalModes || {}
        const smartOn = Boolean(tm.autoCompact !== false && tm.smartCompact !== false)
        const coldOn = tm.coldResumeEnabled !== false
        const coldAuto = tm.coldResumeAutoSilent !== false
        const retireOn = tm.subagentAutoRetireEnabled !== false
        const autoEffort = (meta.thinkingEffort || 'auto') === 'auto'
        return h('details', { className: 'cui-ns-details', 'data-cui-ns-auto-maint': '1' },
          h('summary', { className: 'cui-ns-details-sum' },
            bi('自动维护（已按最佳实践开启，通常无需修改）', 'Auto-Maintenance (Best Defaults Active)')),
          h('div', { className: 'cui-ns-details-body' },
            h('div', { className: 'cui-ns-row' },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('智选压缩', 'Smart Compaction')),
                h('span', { className: 'cui-ns-hint' }, bi('阶段收口自动归档压缩并收纳冷子代理（L2/L3）。', 'Auto-compacts and archives cold subagents at milestones.'))),
              h(Switch, {
                checked: smartOn,
                onChange: on => void saveSec({ tacticalModes: { autoCompact: on, smartCompact: on } }, on ? '已开启智选压缩' : '已关闭智选压缩', on ? 'Smart compact on' : 'Smart compact off'),
              })),
            h('div', { className: 'cui-ns-row' },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('隔夜冷对话自动冷压（L3 自动）', 'Cold Chat Auto-Compact (L3)')),
                h('span', { className: 'cui-ns-hint' }, bi('仅 L3 自主模式静默冷压，L0–L2 一律轻提醒。', 'Silent trim only in L3; L0–L2 always remind gently.'))),
              h(Switch, {
                checked: coldOn && coldAuto,
                onChange: on => void saveSec({ tacticalModes: { coldResumeEnabled: on, coldResumeAutoSilent: on } }, on ? '已开启隔夜冷压' : '已关闭隔夜冷压', on ? 'Cold upkeep on' : 'Cold upkeep off'),
              })),
            h('div', { className: 'cui-ns-row' },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('冷子代理自动沉淀', 'Auto-Archive Cold Subagents')),
                h('span', { className: 'cui-ns-hint' }, bi('完工结论写入档案柜，保持队列清爽。', 'Archives finished subagent notes automatically.'))),
              h(Switch, {
                checked: retireOn,
                onChange: on => void saveSec({ tacticalModes: { subagentAutoRetireEnabled: on } }, on ? '已开启自动沉淀' : '已关闭自动沉淀', on ? 'Auto-archive on' : 'Auto-archive off'),
              })),
            h('div', { className: 'cui-ns-row' },
              h('span', { className: 'cui-ns-hint' },
                bi(`当前思考深度：${autoEffort ? '自动匹配（推荐）' : (meta.thinkingEffort || 'auto')}`, `Thinking effort: ${autoEffort ? 'Auto (Recommended)' : (meta.thinkingEffort || 'auto')}`)),
              h('button', {
                type: 'button',
                className: 'cui-ns-chip',
                'data-cui-ns-reset-auto-maint': '1',
                onClick: () => void saveSec({
                  thinkingEffort: 'auto',
                  tacticalModes: {
                    autoCompact: true,
                    smartCompact: true,
                    coldResumeEnabled: true,
                    coldResumeAutoSilent: true,
                    subagentAutoRetireEnabled: true,
                  },
                }, '已恢复最佳实践默认配置', 'Restored recommended defaults'),
              }, bi('恢复最佳实践', 'Restore defaults')))))
      })(),

      noteMsg ? h('div', { className: 'cui-ns-note' }, noteMsg) : null,
    ),
  )
}
