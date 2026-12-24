/**
 * src/client/voice-recorder.js — 前端轻量 16kHz 单声道 PCM16 录音与双通道转写器
 *
 * - 优先录制标准 16kHz mono PCM16 WAV，直连 DSH 宿主机离线 SenseVoice ONNX 或 DeepSeek ASR；
 * - 若设备禁用/缺少麦克风或后端识别不可用，可平滑提供 Web Speech API 浏览器兜底（若支持）；
 * - 模块顶层严格不触碰 window/navigator，确保 Node 端 `import()` 静态校验 100% 通过。
 */

import { call } from './api/transport.js'
import { store } from './store.js'
import {
  vpAcousticCharScore,
  vpMatchCjkSliceFuzzy,
  vpBuildLeadPinyinPrefixes,
  vpFuzzyAsciiMatch,
} from './voice-phonetics.js'

const TARGET_SAMPLE_RATE = 16000

export function voiceRecCanRecord() {
  try {
    return Boolean(
      typeof navigator !== 'undefined'
      && navigator.mediaDevices
      && typeof navigator.mediaDevices.getUserMedia === 'function'
      && typeof window !== 'undefined'
      && (window.AudioContext || window.webkitAudioContext)
    )
  } catch {
    return false
  }
}

export function voiceRecHasBrowserStt() {
  try {
    return Boolean(
      typeof window !== 'undefined'
      && (window.SpeechRecognition || window.webkitSpeechRecognition)
    )
  } catch {
    return false
  }
}

export function voiceRecPeakOf(floatSamples) {
  if (!floatSamples || !floatSamples.length) return 0
  let peak = 0
  for (let i = 0; i < floatSamples.length; i += 1) {
    const a = Math.abs(floatSamples[i])
    if (a > peak) peak = a
  }
  return peak
}

export function voiceRecRmsOf(floatSamples) {
  const len = floatSamples && floatSamples.length ? floatSamples.length : 0
  if (!len) return 0
  let sum = 0
  for (let i = 0; i < len; i += 1) sum += floatSamples[i]
  const mean = sum / len
  let sq = 0
  for (let i = 0; i < len; i += 1) {
    const d = floatSamples[i] - mean
    sq += d * d
  }
  return Math.sqrt(sq / len)
}

export function voiceRecRemoveDcAndNormalize(
  floatSamples,
  { targetPeak = 0.72, maxGain = 6.0, minRmsForBoost = 0.004 } = {},
) {
  const src = floatSamples instanceof Float32Array ? floatSamples : new Float32Array(floatSamples || 0)
  const len = src.length
  if (!len) return new Float32Array(0)
  let sum = 0
  for (let i = 0; i < len; i += 1) sum += src[i]
  const mean = sum / len
  const out = new Float32Array(len)
  let peak = 0
  let sq = 0
  for (let i = 0; i < len; i += 1) {
    const v = src[i] - mean
    out[i] = v
    const av = Math.abs(v)
    if (av > peak) peak = av
    sq += v * v
  }
  const rms = Math.sqrt(sq / len)
  if (rms >= minRmsForBoost && peak > 0.008 && peak < 0.55) {
    const gain = Math.min(Math.max(1, Number(maxGain) || 6.0), (Number(targetPeak) || 0.72) / peak)
    if (gain > 1.05) {
      for (let i = 0; i < len; i += 1) {
        const s = out[i] * gain
        out[i] = s > 1 ? 1 : (s < -1 ? -1 : s)
      }
    }
  }
  return out
}

export function downsampleFloat32(samples, inRate, outRate = TARGET_SAMPLE_RATE) {
  const src = samples instanceof Float32Array ? samples : new Float32Array(samples || 0)
  const srIn = Number(inRate) || outRate
  const srOut = Number(outRate) || TARGET_SAMPLE_RATE
  if (!src.length || srIn === srOut || srIn <= 0) return src
  const ratio = srIn / srOut
  const outLen = Math.max(1, Math.round(src.length / ratio))
  const out = new Float32Array(outLen)
  for (let i = 0; i < outLen; i += 1) {
    const pos = i * ratio
    const idx = Math.floor(pos)
    const frac = pos - idx
    const s0 = src[idx] || 0
    const s1 = idx + 1 < src.length ? src[idx + 1] : s0
    const v = s0 + (s1 - s0) * frac
    out[i] = v > 1 ? 1 : (v < -1 ? -1 : v)
  }
  return out
}

export function voiceRecFloatToPcm16(floatSamples) {
  const src = floatSamples || []
  const out = new Int16Array(src.length)
  for (let i = 0; i < src.length; i += 1) {
    const s = Math.max(-1, Math.min(1, Number(src[i]) || 0))
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff)
  }
  return out
}

export function voiceRecEncodeWave(pcm16, sampleRate = TARGET_SAMPLE_RATE) {
  const samples = pcm16 instanceof Int16Array ? pcm16 : voiceRecFloatToPcm16(pcm16)
  const sr = Number(sampleRate) || TARGET_SAMPLE_RATE
  const dataBytes = samples.length * 2
  const buf = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buf)
  const bytes = new Uint8Array(buf)

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) bytes[offset + i] = str.charCodeAt(i)
  }
  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true)  // Linear PCM
  view.setUint16(22, 1, true)  // Mono
  view.setUint32(24, sr, true)
  view.setUint32(28, sr * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataBytes, true)

  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, samples[i], true)
  }
  return bytes
}

export function voiceRecUint8ToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0)
  if (typeof Buffer === 'function') {
    return Buffer.from(arr).toString('base64')
  }
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < arr.length; i += chunk) {
    bin += String.fromCharCode(...arr.subarray(i, i + chunk))
  }
  return btoa(bin)
}

export function createVoiceVadTracker({
  speechThreshold = 0.018,
  silenceMs = 1300,
  minSpeechMs = 320,
  maxIdleMs = 12000,
  startedAt = Date.now(),
} = {}) {
  const th = Math.max(0.004, Number(speechThreshold) || 0.018)
  const silWait = Math.max(400, Number(silenceMs) || 1300)
  const minSpeak = Math.max(120, Number(minSpeechMs) || 320)
  const idleLimit = Math.max(3000, Number(maxIdleMs) || 12000)

  let firstSpeechAt = 0
  let lastSpeechAt = 0
  let ended = false

  return {
    get heardSpeech() {
      return firstSpeechAt > 0
    },
    feed(peak, nowMs = Date.now()) {
      if (ended) return { vadEvent: 'none', heardSpeech: firstSpeechAt > 0 }
      const p = Number(peak) || 0
      const now = Number(nowMs) || Date.now()
      let vadEvent = 'none'

      if (p >= th) {
        if (!firstSpeechAt) {
          firstSpeechAt = now
          vadEvent = 'speech_start'
        }
        lastSpeechAt = now
        return { vadEvent, heardSpeech: true }
      }

      if (firstSpeechAt > 0) {
        const spokenDuration = Math.max(0, lastSpeechAt - firstSpeechAt)
        const quietDuration = Math.max(0, now - lastSpeechAt)
        if ((now - firstSpeechAt) >= minSpeak && spokenDuration >= minSpeak * 0.4 && quietDuration >= silWait) {
          ended = true
          return { vadEvent: 'silence_end', heardSpeech: true }
        }
        if (quietDuration >= silWait + 600 && (now - firstSpeechAt) >= minSpeak) {
          ended = true
          return { vadEvent: 'silence_end', heardSpeech: true }
        }
        return { vadEvent: 'none', heardSpeech: true }
      }

      if ((now - startedAt) >= idleLimit) {
        ended = true
        return { vadEvent: 'idle_timeout', heardSpeech: false }
      }
      return { vadEvent: 'none', heardSpeech: false }
    },
  }
}

export function createAdaptiveWakeSegmenter({
  sampleRate = TARGET_SAMPLE_RATE,
  preRollMs = 600,
  minRmsThreshold = 0.008,
  noiseMultiplier = 2.6,
  confirmFrames = 2,
  silenceMs = 550,
  minSpeechMs = 180,
  maxSpeechMs = 6500,
} = {}) {
  const sr = Math.max(8000, Number(sampleRate) || TARGET_SAMPLE_RATE)
  const preMaxSamples = Math.max(1, Math.round((sr * Math.max(120, Number(preRollMs) || 600)) / 1000))
  const tailMaxSamples = Math.max(1, Math.round((sr * 200) / 1000))
  const minRms = Math.max(0.002, Number(minRmsThreshold) || 0.008)
  const mult = Math.max(1.4, Number(noiseMultiplier) || 2.6)
  const reqConfirm = Math.max(1, Math.round(Number(confirmFrames) || 2))
  const silWait = Math.max(250, Number(silenceMs) || 550)
  const minSpeak = Math.max(100, Number(minSpeechMs) || 180)
  const maxSpeak = Math.max(1500, Number(maxSpeechMs) || 6500)

  let noiseFloor = 0.003
  let preRollFrames = []
  let preRollSamples = 0
  let speechFrames = []
  let speechSamples = 0
  let speaking = false
  let consecAbove = 0
  let firstAboveAt = 0
  let speechStartedAt = 0
  let lastVoiceAt = 0

  const pushPreRoll = (frame, maxSamp) => {
    preRollFrames.push(frame)
    preRollSamples += frame.length
    while (preRollFrames.length > 1 && preRollSamples - preRollFrames[0].length >= maxSamp) {
      const dropped = preRollFrames.shift()
      preRollSamples -= dropped.length
    }
  }

  return {
    get speaking() {
      return speaking
    },
    get noiseFloor() {
      return noiseFloor
    },
    reset() {
      preRollFrames = []
      preRollSamples = 0
      speechFrames = []
      speechSamples = 0
      speaking = false
      consecAbove = 0
      firstAboveAt = 0
      speechStartedAt = 0
      lastVoiceAt = 0
    },
    feed(floatFrame, nowMs = Date.now()) {
      const frame = floatFrame instanceof Float32Array ? floatFrame : new Float32Array(floatFrame || 0)
      if (!frame.length) return { event: 'none', rms: 0, noiseFloor }
      const now = Number(nowMs) || Date.now()
      const rms = voiceRecRmsOf(frame)
      const enterTh = Math.max(minRms, noiseFloor * mult + 0.0025)
      const exitTh = Math.max(minRms * 0.62, noiseFloor * 1.65 + 0.0015)

      if (!speaking) {
        pushPreRoll(frame, preMaxSamples)
        if (rms >= enterTh) {
          if (consecAbove === 0) firstAboveAt = now
          consecAbove += 1
          if (consecAbove >= reqConfirm) {
            speaking = true
            speechFrames = preRollFrames.slice()
            speechSamples = preRollSamples
            preRollFrames = []
            preRollSamples = 0
            speechStartedAt = firstAboveAt || now
            lastVoiceAt = now
            consecAbove = 0
            firstAboveAt = 0
            return { event: 'speech_start', rms, noiseFloor, threshold: enterTh }
          }
          return { event: 'none', rms, noiseFloor, threshold: enterTh }
        }
        consecAbove = 0
        firstAboveAt = 0
        noiseFloor = Math.max(0.001, Math.min(0.03, noiseFloor * 0.94 + rms * 0.06))
        return { event: 'none', rms, noiseFloor, threshold: enterTh }
      }

      speechFrames.push(frame)
      speechSamples += frame.length
      if (rms >= exitTh) {
        lastVoiceAt = now
      }
      const elapsedSpeak = Math.max(0, now - speechStartedAt)
      const quietTime = Math.max(0, now - lastVoiceAt)
      if ((quietTime >= silWait && elapsedSpeak >= minSpeak) || elapsedSpeak >= maxSpeak) {
        const merged = new Float32Array(speechSamples)
        let off = 0
        for (const f of speechFrames) {
          merged.set(f, off)
          off += f.length
        }
        const tailSource = speechFrames.slice(-4)
        preRollFrames = []
        preRollSamples = 0
        for (const tf of tailSource) pushPreRoll(tf, tailMaxSamples)
        speechFrames = []
        speechSamples = 0
        speaking = false
        consecAbove = 0
        firstAboveAt = 0
        speechStartedAt = 0
        lastVoiceAt = 0
        return {
          event: 'segment',
          samples: merged,
          durationMs: elapsedSpeak,
          rms,
          noiseFloor,
        }
      }
      return { event: 'none', rms, noiseFloor, threshold: exitTh }
    },
  }
}

export async function startChiefVoiceRecording({
  onLevel = null,
  onMaxDuration = null,
  maxDurationMs = 55000,
  vad = null,
} = {}) {
  if (!voiceRecCanRecord()) {
    throw new Error('当前环境不支持麦克风录音权限（未检测到 MediaDevices / AudioContext）')
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })
  const stopStreamTracks = () => {
    try {
      for (const tr of stream.getTracks()) tr.stop()
    } catch {}
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  let audioCtx
  let source = null
  let processor = null
  let silentGain = null
  try {
    try {
      audioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE })
    } catch {
      audioCtx = new AudioCtx()
    }
    if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      try { await audioCtx.resume() } catch {}
    }
    source = audioCtx.createMediaStreamSource(stream)
    processor = audioCtx.createScriptProcessor(4096, 1, 1)
    silentGain = audioCtx.createGain()
    silentGain.gain.value = 0
  } catch (initErr) {
    try { if (processor) processor.disconnect() } catch {}
    try { if (source) source.disconnect() } catch {}
    try { if (silentGain) silentGain.disconnect() } catch {}
    stopStreamTracks()
    try {
      if (audioCtx && audioCtx.state !== 'closed') void audioCtx.close()
    } catch {}
    throw initErr
  }

  const chunks = []
  let totalSamples = 0
  let stopped = false
  const startedAt = Date.now()
  let maxTimer = null
  const vadEnabled = Boolean(vad && vad.enabled)
  const vadTracker = vadEnabled
    ? createVoiceVadTracker({
        speechThreshold: vad.speechThreshold || 0.018,
        silenceMs: vad.silenceMs || 1300,
        minSpeechMs: vad.minSpeechMs || 320,
        maxIdleMs: vad.maxIdleMs || 12000,
        startedAt,
      })
    : null

  const cleanup = () => {
    if (maxTimer) {
      clearTimeout(maxTimer)
      maxTimer = null
    }
    try { processor.onaudioprocess = null } catch {}
    try { processor.disconnect() } catch {}
    try { source.disconnect() } catch {}
    try { silentGain.disconnect() } catch {}
    try {
      for (const tr of stream.getTracks()) tr.stop()
    } catch {}
    try {
      if (audioCtx && audioCtx.state !== 'closed') void audioCtx.close()
    } catch {}
  }

  processor.onaudioprocess = (ev) => {
    if (stopped) return
    const input = ev && ev.inputBuffer ? ev.inputBuffer.getChannelData(0) : null
    if (!input || !input.length) return
    const copy = new Float32Array(input.length)
    copy.set(input)
    chunks.push(copy)
    totalSamples += copy.length
    const peakNow = voiceRecPeakOf(copy)
    const now = Date.now()
    if (typeof onLevel === 'function') {
      onLevel(peakNow, now - startedAt)
    }
    if (vadTracker) {
      const evVad = vadTracker.feed(peakNow, now)
      if (evVad.vadEvent === 'speech_start' && typeof vad.onSpeechStart === 'function') {
        vad.onSpeechStart()
      } else if (evVad.vadEvent === 'silence_end' && typeof vad.onAutoStop === 'function') {
        vad.onAutoStop('silence')
      } else if (evVad.vadEvent === 'idle_timeout' && typeof vad.onAutoStop === 'function') {
        vad.onAutoStop('idle-timeout')
      }
    }
  }

  source.connect(processor)
  processor.connect(silentGain)
  silentGain.connect(audioCtx.destination)

  if (maxDurationMs > 0) {
    maxTimer = setTimeout(() => {
      if (!stopped && typeof onMaxDuration === 'function') {
        onMaxDuration()
      }
    }, maxDurationMs)
  }

  return {
    stop() {
      if (stopped) return null
      stopped = true
      const elapsedMs = Math.max(1, Date.now() - startedAt)
      const inRate = Number(audioCtx && audioCtx.sampleRate) || TARGET_SAMPLE_RATE
      cleanup()
      const merged = new Float32Array(totalSamples)
      let offset = 0
      for (const c of chunks) {
        merged.set(c, offset)
        offset += c.length
      }
      const resampled = downsampleFloat32(merged, inRate, TARGET_SAMPLE_RATE)
      const normalized = voiceRecRemoveDcAndNormalize(resampled, { targetPeak: 0.72, maxGain: 4.0, minRmsForBoost: 0.004 })
      const peak = voiceRecPeakOf(normalized)
      const pcm16 = voiceRecFloatToPcm16(normalized)
      const wavBytes = voiceRecEncodeWave(pcm16, TARGET_SAMPLE_RATE)
      return {
        wavBytes,
        audioBase64: voiceRecUint8ToBase64(wavBytes),
        mimeType: 'audio/wav',
        sampleRate: TARGET_SAMPLE_RATE,
        durationMs: elapsedMs,
        peak,
      }
    },
    cancel() {
      if (stopped) return
      stopped = true
      cleanup()
    },
  }
}

export async function startContinuousWakeMonitor({
  onSegment = null,
  onSpeechStart = null,
  onLevel = null,
  preRollMs = 600,
  silenceMs = 550,
  minSpeechMs = 180,
  maxSpeechMs = 6500,
  minRmsThreshold = 0.008,
} = {}) {
  if (!voiceRecCanRecord()) {
    throw new Error('当前环境不支持麦克风录音权限（未检测到 MediaDevices / AudioContext）')
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })
  const stopWakeTracks = () => {
    try {
      for (const tr of stream.getTracks()) tr.stop()
    } catch {}
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  let audioCtx
  let source = null
  let processor = null
  let silentGain = null
  try {
    try {
      audioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE })
    } catch {
      audioCtx = new AudioCtx()
    }
    if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      try { await audioCtx.resume() } catch {}
    }
    source = audioCtx.createMediaStreamSource(stream)
    processor = audioCtx.createScriptProcessor(2048, 1, 1)
    silentGain = audioCtx.createGain()
    silentGain.gain.value = 0
  } catch (initErr) {
    try { if (processor) processor.disconnect() } catch {}
    try { if (source) source.disconnect() } catch {}
    try { if (silentGain) silentGain.disconnect() } catch {}
    stopWakeTracks()
    try {
      if (audioCtx && audioCtx.state !== 'closed') void audioCtx.close()
    } catch {}
    throw initErr
  }

  const segmenter = createAdaptiveWakeSegmenter({
    sampleRate: TARGET_SAMPLE_RATE,
    preRollMs,
    minRmsThreshold,
    silenceMs,
    minSpeechMs,
    maxSpeechMs,
  })
  let stopped = false
  let paused = false

  const cleanup = () => {
    try { processor.onaudioprocess = null } catch {}
    try { processor.disconnect() } catch {}
    try { source.disconnect() } catch {}
    try { silentGain.disconnect() } catch {}
    try {
      for (const tr of stream.getTracks()) tr.stop()
    } catch {}
    try {
      if (audioCtx && audioCtx.state !== 'closed') void audioCtx.close()
    } catch {}
    segmenter.reset()
  }

  processor.onaudioprocess = (ev) => {
    if (stopped || paused) return
    const input = ev && ev.inputBuffer ? ev.inputBuffer.getChannelData(0) : null
    if (!input || !input.length) return
    const inRate = Number(audioCtx && audioCtx.sampleRate) || TARGET_SAMPLE_RATE
    const copy = new Float32Array(input.length)
    copy.set(input)
    const frame16k = inRate === TARGET_SAMPLE_RATE ? copy : downsampleFloat32(copy, inRate, TARGET_SAMPLE_RATE)
    const res = segmenter.feed(frame16k, Date.now())
    if (typeof onLevel === 'function') {
      onLevel(res.rms || 0, res.noiseFloor || 0)
    }
    if (res.event === 'speech_start' && typeof onSpeechStart === 'function') {
      onSpeechStart(res)
    } else if (res.event === 'segment' && typeof onSegment === 'function') {
      const normalized = voiceRecRemoveDcAndNormalize(res.samples, { targetPeak: 0.72, maxGain: 6.0, minRmsForBoost: 0.004 })
      const peak = voiceRecPeakOf(normalized)
      const rms = voiceRecRmsOf(normalized)
      const pcm16 = voiceRecFloatToPcm16(normalized)
      const wavBytes = voiceRecEncodeWave(pcm16, TARGET_SAMPLE_RATE)
      onSegment({
        wavBytes,
        audioBase64: voiceRecUint8ToBase64(wavBytes),
        mimeType: 'audio/wav',
        sampleRate: TARGET_SAMPLE_RATE,
        durationMs: res.durationMs,
        peak,
        rms,
      })
    }
  }

  source.connect(processor)
  processor.connect(silentGain)
  silentGain.connect(audioCtx.destination)

  const stopAll = () => {
    if (stopped) return
    stopped = true
    cleanup()
  }

  return {
    pause() {
      paused = true
      segmenter.reset()
    },
    resume() {
      paused = false
    },
    stop: stopAll,
    cancel: stopAll,
  }
}

export function startBrowserSpeechDictation({
  lang = 'zh-CN',
  continuous = false,
  onInterim = null,
  onResult = null,
  onError = null,
  onEnd = null,
} = {}) {
  if (!voiceRecHasBrowserStt()) return null
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
  const rec = new Ctor()
  rec.lang = lang
  rec.interimResults = true
  rec.continuous = Boolean(continuous)
  let finalText = ''

  rec.onresult = (event) => {
    let interim = ''
    let deltaFinal = ''
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i]
      const t = res && res[0] ? String(res[0].transcript || '') : ''
      if (res.isFinal) {
        finalText += t
        deltaFinal += t
      } else {
        interim += t
      }
    }
    if (interim && typeof onInterim === 'function') onInterim(interim)
    const outText = continuous ? deltaFinal.trim() : finalText.trim()
    if (outText && typeof onResult === 'function') onResult(outText)
  }
  rec.onerror = (ev) => {
    if (typeof onError === 'function') onError(String((ev && ev.error) || 'speech-error'))
  }
  rec.onend = () => {
    if (typeof onEnd === 'function') onEnd(finalText.trim())
  }
  rec.start()
  return {
    stop() { try { rec.stop() } catch {} },
    abort() { try { rec.abort() } catch {} },
  }
}

export async function transcribeRecordedWaveApi({
  audioBase64 = '',
  mimeType = 'audio/wav',
  mode = 'dictation',
  durationMs = 0,
  prefer = 'auto',
  saveToInbox = true,
} = {}) {
  return call('chief/fact', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      session: store.sessionId || '',
      op: 'tts.transcribe',
      audioBase64,
      mimeType,
      mode,
      durationMs,
      prefer,
      saveToInbox: saveToInbox !== false,
    }),
  })
}

const WAKE_PREFIX_RE = /^(?:(?:嗨|嘿|喂|喂喂|哎|哎呀|诶|欸|那个|嗯|额|呃|你好|您好|哈喽|早安|晚安|麻烦|请问|请|叫一下|喊一下|叫|喊|hey|hi|hello)[\s,，。!！、~～]*)+/i
const WAKE_GREETING_ONLY_RE = /^(?:在吗|在不在|在不在啊|在吗啊|你在吗|你好|您好|你好呀|哈喽|醒醒|出来|听得到吗|听得见吗|听见了吗|能听到吗|帮我个忙|聊聊|聊聊天|啊|呀|呐|呢|吧|哈|欸|诶|哦|喔|hello|hi|hey|there)?[\s,，。!！?？~～]*$/i
const WAKE_PARTICLE_TAIL = '(?:[啊呀呐呢吧哈哦喔欸诶]+)?'
const WAKE_HOMOPHONE_GROUPS = [
  ['鲸宝', '金宝', '京宝', '晶宝', '精宝', '经宝', '静宝', '景宝', '惊宝', '竞宝', '劲宝', '进宝', '惊爆', '紧抱', '金包', '鲸豹', '鲸鱼宝', '京报', '精报', '金报'],
  ['杰米尼', '结米尼', '节米尼', '接米尼', '杰迷尼', '洁米尼', '杰米妮', '吉米尼', 'gemini'],
  ['哈基米', '哈吉米', '哈机米', '哈鸡米', '哈积米', '哈吉咪', '哈基咪', '阿基米', '哈极米', '哈奇米'],
  ['参谋长', '参谋', '餐谋长', '餐谋', '三谋长', '参谋掌', '参谋涨', '参谋张', '参谋章', '小参谋'],
  ['小助手', '助手', '小助首', '小住手', '晓助手', '肖助手', '小主手', '小朱手', '笑助手'],
  ['小克', '小可', '晓克', 'claude', '克劳德'],
  ['鲸鱼娘', '小鲸鱼', '经语娘', '金鱼娘', '京语娘', '金语娘', 'deepseek'],
]

const WAKE_HOMOPHONE_CLUSTERS = [
  '鲸金京晶精经静景惊竞劲进紧',
  '宝保抱包报爆豹饱',
  '哈阿啊',
  '基吉机鸡积极奇季',
  '米咪迷密秘',
  '参餐三山',
  '谋某毛',
  '长张章掌涨',
  '小晓肖笑',
  '克可科客',
  '鱼语雨羽玉',
  '娘凉良',
  '星兴新心欣',
  '猫毛帽',
  '橘桔菊局',
  '团圆',
  '白百柏',
  '糖唐堂',
  '豆斗逗',
]

const WAKE_CHAR_TO_CLUSTER = new Map()
WAKE_HOMOPHONE_CLUSTERS.forEach((grp, idx) => {
  for (const ch of grp) WAKE_CHAR_TO_CLUSTER.set(ch, idx)
})

const WAKE_LEAD_CHAR_PINYIN = new Map([
  ...['鲸', '金', '京', '晶', '精', '经', '静', '景', '惊'].map(c => [c, ['jing', 'jin', 'j']]),
  ...['参', '餐', '三'].map(c => [c, ['can', 'chan', 'san', 'c']]),
  ['哈', ['ha', 'h']],
  ...['小', '晓'].map(c => [c, ['xiao', 'x']]),
  ...['星', '新', '心'].map(c => [c, ['xing', 'xin', 'x']]),
  ['杰', ['jie', 'j']],
])

function voiceRecCharsMatchAcoustic(a, b) {
  if (a === b) return true
  const ca = WAKE_CHAR_TO_CLUSTER.get(a)
  const cb = WAKE_CHAR_TO_CLUSTER.get(b)
  if (ca !== undefined && ca === cb) return true
  return vpAcousticCharScore(a, b) >= 2
}

function voiceRecNormalizeCjkPunct(text) {
  return String(text || '')
    .replace(/([\u4e00-\u9fff])[\s,，、·.]+(?=[\u4e00-\u9fff])/g, '$1')
    .trim()
}

function voiceRecStripBpePinyinNoise(text) {
  return voiceRecNormalizeCjkPunct(text)
    .replace(
      /(?<=[\u4e00-\u9fff])(?:iang|iong|uang|ing|ang|eng|ong|ian|uan|iao|uai|ai|ei|ao|ou|an|en|in|un|er|ng)(?=[\u4e00-\u9fff]|[\s,，。!！?？:：~～、]|$)/gi,
      '',
    )
    .trim()
}

function voiceRecIsUnsafeBefore(prefixText) {
  return /(?:[的了着过在是从把被对给]|改一下|修改|关于|查看)\s*$/.test(prefixText || '')
}

function voiceRecExtractWakeTail(tailRaw) {
  let rem = String(tailRaw || '').trim()
  rem = rem.replace(/^[啊呀呐呢吧哈哦喔欸诶]+(?=[\s,，。!！?？:：~～、]|$)/, '').trim()
  rem = rem.replace(/^[\s,，。!！?？:：~～、]+/, '').trim()
  if (/^[啊呀呐呢吧哈哦喔欸诶]+[\s,，。!！?？:：~～、]+/.test(rem)) {
    rem = rem.replace(/^[啊呀呐呢吧哈哦喔欸诶]+[\s,，。!！?？:：~～、]+/, '').trim()
  }
  const isGreetingOnly = !rem || WAKE_GREETING_ONLY_RE.test(rem)
  return { remainder: rem, isGreetingOnly }
}

export function matchChiefWakeCall(rawText, chiefNames = [], opts = {}) {
  const raw = String(rawText || '').trim()
  if (!raw) return { matched: false, matchedName: '', remainder: '', isGreetingOnly: false }
  const seedNames = (Array.isArray(chiefNames) ? chiefNames : [chiefNames])
    .map(x => String(x || '').trim())
    .filter(x => x.length >= 2)
  const expanded = new Set([...seedNames, '助手', '小助手', '参谋长', '小参谋'])
  for (const name of [...expanded]) {
    const low = name.toLowerCase()
    for (const grp of WAKE_HOMOPHONE_GROUPS) {
      if (grp.some(g => g.toLowerCase() === low)) {
        for (const alias of grp) expanded.add(alias)
      }
    }
  }
  const candidates = Array.from(expanded).sort((a, b) => b.length - a.length)

  const variants = [raw.replace(WAKE_PREFIX_RE, '').trim()]
  const dePunctRaw = voiceRecNormalizeCjkPunct(raw)
  const dePunctStripped = dePunctRaw.replace(WAKE_PREFIX_RE, '').trim()
  if (dePunctStripped && !variants.includes(dePunctStripped)) variants.push(dePunctStripped)
  const deBpeRaw = voiceRecStripBpePinyinNoise(raw)
  const deBpeStripped = deBpeRaw.replace(WAKE_PREFIX_RE, '').trim()
  if (deBpeStripped && !variants.includes(deBpeStripped)) variants.push(deBpeStripped)

  // Tier 1: Start-of-utterance match (exact + explicit homophone groups, allows particles & direct commands)
  for (const textVar of variants) {
    for (const candidate of candidates) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const isAscii = /[a-z0-9]$/i.test(candidate)
      const re = isAscii
        ? new RegExp(`^${escaped}(?:$|[\\s,，。!！?？:：~～、\\u4e00-\\u9fff]([\\s\\S]*))$`, 'i')
        : new RegExp(`^${escaped}(?!的)(?:$|${WAKE_PARTICLE_TAIL}[\\s,，。!！?？:：~～、]*([\\s\\S]*))$`, 'i')
      const m = textVar.match(re)
      if (m) {
        const tail = voiceRecExtractWakeTail(m[1] || '')
        return { matched: true, matchedName: candidate, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
      }
    }
  }

  // Tier 2: Anywhere-in-utterance match with strict possessive/verb-object guards
  if (opts && opts.allowAnywhere) {
    const rawVariants = [raw]
    if (dePunctRaw && !rawVariants.includes(dePunctRaw)) rawVariants.push(dePunctRaw)
    if (deBpeRaw && !rawVariants.includes(deBpeRaw)) rawVariants.push(deBpeRaw)
    for (const textVar of rawVariants) {
      for (const candidate of candidates) {
        const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const isAscii = /^[a-z0-9]/i.test(candidate)
        const reAny = isAscii
          ? new RegExp(`(?<![a-z0-9])${escaped}(?:$|[\\s,，。!！?？:：~～、\\u4e00-\\u9fff]([\\s\\S]*))`, 'i')
          : new RegExp(`${escaped}(?!的)(?:$|${WAKE_PARTICLE_TAIL}[\\s,，。!！?？:：~～、]*([\\s\\S]*))`, 'i')
        const m = textVar.match(reAny)
        if (m) {
          const before = textVar.slice(0, m.index || 0)
          if (!isAscii && voiceRecIsUnsafeBefore(before)) continue
          const tail = voiceRecExtractWakeTail(m[1] || '')
          return { matched: true, matchedName: candidate, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
        }
      }
    }
  }

  // Tier 3: Generic full-Unicode CJK pinyin + 模糊音 fallback for custom 2-6 char names (e.g. 极其猫 -> 即其猫 / 机器猫 / 机械猫)
  const cjkSeeds = candidates.filter(c => /^[\u4e00-\u9fff]{2,6}$/.test(c))
  for (const cand of cjkSeeds) {
    const len = cand.length
    for (const textVar of variants) {
      if (textVar.length < len) continue
      const slice = textVar.slice(0, len)
      if (!/^[\u4e00-\u9fff]+$/.test(slice)) continue
      if (textVar[len] === '的') continue
      if (vpMatchCjkSliceFuzzy(cand, slice, voiceRecCharsMatchAcoustic)) {
        const tail = voiceRecExtractWakeTail(textVar.slice(len))
        return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
      }
    }
    if (opts && opts.allowAnywhere) {
      const textVar = deBpeRaw || dePunctRaw || raw
      for (let pos = 0; pos <= textVar.length - len; pos += 1) {
        if (pos > 0 && /[\u4e00-\u9fff]/.test(textVar[pos - 1]) && voiceRecIsUnsafeBefore(textVar.slice(0, pos))) {
          continue
        }
        const slice = textVar.slice(pos, pos + len)
        if (!/^[\u4e00-\u9fff]+$/.test(slice)) continue
        if (textVar[pos + len] === '的') continue
        if (vpMatchCjkSliceFuzzy(cand, slice, voiceRecCharsMatchAcoustic)) {
          const tail = voiceRecExtractWakeTail(textVar.slice(pos + len))
          return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
        }
      }
    }
  }

  // Tier 4: Generalized SenseVoice short-audio BPE pinyin-initial/syllable lead + fuzzy CJK tail (e.g. "j其猫。" / "ji奇毛..." -> "极其猫")
  for (const cand of cjkSeeds) {
    const mergedPrefixes = Array.from(new Set([
      ...(WAKE_LEAD_CHAR_PINYIN.get(cand[0]) || []),
      ...vpBuildLeadPinyinPrefixes(cand[0]),
    ])).sort((a, b) => b.length - a.length)
    if (!mergedPrefixes.length) continue
    const alt = mergedPrefixes.join('|')
    const tailLen = cand.length - 1
    const candTail = cand.slice(1)
    const matchTailFuzzy = (cjkTail) => {
      if (tailLen >= 2) return vpMatchCjkSliceFuzzy(candTail, cjkTail, voiceRecCharsMatchAcoustic)
      return voiceRecCharsMatchAcoustic(candTail[0], cjkTail[0])
    }
    const reStartPy = new RegExp(
      `^(?:${alt})[\\s,，、·.]*([\\u4e00-\\u9fff]{${tailLen}})(?!的)(?:$|${WAKE_PARTICLE_TAIL}[\\s,，。!！?？:：~～、]*([\\s\\S]*))$`,
      'i',
    )
    for (const textVar of variants) {
      const m = textVar.match(reStartPy)
      if (!m) continue
      if (matchTailFuzzy(m[1])) {
        const tail = voiceRecExtractWakeTail(m[2] || '')
        return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
      }
    }
    if (opts && opts.allowAnywhere) {
      const textVar = deBpeRaw || dePunctRaw || raw
      const reAnyPy = new RegExp(
        `(?<![a-z0-9])(?:${alt})[\\s,，、·.]*([\\u4e00-\\u9fff]{${tailLen}})(?!的)(?:$|${WAKE_PARTICLE_TAIL}[\\s,，。!！?？:：~～、]*([\\s\\S]*))`,
        'ig',
      )
      for (const m of textVar.matchAll(reAnyPy)) {
        const before = textVar.slice(0, m.index || 0)
        if (voiceRecIsUnsafeBefore(before)) continue
        if (matchTailFuzzy(m[1])) {
          const tail = voiceRecExtractWakeTail(m[2] || '')
          return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
        }
      }
    }
  }

  // Tier 5: ASCII / English fuzzy wake fallback (e.g. "Chiff, check status" -> "Chief", "Jervis" -> "Jarvis")
  const asciiSeeds = candidates.filter(c => /^[a-z]{4,16}$/i.test(c))
  if (asciiSeeds.length) {
    const tokenRe = /(?<![a-z0-9])([a-z]{3,16})(?![a-z0-9])(?:$|[\s,，。!！?？:：~～、\u4e00-\u9fff]([\s\S]*))/ig
    for (const cand of asciiSeeds) {
      for (const textVar of variants) {
        const mStart = textVar.match(/^\s*([a-z]{3,16})(?![a-z0-9])(?:$|[\s,，。!！?？:：~～、\u4e00-\u9fff]([\s\S]*))/i)
        if (mStart && vpFuzzyAsciiMatch(cand, mStart[1])) {
          const tail = voiceRecExtractWakeTail(mStart[2] || '')
          return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
        }
      }
      if (opts && opts.allowAnywhere) {
        for (const m of raw.matchAll(tokenRe)) {
          const before = raw.slice(0, m.index || 0)
          if (voiceRecIsUnsafeBefore(before)) continue
          if (vpFuzzyAsciiMatch(cand, m[1])) {
            const tail = voiceRecExtractWakeTail(m[2] || '')
            return { matched: true, matchedName: cand, remainder: tail.remainder, isGreetingOnly: tail.isGreetingOnly }
          }
        }
      }
    }
  }

  return { matched: false, matchedName: '', remainder: '', isGreetingOnly: false }
}

/**
 * Pure wake-standby state gate: determines whether the background wake-word
 * listener should actively listen based on current store state.
 */
export function shouldRunWakeStandby(state) {
  if (!state || typeof state !== 'object') return false
  if (state.secBusy) return false
  if (state.voiceRecState && state.voiceRecState !== 'idle') return false
  const ttsStatus = state.ttsPlayer && state.ttsPlayer.status
  if (ttsStatus === 'playing' || ttsStatus === 'loading') return false
  if (state.voiceModeActive) {
    if (state.voiceHandsFreeStandby) return true
    if (state.voiceHandsFree) return false // Active hands-free loop resumes capture after TTS without racing
    return Boolean(state.voiceWakeEnabled)
  }
  return Boolean(state.voiceWakeEnabled)
}
