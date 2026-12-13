/**
 * src/client/v3/stt-settings.js — v3.0.0 开放语音识别（Open STT）多引擎配置与实时探测面板
 *
 * 【命名约定】全部顶层符号以 `cuiStt` / `CuiStt` 为前缀，兼容单包顶层唯一约束。
 */

import { React, h } from '../react-runtime.js'
import { store } from '../store.js'
import { bi } from '../i18n.js'
import { updateSecConfig, fetchSttProvidersApi, probeSttApi } from '../api.js'
import { Switch } from '../components/common.js'

const CUI_STT_QUICK_PRESETS = [
  {
    id: 'dsh-local',
    labelZh: 'DSH 本机 Whisper',
    labelEn: 'DSH Local',
    patch: { provider: 'dsh-local', baseUrl: '', model: '', apiKeyEnv: '' },
  },
  {
    id: 'openai',
    labelZh: 'OpenAI Whisper',
    labelEn: 'OpenAI',
    patch: {
      provider: 'openai-compatible',
      baseUrl: 'https://api.openai.com/v1',
      model: 'whisper-1',
      apiKeyEnv: 'OPENAI_API_KEY',
    },
  },
  {
    id: 'groq',
    labelZh: 'Groq Whisper',
    labelEn: 'Groq',
    patch: {
      provider: 'openai-compatible',
      baseUrl: 'https://api.groq.com/openai/v1',
      model: 'whisper-large-v3-turbo',
      apiKeyEnv: 'GROQ_API_KEY',
    },
  },
  {
    id: 'siliconflow',
    labelZh: '硅基流动 SenseVoice',
    labelEn: 'SiliconFlow',
    patch: {
      provider: 'openai-compatible',
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'FunAudioLLM/SenseVoiceSmall',
      apiKeyEnv: 'SILICONFLOW_API_KEY',
    },
  },
  {
    id: 'faster-whisper',
    labelZh: '本机 faster-whisper',
    labelEn: 'faster-whisper',
    patch: {
      provider: 'openai-compatible',
      baseUrl: 'http://127.0.0.1:8000/v1',
      model: 'large-v3',
      apiKeyEnv: '',
    },
  },
  {
    id: 'local-http',
    labelZh: '本机自定义 HTTP',
    labelEn: 'Local HTTP',
    patch: {
      provider: 'local-http',
      baseUrl: 'http://127.0.0.1:8787/transcribe',
      localHttpFormat: 'multipart',
      localHttpFileField: 'file',
      localHttpTextPath: 'text',
    },
  },
  {
    id: 'browser',
    labelZh: '浏览器原生听写',
    labelEn: 'Browser',
    patch: { provider: 'browser' },
  },
]

const CUI_STT_PROVIDER_OPTIONS = [
  { id: 'auto', zh: 'auto（自动兜底链）', en: 'auto (fallback chain)' },
  { id: 'dsh-local', zh: 'dsh-local（DSH 内置本机识别）', en: 'dsh-local (Built-in)' },
  { id: 'openai-compatible', zh: 'openai-compatible（兼容音频转录接口）', en: 'openai-compatible' },
  { id: 'local-http', zh: 'local-http（自定义本机/内网 HTTP）', en: 'local-http' },
  { id: 'deepseek', zh: 'deepseek（DeepSeek 兼容）', en: 'deepseek' },
  { id: 'extension', zh: 'extension（扩展插件注册源）', en: 'extension (Plugin)' },
  { id: 'browser', zh: 'browser（浏览器 WebSpeech）', en: 'browser' },
]

function cuiSttDefaults(src) {
  const s = src && typeof src === 'object' ? src : {}
  return {
    provider: s.provider || 'auto',
    fallbackChain: Array.isArray(s.fallbackChain) && s.fallbackChain.length > 0
      ? s.fallbackChain.join(', ')
      : 'dsh-local, deepseek',
    baseUrl: s.baseUrl || '',
    model: s.model || '',
    apiKeyEnv: s.apiKeyEnv || '',
    apiKey: '',
    hasApiKey: Boolean(s.hasApiKey),
    clearApiKey: false,
    language: s.language || 'zh-CN',
    prompt: s.prompt || '',
    timeoutMs: Number(s.timeoutMs || 15000),
    localHttpFormat: s.localHttpFormat || 'multipart',
    localHttpFileField: s.localHttpFileField || 'file',
    localHttpTextPath: s.localHttpTextPath || 'text',
    extraHeadersJson: '',
    hasExtraHeaders: Boolean(s.hasExtraHeaders),
    clearExtraHeaders: false,
    extensionProviderId: s.extensionProviderId || '',
    wakeSeparateEngine: Boolean(s.wakeSeparateEngine),
    wakeProvider: s.wakeProvider || 'dsh-local',
    wakeBaseUrl: s.wakeBaseUrl || '',
    wakeModel: s.wakeModel || '',
    wakeApiKeyEnv: s.wakeApiKeyEnv || '',
    wakeApiKey: '',
    hasWakeApiKey: Boolean(s.hasWakeApiKey),
    clearWakeApiKey: false,
    wakeTimeoutMs: Number(s.wakeTimeoutMs || 6000),
  }
}

function cuiSttBuildPayload(draft) {
  const chain = String(draft.fallbackChain || '')
    .split(',')
    .map(x => x.trim())
    .filter(Boolean)
  const payload = {
    provider: draft.provider,
    fallbackChain: chain,
    baseUrl: draft.baseUrl,
    model: draft.model,
    apiKeyEnv: draft.apiKeyEnv,
    language: draft.language,
    prompt: draft.prompt,
    timeoutMs: Number(draft.timeoutMs || 15000),
    localHttpFormat: draft.localHttpFormat,
    localHttpFileField: draft.localHttpFileField,
    localHttpTextPath: draft.localHttpTextPath,
    extensionProviderId: draft.extensionProviderId,
    wakeSeparateEngine: Boolean(draft.wakeSeparateEngine),
    wakeProvider: draft.wakeProvider,
    wakeBaseUrl: draft.wakeBaseUrl,
    wakeModel: draft.wakeModel,
    wakeApiKeyEnv: draft.wakeApiKeyEnv,
    wakeTimeoutMs: Number(draft.wakeTimeoutMs || 6000),
  }
  if (draft.clearApiKey) payload.clearApiKey = true
  else if (draft.apiKey) payload.apiKey = draft.apiKey
  if (draft.clearExtraHeaders) payload.clearExtraHeaders = true
  else if (draft.extraHeadersJson) payload.extraHeadersJson = draft.extraHeadersJson
  if (draft.clearWakeApiKey) payload.clearWakeApiKey = true
  else if (draft.wakeApiKey) payload.wakeApiKey = draft.wakeApiKey
  return payload
}

export function CuiSttSettingsPanel({ view, flashNote, compactHeader = false }) {
  const meta = (view && view.chiefMeta) || store.chiefMeta || {}
  const serverStt = meta.stt || null
  const [draft, setDraft] = React.useState(() => cuiSttDefaults(serverStt))
  const [extList, setExtList] = React.useState([])
  const [saving, setSaving] = React.useState(false)
  const [probeBusy, setProbeBusy] = React.useState('')
  const [probeResult, setProbeResult] = React.useState(null)
  const [advOpen, setAdvOpen] = React.useState(false)

  React.useEffect(() => {
    setDraft(cuiSttDefaults(serverStt))
  }, [JSON.stringify(serverStt)])

  React.useEffect(() => {
    let alive = true
    void fetchSttProvidersApi(view && view.sessionId).then(res => {
      if (!alive || !res || !res.ok) return
      const exts = (res.catalog && Array.isArray(res.catalog.extensions)) ? res.catalog.extensions : []
      setExtList(exts)
    })
    return () => { alive = false }
  }, [view && view.sessionId])

  const patchDraft = patchObj => {
    setProbeResult(null)
    setDraft(prev => ({ ...prev, ...patchObj }))
  }
  const isAuto = draft.provider === 'auto'
  const showDirectEndpoint = ['openai-compatible', 'local-http', 'deepseek'].includes(draft.provider)
  const showDirectLocalHttp = draft.provider === 'local-http'
  const showDirectExtension = draft.provider === 'extension'

  const renderField = (labelZh, labelEn, control, spanAll = false) => h(
    'label',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        minWidth: 0,
        ...(spanAll ? { gridColumn: '1 / -1' } : {}),
      },
    },
    h('span', { style: { fontSize: 10.5, fontWeight: 500, color: 'var(--dnb-text-3)' } }, bi(labelZh, labelEn)),
    control,
  )

  const renderEndpointInputs = () => h(
    'div',
    { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 } },
    renderField('接口地址 (Base URL)', 'Base URL', h('input', {
      type: 'text',
      className: 'dnb-input',
      value: draft.baseUrl,
      placeholder: bi('例如 http://127.0.0.1:8000/v1', 'e.g. http://127.0.0.1:8000/v1'),
      onChange: e => patchDraft({ baseUrl: e.target.value }),
    })),
    renderField('识别模型名', 'Model ID', h('input', {
      type: 'text',
      className: 'dnb-input',
      value: draft.model,
      placeholder: bi('例如 whisper-1 / large-v3', 'e.g. whisper-1 / large-v3'),
      onChange: e => patchDraft({ model: e.target.value }),
    })),
    renderField(
      'API 密钥（可选，加密仅存本地）',
      'API Key (optional, write-only)',
      h(
        'div',
        { style: { display: 'flex', gap: 4, alignItems: 'center' } },
        h('input', {
          type: 'password',
          className: 'dnb-input',
          style: { flex: 1, minWidth: 0 },
          value: draft.apiKey,
          placeholder: draft.hasApiKey && !draft.clearApiKey
            ? bi('已存密钥（输入新值覆盖）', 'Stored (enter to replace)')
            : bi('留空则读取环境变量', 'Leave blank to use env var'),
          onChange: e => patchDraft({ apiKey: e.target.value, clearApiKey: false }),
        }),
        draft.hasApiKey
          ? h('button', {
              type: 'button',
              className: 'dnb-pill',
              style: { fontSize: 10.5 },
              'data-cui-tip': draft.clearApiKey ? bi('撤销清除已保存的密钥', 'Undo clearing stored key') : bi('清空已保存的语音识别 API 密钥', 'Clear stored STT API key'),
              onClick: () => patchDraft({ clearApiKey: !draft.clearApiKey, apiKey: '' }),
            }, draft.clearApiKey ? bi('撤销清空', 'Undo') : bi('清空密钥', 'Clear'))
          : null,
      ),
      true,
    ),
  )

  const renderLocalHttpInputs = () => h(
    'div',
    { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: 8 } },
    renderField('提交格式', 'Payload Format', h(
      'select',
      {
        className: 'dnb-select',
        value: draft.localHttpFormat,
        onChange: e => patchDraft({ localHttpFormat: e.target.value }),
      },
      h('option', { value: 'multipart' }, 'multipart (form-data)'),
      h('option', { value: 'json-base64' }, 'json-base64'),
    )),
    renderField('音频字段名', 'File Field', h('input', {
      type: 'text',
      className: 'dnb-input',
      value: draft.localHttpFileField,
      placeholder: bi('默认 file', 'Default: file'),
      onChange: e => patchDraft({ localHttpFileField: e.target.value }),
    })),
    renderField('结果提取路径', 'Result JSON Path', h('input', {
      type: 'text',
      className: 'dnb-input',
      value: draft.localHttpTextPath,
      placeholder: bi('默认 text / data.result', 'Default: text / data.result'),
      onChange: e => patchDraft({ localHttpTextPath: e.target.value }),
    })),
  )

  const renderExtensionSelect = () => h(
    'div',
    { style: { display: 'flex', gap: 8, alignItems: 'center' } },
    h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)', flexShrink: 0 } }, bi('扩展 STT 提供方:', 'Extension STT:')),
    h(
      'select',
      {
        className: 'dnb-select',
        style: { flex: 1, minWidth: 0 },
        value: draft.extensionProviderId,
        onChange: e => patchDraft({ extensionProviderId: e.target.value }),
      },
      h('option', { value: '' }, bi('（自动选择首个可用插件 STT）', '(Auto select first registered)')),
      extList.map(ext => h('option', { key: ext.id, value: ext.id }, `${ext.name || ext.id} (${ext.id})`)),
    ),
  )

  return h(
    'div',
    {
      style: compactHeader
        ? { display: 'flex', flexDirection: 'column', gap: 8 }
        : {
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px dashed var(--dnb-border, rgba(148,163,184,0.22))',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          },
    },
    compactHeader
      ? null
      : h('div', { style: { fontSize: 12.5, fontWeight: 700 } },
          bi('🎤 开放语音识别引擎（Open STT · 本地 / 云端 / 插件 DIY）', '🎤 Open STT Engine (Local / Cloud / Extension DIY)')),

    // Quick presets
    h(
      'div',
      { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } },
      CUI_STT_QUICK_PRESETS.map(p =>
        h('button', {
          key: p.id,
          type: 'button',
          className: 'dnb-pill',
          style: { fontSize: 11, padding: '2px 8px' },
          'data-cui-tip': bi(`一键填入「${p.labelZh}」推荐参数（填完点下方保存生效）`, `Fill preset for ${p.labelEn} (click Save below)`),
          onClick: () => patchDraft(p.patch),
        }, bi(p.labelZh, p.labelEn)),
      ),
    ),

    // Main Provider + Language
    h(
      'div',
      { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(88px, 112px)', gap: 8 } },
      renderField('识别引擎提供方', 'Provider', h(
        'select',
        {
          className: 'dnb-select',
          value: draft.provider,
          onChange: e => patchDraft({ provider: e.target.value }),
        },
        CUI_STT_PROVIDER_OPTIONS.map(opt => h('option', { key: opt.id, value: opt.id }, bi(opt.zh, opt.en))),
      )),
      renderField('识别语言代码', 'Language', h('input', {
        type: 'text',
        className: 'dnb-input',
        value: draft.language,
        placeholder: 'zh-CN',
        'data-cui-tip': bi('填写语音识别语言代码，例如 zh-CN、en-US 或留空自动检测', 'Speech language code e.g. zh-CN, en-US'),
        onChange: e => patchDraft({ language: e.target.value }),
      })),
    ),

    showDirectEndpoint ? renderEndpointInputs() : null,
    showDirectLocalHttp ? renderLocalHttpInputs() : null,
    showDirectExtension ? renderExtensionSelect() : null,

    // Collapsible advanced params & dual-engine wake word
    h(
      'div',
      null,
      h('button', {
        type: 'button',
        className: 'dnb-acc-btn',
        'data-cui-stt-adv-toggle': '1',
        'aria-expanded': advOpen ? 'true' : 'false',
        style: {
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 8px',
          borderRadius: 8,
          fontSize: 11.5,
          color: 'var(--dnb-text-2)',
          background: 'rgba(148,163,184,0.06)',
          border: '1px solid var(--dnb-border, rgba(148,163,184,0.16))',
          cursor: 'pointer',
        },
        onClick: () => setAdvOpen(v => !v),
      },
        h('span', null, advOpen
          ? bi('▾ 收起高级参数', '▾ Hide Advanced Options')
          : bi('▸ 高级参数与唤醒独立引擎', '▸ Advanced & Wake Engine')),
        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
          draft.wakeSeparateEngine
            ? bi('独立唤醒开', 'Wake Engine On')
            : (isAuto ? bi('含回落顺位与热词', 'Fallback & hotwords') : bi('环境变量 · 热词 · 超时', 'Env · Hotword · Timeout'))),
      ),
    ),

    advOpen
      ? h(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: '8px 9px',
              borderRadius: 8,
              border: '1px dashed var(--dnb-border, rgba(148,163,184,0.22))',
            },
          },
          isAuto
            ? h(
                React.Fragment,
                null,
                renderField('自动回退尝试顺序（逗号分隔）', 'Auto Fallback Chain', h('input', {
                  type: 'text',
                  className: 'dnb-input',
                  value: draft.fallbackChain,
                  placeholder: 'dsh-local, deepseek, openai-compatible',
                  'data-cui-tip': bi('自动模式失败时按顺序依次尝试的引擎列表', 'Engine order tried when auto mode falls back'),
                  onChange: e => patchDraft({ fallbackChain: e.target.value }),
                })),
                renderEndpointInputs(),
                renderLocalHttpInputs(),
                renderExtensionSelect(),
              )
            : null,
          renderField('API Key 环境变量名（可选）', 'API Key Env Var', h('input', {
            type: 'text',
            className: 'dnb-input',
            value: draft.apiKeyEnv,
            placeholder: bi('例如 OPENAI_API_KEY', 'e.g. OPENAI_API_KEY'),
            onChange: e => patchDraft({ apiKeyEnv: e.target.value }),
          })),
          h(
            'div',
            { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(86px, 106px)', gap: 8 } },
            renderField('热词 / 术语提示（提高专业词识别率）', 'Hotword Prompt', h('input', {
              type: 'text',
              className: 'dnb-input',
              value: draft.prompt,
              placeholder: bi('例：DSH、参谋长、OpenAI', 'Optional hotwords'),
              onChange: e => patchDraft({ prompt: e.target.value }),
            })),
            renderField('超时（毫秒）', 'Timeout (ms)', h('input', {
              type: 'number',
              className: 'dnb-input',
              min: 1000,
              max: 120000,
              step: 500,
              value: draft.timeoutMs,
              'data-cui-tip': bi('单次语音识别请求最长等待毫秒数（默认 15000）', 'Request timeout in ms (default 15000)'),
              onChange: e => patchDraft({ timeoutMs: Number(e.target.value || 15000) }),
            })),
          ),
          // Dual-path Wake lightweight engine toggle
          h(
            'div',
            {
              style: {
                padding: '8px 10px',
                borderRadius: 8,
                background: 'rgba(148,163,184,0.08)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              },
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
              h('span', { style: { fontSize: 12, fontWeight: 600 } },
                bi('🎙️ 唤醒检测使用独立轻量引擎（节省云端主识别额度）', '🎙️ Separate Lightweight Engine for Wake Word')),
              h(Switch, {
                checked: Boolean(draft.wakeSeparateEngine),
                tip: bi('开启后，“唤醒词监听”改用本机轻量模型，正式对话才走云端大模型识别', 'Use lightweight local engine for wake-word detection to save cloud quota'),
                onChange: on => patchDraft({ wakeSeparateEngine: Boolean(on) }),
              }),
            ),
            draft.wakeSeparateEngine
              ? h(
                  React.Fragment,
                  null,
                  h(
                    'div',
                    { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 } },
                    renderField('唤醒引擎', 'Wake Provider', h(
                      'select',
                      {
                        className: 'dnb-select',
                        value: draft.wakeProvider,
                        onChange: e => patchDraft({ wakeProvider: e.target.value }),
                      },
                      CUI_STT_PROVIDER_OPTIONS.filter(o => o.id !== 'auto').map(opt =>
                        h('option', { key: opt.id, value: opt.id }, bi(opt.zh, opt.en)),
                      ),
                    )),
                    renderField('唤醒接口地址', 'Wake Base URL', h('input', {
                      type: 'text',
                      className: 'dnb-input',
                      value: draft.wakeBaseUrl,
                      placeholder: bi('可选', 'Optional'),
                      onChange: e => patchDraft({ wakeBaseUrl: e.target.value }),
                    })),
                    renderField('唤醒模型', 'Wake Model', h('input', {
                      type: 'text',
                      className: 'dnb-input',
                      value: draft.wakeModel,
                      placeholder: bi('例：tiny / SenseVoiceSmall', 'e.g. tiny / SenseVoiceSmall'),
                      onChange: e => patchDraft({ wakeModel: e.target.value }),
                    })),
                    renderField('唤醒 API 密钥', 'Wake API Key', h(
                      'div',
                      { style: { display: 'flex', gap: 4, alignItems: 'center' } },
                      h('input', {
                        type: 'password',
                        className: 'dnb-input',
                        style: { flex: 1, minWidth: 0 },
                        value: draft.wakeApiKey,
                        placeholder: draft.hasWakeApiKey && !draft.clearWakeApiKey
                          ? bi('已存唤醒密钥', 'Stored wake key')
                          : bi('可选', 'Optional'),
                        onChange: e => patchDraft({ wakeApiKey: e.target.value, clearWakeApiKey: false }),
                      }),
                      draft.hasWakeApiKey
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-pill',
                            style: { fontSize: 10.5, flexShrink: 0 },
                            'data-cui-tip': draft.clearWakeApiKey ? bi('撤销清除唤醒密钥', 'Undo clearing stored wake key') : bi('清空已保存的唤醒密钥', 'Clear stored wake key'),
                            onClick: () => patchDraft({ clearWakeApiKey: !draft.clearWakeApiKey, wakeApiKey: '' }),
                          }, draft.clearWakeApiKey ? bi('撤销', 'Undo') : bi('清空', 'Clear'))
                        : null,
                    )),
                  ),
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'flex-start' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-pill',
                      disabled: Boolean(probeBusy),
                      'data-cui-tip': bi('测试轻量唤醒识别引擎是否连通可用', 'Test wake-word engine connectivity'),
                      onClick: async () => {
                        setProbeBusy('wake')
                        setProbeResult(null)
                        try {
                          const res = await probeSttApi({
                            sessionId: view && view.sessionId,
                            target: 'wake',
                            stt: cuiSttBuildPayload(draft),
                          })
                          setProbeResult(res)
                        } finally {
                          setProbeBusy('')
                        }
                      },
                    }, probeBusy === 'wake' ? bi('探测唤醒中…', 'Probing wake…') : bi('🔊 探测唤醒引擎', '🔊 Probe Wake')),
                  ),
                )
              : null,
          ),
        )
      : null,

    // Save + Main Probe buttons
    h(
      'div',
      { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
      h('button', {
        type: 'button',
        className: 'dnb-primary-btn',
        disabled: saving,
        onClick: async () => {
          setSaving(true)
          try {
            const out = await updateSecConfig({ stt: cuiSttBuildPayload(draft) })
            if (out && typeof flashNote === 'function') {
              flashNote(bi('✓ 开放 STT 配置已保存', '✓ Open STT config saved'))
            }
          } finally {
            setSaving(false)
          }
        },
      }, saving ? bi('保存中…', 'Saving…') : bi('💾 保存 STT 配置', '💾 Save STT Config')),
      h('button', {
        type: 'button',
        className: 'dnb-pill',
        disabled: Boolean(probeBusy),
        'data-cui-tip': bi('测试当前配置的主语音识别引擎是否能正常响应', 'Test main STT engine connectivity'),
        onClick: async () => {
          setProbeBusy('main')
          setProbeResult(null)
          try {
            const res = await probeSttApi({
              sessionId: view && view.sessionId,
              target: 'main',
              stt: cuiSttBuildPayload(draft),
            })
            setProbeResult(res)
          } finally {
            setProbeBusy('')
          }
        },
      }, probeBusy === 'main' ? bi('探测中…', 'Probing…') : bi('🔊 探测主 STT 连通性', '🔊 Probe Main STT')),
    ),

    probeResult
      ? h(
          'div',
          {
            style: {
              fontSize: 11.5,
              padding: '6px 9px',
              borderRadius: 8,
              background: probeResult.ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
              color: probeResult.ok ? 'var(--cui-green, #16a34a)' : 'var(--cui-red, #dc2626)',
            },
          },
          probeResult.ok
            ? bi(
                `✓ 连通成功 [${probeResult.provider || draft.provider}] · 耗时 ${probeResult.latencyMs || 0}ms${probeResult.emptyTranscript ? '（静音样本无幻觉文本）' : ''}`,
                `✓ Connected [${probeResult.provider || draft.provider}] · ${probeResult.latencyMs || 0}ms`,
              )
            : bi(
                `✕ 探测失败 [${probeResult.code || 'ERROR'}]: ${probeResult.error || '请检查地址或密钥'}`,
                `✕ Probe failed [${probeResult.code || 'ERROR'}]: ${probeResult.error || 'Check endpoint/key'}`,
              ),
        )
      : null,
  )
}
