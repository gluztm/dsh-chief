/**
 * Settings & Configuration Tab (HandoffTab) — 总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./settings/general-and-layout.js （称呼与布局、场景预设、显示位置、导航自定）
 *   - 渠道 2：./settings/voice-and-alerts.js   （TTS/VAD、Open STT、桌面提醒、远程传呼）
 *   - 本文件保留 TAB 4 安全拦截、用量统计、上下文与长程维护及自动化设置。
 */
import { React, h } from '../react-runtime.js'
import { COMPACT_MODES_META } from '../constants.js'
import { bi, getUiLangPref, presetList } from '../i18n.js'
import { store, patch, saveUiExperienceMode } from '../store.js'
import { rollChiefBrandNickname } from '../utils.js'
import { call, updateSecConfig, act, loadTargets, loadChiefModels, retireSubagentsApi, runColdCompactApi, cuiFormatColdCompactFeedback, cuiFormatRetireSubagentsFeedback, fetchChiefTtsStatusApi, fetchRemotePagerStatusApi } from '../api.js'
import { getNotificationPermissionState, requestNotificationPermission, isTabTitleBadgeEnabled } from '../notify.js'
import { listBrowserSpeechVoices } from '../tts.js'
import { Icon, Switch, AccCard } from '../components/common.js'
import { cuiThemeFromSkin } from '../v3/themes.js'
import { cuiSegClassForTheme } from '../v3/page-chrome.js'
import { renderCuiSessionSetup, renderCuiNicknameEditorBlock, renderCuiLanguageSelectorBlock, renderCuiAdvisorSettingsBlock, renderCuiManagedBudgetCapBlock } from '../v3/settings-shared.js'
import { renderSettingsGeneralAndLayout } from './settings/general-and-layout.js'
import { renderSettingsVoiceAndAlerts } from './settings/voice-and-alerts.js'

export function HandoffTab({ view, themeId = '' }) {
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || 'glass')
  const meta = view.chiefMeta || {}
  const ledger = (view.secView && view.secView.llmLedger) || meta.llmLedgerSummary || {}
  const byCat = ledger.byCategory || {}
  const mr = ledger.managedRun || {}

  const isSimpleMode = (view.uiExperienceMode || store.uiExperienceMode || 'simple') !== 'expert'
  const rawSettingsTab = (view && view.settingsSubTab) || 'basics'
  const allowedSettingsTabs = isSimpleMode
    ? ['basics', 'preferences']
    : ['basics', 'voice', 'notify', 'maintenance', 'safety']
  const settingsTab = isSimpleMode && ['voice', 'notify'].includes(rawSettingsTab)
    ? 'preferences' : allowedSettingsTabs.includes(rawSettingsTab) ? rawSettingsTab : 'basics'
  const [saving, setSaving] = React.useState(false)
  const save = async payload => {
    if (saving) return
    setSaving(true)
    try { await updateSecConfig(payload, { preserveAppearance: true }) } finally { setSaving(false) }
  }
  React.useEffect(() => {
    if ((settingsTab === 'basics' || settingsTab === 'safety') && view.sessionId && meta.sessionEnabled !== false) void loadChiefModels()
  }, [settingsTab, view.sessionId, meta.sessionEnabled])
  const setSettingsTab = next => patch({ settingsSubTab: next })

  const [appearanceOpen, setAppearanceOpen] = React.useState(false)
  const [presetsOpen, setPresetsOpen] = React.useState(false)
  const [placementOpen, setPlacementOpen] = React.useState(false)
  const [ttsOpen, setTtsOpen] = React.useState(true)
  const [sttOpen, setSttOpen] = React.useState(false)
  const [safetyOpen, setSafetyOpen] = React.useState(true)
  const [hygieneOpen, setHygieneOpen] = React.useState(false)
  const [hygieneAdvOpen, setHygieneAdvOpen] = React.useState(false)
  const [hygieneBusy, setHygieneBusy] = React.useState('')
  const [hygieneFeedback, setHygieneFeedback] = React.useState(null)
  const [notifyOpen, setNotifyOpen] = React.useState(true)
  const [ttsDraft, setTtsDraft] = React.useState(null)
  const [ttsAdvOpen, setTtsAdvOpen] = React.useState(false)
  const [ttsProbeBusy, setTtsProbeBusy] = React.useState(false)
  const [ttsProbeMsg, setTtsProbeMsg] = React.useState('')
  const [browserVoices, setBrowserVoices] = React.useState(() => listBrowserSpeechVoices())
  const [pagerOpen, setPagerOpen] = React.useState(() => Boolean(meta.remotePager && meta.remotePager.enabled))
  const [pagerDraft, setPagerDraft] = React.useState(null)
  const [pagerBusy, setPagerBusy] = React.useState(false)
  const [pagerMsg, setPagerMsg] = React.useState('')
  const [showWebhookUrl, setShowWebhookUrl] = React.useState(true)
  const [showPagerSecret, setShowPagerSecret] = React.useState(false)
  const [showTgToken, setShowTgToken] = React.useState(false)
  const [tabBadgeOn, setTabBadgeOn] = React.useState(() => isTabTitleBadgeEnabled())
  const [ledgerOpen, setLedgerOpen] = React.useState(true)
  const [guardPrefOpen, setGuardPrefOpen] = React.useState(false)
  const [notifPerm, setNotifPerm] = React.useState(() => getNotificationPermissionState())
  const [callsDraft, setCallsDraft] = React.useState(null)
  const [confirmClearKey, setConfirmClearKey] = React.useState('')
  const savedChiefName = String(
    (view.chiefMeta && view.chiefMeta.chiefName) || '',
  ).trim()
  const [chiefNameDraft, setChiefNameDraft] = React.useState(savedChiefName)

  React.useEffect(() => {
    if (!confirmClearKey) return undefined
    const t = setTimeout(() => setConfirmClearKey(''), 3000)
    return () => clearTimeout(t)
  }, [confirmClearKey])

  React.useEffect(() => {
    setChiefNameDraft(savedChiefName)
  }, [savedChiefName])

  React.useEffect(() => {
    if (!isSimpleMode) void loadTargets()
  }, [view.sessionId, isSimpleMode])

  React.useEffect(() => {
    if (settingsTab !== 'voice') return undefined
    void fetchChiefTtsStatusApi()
    setBrowserVoices(listBrowserSpeechVoices())
    if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.addEventListener === 'function') {
      const onVoices = () => setBrowserVoices(listBrowserSpeechVoices())
      window.speechSynthesis.addEventListener('voiceschanged', onVoices)
      return () => window.speechSynthesis.removeEventListener('voiceschanged', onVoices)
    }
    return undefined
  }, [settingsTab])

  React.useEffect(() => {
    if (settingsTab === 'notify') void fetchRemotePagerStatusApi()
  }, [settingsTab])

  React.useEffect(() => {
    if (mr.tripped) setLedgerOpen(true)
  }, [mr.tripped])

  const perm = meta.permissionMode || 'advisor'
  const rm = meta.runMode || 'off'
  const activePreset = (perm === 'advisor' && rm === 'off')
    ? 'observer'
    : ((perm === 'strategist' && rm === 'patrol')
        ? 'collab'
        : ((perm === 'chief' && rm === 'managed') ? 'away' : ''))

  const presets = presetList()
  const maxCalls = Number(meta.managedBudgetMaxCalls ?? (ledger.budget && ledger.budget.maxCalls) ?? 0)
  const maxTokens = Number(meta.managedBudgetMaxTokens ?? (ledger.budget && ledger.budget.maxTokens) ?? 0)

  const fmtTok = (n) => {
    const val = Math.max(0, Math.round(Number(n) || 0))
    if (val >= 1_000_000) return (val / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M'
    if (val >= 1_000) return (val / 1_000).toFixed(1).replace(/\.0$/, '') + 'K'
    return String(val)
  }

  const callsPct = maxCalls > 0 ? Math.min(100, Math.round(((mr.calls || 0) / maxCalls) * 100)) : 0
  const tokensPct = maxTokens > 0 ? Math.min(100, Math.round(((mr.tokens || 0) / maxTokens) * 100)) : 0
  const uiLangVal = view.uiLangPref || meta.uiLang || getUiLangPref()
  const langSummary = uiLangVal === 'en' ? 'English' : (uiLangVal === 'zh' ? '简体中文' : bi('自动', 'Auto'))
  const notifPermLabel = notifPerm === 'granted'
    ? bi('已允许通知', 'Allowed')
    : notifPerm === 'denied'
      ? bi('浏览器已屏蔽', 'Blocked')
      : notifPerm === 'default'
        ? bi('待授权', 'Prompt')
        : bi('仅面板内提醒', 'In-Panel Only')

  const commitCallsCap = () => {
    if (callsDraft === null) return
    const raw = Math.max(0, Math.round(Number(callsDraft) || 0))
    const val = raw === 0 ? 0 : Math.min(500, Math.max(3, raw))
    setCallsDraft(null)
    void updateSecConfig({ managedBudgetMaxCalls: val })
  }

  const placementPref = (view && view.placementPref) || { placement: 'both', showComposerEntry: true, showCornerTrigger: false, autoOpenRightbar: false, hideInSubagent: true, subagentOpenMode: 'tab' }
  const placementMode = placementPref.placement || 'both'
  const subOpenMode = placementPref.subagentOpenMode === 'split' ? 'split' : 'tab'
  const globalSafetyOn = meta.globalSafetyGuardEnabled !== false
  const sessionSafetyOn = meta.sessionSafetyGuardEnabled !== false
  const effectiveSafetyOn = Boolean(globalSafetyOn && sessionSafetyOn && (!meta.tacticalModes || meta.tacticalModes.safetyGuardEnabled !== false))
  const placementLabel = placementMode === 'topTab'
    ? bi('仅主页面', 'Main Tab Only')
    : (placementMode === 'sidebar' ? bi('仅右侧栏', 'Sidebar Only') : bi('右侧栏 + 主页面', 'Sidebar + Main Tab'))

  const personalSettings = h(React.Fragment, null,
      renderCuiNicknameEditorBlock({
        variant: 'panel',
        key: 'basics-nickname',
        draft: chiefNameDraft,
        savedName: savedChiefName,
        onDraftChange: setChiefNameDraft,
        onSave: () => void updateSecConfig({ chiefName: chiefNameDraft.trim() }),
        onRoll: () => {
          const rolled = rollChiefBrandNickname('', chiefNameDraft)
          setChiefNameDraft(rolled)
          void updateSecConfig({ chiefName: rolled })
        },
        onReset: () => {
          setChiefNameDraft('')
          void updateSecConfig({ chiefName: '' })
        },
      }),
      // Dedicated Theme Studio entry
      // Interface Language
      renderCuiLanguageSelectorBlock({
        variant: 'panel',
        key: 'basics-lang',
        uiLangVal,
        onSelect: k => void updateSecConfig({ uiLang: k }),
      }),
  )
  const settingsTabs = isSimpleMode ? [
    { key: 'basics', label: bi('模型与权限', 'Models & access') },
    { key: 'preferences', label: bi('偏好', 'Preferences') },
  ] : [
    { key: 'basics', icon: 'sliders', label: bi('常规', 'Basics'), tip: bi('模型、权限、称呼与布局', 'Models, permissions, name and layout') },
    { key: 'voice', icon: 'mic', label: bi('语音', 'Voice'), tip: bi('语音播报与开放语音识别引擎', 'TTS playback & Open STT') },
    { key: 'notify', icon: 'mail', label: bi('通知', 'Alerts'), tip: bi('桌面提醒与手机远程传呼', 'Alerts & remote pager') },
    { key: 'maintenance', icon: 'refresh', label: bi('维护', 'Upkeep'), tip: bi('上下文压缩、子代理沉淀与自动化设置', 'Context compaction, subagent retire & automation') },
    { key: 'safety', icon: 'shield', label: bi('安全', 'Safety'), tip: bi('安全拦截总开关、用量统计与自动托管上限', 'Safety guards, usage & budget cap') },
  ]




  return h(
    'div',
    {
      className: 'cui-page-wrap',
      'data-cui-page': 'settings',
      'data-cui-theme': resolvedTheme,
      style: { display: 'flex', flexDirection: 'column', gap: 9 },
    },
    h(
      'div',
      {
        role: 'tablist',
        'aria-label': bi('偏好设置分区', 'Settings Sections'),
        className: `dnb-seg ${cuiSegClassForTheme(resolvedTheme)} cui-settings-seg`,
        style: { padding: 3, '--cui-settings-cols': settingsTabs.length, '--cui-seg-cols': settingsTabs.length },
      },
      settingsTabs.map(t =>
        h('button', {
          key: t.key,
          type: 'button',
          role: 'tab',
          'aria-selected': settingsTab === t.key ? 'true' : 'false',
          className: 'dnb-seg-btn cui-seg-btn',
          'data-settings-tab': t.key,
          'data-cui-tip': t.tip,
          style: { padding: '5px 4px', fontSize: 11.5, whiteSpace: 'nowrap', minWidth: 0 },
          'data-active': settingsTab === t.key ? '1' : '0',
          onClick: () => setSettingsTab(t.key),
        },
        t.icon && h(Icon, { name: t.icon, size: 12 }),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, t.label)),
      ),
    ),

    settingsTab === 'basics' && renderCuiSessionSetup({ view, simple: isSimpleMode, save, saving,
      refresh: () => void loadChiefModels(true),
      confirmAutonomy: () => patch({ chiefRiskModalOpen: true, chiefRiskAgreed: false }),
    }),
    settingsTab === 'preferences' && h('div', { className: 'cui-setup' },
      h('div', { className: 'cui-setup-box' }, personalSettings),
      h('div', { className: 'cui-setup-box' },
        h('div', { className: 'cui-setup-title' }, bi('所有对话的提醒', 'Alerts for all chats')),
        [
          [bi('需要我处理时通知', 'Notify when needed'), meta.notifyEnabled !== false, async on => {
            if (on && getNotificationPermissionState() === 'default') setNotifPerm(await requestNotificationPermission())
            void save({ notifyEnabled: on })
          }],
          [bi('提示音', 'Sound'), Boolean(meta.notifySound), on => save({ notifySound: on })],
          [bi('自动朗读回复', 'Read replies aloud'), Boolean(meta.tts?.enabled && meta.tts?.autoSpeakReplies), on => save({ tts: { autoSpeakReplies: on, ...(on ? { enabled: true } : {}) } })],
        ].map(([label, checked, onChange]) => h('div', { key: label, className: 'cui-setup-row' },
          label, h(Switch, { checked, ariaLabel: label, disabled: saving, onChange }))),
        h('span', { className: 'cui-setup-hint' }, notifPermLabel))),
    isSimpleMode && h('div', { className: 'cui-setup-row' },
      h('span', { className: 'cui-setup-hint' }, bi('托管、用量与安全', 'Automation, usage and safety')),
      h('button', { type: 'button', className: 'cui-btn', onClick: () => {
        setSettingsTab(rawSettingsTab === 'safety' ? 'safety' : settingsTab === 'preferences' ? 'notify' : 'basics')
        saveUiExperienceMode('expert')
      } }, bi('切到专家模式', 'Expert mode'))),

    renderSettingsGeneralAndLayout({
      view,
      meta,
      mode: { isSimpleMode, settingsTab },
      sections: { appearanceOpen, setAppearanceOpen, presetsOpen, setPresetsOpen, placementOpen, setPlacementOpen },
      layout: { activePreset, presets, langSummary, placementPref, placementMode, subOpenMode, placementLabel, personalSettings },
    }),
    renderSettingsVoiceAndAlerts({
      view,
      meta,
      settingsTab,
      tts: {
        ttsOpen, setTtsOpen, sttOpen, setSttOpen, ttsDraft, setTtsDraft,
        ttsAdvOpen, setTtsAdvOpen, ttsProbeBusy, setTtsProbeBusy,
        ttsProbeMsg, setTtsProbeMsg, browserVoices,
      },
      pager: {
        pagerOpen, setPagerOpen, pagerDraft, setPagerDraft,
        pagerBusy, setPagerBusy, pagerMsg, setPagerMsg,
        showWebhookUrl, setShowWebhookUrl, showPagerSecret, setShowPagerSecret,
        showTgToken, setShowTgToken,
      },
      notify: {
        notifyOpen, setNotifyOpen, tabBadgeOn, setTabBadgeOn,
        notifPerm, setNotifPerm, confirmClearKey, setConfirmClearKey, notifPermLabel,
      },
    }),
    // ---------------- TAB 4: SAFETY & LEDGER ----------------
    settingsTab === 'safety'
      ? h(
          React.Fragment,
          null,
    // 1. Chief LLM Ledger & Hard Budget Circuit Breaker (Default Expanded — Geek-Facing Core Knob)
    h(
      AccCard,
      {
        open: ledgerOpen || Boolean(mr.tripped),
        onToggle: () => setLedgerOpen(v => !v),
        tone: 'violet',
        title: bi('参谋长用量统计与自动托管上限', 'Chief Usage & Budget Cap'),
        badges: mr.tripped
          ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'red' }, bi('已达上限停止', 'Cap Reached'))
          : h('span', { className: 'dnb-acc-badge' }, `${ledger.totalCalls || 0}${bi('次', '')} · ${fmtTok(ledger.totalTokens || 0)}`),
        preview: `${bi('本轮托管', 'Managed run')} ${mr.calls || 0}/${maxCalls || '∞'}`,
        actions: h('button', {
          type: 'button',
          className: 'dnb-pill',
          style: { height: 21, padding: '0 7px', fontSize: 10.5 },
          title: bi('清零本轮托管的调用次数和 Token，恢复可用状态', 'Reset call and token counts for this run'),
          onClick: e => {
            e.stopPropagation()
            void updateSecConfig({ resetManagedBudget: true })
          },
        }, bi('清零计数', 'Reset')),
        bodyStyle: { padding: '8px 11px 10px' },
      },
      mr.tripped
        ? h(
            'div',
            {
              style: {
                padding: '7px 10px',
                marginBottom: 8,
                borderRadius: 10,
                border: '1px solid var(--dnb-border)',
                borderLeft: '2.5px solid var(--dnb-coral)',
                background: 'var(--dnb-coral-soft)',
                color: 'var(--dnb-coral)',
                fontSize: 11,
                lineHeight: 1.45,
              },
            },
            mr.trippedReason || bi('本轮自动托管已达上限，已切回「手动响应」。手动提问不受影响。', 'Budget limit reached; switched to "Off". Manual questions still work.'),
          )
        : null,
      h(
        'div',
        { className: 'dnb-ledger-grid' },
        [
          { key: 'chat', label: bi('你问参谋长', 'Q&A'), item: byCat.chat || {} },
          { key: 'review', label: bi('自动巡检 / 跟进', 'Patrol'), item: byCat.review || {} },
          { key: 'dream', label: bi('空闲整理资料', 'Dream Roam'), item: byCat.dream || {} },
          { key: 'other', label: bi('其他', 'Other'), item: byCat.other || {} },
        ].map(cat =>
          h(
            'div',
            { key: cat.key, className: 'dnb-ledger-chip' },
            h('span', { className: 'dnb-ledger-chip-label' }, cat.label),
            h('span', { className: 'dnb-ledger-chip-val' }, `${cat.item.calls || 0}${bi('次', 'x')} · ${fmtTok(cat.item.tokens || 0)}`),
          ),
        ),
      ),
      h(
        'div',
        { className: 'dnb-budget-row' },
        h('div', { className: 'dnb-budget-meta' },
          h('span', null, bi('本轮托管已调用次数', 'Calls used this run')),
          h('span', null, `${mr.calls || 0} / ${maxCalls > 0 ? maxCalls : '∞'}`),
        ),
        h('div', { className: 'dnb-budget-bar' },
          h('div', {
            className: 'dnb-budget-fill',
            'data-warn': callsPct >= 80 && !mr.tripped ? '1' : '0',
            'data-tripped': mr.tripped ? '1' : '0',
            style: { width: `${maxCalls > 0 ? callsPct : 0}%` },
          }),
        ),
      ),
      h(
        'div',
        { className: 'dnb-budget-row' },
        h('div', { className: 'dnb-budget-meta' },
          h('span', null, bi('本轮托管已用 Token', 'Tokens used this run')),
          h('span', null, `${fmtTok(mr.tokens || 0)} / ${maxTokens > 0 ? fmtTok(maxTokens) : '∞'}`),
        ),
        h('div', { className: 'dnb-budget-bar' },
          h('div', {
            className: 'dnb-budget-fill',
            'data-warn': tokensPct >= 80 && !mr.tripped ? '1' : '0',
            'data-tripped': mr.tripped ? '1' : '0',
            style: { width: `${maxTokens > 0 ? tokensPct : 0}%` },
          }),
        ),
      ),
      renderCuiManagedBudgetCapBlock({
        variant: 'panel',
        key: 'safety-budget-caps',
        maxCalls,
        maxTokens,
        callsDraft,
        onCallsDraftChange: setCallsDraft,
        onCommitCalls: commitCallsCap,
        onSelectMaxTokens: val => void updateSecConfig({ managedBudgetMaxTokens: val }),
      }),
    ),

          // 2. Baseline Safety Guard (Default Collapsed unless turned OFF)
          h(
            AccCard,
            {
              open: safetyOpen || !effectiveSafetyOn,
              onToggle: () => setSafetyOpen(v => !v),
              tone: 'rose',
              icon: h(Icon, { name: effectiveSafetyOn ? 'shieldCheck' : 'shieldOff', size: 13.5, style: { color: effectiveSafetyOn ? 'var(--dnb-sage)' : 'var(--dnb-coral)' } }),
              title: bi('安全拦截（自动防误操作）', 'Safety Block (Auto Protection)'),
              badges: h(
                'span',
                {
                  className: 'dnb-acc-badge',
                  'data-tone': effectiveSafetyOn ? 'green' : (!globalSafetyOn ? 'red' : 'amber'),
                },
                effectiveSafetyOn
                  ? bi('保护开启', 'Active')
                  : (!globalSafetyOn ? bi('全局已关', 'Global Off') : bi('本对话关 · 全局开', 'Chat Off · Global On')),
              ),
              preview: effectiveSafetyOn
                ? bi('默认开启，防删文件、越界与读密钥', 'Active by default')
                : (!globalSafetyOn ? bi('全部对话已关闭', 'Disabled for all chats') : bi('仅当前对话已关，全局总开关仍开启', 'Disabled for this chat only; global switch is ON')),
              bodyStyle: { padding: 0 },
            },
            view && view.sessionId
              ? h(
                  'div',
                  { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8 } },
                  h('div', { style: { minWidth: 0 } },
                    h('div', { style: { fontSize: 12 } }, bi('当前对话开启安全拦截（默认开）', 'Enable Safety Block in this chat')),
                    h('div', { style: { fontSize: 10.5, color: globalSafetyOn ? 'var(--dnb-text-3)' : 'var(--dnb-coral)', marginTop: 1 } },
                      globalSafetyOn
                        ? bi('自动拦住删文件、改项目外文件、读密钥等危险操作', 'Automatically blocks dangerous deletes, out-of-project edits, and secret reads')
                        : bi('已被下方全部对话总开关关闭，请先打开总开关', 'Overridden by the global switch below; turn it on first')),
                  ),
                  h(Switch, {
                    checked: globalSafetyOn && sessionSafetyOn,
                    disabled: !globalSafetyOn,
                    onChange: on => {
                      if (!globalSafetyOn) return
                      if (on) {
                        void updateSecConfig({ tacticalModes: { safetyGuardEnabled: true } })
                      } else {
                        patch({
                          safetyGuardModalOpen: true,
                          safetyGuardModalScope: 'session',
                          safetyGuardAgreed: false,
                          safetyGuardPauseWalls: Array.isArray(view && view.guardWalls) && view.guardWalls.some(w => w && w.activeNow),
                        })
                      }
                    },
                  }),
                )
              : null,
            renderCuiAdvisorSettingsBlock({
              variant: 'panel',
              key: 'safety-advisor',
              meta,
              modelsCatalog: view.secModelsCatalog,
              onSave: payload => updateSecConfig(payload),
            }),
            h(
              'div',
              { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8 } },
              h('div', { style: { minWidth: 0 } },
                h('div', { style: { fontSize: 12 } }, bi('全部对话安全拦截总开关（默认开）', 'Safety Block for all chats (master switch)')),
                h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                  bi('关闭后停用内置安全拦截（自定义拦截规则仍独立生效）', 'Disables built-in blocking globally (custom rules stay active)')),
              ),
              h(Switch, {
                checked: globalSafetyOn,
                onChange: on => {
                  if (on) {
                    void updateSecConfig({ globalSafetyGuardEnabled: true })
                  } else {
                    patch({
                      safetyGuardModalOpen: true,
                      safetyGuardModalScope: 'global',
                      safetyGuardAgreed: false,
                      safetyGuardPauseWalls: Array.isArray(view && view.guardWalls) && view.guardWalls.some(w => w && w.activeNow),
                    })
                  }
                },
              }),
            ),
            h(
              'div',
              { className: 'dnb-cell', 'data-cui-clean-artifacts-switch': '1', style: { justifyContent: 'space-between', gap: 8 } },
              h('div', { style: { minWidth: 0 } },
                h('div', { style: { fontSize: 12 } }, bi('交付时清理中间产物（出成品后清掉临时脚本与截图）', 'Clean temp files on delivery')),
                h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                  bi('开启后，每次交付成品前都会要求模型清理临时验证脚本、截图与缓存，仅保留最终成品', 'Instructs the model to delete task-created temp scripts, screenshots, and caches on delivery')),
              ),
              h(Switch, {
                checked: !(meta.tacticalModes && meta.tacticalModes.cleanIntermediateArtifacts === false),
                onChange: on => void updateSecConfig({ tacticalModes: { cleanIntermediateArtifacts: on } }),
              }),
            ),
          ),
        )
      : null,

    // ---------------- TAB 4: MAINTENANCE & AUTOMATION ----------------
    settingsTab === 'maintenance'
      ? h(
          React.Fragment,
          null,
          (() => {
            const tact = meta.tacticalModes || {}
            const activePolicy = tact.autoCompact
              ? (tact.smartCompact ? 'smart' : 'threshold')
              : 'off'
            const coldOn = tact.coldResumeEnabled !== false
            const coldAuto = Boolean(tact.coldResumeAutoSilent)
            const ttlMin = Number(tact.coldCacheTtlMin) || 60
            const minTok = Number(tact.coldResumeMinTokens) || 60000
            const retireOn = tact.subagentAutoRetireEnabled !== false
            const retireMin = Number(tact.subagentRetireAfterMin) || 10
            const smartMeta = COMPACT_MODES_META.smart
            const thresholdMeta = COMPACT_MODES_META.threshold
            const coldMeta = COMPACT_MODES_META.cold
            const sessionId = (view && view.sessionId) || ''
            const activeLabelZh = activePolicy === 'smart'
              ? '✦ 智选压缩'
              : activePolicy === 'threshold'
                ? '📏 定额压缩'
                : '活跃压缩关'
            const setActivePolicy = (modeKey) => {
              if (modeKey === 'smart') {
                void updateSecConfig({ tacticalModes: { autoCompact: true, smartCompact: true } })
              } else if (modeKey === 'threshold') {
                void updateSecConfig({ tacticalModes: { autoCompact: true, smartCompact: false } })
              } else {
                void updateSecConfig({ tacticalModes: { autoCompact: false, smartCompact: false } })
              }
            }
            const reportHygieneAction = (tone, text, canForceColdCompact = false) => {
              const cleanText = String(text || '').trim()
              setHygieneFeedback({
                tone: tone || 'ok',
                text: cleanText,
                canForceColdCompact: Boolean(canForceColdCompact),
              })
              if (cleanText) patch({ notice: cleanText })
            }
            const runColdNow = async (forceFlag = false) => {
              setHygieneBusy(forceFlag ? 'cold-compact-force' : 'cold-compact')
              try {
                const res = await runColdCompactApi({
                  sessionId,
                  force: Boolean(forceFlag),
                  trigger: forceFlag ? 'settings_force_btn' : 'settings_btn',
                })
                const fb = cuiFormatColdCompactFeedback(res)
                reportHygieneAction(fb.tone, fb.text, fb.canForce)
              } finally {
                setHygieneBusy('')
              }
            }
            const isBestPractice = activePolicy === 'smart'
              && coldOn
              && coldAuto
              && retireOn
              && (meta.thinkingEffort || 'auto') === 'auto'
            const resetBestPractice = () => {
              void updateSecConfig({
                thinkingEffort: 'auto',
                tacticalModes: {
                  autoCompact: true,
                  smartCompact: true,
                  coldResumeEnabled: true,
                  coldResumeAutoSilent: true,
                  subagentAutoRetireEnabled: true,
                },
              })
            }
            return h(
              React.Fragment,
              null,
              h('div', {
                className: 'dnb-card',
                'data-cui-auto-maint-banner': '1',
                style: {
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--dnb-border)',
                  background: 'var(--dnb-card)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                },
              },
                h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                  h('span', { style: { fontSize: 12.5, fontWeight: 500, color: 'var(--dnb-text)' } },
                    bi('自动维护（已按最佳实践开启，通常无需修改）', 'Auto-Maintenance (Best Defaults Active)')),
                  !isBestPractice && h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-tone': 'accent',
                    'data-cui-reset-auto-maint': '1',
                    onClick: resetBestPractice,
                  }, bi('恢复最佳实践', 'Restore defaults'))),
                h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
                  [
                    [bi('智选压缩', 'Smart compact'), activePolicy === 'smart'],
                    [bi('隔夜冷压', 'Cold upkeep'), coldOn && coldAuto],
                    [bi('冷子代理沉淀', 'Subagent archive'), retireOn],
                    [bi('自动思考深度', 'Auto effort'), (meta.thinkingEffort || 'auto') === 'auto'],
                  ].map(([label, ok]) => h('span', {
                    key: label,
                    className: 'dnb-acc-badge',
                    'data-tone': ok ? 'green' : 'amber',
                  }, `${ok ? '✓' : '•'} ${label}`)))),
              h(
                AccCard,
                {
                  open: hygieneOpen,
                  onToggle: () => setHygieneOpen(v => !v),
                  tone: 'slate',
                  'data-cui-hygiene-card': '1',
                  icon: h(Icon, { name: 'archive', size: 13.5, style: { color: 'var(--dnb-text-2)' } }),
                  title: bi('上下文与长程维护（按需微调）', 'Context & Long-Session Maintenance'),
                  badges: h('span', { className: 'dnb-acc-badge', 'data-tone': (activePolicy !== 'off' || coldOn) ? 'green' : 'muted' },
                    (activePolicy !== 'off' || coldOn) ? bi('已开启', 'Active') : bi('已关闭', 'Off')),
                  preview: bi(`${activeLabelZh} · 冷对话${coldOn ? ` ≥${ttlMin}m` : '关'} · 子代理${retireOn ? ` ≥${retireMin}m 沉淀` : '关'}`, `${activeLabelZh} · Cold ${coldOn ? `>=${ttlMin}m` : 'Off'} · Subagents ${retireOn ? `>=${retireMin}m` : 'Off'}`),
                  bodyStyle: { padding: 0 },
                },
              h('div', {
                className: 'dnb-cell',
                style: { justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
              },
                h('div', { style: { minWidth: 0, flex: '1 1 200px' } },
                  h('div', { style: { fontSize: 12 } }, bi('活跃期自动压缩', 'Active Auto Compaction')),
                  h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                    activePolicy === 'smart'
                      ? bi('阶段收口自动存档压缩并收纳冷子代理（L2/L3）', 'Auto-archives, compacts & retires cold subagents on wrap-up')
                      : activePolicy === 'threshold'
                        ? bi('达到比例或 Token 上限自动存档压缩', 'Auto-compacts at fixed % or token cap')
                        : bi('活跃期不自动压缩', 'Active auto-compaction disabled'))),
                h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', flexShrink: 0 } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-cui-settings-smart-compact': '1',
                    'data-tone': activePolicy === 'smart' ? 'accent' : undefined,
                    'data-cui-tip-title': bi(smartMeta.tipTitleZh, smartMeta.tipTitleEn),
                    'data-cui-tip-meta': bi(smartMeta.tipMetaZh, smartMeta.tipMetaEn),
                    'data-cui-tip': bi(smartMeta.tipZh, smartMeta.tipEn),
                    onClick: () => setActivePolicy('smart'),
                  }, bi('✦ 智选', '✦ Smart')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-cui-settings-threshold-compact': '1',
                    'data-tone': activePolicy === 'threshold' ? 'accent' : undefined,
                    'data-cui-tip-title': bi(thresholdMeta.tipTitleZh, thresholdMeta.tipTitleEn),
                    'data-cui-tip-meta': bi(thresholdMeta.tipMetaZh, thresholdMeta.tipMetaEn),
                    'data-cui-tip': bi(thresholdMeta.tipZh, thresholdMeta.tipEn),
                    onClick: () => setActivePolicy('threshold'),
                  }, bi('📏 定额', '📏 Quota')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-cui-settings-compact-off': '1',
                    'data-tone': activePolicy === 'off' ? 'accent' : undefined,
                    onClick: () => setActivePolicy('off'),
                  }, bi('关闭', 'Off')),
                )),
              h('div', {
                className: 'dnb-cell',
                style: { justifyContent: 'space-between', gap: 8 },
                'data-cui-settings-cold-compact': '1',
              },
                h('div', { style: { minWidth: 0 } },
                  h('div', { style: { fontSize: 12 } }, bi('隔夜冷对话提醒', 'Overnight Cold Chat Reminder')),
                  h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                    bi('仅在老对话变冷且占比较高时轻提醒（不打扰热缓存）', 'Reminds only when idle chat grows cold and large'))),
                h(Switch, { checked: coldOn, onChange: on => void updateSecConfig({ tacticalModes: { coldResumeEnabled: on } }) })),
              h('div', { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8 } },
                h('div', { style: { minWidth: 0 } },
                  h('div', { style: { fontSize: 12 } }, bi('冷掉子代理自动沉淀', 'Auto-Archive Cold Subagents')),
                  h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } }, bi('完工结论写入档案并从主队列收纳（不改原生日志）', 'Saves completed summaries & folds queue without touching JSONL'))),
                h(Switch, { checked: retireOn, onChange: on => void updateSecConfig({ tacticalModes: { subagentAutoRetireEnabled: on } }) })),
              h('div', { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8 } },
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-hygiene-adv-toggle': '1',
                  style: { width: '100%', justifyContent: 'space-between', padding: '5px 9px' },
                  onClick: () => setHygieneAdvOpen(v => !v),
                },
                  h('span', null, bi(
                    `${hygieneAdvOpen ? '▾' : '▸'} 调整阈值与立即执行（闲置 ${ttlMin}m · ${Math.round(minTok / 1000)}K · 子代理 ${retireMin}m）`,
                    `${hygieneAdvOpen ? '▾' : '▸'} Thresholds & Run Now (TTL ${ttlMin}m · ${Math.round(minTok / 1000)}K · Retire ${retireMin}m)`,
                  )),
                  h('span', { style: { fontSize: 10.5, opacity: 0.72 } }, hygieneAdvOpen ? bi('收起', 'Hide') : bi('展开', 'Expand')),
                )),
              hygieneAdvOpen
                ? h(
                    React.Fragment,
                    null,
                    coldOn
                      ? h(
                          React.Fragment,
                          null,
                          h('div', { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                            h('span', { style: { fontSize: 12 } }, bi('闲置时长 (分) / 门槛 (Tokens)', 'Idle TTL (min) / Min Tokens')),
                            h('div', { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
                              [15, 30, 60, 120].map(m =>
                                h('button', {
                                  key: m,
                                  type: 'button',
                                  className: 'dnb-mini-btn',
                                  'data-tone': ttlMin === m ? 'accent' : undefined,
                                  onClick: () => void updateSecConfig({ tacticalModes: { coldCacheTtlMin: m } }),
                                }, m >= 60 ? `${m / 60}h` : `${m}m`),
                              ),
                              h('input', {
                                key: 'ttl-' + ttlMin,
                                type: 'number',
                                min: 5,
                                max: 720,
                                className: 'dnb-input',
                                style: { width: 64, height: 24, fontSize: 11.5 },
                                defaultValue: ttlMin,
                                'data-cui-tip': bi('闲置多久后视为旧对话（分钟）', 'Idle minutes before flagging cold'),
                                onBlur: e => {
                                  const v = Math.min(720, Math.max(5, Math.round(Number(e.target.value) || 60)))
                                  if (v !== ttlMin) void updateSecConfig({ tacticalModes: { coldCacheTtlMin: v } })
                                },
                              }),
                              h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('分', 'm')),
                              h('input', {
                                key: 'tok-' + minTok,
                                type: 'number',
                                min: 5000,
                                max: 200000,
                                step: 5000,
                                className: 'dnb-input',
                                style: { width: 84, height: 24, fontSize: 11.5 },
                                defaultValue: minTok,
                                'data-cui-tip': bi('对话超过多少 Token 才提醒整理', 'Min tokens before suggesting compaction'),
                                onBlur: e => {
                                  const v = Math.min(200000, Math.max(5000, Math.round(Number(e.target.value) || 60000)))
                                  if (v !== minTok) void updateSecConfig({ tacticalModes: { coldResumeMinTokens: v } })
                                },
                              }),
                              h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, 'T'))),
                          h('div', {
                            className: 'dnb-cell',
                            style: { justifyContent: 'space-between', gap: 8 },
                            'data-cui-settings-cold-auto-trim': '1',
                            'data-cui-tip-title': bi('到点自动冷压（仅 L3 生效）', 'Auto-Compact on Idle (L3 Only)'),
                            'data-cui-tip-meta': bi('仅 L3 自动 · 默认开', 'L3 Guarded · Default On'),
                            'data-cui-tip': bi('仅 L3 自主模式 + 本开关开启时才会到点静默压缩；L0–L2 一律仅提醒。', 'Auto-compacts ONLY in L3 Autonomous mode when enabled; L0–L2 always suggest only.'),
                          },
                            h('div', { style: { minWidth: 0 } },
                              h('div', { style: { fontSize: 12 } }, bi('到点自动冷压（L3 自动 · 默认开）', 'Auto-Compact on Idle (L3 Auto · Default On)')),
                              h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                                bi('L0–L2 仅轻提醒，不静默修改冷对话', 'L0–L2 always remind only'))),
                            h(Switch, { checked: coldAuto, onChange: on => void updateSecConfig({ tacticalModes: { coldResumeAutoSilent: on } }) })),
                        )
                      : null,
                    h('div', { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8 } },
                      h('span', { style: { fontSize: 12 } }, bi('子代理完工后自动收纳等待（分钟）', 'Retire Delay After Completion (min)')),
                      h('input', {
                        key: 'ret-' + retireMin,
                        type: 'number',
                        min: 1,
                        max: 1440,
                        className: 'dnb-input',
                        style: { width: 72, height: 24, fontSize: 11.5 },
                        defaultValue: retireMin,
                        'data-cui-tip': bi('子代理完工后闲置多少分钟自动归档收起', 'Idle minutes before auto-archiving completed subagents'),
                        onBlur: e => {
                          const v = Math.min(1440, Math.max(1, Math.round(Number(e.target.value) || 10)))
                          if (v !== retireMin) void updateSecConfig({ tacticalModes: { subagentRetireAfterMin: v } })
                        },
                      })),
                    h('div', { className: 'dnb-cell', style: { justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                      h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } }, bi('立即执行本对话维护', 'Run Maintenance Now')),
                      h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-action-retire-subagents': '1',
                          'data-cui-tip-title': bi('📦 沉淀已完成子代理', '📦 Archive Completed Subagents'),
                          'data-cui-tip': bi('提炼完工子代理结论写入本局档案并收纳，不改原生日志。', 'Distills completed subagents into Cabinet without touching host JSONL.'),
                          disabled: Boolean(hygieneBusy),
                          onClick: async () => {
                            setHygieneBusy('retire')
                            try {
                              const res = await retireSubagentsApi({ sessionId })
                              const fb = cuiFormatRetireSubagentsFeedback(res)
                              reportHygieneAction(fb.tone, fb.text)
                            } finally { setHygieneBusy('') }
                          },
                        }, hygieneBusy === 'retire' ? bi('沉淀中…', 'Archiving…') : bi('📦 沉淀子代理', '📦 Archive Subagents')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-action-cold-compact': '1',
                          'data-cui-tip-title': bi(coldMeta.tipTitleZh, coldMeta.tipTitleEn),
                          'data-cui-tip-meta': bi(coldMeta.tipMetaZh, coldMeta.tipMetaEn),
                          'data-cui-tip': bi(coldMeta.tipZh, coldMeta.tipEn),
                          disabled: Boolean(hygieneBusy),
                          onClick: () => void runColdNow(false),
                        }, (hygieneBusy === 'cold-compact' || hygieneBusy === 'cold-compact-force')
                          ? bi('压缩中…', 'Compacting…')
                          : bi(coldMeta.labelZh, coldMeta.labelEn)),
                      )),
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
                                  disabled: Boolean(hygieneBusy),
                                  onClick: () => void runColdNow(true),
                                }, hygieneBusy === 'cold-compact-force' ? bi('强压中…', 'Compacting…') : bi('仍要立即强压', 'Force Now'))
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
                : null,
            ),
          )
          })(),

    // 2. Automation Guard Preferences (Default Collapsed)
    h(
      AccCard,
      {
        open: guardPrefOpen,
        onToggle: () => setGuardPrefOpen(v => !v),
        tone: 'emerald',
        title: bi('自动化设置', 'Automation Settings'),
        showPullHint: false,
        preview: [
          view.autoInject ? bi('自动附带摘要', 'Auto-summary on') : bi('摘要手动附带', 'Auto-summary off'),
          view.guardIdle ? bi('防卡住提醒开', 'Idle guard on') : bi('防卡住提醒关', 'Idle guard off'),
        ].join(' · '),
        bodyStyle: { padding: 0 },
      },
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontSize: 12.5 } }, bi('每轮对话自动带上进度摘要', 'Attach progress summary every turn')),
        h(Switch, {
          checked: !!view.autoInject,
          onChange: on => {
            patch({ autoInject: on })
            void act({ action: 'settings.set', autoInject: on })
          },
        }),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontSize: 12.5 } }, bi('AI 卡住或偷懒时自动提醒', 'Remind AI if stuck or idle')),
        h(Switch, {
          checked: !!view.guardIdle,
          onChange: on => {
            patch({ guardIdle: on })
            void act({ action: 'settings.set', guardIdle: on })
          },
        }),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontSize: 12.5 } }, bi('一个窗口最多提醒几次', 'Max reminders per window')),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('button', {
            className: 'dnb-pill',
            style: { width: 24, height: 24, padding: 0 },
            onClick: () => {
              const next = Math.max(0, Number(view.guardMaxPerSession || 0) - 1)
              patch({ guardMaxPerSession: next })
              void act({ action: 'settings.set', guardMaxPerSession: next })
            },
          }, '−'),
          h('span', { style: { minWidth: 18, textAlign: 'center', fontWeight: 500 } }, String(view.guardMaxPerSession)),
          h('button', {
            className: 'dnb-pill',
            style: { width: 24, height: 24, padding: 0 },
            onClick: () => {
              const next = Math.min(20, Number(view.guardMaxPerSession || 0) + 1)
              patch({ guardMaxPerSession: next })
              void act({ action: 'settings.set', guardMaxPerSession: next })
            },
          }, '+'),
        ),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between' } },
        h('span', { style: { fontSize: 12.5 } }, bi('回复太短就提醒的字数门槛', 'Min reply length before reminder')),
        h('input', {
          type: 'number',
          className: 'dnb-input',
          style: { width: 72, height: 26, textAlign: 'right', padding: '0 8px', borderRadius: 8 },
          min: 0,
          max: 10000,
          value: String(view.guardShortAnswer),
          onChange: e => {
            const next = Math.max(0, Math.min(10000, Math.round(Number(e.target.value) || 0)))
            patch({ guardShortAnswer: next })
            void act({ action: 'settings.set', guardShortAnswer: next })
          },
        }),
      ),
    ),
        )
      : null,
  )
}

/* -------------------------------------------------------- Boundaries Tab */
