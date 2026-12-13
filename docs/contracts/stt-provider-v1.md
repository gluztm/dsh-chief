# 开放语音识别契约：`stt-provider/v1`

对应实现：`src/server/extensions/chief-stt.js`、`src/server/core/schema-media-ext.js`、`src/server/core/api-handlers-v300.js`。

## 1. 支持的 5+1 引擎路由

主识别开关 `state.config.stt.provider` 支持以下模式：

1. `auto`（默认）：按 `fallbackChain`（默认 `['dsh-local', 'deepseek']`）依次降级回退。
2. `dsh-local`：调用 DSH 宿主内置本地语音引擎。
3. `openai-compatible`：向 `<baseUrl>/audio/transcriptions` 发送标准 `multipart/form-data`（支持 OpenAI、Groq、硅基流动、本机 `faster-whisper-server` / `whisper.cpp` HTTP server 等）。
4. `local-http`：任意自写本机/内网识别微服务（支持 `multipart` 或 `json-base64` 载荷 + 点路径文本提取 `localHttpTextPath`）。
5. `deepseek`：走主配置里的 DeepSeek/OpenAI 语音兼容通道。
6. `extension`：路由给通过 `extension-bus` `publicApi.registerSttProvider(id, adapter)` 注册的扩展插件引擎。
7. `browser`：前端优先走浏览器 WebSpeech 听写（无音频上传）。

## 2. 双路唤醒与实时探测

- **免提唤醒专用轻量引擎（`wakeSeparateEngine: true`）**：可将日常唤醒词监听分流至 `wakeProvider` / `wakeBaseUrl` / `wakeModel`（如本地极速 `tiny` 模型），仅在唤醒后的正式指令录音波段才调用昂贵云端主 STT。
- **实时连通探测**：`POST /api/dsh-chief/stt/probe` 发送 `{ op: 'probe', session, target: 'main' | 'wake', stt? }`，后端构造 0.25s 16kHz 标准静音 WAV 发送至目标引擎并返回 `{ ok, provider, code, latencyMs, emptyTranscript, error }`。
  - **端点切换密钥隔离**：探测表单若修改了 `baseUrl` 但未传新 `apiKey`，探测不会复用旧地址已存密钥，防止误把私钥发往未保存的第三方地址。

## 3. 自建 Python `local-http` 微服务最小示例（FunASR / Whisper DIY）

```python
# pip install fastapi uvicorn python-multipart
from fastapi import FastAPI, UploadFile, File
import uvicorn

app = FastAPI()

@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...), language: str = "zh-CN"):
    audio_bytes = await file.read()
    # TODO: 调用本地 Whisper / FunASR 模型推理
    return {"text": "收到，继续推进 v3.0.0", "meta": {"bytes": len(audio_bytes)}}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8787)
```

在面板设置选择「本机自定义 HTTP」，填 `http://127.0.0.1:8787/transcribe`、`multipart`、字段 `file`、提取路径 `text` 即可直接探测使用。

## 4. 扩展插件运行时注册（`extension` 模式）

```js
// 在扩展 activate(publicApi) 中调用：
const unregisterStt = publicApi.registerSttProvider({
  id: 'my-whisper-ext',
  satelliteId: 'my-whisper-pack',
  name: '本地定制 Whisper',
  kind: 'local', // 'local' | 'cloud'
  priority: 20,
  languages: ['zh-CN', 'en-US'],
  async transcribe({ buffer, audioBase64, mimeType, language, prompt, mode }, signal) {
    // buffer: Buffer (音频原始字节), mode: 'dictation' | 'wake' | 'voice_chat'
    return {
      ok: true,
      text: '识别出的文本',
    }
  },
})
```
