/**
 * src/client/tabs/extmem/bridge-and-studio.js — 渠道 2：外部连接器、隐私开关与高级调试/提示词工坊 (bridge)。
 * Extracted from src/client/tabs/extmem.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch } from '../../store.js'
import { saveMemoryPromptApi, resetMemoryPromptApi } from '../../api.js'
import { Icon, Switch, AccCard } from '../../components/common.js'
import { ExtMemVitalityRing, ExtMemDecayChart } from '../extmem-starfield.js'
import { ExtMemPromptsView } from '../extmem-studio.js'
import { EXTMEM_INPUT_STYLE } from './book-and-diary.js'

export function renderExtMemBridgeAndStudio({ draft, nav, sources: srcState, probe, actions }) {
  const { subTab, advTool, setAdvTool, moodExtOpen, setMoodExtOpen, advancedOpen, setAdvancedOpen } = nav
  const {
    importingMd, importMdInputRef, sources, scanning, items, writable,
    promptsList, setPromptsList, promptsPath, promptsLoading,
    sessionKey, wsPolicy, activeKind, halfLifeDays, stats,
    moodCordisList, detectedMoodSources, fadingItems,
  } = srcState
  const {
    setClearEmbKey, embProbeBusy, embProbeResult, setEmbProbeResult,
    setClearMemTok, probeQuery, setProbeQuery, probeBusy, probeResult,
  } = probe
  const {
    refreshDiscoveryAndList, saveConfig, pickDiscoveredSource, isSourceSelected,
    reinforceMemory, changeHalfLife, runProbe, updateMemSlot, updateMoodSlot,
    updateEmbeddingSlot, runEmbeddingProbe, exportMemoryMarkdown, importMemoryMarkdown,
  } = actions
  return h(
    React.Fragment,
    null,
        // View 3: 接入与设置（后端直连 + 隐私与可选扩展 + 收起的高级调试面板）
        subTab === 'bridge'
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h(
                'div',
                { className: 'dnb-section', style: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 9 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('span', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--dnb-text)' } },
                    bi('记忆存储源（通用开箱 + 生态自动发现）', 'Memory Backend (Portable & Auto-Discover)')),
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                    h('input', {
                      ref: importMdInputRef,
                      type: 'file',
                      accept: '.md,.txt,text/markdown,text/plain',
                      style: { display: 'none' },
                      onChange: e => {
                        const file = e.target.files && e.target.files[0]
                        e.target.value = ''
                        void importMemoryMarkdown(file)
                      },
                    }),
                    h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      onClick: exportMemoryMarkdown,
                    }, bi('导出迁移', 'Export .md')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      disabled: importingMd || !writable,
                      onClick: () => importMdInputRef.current && importMdInputRef.current.click(),
                    }, importingMd ? bi('导入中…', 'Importing…') : bi('导入迁移', 'Import .md')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      disabled: scanning,
                      onClick: () => void refreshDiscoveryAndList(),
                    }, h(Icon, { name: 'refresh', size: 11 }), scanning ? bi('扫描中…', 'Scanning…') : bi('重新扫描', 'Rescan')),
                  ),
                ),
                h(
                  'div',
                  { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 8 } },
                  (sources.length > 0
                    ? sources
                    : [{
                        id: 'builtin-md',
                        kind: 'builtin-md',
                        slot: 'memory',
                        title: bi('自带记事本', 'Built-in Notebook'),
                        badge: bi('开箱即用', 'Ready'),
                        subtitle: bi('零配置秒用 · 纯文本随时改', 'Zero setup · Plain MEMORY.md'),
                        available: true,
                        applyPatch: { enabled: true, memorySlot: { enabled: true, kind: 'builtin-md', label: '自带记事本' } },
                      }]
                  ).map(src => {
                    const picked = isSourceSelected(src)
                    return h(
                      'button',
                      {
                        key: src.id,
                        type: 'button',
                        className: 'dnb-preset-card',
                        'data-active': picked ? '1' : '0',
                        style: {
                          textAlign: 'left',
                          padding: '9px 10px',
                          minHeight: 68,
                          opacity: src.available === false && !picked ? 0.68 : 1,
                        },
                        onClick: () => void pickDiscoveredSource(src),
                      },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
                        h('div', { className: 'dnb-preset-title', style: { fontSize: 12 } }, src.title),
                        h('span', {
                          className: 'dnb-acc-badge',
                          'data-tone': picked ? 'accent' : (src.available ? 'green' : undefined),
                          style: { fontSize: 10 },
                        }, picked ? bi('使用中', 'Active') : src.badge),
                      ),
                      h('div', { className: 'dnb-preset-desc', style: { marginTop: 4, fontSize: 10.5 } },
                        src.kind === 'builtin-md'
                          ? (() => {
                              const totalCount = Math.max(Number(stats.total) || 0, Number(src.count) || 0)
                              return totalCount > 0
                                ? bi(`已记住 ${totalCount} 条 · 纯文本随时改`, `${totalCount} notes saved · Plain MEMORY.md`)
                                : bi('零配置秒用 · 存为透明 MEMORY.md', 'Zero setup · Plain MEMORY.md')
                            })()
                          : src.subtitle),
                    )
                  }),
                ),
              ),

              h(
                'div',
                { className: 'dnb-section', style: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('div', null,
                    h('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)' } },
                      bi('向量增强（可选 · OpenAI 兼容 / 本地 Ollama / Gemini）', 'Optional Embedding (OpenAI / Ollama / Gemini)')),
                    h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
                      bi('可选配置：支持本机 Ollama 或云端 OpenAI / Gemini 语义重排。',
                        'Optional: boosts semantic recall via local Ollama, Google Gemini, or any OpenAI-compatible /embeddings API.')),
                  ),
                  h(Switch, {
                    checked: Boolean(draft.embedding.enabled),
                    onChange: on => void saveConfig({
                      ...draft,
                      embedding: { ...draft.embedding, enabled: on },
                    }, on ? bi('已开启向量增强', 'Embedding API enabled') : bi('已关闭向量增强，使用轻量纯文本检索', 'Embedding API off')),
                  }),
                ),
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 6, borderTop: '1px solid var(--dnb-border)' } },
                  h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } },
                    bi('后台自动提炼习惯记忆与用户画像（不写流水账日记）', 'Background Auto-Distill (Habits & Profile; no filler diary)')),
                  h(Switch, {
                    checked: Boolean(draft.autoDistill.enabled),
                    onChange: on => void saveConfig({
                      ...draft,
                      autoDistill: { ...draft.autoDistill, enabled: on },
                    }, on ? bi('已开启后台自动复盘', 'Auto-distill enabled') : bi('已暂停后台自动复盘', 'Auto-distill paused')),
                  }),
                ),
                draft.embedding.enabled
                  ? h(
                      'div',
                      { style: { display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--dnb-border)' } },
                      h(
                        'div',
                        { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('接入协议：', 'Protocol:')),
                        h(
                          'div',
                          { className: 'dnb-seg', style: { padding: 2, flexWrap: 'wrap', width: 'auto' } },
                          [
                            { key: 'openai', label: bi('OpenAI 兼容', 'OpenAI-Compat') },
                            { key: 'ollama', label: bi('本地 Ollama', 'Local Ollama') },
                            { key: 'gemini', label: 'Google Gemini' },
                          ].map(opt =>
                            h('button', {
                              key: opt.key,
                              type: 'button',
                              className: 'dnb-seg-btn',
                              style: { padding: '3px 10px', fontSize: 11, flex: '0 0 auto', whiteSpace: 'nowrap' },
                              'data-active': (draft.embedding.provider || 'openai') === opt.key ? '1' : '0',
                              onClick: () => {
                                const patchEmb = { provider: opt.key, providerExplicit: opt.key === 'openai' }
                                if (opt.key === 'ollama') {
                                  if (!draft.embedding.baseUrl || !String(draft.embedding.baseUrl).includes(':11434')) {
                                    patchEmb.baseUrl = 'http://127.0.0.1:11434'
                                  }
                                  if (!draft.embedding.model) patchEmb.model = 'bge-m3'
                                } else if (opt.key === 'gemini') {
                                  if (!draft.embedding.baseUrl || !String(draft.embedding.baseUrl).includes('googleapis.com')) {
                                    patchEmb.baseUrl = 'https://generativelanguage.googleapis.com/v1beta'
                                  }
                                  if (!draft.embedding.model || draft.embedding.model === 'bge-m3') {
                                    patchEmb.model = 'gemini-embedding-001'
                                  }
                                }
                                setEmbProbeResult(null)
                                updateEmbeddingSlot(patchEmb)
                              },
                            }, opt.label)),
                        ),
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' } },
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('快速填入：', 'Presets:')),
                        [
                          { label: '本地 Ollama (bge-m3)', provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'bge-m3' },
                          { label: 'Google Gemini', provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-embedding-001' },
                          { label: 'SiliconFlow (bge-m3)', provider: 'openai', baseUrl: 'https://api.siliconflow.cn/v1', model: 'BAAI/bge-m3' },
                          { label: 'OpenAI (3-small)', provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'text-embedding-3-small' },
                          { label: '通义 DashScope', provider: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'text-embedding-v3' },
                        ].map(pre =>
                          h('button', {
                            key: pre.label,
                            type: 'button',
                            className: 'dnb-mini-btn',
                            onClick: () => {
                              setEmbProbeResult(null)
                              updateEmbeddingSlot({
                                provider: pre.provider,
                                providerExplicit: pre.provider === 'openai',
                                baseUrl: pre.baseUrl,
                                model: pre.model,
                              })
                            },
                          }, pre.label)),
                      ),
                      h(
                        'div',
                        { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 7 } },
                        h('input', {
                          className: 'dnb-input',
                          style: EXTMEM_INPUT_STYLE,
                          placeholder: draft.embedding.provider === 'ollama'
                            ? bi('Ollama 地址（默认 http://127.0.0.1:11434）', 'Ollama URL (http://127.0.0.1:11434)')
                            : (draft.embedding.provider === 'gemini'
                                ? bi('Gemini API（https://generativelanguage.googleapis.com/v1beta）', 'Gemini API Base URL')
                                : bi('Base URL（如 https://api.siliconflow.cn/v1）', 'Base URL')),
                          value: draft.embedding.baseUrl,
                          onChange: e => {
                            const val = e.target.value
                            const low = val.toLowerCase()
                            const inferred = (low.includes(':11434') && !/\/v1(?:\/embeddings)?$/i.test(low)) || low.includes('/api/embed')
                              ? 'ollama'
                              : (low.includes('generativelanguage.googleapis.com') || low.includes(':embedcontent') ? 'gemini' : '')
                            updateEmbeddingSlot({
                              baseUrl: val,
                              ...(inferred ? { provider: inferred, providerExplicit: false } : {}),
                            })
                          },
                        }),
                        h('input', {
                          className: 'dnb-input',
                          style: EXTMEM_INPUT_STYLE,
                          placeholder: draft.embedding.provider === 'ollama'
                            ? bi('本地模型（如 bge-m3 / nomic-embed-text）', 'Ollama model (e.g. bge-m3)')
                            : (draft.embedding.provider === 'gemini'
                                ? bi('模型名（如 gemini-embedding-001）', 'Model (e.g. gemini-embedding-001)')
                                : bi('模型名称（如 BAAI/bge-m3）', 'Model name')),
                          value: draft.embedding.model,
                          onChange: e => updateEmbeddingSlot({ model: e.target.value }),
                        }),
                      ),
                      draft.embedding.provider === 'ollama'
                        ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', padding: '2px 2px' } },
                            bi('💡 本地 Ollama 默认免 API Key 直连（自动优先请求 /api/embed，旧版自动回退 /api/embeddings）。',
                              '💡 Local Ollama connects without an API key (uses /api/embed with automatic /api/embeddings fallback).'))
                        : h(
                            'div',
                            { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 7 } },
                            h('input', {
                              className: 'dnb-input',
                              style: EXTMEM_INPUT_STYLE,
                              placeholder: bi('API Key 环境变量名（推荐）', 'API Key Env Var'),
                              value: draft.embedding.apiKeyEnv,
                              onChange: e => updateEmbeddingSlot({ apiKeyEnv: e.target.value }),
                            }),
                            h(
                              'div',
                              { style: { display: 'flex', gap: 5, alignItems: 'center' } },
                              h('input', {
                                type: 'password',
                                className: 'dnb-input',
                                style: EXTMEM_INPUT_STYLE,
                                placeholder: draft.embedding.hasApiKey ? bi('已存 API Key（留空不变）', 'Saved key') : bi('或直接填 API Key', 'Or API Key'),
                                value: draft.embedding.apiKey,
                                onChange: e => {
                                  setClearEmbKey(false)
                                  updateEmbeddingSlot({ apiKey: e.target.value })
                                },
                              }),
                              draft.embedding.hasApiKey
                                ? h('button', {
                                    type: 'button',
                                    className: 'dnb-mini-btn',
                                    onClick: () => {
                                      setClearEmbKey(true)
                                      updateEmbeddingSlot({ apiKey: '', hasApiKey: false })
                                    },
                                  }, bi('清除', 'Clear'))
                                : null,
                            ),
                          ),
                      embProbeResult
                        ? h('div', {
                            style: {
                              fontSize: 11,
                              padding: '6px 9px',
                              borderRadius: 8,
                              border: '1px solid var(--dnb-border)',
                              background: 'var(--dnb-surface-sub)',
                              color: embProbeResult.ok ? 'var(--dnb-sage, #58c9a8)' : 'var(--dnb-coral, #f28b88)',
                            },
                          }, embProbeResult.ok
                            ? bi(`✅ [${embProbeResult.provider || 'openai'}] 向量接口正常 · ${embProbeResult.model} (${embProbeResult.dimensions} 维) · ${embProbeResult.latencyMs}ms`,
                                `✅ [${embProbeResult.provider || 'openai'}] Connected · ${embProbeResult.model} (${embProbeResult.dimensions}d) · ${embProbeResult.latencyMs}ms`)
                            : `[${embProbeResult.provider || draft.embedding.provider || 'openai'}] ${embProbeResult.error || bi('连接失败', 'Connection failed')}`)
                        : null,
                      h(
                        'div',
                        { style: { display: 'flex', justifyContent: 'flex-end', gap: 7 } },
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          disabled: embProbeBusy,
                          onClick: () => void runEmbeddingProbe(),
                        }, embProbeBusy ? bi('测试中…', 'Testing…') : bi('测试向量连通', 'Test Embedding')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-primary-btn',
                          style: { minHeight: 30, padding: '0 13px', fontSize: 11.5 },
                          onClick: () => void saveConfig({ ...draft, enabled: true }, bi('向量配置已保存', 'Embedding settings saved')),
                        }, bi('保存向量配置', 'Save Embedding')),
                      ),
                    )
                  : null,
              ),

              sessionKey
                ? h(
                    'div',
                    { className: 'dnb-section', style: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 } },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                      h('span', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)' } },
                        bi('本窗口隐私策略（涉密可设只读）', 'Window Privacy Policy')),
                      h(
                        'div',
                        { className: 'dnb-seg', style: { padding: 2 } },
                        [
                          { key: 'read-write', label: bi('读写', 'R/W') },
                          { key: 'read-only', label: bi('只读不写', 'Read-only') },
                          { key: 'disabled', label: bi('本局静音', 'Muted') },
                        ].map(opt =>
                          h('button', {
                            key: opt.key,
                            type: 'button',
                            className: 'dnb-seg-btn',
                            style: { padding: '3px 9px', fontSize: 11 },
                            'data-active': wsPolicy === opt.key ? '1' : '0',
                            onClick: () => void saveConfig({
                              ...draft,
                              workspacePolicies: { ...draft.workspacePolicies, [sessionKey]: opt.key },
                            }),
                          }, opt.label)),
                      ),
                    ),
                  )
                : null,

              h(
                AccCard,
                {
                  open: moodExtOpen,
                  onToggle: () => setMoodExtOpen(v => !v),
                  tone: 'pink',
                  icon: h(Icon, { name: 'heart', size: 13.5, style: { color: '#e990ab' } }),
                  title: bi('情感与陪伴扩展（可选外挂 · 默认收起）', 'Companion & Mood Extension (Optional)'),
                  preview: draft.moodSlot.enabled
                    ? bi('已启用 · 内部数值仅作 UI 展示，绝不进入模型提示词', 'Enabled · UI-only gauges, never sent to prompt')
                    : bi('默认收起 · 仅在需要陪伴玩法或外接情感插件时展开', 'Collapsed by default · Optional companion/mood slot'),
                  bodyStyle: { padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 },
                },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('div', null,
                    h('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)' } },
                      bi('情感 / 心境副槽（可选外挂）', 'Optional Mood / Relation Slot')),
                    h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
                      bi('内部数值仅作 UI 展示，绝不进入模型提示词；严肃工作模式自动静默。',
                        'Numeric gauges stay UI-only; auto-muted during serious work.')),
                  ),
                  h(Switch, {
                    checked: Boolean(draft.moodSlot.enabled),
                    onChange: on => void saveConfig({
                      ...draft,
                      moodSlot: { ...draft.moodSlot, enabled: on },
                    }),
                  }),
                ),
                draft.moodSlot.enabled
                  ? h(
                      'div',
                      { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                      detectedMoodSources.length > 0
                        ? h(
                            'div',
                            { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
                            h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('已检测情感插件：', 'Detected mood plugins:')),
                            detectedMoodSources.map(ms =>
                              h('button', {
                                key: ms.id,
                                type: 'button',
                                className: 'dnb-mini-btn',
                                'data-tone': draft.moodSlot.cordisProviderId === ms.cordisProviderId ? 'accent' : undefined,
                                onClick: () => void pickDiscoveredSource(ms),
                              }, ms.title)),
                          )
                        : null,
                      h(
                        'div',
                        { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                        [
                          { key: 'chief-http', label: 'HTTP (chief-http)' },
                          { key: 'cordis', label: bi(`DSH 插件 (${moodCordisList.length})`, `Cordis (${moodCordisList.length})`) },
                        ].map(opt =>
                          h('button', {
                            key: opt.key,
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-tone': draft.moodSlot.kind === opt.key ? 'accent' : undefined,
                            onClick: () => updateMoodSlot({ kind: opt.key }),
                          }, opt.label)),
                      ),
                      draft.moodSlot.kind === 'chief-http'
                        ? h('input', {
                            className: 'dnb-input',
                            style: EXTMEM_INPUT_STYLE,
                            placeholder: 'http://127.0.0.1:8789',
                            value: draft.moodSlot.endpoint,
                            onChange: e => updateMoodSlot({ endpoint: e.target.value }),
                          })
                        : (draft.moodSlot.kind === 'cordis'
                            ? h('input', {
                                className: 'dnb-input',
                                style: EXTMEM_INPUT_STYLE,
                                placeholder: moodCordisList.length ? moodCordisList.map(p => p.id).join(', ') : 'mood provider id',
                                value: draft.moodSlot.cordisProviderId,
                                onChange: e => updateMoodSlot({ cordisProviderId: e.target.value }),
                              })
                            : null),
                      (draft.moodSlot.kind === 'chief-http' || draft.moodSlot.kind === 'cordis')
                        ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              'data-tone': 'accent',
                              'data-cui-tip': bi('保存心境槽接口地址与插件设置', 'Save mood slot connection settings'),
                              onClick: () => void saveConfig({ ...draft, moodSlot: { ...draft.moodSlot } }, bi('心境槽配置已保存', 'Mood settings saved')),
                            }, bi('保存心境配置', 'Save Mood Settings')))
                        : null,
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                        h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } }, bi('干正事时自动静默心境槽', 'Auto-mute mood in serious work')),
                        h(Switch, {
                          checked: Boolean(draft.moodSlot.workModeAutoMute),
                          onChange: on => void saveConfig({
                            ...draft,
                            moodSlot: { ...draft.moodSlot, workModeAutoMute: on },
                          }),
                        }),
                      ),
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                        h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } }, bi('情感记忆单独分栏展示（从工程记忆管理拆分）', 'Show Emotion Memory in a separate tab')),
                        h(Switch, {
                          checked: Boolean(draft.moodSlot.emotionSplitView),
                          onChange: on => void saveConfig({
                            ...draft,
                            moodSlot: { ...draft.moodSlot, emotionSplitView: on },
                          }, on ? bi('已开启独立「情感记忆」分栏', 'Separated Emotion Memory tab enabled') : bi('已合并到「记忆管理」', 'Merged into Manage tab')),
                        }),
                      ),
                    )
                  : null,
              ),

              h(
                AccCard,
                {
                  open: advancedOpen,
                  onToggle: () => setAdvancedOpen(v => !v),
                  tone: 'cyan',
                  icon: h(Icon, { name: 'sliders', size: 13.5, style: { color: 'var(--dnb-accent)' } }),
                  title: bi('高级调试与远程参数（召回测试 / 提示词 / 遗忘曲线 / 远程端口）', 'Advanced (Recall Probe / Prompts / Decay / Custom Endpoints)'),
                  preview: bi('平时无需展开 · 含召回测试、提示词定制、遗忘曲线与远程参数', 'Optional · X-Ray recall probe, prompts, decay curve & custom endpoints'),
                  bodyStyle: { padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 },
                },
                h(
                  'div',
                  { style: { display: 'flex', gap: 6, flexWrap: 'wrap', paddingBottom: 4, borderBottom: '1px solid var(--dnb-border)' } },
                  [
                    { key: 'probe', label: bi('召回测试', 'Recall Probe') },
                    { key: 'prompts', label: bi('提示词工坊', 'Prompts') },
                    { key: 'curve', label: bi('遗忘曲线', 'Decay Curve') },
                    { key: 'manual', label: bi('远程与同步参数', 'Remote & Sync') },
                  ].map(tool =>
                    h('button', {
                      key: tool.key,
                      type: 'button',
                      className: 'dnb-mini-btn',
                      'data-tone': advTool === tool.key ? 'accent' : undefined,
                      onClick: () => setAdvTool(tool.key),
                    }, tool.label)),
                ),

                advTool === 'probe'
                  ? h(
                      'div',
                      { style: { display: 'flex', flexDirection: 'column', gap: 9 } },
                      h(
                        'div',
                        { style: { display: 'flex', gap: 7, alignItems: 'center' } },
                        h('input', {
                          className: 'dnb-input',
                          style: { ...EXTMEM_INPUT_STYLE, flex: 1 },
                          placeholder: bi('输入测试问题…', 'Enter a sample question…'),
                          value: probeQuery,
                          onChange: e => setProbeQuery(e.target.value),
                          onKeyDown: e => {
                            if (e.key === 'Enter') void runProbe()
                          },
                        }),
                        h('button', {
                          type: 'button',
                          className: 'dnb-primary-btn',
                          style: { minHeight: 34, padding: '0 14px', fontSize: 11.5, flexShrink: 0 },
                          disabled: probeBusy,
                          onClick: () => void runProbe(),
                        }, probeBusy ? bi('测试中…', 'Probing…') : bi('实测召回', 'Run Probe')),
                      ),
                      probeResult
                        ? probeResult.ok
                          ? h(
                              'div',
                              { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                              h(
                                'div',
                                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--dnb-text-2)' } },
                                h('span', null, `${bi('命中', 'Hits')} ${Array.isArray(probeResult.items) ? probeResult.items.length : 0} ${bi('条', 'items')} · ${probeResult.latencyMs || 0}ms`),
                                h('span', { style: { fontVariantNumeric: 'tabular-nums' } },
                                  `${bi('预算占用', 'Budget')} ${probeResult.usedChars || 0} / ${probeResult.charBudget || draft.memorySlot.charBudget || 1600} ${bi('字', 'chars')}`),
                              ),
                              Array.isArray(probeResult.formattedLines) && probeResult.formattedLines.length > 0
                                ? h('pre', { className: 'dnb-extmem-xray-pre' },
                                    `## 10.5 专属外部记忆召回（仅助手可见 · 对主对话 @lead 0 字节隔离）\n${probeResult.formattedLines.join('\n')}`)
                                : h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-3)' } },
                                    bi('未命中外部记忆，助手将按当前会话与现场代码作答。',
                                      'No external hits matched; Chief will stay clean without hallucination.')),
                            )
                          : h('div', { style: { fontSize: 11.5, color: 'var(--dnb-coral, #f28b88)' } },
                              probeResult.error || bi('连接测试失败', 'Probe failed'))
                        : null,
                    )
                  : null,

                advTool === 'prompts'
                  ? h(ExtMemPromptsView, {
                      prompts: promptsList,
                      promptsPath,
                      loading: promptsLoading,
                      onSavePrompt: async (key, content) => {
                        const res = await saveMemoryPromptApi(key, content)
                        if (res && res.ok) {
                          setPromptsList(res.prompts || [])
                          patch({ notice: bi('✅ 提示词规则已保存', '✅ Prompt saved') })
                        }
                      },
                      onResetPrompt: async key => {
                        const res = await resetMemoryPromptApi(key)
                        if (res && res.ok) {
                          setPromptsList(res.prompts || [])
                          patch({ notice: bi('↩️ 已恢复默认提示词', '↩️ Prompt reset to default') })
                        }
                      },
                    })
                  : null,

                advTool === 'curve'
                  ? h(
                      'div',
                      { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', gap: 10 } },
                          h(ExtMemVitalityRing, { percent: stats.avgVitality, size: 42 }),
                          h('div', null,
                            h('div', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--dnb-text)' } },
                              bi('艾宾浩斯遗忘半衰期', 'Ebbinghaus Retention Half-Life')),
                            h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
                              bi('长期不用的记忆柔和变淡（12% 托底不丢）；召回或强化可延长保留期。',
                                'Unused notes dim softly (12% floor); recalls & boosts extend half-life.'))),
                        ),
                        h(
                          'div',
                          { className: 'dnb-seg', style: { padding: 2 } },
                          [
                            { days: 7, label: bi('轻快 7天', '7d') },
                            { days: 21, label: bi('均衡 21天', '21d') },
                            { days: 60, label: bi('长情 60天', '60d') },
                          ].map(opt =>
                            h('button', {
                              key: opt.days,
                              type: 'button',
                              className: 'dnb-seg-btn',
                              style: { padding: '3px 9px', fontSize: 11 },
                              'data-active': halfLifeDays === opt.days ? '1' : '0',
                              onClick: () => void changeHalfLife(opt.days),
                            }, opt.label)),
                        ),
                      ),
                      h(ExtMemDecayChart, {
                        items,
                        halfLifeDays,
                        onReinforce: reinforceMemory,
                      }),
                      fadingItems.length > 0
                        ? h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } },
                            bi(`当前有 ${fadingItems.length} 条记忆活力较低，可直接点上方列表中对应条目右侧的「强化」按钮巩固。`,
                              `${fadingItems.length} fading notes can be boosted with the Reinforce button above.`))
                        : null,
                    )
                  : null,

                advTool === 'manual'
                  ? h(
                      React.Fragment,
                      null,
                      h(
                        'div',
                        { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                        [
                          { key: 'builtin-md', label: bi('自带记事本', 'Notebook') },
                          { key: 'mcp-http', label: 'MCP HTTP' },
                          { key: 'chief-http', label: 'HTTP (chief-http)' },
                          { key: 'markdown-vault', label: bi('自定义笔记目录', 'Custom Vault') },
                          { key: 'cordis', label: bi('DSH 插件', 'Cordis') },
                        ].map(opt =>
                          h('button', {
                            key: opt.key,
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-tone': activeKind === opt.key ? 'accent' : undefined,
                            onClick: () => updateMemSlot({ kind: opt.key, enabled: true }),
                          }, opt.label)),
                      ),
                      (activeKind === 'mcp-http' || activeKind === 'chief-http')
                        ? h(
                            React.Fragment,
                            null,
                            h('input', {
                              className: 'dnb-input',
                              style: EXTMEM_INPUT_STYLE,
                              placeholder: activeKind === 'mcp-http' ? 'http://127.0.0.1:8765/mcp' : 'http://127.0.0.1:8788',
                              value: draft.memorySlot.endpoint,
                              onChange: e => updateMemSlot({ endpoint: e.target.value }),
                            }),
                            h(
                              'div',
                              { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 7 } },
                              h('input', {
                                className: 'dnb-input',
                                style: EXTMEM_INPUT_STYLE,
                                placeholder: bi('密钥环境变量名（推荐）', 'Auth Env Var Name'),
                                value: draft.memorySlot.authEnvVar,
                                onChange: e => updateMemSlot({ authEnvVar: e.target.value }),
                              }),
                              h(
                                'div',
                                { style: { display: 'flex', gap: 5, alignItems: 'center' } },
                                h('input', {
                                  type: 'password',
                                  className: 'dnb-input',
                                  style: EXTMEM_INPUT_STYLE,
                                  placeholder: draft.memorySlot.hasAuthToken ? bi('已存密钥（留空不变）', 'Saved token') : bi('或可选 Token', 'Optional Token'),
                                  value: draft.memorySlot.authToken,
                                  onChange: e => {
                                    setClearMemTok(false)
                                    updateMemSlot({ authToken: e.target.value })
                                  },
                                }),
                                draft.memorySlot.hasAuthToken
                                  ? h('button', {
                                      type: 'button',
                                      className: 'dnb-mini-btn',
                                      onClick: () => {
                                        setClearMemTok(true)
                                        updateMemSlot({ authToken: '', hasAuthToken: false })
                                      },
                                    }, bi('清除', 'Clear'))
                                  : null,
                              ),
                            ),
                          )
                        : null,
                      activeKind === 'markdown-vault'
                        ? h('input', {
                            className: 'dnb-input',
                            style: EXTMEM_INPUT_STYLE,
                            placeholder: bi('填写本地笔记文件夹路径（只读不改）', 'Local Markdown directory (read-only)'),
                            value: draft.memorySlot.vaultPath,
                            onChange: e => updateMemSlot({ vaultPath: e.target.value }),
                          })
                        : null,
                      activeKind === 'cordis'
                        ? h('input', {
                            className: 'dnb-input',
                            style: EXTMEM_INPUT_STYLE,
                            placeholder: bi('输入 DSH 进程插件 provider ID', 'Cordis provider ID'),
                            value: draft.memorySlot.cordisProviderId,
                            onChange: e => updateMemSlot({ cordisProviderId: e.target.value }),
                          })
                        : null,

                      h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '1px solid var(--dnb-border)' } },
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                          h('span', { style: { fontSize: 11.5 } }, bi('自动捕捉“记住/习惯”等约定与压缩前抢救', 'Auto-capture explicit habits & pre-compact')),
                          h(Switch, {
                            checked: Boolean(draft.memorySlot.autoSyncChat),
                            onChange: on => updateMemSlot({ autoSyncChat: on, syncPreCompress: on }),
                          }),
                        ),
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                          h('span', { style: { fontSize: 11.5 } }, bi('单向同步主对话脱敏摘要（默认关）', 'One-way sync scrubbed @lead summary')),
                          h(Switch, {
                            checked: Boolean(draft.memorySlot.syncLeadSummary),
                            onChange: on => updateMemSlot({ syncLeadSummary: on }),
                          }),
                        ),
                      ),

                      h(
                        'div',
                        { style: { display: 'flex', justifyContent: 'flex-end', gap: 7 } },
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          onClick: () => { setAdvTool('probe'); void runProbe() },
                        }, bi('测试并查看召回', 'Probe & X-Ray')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-primary-btn',
                          style: { minHeight: 32, padding: '0 14px', fontSize: 11.5 },
                          onClick: () => void saveConfig({ ...draft, enabled: true }, bi('进阶配置已保存', 'Advanced settings saved')),
                        }, bi('保存进阶配置', 'Save')),
                      ),
                    )
                  : null,
              ),
            )
          : null
  )
}
