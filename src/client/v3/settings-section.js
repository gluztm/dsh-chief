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
import { bi, getUiLangPref, presetList, chiefDisplayName } from '../i18n.js'
import {
  useStore,
  patch,
  saveUiSkin,
  saveHostGlass,
  saveFontScale,
  saveClaudeFont,
  savePlacementPref,
  openChiefInMainPage,
} from '../store.js'
import { detectChiefBrandFromModelRef, rollChiefBrandNickname } from '../utils.js'
import {
  act,
  updateSecConfig,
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
  const view = useStore()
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
  const noteTimerRef = React.useRef(null)
  const nsExportPlan = cuiPortabilityPlanExport(nsExportScopes)

  const flashNote = text => {
    setNoteMsg(text)
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => setNoteMsg(''), 2600)
  }

  React.useEffect(() => {
    setNameDraft(savedName)
  }, [savedName])

  React.useEffect(() => {
    void fetchChiefTtsStatusApi()
    void fetchRemotePagerStatusApi()
    setBrowserVoices(listBrowserSpeechVoices())
    return () => {
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    }
  }, [])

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

  const maxCalls = Number(meta.managedBudgetMaxCalls ?? (ledger.budget && ledger.budget.maxCalls) ?? 30)
  const maxTokens = Number(meta.managedBudgetMaxTokens ?? (ledger.budget && ledger.budget.maxTokens) ?? 300000)

  const globalSafetyOn = meta.globalSafetyGuardEnabled !== false
  const sessionSafetyOn = meta.sessionSafetyGuardEnabled !== false
  const effectiveSafetyOn = Boolean(globalSafetyOn && sessionSafetyOn && (!meta.tacticalModes || meta.tacticalModes.safetyGuardEnabled !== false))

  const saveSec = async (body, msgZh, msgEn) => {
    const res = await updateSecConfig(body)
    if (res && res.ok !== false) flashNote(bi(msgZh, msgEn))
  }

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
        h('p', null, bi('常用全局偏好直接收敛在 DSH 原生设置里；高级选项已折叠收纳，按需展开。', 'Global Chief preferences integrated directly into DSH Settings. Advanced options stay folded until needed.')),
      ),

      h(
        'nav',
        { className: 'cui-ns-sticky-nav', 'aria-label': bi('设置分组导航', 'Settings Sections') },
        h('a', { href: '#cui-ns-appearance' }, bi('外观与称呼', 'Appearance')),
        h('a', { href: '#cui-ns-presets' }, bi('情景预设', 'Presets')),
        h('a', { href: '#cui-ns-placement' }, bi('席位与入口', 'Placement')),
        h('a', { href: '#cui-ns-alerts-safety' }, bi('语音 · 传呼 · 预算', 'Voice & Caps')),
        h('a', { href: '#cui-ns-portability' }, bi('迁移与排障', 'Backup & Export')),
      ),

      // 1. Identity, Theme & Host Transparency (Always Open)
      cuiNsSection(
        'appearance',
        bi('身份与视觉质感', 'Identity & Visual Style'),
        bi('设置助手称呼、界面建筑风格，以及是否让全部主题跟随宿主壁纸做毛玻璃透底。', 'Configure Chief name, UI architecture, and optional host wallpaper frosted glass.'),
        [
          h(
            'div',
            { key: 'name', className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('自定义称呼', 'Nickname')),
              h('span', { className: 'cui-ns-hint' }, bi('全局生效且仅自己可见；特定昵称会自动匹配对应色系。', 'Private across chats; brand nicknames auto-pair matching themes.'))),
            h(
              'div',
              { className: 'cui-ns-input-row' },
              h('input', {
                className: 'cui-ns-input',
                maxLength: 24,
                placeholder: bi('如：小鲸鱼、贾维斯…', 'e.g. Chief, Jarvis…'),
                value: nameDraft,
                onChange: e => setNameDraft(e.target.value),
                onKeyDown: e => {
                  if (e.key === 'Enter') void saveSec({ chiefName: nameDraft.trim() }, '称呼已保存', 'Nickname saved')
                },
              }),
              h('button', {
                type: 'button',
                className: 'cui-ns-chip',
                onClick: () => {
                  const catNow = view.secModelsCatalog || (view.secView && view.secView.models) || null
                  const curRef = meta.modelRef || meta.resolvedModelRef || meta.followModelRef || ''
                  const curBrand = detectChiefBrandFromModelRef(curRef, catNow)
                  const rolled = rollChiefBrandNickname(curBrand ? curBrand.key : '', nameDraft)
                  setNameDraft(rolled)
                  void saveSec({ chiefName: rolled }, `已切换称呼：${rolled}`, `Name: ${rolled}`)
                },
              }, bi('随一个', 'Roll')),
              h('button', {
                type: 'button',
                className: 'cui-ns-chip',
                'data-active': '1',
                onClick: () => void saveSec({ chiefName: nameDraft.trim() }, '称呼已保存', 'Nickname saved'),
              }, bi('保存', 'Save')),
              savedName
                ? h('button', {
                    type: 'button',
                    className: 'cui-ns-chip',
                    onClick: () => {
                      setNameDraft('')
                      void saveSec({ chiefName: '' }, '已恢复默认称呼', 'Reset nickname')
                    },
                  }, bi('重置', 'Reset'))
                : null,
            ),
          ),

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

          h(
            'div',
            { key: 'advisor-settings', 'data-cui-advisor-settings': '1', style: { display: 'grid', gap: 10, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--dnb-border)' } },
            h(
              'div',
              { className: 'cui-ns-row' },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('🩺 顾问模式全局总开关', '🩺 Global Advisor Master Switch')),
                h('span', { className: 'cui-ns-hint' }, bi('关闭会全局暂停 `chief_advisor` / `chief.consult` 顾问把关，但完整保留各对话原先选好的顾问模型。', 'Pauses advisor consultations globally while preserving all saved per-chat model selections.'))),
              h(Switch, {
                checked: meta.advisorEnabled !== false,
                onChange: nextVal => void saveSec(
                  { advisorEnabled: Boolean(nextVal) },
                  nextVal ? '全局顾问总开关已开启' : '全局顾问总开关已关闭（各对话配置已保留）',
                  nextVal ? 'Global advisor enabled' : 'Global advisor paused',
                ),
              }),
            ),
            h(
              'div',
              { className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('全局默认顾问模型', 'Global Default Advisor Model')),
                h('span', { className: 'cui-ns-hint' }, bi('新建或未单独指定顾问的对话默认使用此处选择的模型。', 'Used by chats without a per-chat advisor override.'))),
              h(
                'select',
                {
                  className: 'cui-ns-select',
                  'data-cui-advisor-default-model': '1',
                  value: String(meta.advisorDefaultModelRef || ''),
                  onChange: e => void saveSec(
                    { advisorScope: 'global', advisorDefaultModelRef: e.target.value },
                    '全局默认顾问模型已保存',
                    'Default advisor model saved',
                  ),
                },
                h('option', { value: '' }, bi('✦ 跟随主对话模型', '✦ Follow main chat model')),
                ...((view.secModelsCatalog && Array.isArray(view.secModelsCatalog.models)) ? view.secModelsCatalog.models : []).map(m =>
                  h('option', { key: m.ref, value: m.ref }, m.name || m.label || m.ref),
                ),
              ),
            ),
            h(
              'div',
              { className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('顾问上下文窗口档位', 'Advisor Context Window')),
                h('span', { className: 'cui-ns-hint' }, bi('控制发给顾问的最近对话与工具摘要深度（精简省额 / 标准均衡 / 宽窗深度排障）。', 'Controls conversation digest depth sent to the advisor.'))),
              h(
                'div',
                { className: 'cui-ns-chip-row' },
                [
                  { key: 'compact', zh: '精简', en: 'Compact', tipZh: '顾问窗口：精简', tipEn: 'Advisor context: Compact' },
                  { key: 'standard', zh: '标准', en: 'Standard', tipZh: '顾问窗口：标准', tipEn: 'Advisor context: Standard' },
                  { key: 'wide', zh: '宽窗', en: 'Wide', tipZh: '顾问窗口：宽窗', tipEn: 'Advisor context: Wide' },
                ].map(t => {
                  const curTier = ['compact', 'standard', 'wide'].includes(meta.advisorContextTier) ? meta.advisorContextTier : 'standard'
                  return h('button', {
                    key: t.key,
                    type: 'button',
                    className: 'cui-ns-chip',
                    'data-advisor-tier-opt': t.key,
                    'data-active': curTier === t.key ? '1' : '0',
                    onClick: () => void saveSec({ advisorContextTier: t.key }, t.tipZh, t.tipEn),
                  }, bi(t.zh, t.en))
                }),
              ),
            ),
            h(
              'div',
              { className: 'cui-ns-row' },
              h('div', { className: 'cui-ns-row-text' },
                h('span', { className: 'cui-ns-label' }, bi('顾问视觉看图开关', 'Advisor Vision Screenshots')),
                h('span', { className: 'cui-ns-hint' }, bi('开启后会诊时附带最近报错或界面截图；纯文本/不支持看图模型会自动降级，绝不报错中断。', 'Attaches recent images during consultations; safely degrades to text-only if unsupported.'))),
              h(Switch, {
                checked: meta.advisorVision !== false,
                onChange: nextVal => void saveSec(
                  { advisorVision: Boolean(nextVal) },
                  nextVal ? '已开启会诊带图' : '已关闭会诊带图',
                  nextVal ? 'Advisor vision enabled' : 'Advisor vision disabled',
                ),
              }),
            ),
          ),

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
              h('span', { className: 'cui-ns-hint' }, bi('仅在「温润纸感」主题下生效：默认采用典雅衬线标题 + 现代无衬线控件混排，也可切换为纯无衬线。', 'Applies in Warm Paper: editorial Serif headings + crisp Sans UI by default, or switch to all-Sans.'))),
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

          h(
            'div',
            { key: 'host-glass', className: 'cui-ns-row' },
            h('div', { className: 'cui-ns-row-text' },
              h('span', { className: 'cui-ns-label' }, bi('跟随宿主壁纸通透（毛玻璃融合）', 'Match DSH Wallpaper Frosted Glass')),
              h('span', { className: 'cui-ns-hint' }, bi('默认「晨雾琉璃」已同步皮肤中心透明与模糊参数；打开此项可让其余主题也透出当前壁纸。', 'Frosted Mist syncs with DSH bubble alpha/blur by default; enable to apply subtle frosted transparency to all themes.'))),
            h(Switch, {
              checked: v3Theme === 'glass' || hostGlassOn,
              disabled: v3Theme === 'glass',
              onChange: on => {
                saveHostGlass(on)
                flashNote(on ? bi('已开启全局宿主通透模式', 'Host frosted glass enabled') : bi('已切回纯色底板', 'Solid surface restored'))
              },
            }),
          ),

          h(
            'div',
            { key: 'lang', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('界面语言', 'Interface Language')),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [
                { key: 'auto', label: bi('自动', 'Auto') },
                { key: 'zh', label: '简体中文' },
                { key: 'en', label: 'English' },
              ].map(opt =>
                h('button', {
                  key: opt.key,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-active': uiLangVal === opt.key ? '1' : '0',
                  onClick: () => void saveSec({ uiLang: opt.key }, '语言偏好已更新', 'Language updated'),
                }, opt.label),
              ),
            ),
          ),
        ],
      ),

      // 2. Scenario Presets (Always Open for 1-click daily setup)
      cuiNsSection(
        'presets',
        bi('场景运行节奏', 'Collaboration Presets'),
        bi('一键调整当前助手的话语权重与后台守护强度（随时可在工作台顶栏切换）。', 'Quickly switch permission & background patrol presets.'),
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
        { className: 'cui-ns-details', id: 'cui-ns-placement' },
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
            bi('控制助手出现在右侧栏还是对话顶栏全屏视图，以及新会话是否静默待命。', 'Choose whether Chief lives in the right sidebar, top conversation tab, or both.'),
            [
              h(
                'div',
                { key: 'place', className: 'cui-ns-grid-3' },
                [
                  { key: 'both', title: bi('右侧栏 + 主页面', 'Sidebar + Main'), hint: bi('默认。边聊边看或大屏整理随时切', 'Best of both worlds') },
                  { key: 'topTab', title: bi('仅主页面（不占侧栏）', 'Main Tab Only'), hint: bi('对话顶栏「助手」标签页进入', 'Keeps sidebars clean') },
                  { key: 'sidebar', title: bi('仅右侧栏', 'Sidebar Only'), hint: bi('始终作为右侧伴随边栏存在', 'Compact sidekick dock') },
                ].map(opt =>
                  h(
                    'button',
                    {
                      key: opt.key,
                      type: 'button',
                      className: 'cui-ns-option',
                      'data-active': placementMode === opt.key ? '1' : '0',
                      onClick: () => {
                        savePlacementPref({ placement: opt.key })
                        flashNote(bi('席位布局已更新', 'Placement saved'))
                      },
                    },
                    h('span', { className: 'cui-ns-radio', 'aria-hidden': 'true' }),
                    h('span', { className: 'cui-ns-opt-body' },
                      h('b', null, opt.title),
                      h('span', null, opt.hint)),
                  ),
                ),
              ),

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
                  h('span', { className: 'cui-ns-label' }, bi('新会话默认自动启用助手', 'Auto-enable Chief in new sessions')),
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
        bi('口述手记自动存入独立手记箱，与「资料」页签分离；支持免提 VAD 自动收发。', 'Spoken notes queue in Voice Inbox; supports hands-free auto-VAD.'),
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
        ],
      ),

      // 5. Alerts, Budget & Guards
      cuiNsSection(
        'alerts-safety',
        bi('提醒、用量上限与安全护栏', 'Alerts, Budget & Safety'),
        bi('保持静默保护与可控预算；详细审计日志与远程传呼 Webhook 配置可在助手工作台查看。', 'Desktop alerts, managed budget circuit breakers & safety summary.'),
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

          h(
            'div',
            { key: 'budget-calls', className: 'cui-ns-row' },
            h('span', { className: 'cui-ns-label' }, bi('单轮托管调用上限 (0=不限)', 'Max managed calls per run (0=∞)')),
            h(
              'div',
              { className: 'cui-ns-input-row' },
              h('input', {
                type: 'number',
                className: 'cui-ns-input cui-ns-num',
                min: 0,
                max: 500,
                value: callsDraft !== null ? callsDraft : String(maxCalls),
                onChange: e => setCallsDraft(e.target.value),
                onBlur: commitCalls,
                onKeyDown: e => { if (e.key === 'Enter') commitCalls() },
              }),
              h('button', {
                type: 'button',
                className: 'cui-ns-chip',
                onClick: () => void saveSec({ resetManagedBudget: true }, '本轮托管计数已清零', 'Budget reset'),
              }, bi('清零计数', 'Reset')),
            ),
          ),

          h(
            'div',
            { key: 'budget-tokens', className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
            h('span', { className: 'cui-ns-label' }, bi('Token 上限档位', 'Max Tokens Cap')),
            h(
              'div',
              { className: 'cui-ns-chips' },
              [
                { val: 100_000, label: '100K' },
                { val: 300_000, label: '300K' },
                { val: 500_000, label: '500K' },
                { val: 1_000_000, label: '1M' },
                { val: 0, label: bi('不限', '∞') },
              ].map(opt =>
                h('button', {
                  key: opt.label,
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-active': maxTokens === opt.val ? '1' : '0',
                  onClick: () => void saveSec({ managedBudgetMaxTokens: opt.val }, `Token 上限：${opt.label}`, `Max tokens: ${opt.label}`),
                }, opt.label),
              ),
            ),
          ),

          h(
            'div',
            { key: 'open-adv', className: 'cui-ns-input-row', style: { paddingTop: 4 } },
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              onClick: () => {
                patch({ tab: 'boundaries', settingsOpen: false, themeOpen: false })
                openChiefInMainPage()
              },
            }, bi('前往助手安全边界 →', 'Open Safety Guards →')),
            h('button', {
              type: 'button',
              className: 'cui-ns-chip',
              onClick: () => {
                patch({ settingsOpen: true, settingsSubTab: 'notify', themeOpen: false })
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
        bi('勾选要导出的数据范围后一键下载（仅勾日志自动导出零隐私排障日志）；导入预览与 3 份回滚位于参谋长「偏好设置 → 迁移」。', 'Pick any domains to export with one click (logs-only auto-creates a zero-privacy diagnostics zip). Import & 3-slot rollback live in Chief Settings -> Data.'),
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
                patch({ tab: 'settings', settingsOpen: true, settingsSubTab: 'data', themeOpen: false })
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
        bi('扩展伴侣与插件总线', 'Companion Extensions'),
        bi('遵循 dsh-chief.extension/v1 契约的伴侣插件、勿扰状态与统一总闸开关。', 'Manage dsh-chief.extension/v1 companion plugins, presence DnD, and master kill switch.'),
        [
          h(CuiSatellitesCard, { key: 'sat-card', view }),
          renderChiefChildSlot(props && props.renderSlot, 'chief.settings.extensions', {
            view,
            meta,
            extensions: meta.extensionsMeta || {},
          }),
        ],
      ),

      noteMsg ? h('div', { className: 'cui-ns-note' }, noteMsg) : null,
    ),
  )
}
