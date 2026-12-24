/**
 * src/client/v3/voice-quick-settings.js — Shared compact voice settings panel
 *
 * Mounted in both:
 *   1. Simple Mode Settings -> "语音" tab (surface="popover")
 *   2. Classic iOS Voice Mode frosted overlay -> "语音设置" sheet (surface="ios")
 *
 * Supports DeepSeek official synthesis, OS local speech synthesis, OpenAI-compatible
 * cloud or local TTS, plus STT engine switching, speed control, wake word, and live probe.
 * Zero decorative emoji; zero top-level window/navigator access for Node ESM imports.
 */

import { React, h } from '../react-runtime.js'
import { bi, chiefShortName } from '../i18n.js'
import { runtimeRefs } from '../store.js'
import { updateSecConfig, fetchChiefTtsStatusApi, probeChiefTtsApi } from '../api.js'
import { listBrowserSpeechVoices, playChiefAudioBase64, speakChiefText } from '../tts.js'
import { Icon } from '../components/common.js'

const CUI_VQ_TTS_OPTIONS = [
  { key: 'deepseek', zh: 'DeepSeek 合成', en: 'DeepSeek' },
  { key: 'browser', zh: '本机语音', en: 'Local OS' },
  { key: 'openai-compat', zh: '云端 / 本地', en: 'Cloud / Local' },
]

const CUI_VQ_TTS_PRESETS = [
  {
    key: 'openai',
    zh: 'OpenAI TTS',
    en: 'OpenAI TTS',
    patch: { baseUrl: 'https://api.openai.com/v1', model: 'tts-1', voiceId: 'alloy', format: 'mp3' },
  },
  {
    key: 'kokoro',
    zh: '本地 Kokoro / Edge',
    en: 'Local Kokoro / Edge',
    patch: { baseUrl: 'http://127.0.0.1:8880/v1', model: 'kokoro', voiceId: 'zf_xiaobei', format: 'mp3' },
  },
]

const CUI_VQ_STT_OPTIONS = [
  { key: 'auto', zh: '自动兜底', en: 'Auto' },
  { key: 'dsh-local', zh: '本机离线', en: 'Local' },
  { key: 'deepseek', zh: 'DeepSeek', en: 'DeepSeek' },
  { key: 'openai-compatible', zh: '云端兼容', en: 'Cloud API' },
  { key: 'browser', zh: '浏览器', en: 'Browser' },
]

const CUI_VQ_STT_PRESETS = [
  {
    key: 'openai',
    zh: 'OpenAI',
    patch: { baseUrl: 'https://api.openai.com/v1', model: 'whisper-1', apiKeyEnv: 'OPENAI_API_KEY' },
  },
  {
    key: 'groq',
    zh: 'Groq',
    patch: { baseUrl: 'https://api.groq.com/openai/v1', model: 'whisper-large-v3-turbo', apiKeyEnv: 'GROQ_API_KEY' },
  },
  {
    key: 'siliconflow',
    zh: '硅基流动',
    patch: { baseUrl: 'https://api.siliconflow.cn/v1', model: 'FunAudioLLM/SenseVoiceSmall', apiKeyEnv: 'SILICONFLOW_API_KEY' },
  },
  {
    key: 'faster-whisper',
    zh: 'faster-whisper',
    patch: { baseUrl: 'http://127.0.0.1:8000/v1', model: 'large-v3', apiKeyEnv: '' },
  },
]

const CUI_VQ_SPEEDS = [0.85, 1.0, 1.15, 1.3]

export function CuiVoiceQuickSettings({ view, surface = 'popover', onSaveConfig = null }) {
  const [browserVoices, setBrowserVoices] = React.useState([])
  const [ttsDraft, setTtsDraft] = React.useState(null)
  const [sttDraft, setSttDraft] = React.useState(null)
  const [dsAdvOpen, setDsAdvOpen] = React.useState(false)
  const [probeBusy, setProbeBusy] = React.useState(false)
  const [probeMsg, setProbeMsg] = React.useState('')
  const [probeTone, setProbeTone] = React.useState('')
  const [saveMsg, setSaveMsg] = React.useState('')
  const [confirmClearKey, setConfirmClearKey] = React.useState(false)

  React.useEffect(() => {
    void fetchChiefTtsStatusApi()
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined
    const refreshVoices = () => {
      try { setBrowserVoices(listBrowserSpeechVoices()) } catch {}
    }
    refreshVoices()
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices)
      return () => {
        try { window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices) } catch {}
      }
    }
    return undefined
  }, [])

  const meta = (view && view.chiefMeta) || {}
  const savedTts = (meta.tts && typeof meta.tts === 'object') ? meta.tts : {}
  const savedStt = (meta.stt && typeof meta.stt === 'object') ? meta.stt : {}
  const effTts = ttsDraft ? { ...savedTts, ...ttsDraft } : savedTts
  const effStt = sttDraft ? { ...savedStt, ...sttDraft } : savedStt
  const ttsProv = effTts.provider || 'deepseek'
  const ttsVoice = effTts.voiceId || (ttsProv === 'deepseek' ? 'stella' : 'alloy')
  const sttProv = effStt.provider || 'auto'
  const ttsAutoOn = Boolean(savedTts.enabled && savedTts.autoSpeakReplies)
  const ttsStatusInfo = (view && view.ttsStatusInfo) || null
  const hostDs = (ttsStatusInfo && ttsStatusInfo.hostDeepSeek) || null
  const ttsRt = (ttsStatusInfo && ttsStatusInfo.runtime) || {}
  const lastDsErr = ttsRt.lastProvider === 'deepseek' ? String(ttsRt.lastError || '').trim() : ''
  const customDsBase = String(effTts.baseUrl || '').trim()
  const customDsNonOfficial = Boolean(
    customDsBase && !/^https:\/\/api\.deepseek\.com(?:\/|$)/i.test(customDsBase),
  )

  const saveCfg = onSaveConfig || updateSecConfig

  const flashMsg = (text, tone = 'ok') => {
    setProbeMsg(text)
    setProbeTone(tone)
  }

  const updateTtsDraft = (fields) => {
    setTtsDraft(prev => ({ ...savedTts, ...(prev || {}), ...fields }))
  }

  const updateSttDraft = (fields) => {
    setSttDraft(prev => ({ ...savedStt, ...(prev || {}), ...fields }))
  }

  const buildTtsPayload = (extraPatch = null) => {
    const merged = { ...savedTts, ...(ttsDraft || {}), ...(extraPatch || {}) }
    delete merged.hasApiKey
    return merged
  }

  const saveTtsNow = async (extraPatch = null, feedback = '') => {
    const payload = buildTtsPayload(extraPatch)
    const res = await saveCfg({ tts: payload })
    if (res && res.ok !== false) {
      setTtsDraft(null)
      setConfirmClearKey(false)
      void fetchChiefTtsStatusApi()
      if (feedback) setSaveMsg(feedback)
    } else {
      setSaveMsg((res && res.error) || bi('保存失败', 'Save failed'))
    }
    return res
  }

  const saveSttNow = async (extraPatch = null, feedback = '') => {
    const merged = { ...savedStt, ...(sttDraft || {}), ...(extraPatch || {}) }
    delete merged.hasApiKey
    delete merged.hasExtraHeaders
    delete merged.hasWakeApiKey
    const res = await saveCfg({ stt: merged })
    if (res && res.ok !== false) {
      setSttDraft(null)
      void fetchChiefTtsStatusApi()
      if (feedback) setSaveMsg(feedback)
    } else {
      setSaveMsg((res && res.error) || bi('保存失败', 'Save failed'))
    }
    return res
  }

  const onSwitchTtsProvider = (nextProv) => {
    const patchObj = {
      provider: nextProv,
      voiceId: nextProv === 'deepseek' ? 'stella' : (nextProv === 'openai-compat' ? (savedTts.provider === 'openai-compat' && savedTts.voiceId ? savedTts.voiceId : 'alloy') : (effTts.voiceId || 'stella')),
      format: nextProv === 'deepseek' ? 'wav' : (nextProv === 'openai-compat' ? 'mp3' : (effTts.format || 'wav')),
      ...(nextProv === 'deepseek' ? { baseUrl: '' } : {}),
      ...(nextProv === 'openai-compat' && savedTts.provider === 'openai-compat' && savedTts.baseUrl
        ? { baseUrl: savedTts.baseUrl }
        : {}),
    }
    setProbeMsg('')
    setSaveMsg('')
    if (nextProv === 'openai-compat' && !patchObj.baseUrl) {
      updateTtsDraft(patchObj)
      return
    }
    void saveTtsNow(patchObj, '')
  }

  const runProbe = async () => {
    setProbeBusy(true)
    setProbeMsg('')
    setProbeTone('')
    const sample = bi(
      `你好，我是${chiefShortName(view)}。语音播报已就绪。`,
      `Hello, this is ${chiefShortName(view)}. Voice playback is ready.`,
    )
    try {
      const payload = buildTtsPayload()
      if (payload.provider === 'browser') {
        const res = await speakChiefText(sample, {
          itemId: 'probe:quick-settings',
          label: bi('语音试听', 'Voice Test'),
          style: 'full',
          overrideConfig: payload,
        })
        if (res && res.ok) flashMsg(bi('正在使用本机系统语音试听…', 'Speaking with OS voice…'), 'ok')
        else flashMsg((res && res.error) || bi('本机系统语音暂不可用', 'OS voice unavailable'), 'warn')
        return
      }
      const res = await probeChiefTtsApi({ config: payload, text: sample })
      if (res && res.ok && res.audioBase64) {
        flashMsg(bi(`试听就绪 · ${res.latencyMs || 0}ms`, `Ready · ${res.latencyMs || 0}ms`), 'ok')
        await playChiefAudioBase64(res.audioBase64, res.mimeType || 'audio/wav', {
          itemId: 'probe:quick-settings',
          label: bi('语音试听', 'Voice Test'),
          provider: res.provider || payload.provider,
          speed: payload.speed || 1.0,
          volume: payload.volume ?? 0.9,
        })
      } else {
        flashMsg((res && res.error) || bi('试听失败，请检查地址或密钥', 'Probe failed'), 'warn')
      }
    } finally {
      void fetchChiefTtsStatusApi()
      setProbeBusy(false)
    }
  }

  let dsStatusText = bi('可直连 DSH 登录态，或填自定义 Key / 改用本机语音', 'Uses DSH login, custom key, or Local OS')
  let dsStatusTone = 'warn'
  if (savedTts.hasApiKey) {
    dsStatusText = lastDsErr
      ? bi(`自定义密钥异常：${lastDsErr}`, `Custom key error: ${lastDsErr}`)
      : bi('已就绪：使用自定义 API Key', 'Ready: Custom API Key')
    dsStatusTone = lastDsErr ? 'warn' : 'ok'
  } else if (customDsNonOfficial) {
    dsStatusText = bi(`自定义地址：${customDsBase}`, `Custom URL: ${customDsBase}`)
    dsStatusTone = 'warn'
  } else if (hostDs && hostDs.authMode === 'dsh-account') {
    dsStatusText = lastDsErr
      ? bi(`官方登录态异常：${lastDsErr}`, `Account error: ${lastDsErr}`)
      : bi('已就绪：复用 DSH 官方登录态（免填 Key）', 'Ready: Reusing DSH official login')
    dsStatusTone = lastDsErr ? 'warn' : 'ok'
  } else if (hostDs && hostDs.configured) {
    dsStatusText = lastDsErr
      ? bi(`宿主密钥异常：${lastDsErr}`, `Host key error: ${lastDsErr}`)
      : bi(`已检测到 ${hostDs.apiKeyEnv || 'DEEPSEEK_API_KEY'}`, `Detected ${hostDs.apiKeyEnv || 'DEEPSEEK_API_KEY'}`)
    dsStatusTone = lastDsErr ? 'warn' : 'ok'
  }

  return h('div', { className: 'cui-vq-root', 'data-surface': surface },
    // Section A: Quick switches
    h('div', { className: 'cui-vq-row' },
      h('span', { className: 'cui-vq-lbl' }, bi('自动朗读回复', 'Auto-read replies')),
      h('button', {
        type: 'button',
        className: 'cui-vq-toggle',
        'aria-label': bi('自动朗读回复', 'Auto-read replies'),
        'data-c4-auto-speak': '1',
        'aria-pressed': ttsAutoOn,
        'data-active': ttsAutoOn ? '1' : '0',
        onClick: () => void saveCfg({ tts: { autoSpeakReplies: !ttsAutoOn, ...(!ttsAutoOn ? { enabled: true } : {}) } }),
      }, ttsAutoOn ? bi('已开启', 'On') : bi('已关闭', 'Off'))),
    h('div', { className: 'cui-vq-row' },
      h('span', { className: 'cui-vq-lbl' }, bi(`叫名唤醒（喊「${chiefShortName(view)}」）`, `Wake word ("${chiefShortName(view)}")`)),
      h('button', {
        type: 'button',
        className: 'cui-vq-toggle',
        'aria-label': bi('叫名唤醒', 'Wake word'),
        'data-c4-wake-word': '1',
        'aria-pressed': Boolean(view && view.voiceWakeEnabled),
        'data-active': view && view.voiceWakeEnabled ? '1' : '0',
        onClick: () => {
          if (typeof runtimeRefs.toggleWakeWord === 'function') void runtimeRefs.toggleWakeWord()
        },
      }, view && view.voiceWakeEnabled ? bi('已开启', 'On') : bi('已关闭', 'Off'))),

    // Section B: TTS Engine
    h('div', { className: 'cui-vq-sec', 'data-cui-vq-tts': '1' },
      h('div', { className: 'cui-vq-head' }, bi('发音引擎（TTS）', 'Speech Engine (TTS)')),
      h('div', { className: 'cui-vq-seg', role: 'group', 'aria-label': bi('发音引擎', 'Speech Engine') },
        CUI_VQ_TTS_OPTIONS.map(opt => h('button', {
          key: opt.key,
          type: 'button',
          className: 'cui-vq-seg-btn',
          'data-cui-vq-tts-prov': opt.key,
          'data-active': ttsProv === opt.key ? '1' : '0',
          'aria-pressed': ttsProv === opt.key,
          onClick: () => onSwitchTtsProvider(opt.key),
        }, bi(opt.zh, opt.en)))),

      ttsProv === 'deepseek' && h('div', { className: 'cui-vq-pane' },
        h('div', { className: 'cui-vq-status', 'data-tone': dsStatusTone }, dsStatusText),
        h('div', { className: 'cui-vq-row' },
          h('span', { className: 'cui-vq-sub-lbl' }, bi('声线', 'Voice')),
          h('div', { className: 'cui-vq-chips' },
            [
              { id: 'stella', label: bi('Stella · 女声', 'Stella') },
              { id: 'tide', label: bi('Tide · 男声', 'Tide') },
            ].map(v => h('button', {
              key: v.id,
              type: 'button',
              className: 'cui-vq-chip',
              'data-active': ttsVoice === v.id ? '1' : '0',
              onClick: () => void saveTtsNow({ provider: 'deepseek', voiceId: v.id }),
            }, v.label)))),
        h('button', {
          type: 'button',
          className: 'cui-vq-link',
          onClick: () => setDsAdvOpen(v => !v),
        }, dsAdvOpen
          ? bi('收起自定义地址 / 密钥', 'Hide custom URL / key')
          : bi('自定义地址 / 密钥（可选）', 'Custom URL / key (optional)')),
        dsAdvOpen && h('div', { className: 'cui-vq-fields' },
          h('input', {
            type: 'text',
            className: 'cui-vq-input',
            placeholder: bi('Base URL（默认官方 api.deepseek.com）', 'Base URL (default api.deepseek.com)'),
            value: effTts.baseUrl || '',
            onChange: e => updateTtsDraft({ baseUrl: e.target.value }),
          }),
          h('input', {
            type: 'password',
            className: 'cui-vq-input',
            placeholder: savedTts.hasApiKey ? bi('已加密保存（留空不改）', 'Saved (blank keeps)') : bi('专用 API Key（可选）', 'API Key (optional)'),
            value: effTts.apiKey || '',
            onChange: e => updateTtsDraft({ apiKey: e.target.value, clearApiKey: false }),
          }),
          h('div', { className: 'cui-vq-ops' },
            h('button', {
              type: 'button',
              className: 'cui-vq-chip is-accent',
              onClick: () => void saveTtsNow({ provider: 'deepseek' }, bi('已保存 DeepSeek 语音配置', 'Saved')),
            }, bi('保存', 'Save')),
            savedTts.hasApiKey && h('button', {
              type: 'button',
              className: 'cui-vq-chip',
              onClick: () => {
                if (!confirmClearKey) { setConfirmClearKey(true); return }
                void saveTtsNow({ apiKey: '', clearApiKey: true }, bi('已清除密钥', 'Key cleared'))
              },
            }, confirmClearKey ? bi('确认清除?', 'Confirm?') : bi('清除密钥', 'Clear key'))))),

      ttsProv === 'browser' && h('div', { className: 'cui-vq-pane' },
        h('div', { className: 'cui-vq-hint' }, bi('完全本机离线合成，零 API 费用。', 'Offline OS speech synthesis, zero API cost.')),
        h('select', {
          className: 'cui-vq-select',
          'aria-label': bi('系统声线', 'System voice'),
          value: effTts.browserVoice || '',
          onChange: e => void saveTtsNow({ provider: 'browser', browserVoice: e.target.value }),
        },
          h('option', { value: '' }, bi('自动按中/英文匹配系统声线', 'Auto-match system voice')),
          browserVoices.map(v => h('option', { key: v.name, value: v.name }, `${v.name}${v.lang ? ` (${v.lang})` : ''}`)))),

      ttsProv === 'openai-compat' && h('div', { className: 'cui-vq-pane' },
        h('div', { className: 'cui-vq-chips' },
          CUI_VQ_TTS_PRESETS.map(p => h('button', {
            key: p.key,
            type: 'button',
            className: 'cui-vq-chip',
            onClick: () => updateTtsDraft({ provider: 'openai-compat', ...p.patch }),
          }, bi(p.zh, p.en)))),
        h('div', { className: 'cui-vq-fields' },
          h('input', {
            type: 'text',
            className: 'cui-vq-input',
            placeholder: 'Base URL (http://127.0.0.1:8880/v1)',
            value: effTts.baseUrl || '',
            onChange: e => updateTtsDraft({ baseUrl: e.target.value }),
          }),
          h('div', { className: 'cui-vq-grid2' },
            h('input', {
              type: 'text',
              className: 'cui-vq-input',
              placeholder: bi('模型 (tts-1 / kokoro)', 'Model (tts-1)'),
              value: effTts.model || '',
              onChange: e => updateTtsDraft({ model: e.target.value }),
            }),
            h('input', {
              type: 'text',
              className: 'cui-vq-input',
              placeholder: bi('音色 (alloy / zf_xiaobei)', 'Voice (alloy)'),
              value: effTts.voiceId || '',
              onChange: e => updateTtsDraft({ voiceId: e.target.value }),
            })),
          h('div', { className: 'cui-vq-grid2' },
            h('select', {
              className: 'cui-vq-select',
              value: ['mp3', 'wav', 'opus'].includes(effTts.format) ? effTts.format : 'mp3',
              onChange: e => updateTtsDraft({ format: e.target.value }),
            },
              h('option', { value: 'mp3' }, 'mp3'),
              h('option', { value: 'wav' }, 'wav'),
              h('option', { value: 'opus' }, 'opus')),
            h('input', {
              type: 'password',
              className: 'cui-vq-input',
              placeholder: savedTts.hasApiKey ? bi('已保存密钥（留空不改）', 'Saved (blank keeps)') : bi('API Key（本地免填）', 'API Key (optional)'),
              value: effTts.apiKey || '',
              onChange: e => updateTtsDraft({ apiKey: e.target.value, clearApiKey: false }),
            })),
          h('div', { className: 'cui-vq-ops' },
            h('button', {
              type: 'button',
              className: 'cui-vq-chip is-accent',
              onClick: () => void saveTtsNow({ provider: 'openai-compat' }, bi('已保存云端/本地 TTS 配置', 'Saved TTS config')),
            }, bi('保存云端配置', 'Save TTS')),
            savedTts.hasApiKey && h('button', {
              type: 'button',
              className: 'cui-vq-chip',
              onClick: () => {
                if (!confirmClearKey) { setConfirmClearKey(true); return }
                void saveTtsNow({ apiKey: '', clearApiKey: true }, bi('已清除密钥', 'Key cleared'))
              },
            }, confirmClearKey ? bi('确认清除?', 'Confirm?') : bi('清除密钥', 'Clear key'))))),

      // Shared speed + probe
      h('div', { className: 'cui-vq-row' },
        h('span', { className: 'cui-vq-sub-lbl' }, bi('语速', 'Speed')),
        h('div', { className: 'cui-vq-chips' },
          CUI_VQ_SPEEDS.map(sp => h('button', {
            key: sp,
            type: 'button',
            className: 'cui-vq-chip',
            'data-active': Math.abs((Number(effTts.speed) || 1.0) - sp) < 0.03 ? '1' : '0',
            onClick: () => void saveTtsNow({ speed: sp }),
          }, `${sp}x`)))),
      h('div', { className: 'cui-vq-probe-row' },
        h('button', {
          type: 'button',
          className: 'cui-vq-probe-btn',
          'data-cui-vq-probe': '1',
          disabled: probeBusy,
          onClick: () => void runProbe(),
        },
          h(Icon, { name: 'volume', size: 13 }),
          h('span', null, probeBusy ? bi('正在试听…', 'Testing…') : bi('试听测试', 'Test Voice'))),
        (probeMsg || saveMsg) && h('span', { className: 'cui-vq-msg', 'data-tone': probeTone || 'ok' }, probeMsg || saveMsg))),

    // Section C: STT Engine
    h('div', { className: 'cui-vq-sec', 'data-cui-vq-stt': '1' },
      h('div', { className: 'cui-vq-head' }, bi('语音识别（STT）', 'Speech Input (STT)')),
      h('div', { className: 'cui-vq-chips' },
        CUI_VQ_STT_OPTIONS.map(opt => h('button', {
          key: opt.key,
          type: 'button',
          className: 'cui-vq-chip',
          'data-cui-vq-stt-prov': opt.key,
          'data-active': sttProv === opt.key ? '1' : '0',
          'aria-pressed': sttProv === opt.key,
          onClick: () => {
            setSaveMsg('')
            if (opt.key === 'openai-compatible' && !savedStt.baseUrl) {
              updateSttDraft({ provider: 'openai-compatible' })
              return
            }
            void saveSttNow({ provider: opt.key }, bi(`已切换识别引擎：${opt.zh}`, `STT: ${opt.en}`))
          },
        }, bi(opt.zh, opt.en)))),
      sttProv === 'openai-compatible' && h('div', { className: 'cui-vq-pane' },
        h('div', { className: 'cui-vq-chips' },
          CUI_VQ_STT_PRESETS.map(p => h('button', {
            key: p.key,
            type: 'button',
            className: 'cui-vq-chip',
            onClick: () => updateSttDraft({ provider: 'openai-compatible', ...p.patch }),
          }, p.zh))),
        h('div', { className: 'cui-vq-fields' },
          h('input', {
            type: 'text',
            className: 'cui-vq-input',
            placeholder: 'Base URL (https://api.openai.com/v1)',
            value: effStt.baseUrl || '',
            onChange: e => updateSttDraft({ baseUrl: e.target.value }),
          }),
          h('div', { className: 'cui-vq-grid2' },
            h('input', {
              type: 'text',
              className: 'cui-vq-input',
              placeholder: bi('模型 (whisper-1)', 'Model (whisper-1)'),
              value: effStt.model || '',
              onChange: e => updateSttDraft({ model: e.target.value }),
            }),
            h('input', {
              type: 'password',
              className: 'cui-vq-input',
              placeholder: savedStt.hasApiKey ? bi('已保存密钥', 'Key saved') : bi('API Key（本地免填）', 'API Key'),
              value: effStt.apiKey || '',
              onChange: e => updateSttDraft({ apiKey: e.target.value, clearApiKey: false }),
            })),
          h('div', { className: 'cui-vq-ops' },
            h('button', {
              type: 'button',
              className: 'cui-vq-chip is-accent',
              onClick: () => void saveSttNow({ provider: 'openai-compatible' }, bi('已保存识别配置', 'Saved STT config')),
            }, bi('保存识别配置', 'Save STT')))))))
}
