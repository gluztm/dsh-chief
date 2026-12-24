/**
 * src/client/v3/voice-stage.js — Classic iOS-style frosted glass + flowing layered sound-wave overlay
 *
 * Replaces the legacy enclosed "small room" voice orb stage and built-in inbox drawer.
 * Renders directly over the blurred active workspace in both Simple and Expert modes.
 */

import { React, h } from '../react-runtime.js'
import { bi, chiefDisplayName, chiefShortName } from '../i18n.js'
import { patch, store, runtimeRefs } from '../store.js'
import { submitChiefBar } from '../api.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import { Icon } from '../components/common.js'
import { CuiVoiceQuickSettings } from './voice-quick-settings.js'
import { CUI_DEFAULT_THEME, cuiNormalizeThemeId } from './themes.js'

export function formatVoiceCaption(raw, maxLen = 220) {
  let s = String(raw || '')
  if (!s.trim()) return ''
  s = s.replace(/```[\s\S]*?```/g, ' ')
  s = s.replace(/^\s*[-•*]\s*【[^】]+】\s*/gm, '')
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '')
  s = s.replace(/^\s*>\s?/gm, '')
  s = s.replace(/\[([^\]]+)\]\((?:<[^>]+>|[^)]+)\)/g, '$1')
  s = s.replace(/(\*\*|__|~~|`)(.*?)\1/g, '$2')
  s = s.replace(/[`*_~]/g, '')
  s = s.replace(/\r?\n{2,}/g, '\n').replace(/[ \t]{2,}/g, ' ').trim()
  if (s.length > maxLen) return s.slice(0, maxLen).trimEnd() + '…'
  return s
}

const IOS_WAVE_PALETTES = {
  prism: {
    dark: [
      { color: '66, 133, 244', alpha: 0.56, freq: 1.85, speed: 1.25, phase: 0.0, scale: 1.00 },
      { color: '234, 67, 53',  alpha: 0.44, freq: 2.35, speed: 1.55, phase: 1.3, scale: 0.86 },
      { color: '251, 188, 5',  alpha: 0.40, freq: 2.10, speed: 1.10, phase: 2.5, scale: 0.78 },
      { color: '52, 168, 83',  alpha: 0.48, freq: 2.65, speed: 1.72, phase: 3.7, scale: 0.72 },
      { color: '147, 197, 253', alpha: 0.52, freq: 3.10, speed: 2.05, phase: 4.9, scale: 0.58 },
    ],
    light: [
      { color: '37, 99, 235',  alpha: 0.52, freq: 1.85, speed: 1.25, phase: 0.0, scale: 1.00 },
      { color: '220, 38, 38',  alpha: 0.36, freq: 2.35, speed: 1.55, phase: 1.3, scale: 0.86 },
      { color: '217, 119, 6',  alpha: 0.34, freq: 2.10, speed: 1.10, phase: 2.5, scale: 0.78 },
      { color: '22, 163, 74',  alpha: 0.40, freq: 2.65, speed: 1.72, phase: 3.7, scale: 0.72 },
      { color: '59, 130, 246', alpha: 0.44, freq: 3.10, speed: 2.05, phase: 4.9, scale: 0.58 },
    ],
  },
  slate: {
    dark: [
      { color: '47, 124, 246',  alpha: 0.56, freq: 1.80, speed: 1.20, phase: 0.0, scale: 1.00 },
      { color: '75, 184, 240',  alpha: 0.50, freq: 2.40, speed: 1.50, phase: 1.4, scale: 0.86 },
      { color: '56, 189, 248',  alpha: 0.44, freq: 2.95, speed: 1.85, phase: 2.8, scale: 0.74 },
      { color: '147, 197, 253', alpha: 0.38, freq: 2.15, speed: 1.08, phase: 4.0, scale: 0.68 },
      { color: '224, 242, 254', alpha: 0.48, freq: 3.30, speed: 2.10, phase: 5.1, scale: 0.54 },
    ],
    light: [
      { color: '30, 99, 230',  alpha: 0.52, freq: 1.80, speed: 1.20, phase: 0.0, scale: 1.00 },
      { color: '2, 132, 199',  alpha: 0.44, freq: 2.40, speed: 1.50, phase: 1.4, scale: 0.86 },
      { color: '14, 165, 233', alpha: 0.38, freq: 2.95, speed: 1.85, phase: 2.8, scale: 0.74 },
      { color: '59, 130, 246', alpha: 0.36, freq: 2.15, speed: 1.08, phase: 4.0, scale: 0.68 },
      { color: '37, 99, 235',  alpha: 0.42, freq: 3.30, speed: 2.10, phase: 5.1, scale: 0.54 },
    ],
  },
  linen: {
    dark: [
      { color: '217, 119, 87',  alpha: 0.58, freq: 1.75, speed: 1.15, phase: 0.0, scale: 1.00 },
      { color: '212, 176, 109', alpha: 0.48, freq: 2.25, speed: 1.42, phase: 1.3, scale: 0.88 },
      { color: '245, 158, 11',  alpha: 0.38, freq: 2.75, speed: 1.70, phase: 2.7, scale: 0.74 },
      { color: '253, 230, 138', alpha: 0.34, freq: 2.05, speed: 1.02, phase: 3.9, scale: 0.68 },
      { color: '227, 141, 112', alpha: 0.50, freq: 3.15, speed: 1.95, phase: 5.0, scale: 0.56 },
    ],
    light: [
      { color: '201, 100, 66',  alpha: 0.52, freq: 1.75, speed: 1.15, phase: 0.0, scale: 1.00 },
      { color: '184, 134, 53',  alpha: 0.42, freq: 2.25, speed: 1.42, phase: 1.3, scale: 0.88 },
      { color: '217, 119, 6',   alpha: 0.34, freq: 2.75, speed: 1.70, phase: 2.7, scale: 0.74 },
      { color: '180, 83, 9',    alpha: 0.32, freq: 2.05, speed: 1.02, phase: 3.9, scale: 0.68 },
      { color: '217, 119, 87',  alpha: 0.44, freq: 3.15, speed: 1.95, phase: 5.0, scale: 0.56 },
    ],
  },
  glass: {
    dark: [
      { color: '56, 189, 248',  alpha: 0.56, freq: 1.85, speed: 1.24, phase: 0.0, scale: 1.00 },
      { color: '86, 180, 211',  alpha: 0.48, freq: 2.38, speed: 1.54, phase: 1.4, scale: 0.86 },
      { color: '52, 211, 153',  alpha: 0.46, freq: 2.85, speed: 1.82, phase: 2.6, scale: 0.76 },
      { color: '167, 243, 208', alpha: 0.38, freq: 2.15, speed: 1.06, phase: 3.9, scale: 0.68 },
      { color: '224, 242, 254', alpha: 0.52, freq: 3.25, speed: 2.10, phase: 5.2, scale: 0.54 },
    ],
    light: [
      { color: '46, 111, 142',  alpha: 0.48, freq: 1.85, speed: 1.24, phase: 0.0, scale: 1.00 },
      { color: '14, 165, 233',  alpha: 0.42, freq: 2.38, speed: 1.54, phase: 1.4, scale: 0.86 },
      { color: '22, 163, 74',   alpha: 0.38, freq: 2.85, speed: 1.82, phase: 2.6, scale: 0.76 },
      { color: '86, 180, 211',  alpha: 0.36, freq: 2.15, speed: 1.06, phase: 3.9, scale: 0.68 },
      { color: '2, 132, 199',   alpha: 0.44, freq: 3.25, speed: 2.10, phase: 5.2, scale: 0.54 },
    ],
  },
  class: {
    dark: [
      { color: '59, 130, 246',  alpha: 0.56, freq: 1.85, speed: 1.22, phase: 0.0, scale: 1.00 },
      { color: '96, 165, 250',  alpha: 0.48, freq: 2.35, speed: 1.52, phase: 1.3, scale: 0.86 },
      { color: '56, 189, 248',  alpha: 0.44, freq: 2.90, speed: 1.80, phase: 2.7, scale: 0.74 },
      { color: '129, 140, 248', alpha: 0.40, freq: 2.15, speed: 1.12, phase: 3.9, scale: 0.68 },
      { color: '224, 242, 254', alpha: 0.50, freq: 3.25, speed: 2.08, phase: 5.1, scale: 0.54 },
    ],
    light: [
      { color: '37, 99, 235',   alpha: 0.50, freq: 1.85, speed: 1.22, phase: 0.0, scale: 1.00 },
      { color: '59, 130, 246',  alpha: 0.42, freq: 2.35, speed: 1.52, phase: 1.3, scale: 0.86 },
      { color: '14, 165, 233',  alpha: 0.36, freq: 2.90, speed: 1.80, phase: 2.7, scale: 0.74 },
      { color: '79, 70, 229',   alpha: 0.34, freq: 2.15, speed: 1.12, phase: 3.9, scale: 0.68 },
      { color: '37, 99, 235',   alpha: 0.40, freq: 3.25, speed: 2.08, phase: 5.1, scale: 0.54 },
    ],
  },
}

function isLightDocument() {
  if (typeof document === 'undefined' || !document.documentElement) return false
  const el = document.documentElement
  const src = el.getAttribute('data-ds-theme-source')
  const dt = el.getAttribute('data-ds-theme')
  const dnb = el.getAttribute('data-dnb-theme')
  return src === 'light' || dt === 'light' || dnb === 'light'
}

export function ChiefVoiceModeStage({ view, themeId = CUI_DEFAULT_THEME }) {
  const activeTheme = cuiNormalizeThemeId(themeId)
  const isOpen = Boolean(view && view.voiceModeActive)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const settingsOpenRef = React.useRef(false)
  settingsOpenRef.current = settingsOpen
  const canvasRef = React.useRef(null)
  const stateRef = React.useRef({ stageState: 'idle', lv: 0, theme: activeTheme, isStandby: false })

  const isRecording = Boolean(view && view.voiceRecState === 'recording')
  const isThinking = Boolean(view && (view.voiceRecState === 'transcribing' || view.secBusy))
  const ttsPlayer = (view && view.ttsPlayer) || {}
  const isSpeaking = ttsPlayer.status === 'playing' || ttsPlayer.status === 'loading'
  const stageState = isRecording
    ? 'recording'
    : (isThinking ? 'thinking' : (isSpeaking ? 'speaking' : 'idle'))
  const lv = isRecording ? Math.min(1, Math.max(0, Number(view && view.voiceRecLevel) || 0)) : 0
  const isHandsFree = Boolean(view && view.voiceHandsFree)
  const isStandby = stageState === 'idle' && Boolean(
    view && (view.voiceHandsFreeStandby || (view.voiceWakeEnabled && view.voiceWakeListening)),
  )

  stateRef.current = { stageState, lv, theme: activeTheme, isStandby }

  const exitVoice = () => {
    if (typeof runtimeRefs.exitVoiceMode === 'function') runtimeRefs.exitVoiceMode()
    else patch({ voiceModeActive: false, voiceStageMinimized: false, voiceHandsFree: false, voiceHandsFreeStandby: false, voiceHandoffDraft: '' })
  }

  React.useEffect(() => {
    if (!isOpen) setSettingsOpen(false)
  }, [isOpen])

  React.useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (settingsOpenRef.current) {
          setSettingsOpen(false)
          return
        }
        exitVoice()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen])

  React.useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined
    const canvas = canvasRef.current
    if (!canvas || typeof canvas.getContext !== 'function') return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let rafId = 0
    let disposed = false
    let w = 0
    let hPx = 0
    let dpr = 1
    let amp = 0.54
    let phaseTime = 1.6

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = Math.max(120, Math.round(rect.width || 640))
      hPx = Math.max(80, Math.round(rect.height || 180))
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(hPx * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
    if (ro) ro.observe(canvas)

    const prefersStill = () => {
      if (canvas.closest && canvas.closest('[data-motion="still"]')) return true
      return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    const drawFrame = (t) => {
      const st = stateRef.current
      const light = isLightDocument()
      const domTheme = canvas.closest && canvas.closest('[data-cui-theme]')
        ? canvas.closest('[data-cui-theme]').getAttribute('data-cui-theme')
        : ''
      const palSet = IOS_WAVE_PALETTES[cuiNormalizeThemeId(domTheme || st.theme)] || IOS_WAVE_PALETTES.glass
      const waves = light ? palSet.light : palSet.dark

      let targetAmp = 0.56
      let speedMul = 0.72
      if (st.stageState === 'recording') {
        targetAmp = 0.60 + st.lv * 0.42 + Math.sin(t * 5.2) * 0.07
        speedMul = 1.55 + st.lv * 0.9
      } else if (st.stageState === 'speaking') {
        targetAmp = 0.66 + Math.sin(t * 3.8) * 0.14 + Math.sin(t * 6.9) * 0.08
        speedMul = 1.35
      } else if (st.stageState === 'thinking') {
        targetAmp = 0.46 + Math.sin(t * 4.4) * 0.08
        speedMul = 2.0
      } else if (st.isStandby) {
        targetAmp = 0.34 + Math.sin(t * 1.4) * 0.05
        speedMul = 0.48
      } else {
        targetAmp = 0.56 + Math.sin(t * 1.8) * 0.08
        speedMul = 0.72
      }

      amp += (targetAmp - amp) * 0.14
      const midY = hPx * 0.52
      const maxRise = hPx * 0.46
      const steps = Math.max(72, Math.min(180, Math.round(w / 5)))

      ctx.clearRect(0, 0, w, hPx)
      ctx.save()
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'

      // Draw each translucent silk wave lobe (classic Siri sine-envelope interference)
      for (let i = 0; i < waves.length; i++) {
        const wv = waves[i]
        const waveAmp = maxRise * amp * wv.scale
        const ph = t * wv.speed * speedMul + wv.phase

        // Upper + lower symmetrical mirrored ribbon for classic iOS Siri softness
        ctx.beginPath()
        for (let s = 0; s <= steps; s++) {
          const u = s / steps
          const x = u * w
          const env = Math.pow(Math.sin(Math.PI * u), 1.85)
          const carrier = Math.sin(u * Math.PI * 2 * wv.freq - ph)
          const harmonic = 0.34 * Math.sin(u * Math.PI * 2 * (wv.freq * 1.65) + ph * 0.72)
          const y = midY - Math.abs(carrier + harmonic) * waveAmp * env * 0.88
          if (s === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        for (let s = steps; s >= 0; s--) {
          const u = s / steps
          const x = u * w
          const env = Math.pow(Math.sin(Math.PI * u), 1.85)
          const carrier = Math.sin(u * Math.PI * 2 * wv.freq - ph + 0.35)
          const harmonic = 0.28 * Math.sin(u * Math.PI * 2 * (wv.freq * 1.55) + ph * 0.65)
          const y = midY + Math.abs(carrier + harmonic) * waveAmp * env * 0.70
          ctx.lineTo(x, y)
        }
        ctx.closePath()
        const grad = ctx.createLinearGradient(0, midY - waveAmp, 0, midY + waveAmp * 0.85)
        grad.addColorStop(0, `rgba(${wv.color}, ${Math.min(1, wv.alpha * (light ? 0.76 : 0.96)).toFixed(3)})`)
        grad.addColorStop(0.5, `rgba(${wv.color}, ${Math.min(1, wv.alpha * (light ? 0.44 : 0.60)).toFixed(3)})`)
        grad.addColorStop(1, `rgba(${wv.color}, ${(wv.alpha * 0.14).toFixed(3)})`)
        ctx.fillStyle = grad
        ctx.fill()

        // Crisp luminous silk crest line with soft halo
        ctx.beginPath()
        for (let s = 0; s <= steps; s++) {
          const u = s / steps
          const x = u * w
          const env = Math.pow(Math.sin(Math.PI * u), 1.85)
          const carrier = Math.sin(u * Math.PI * 2 * wv.freq - ph)
          const harmonic = 0.34 * Math.sin(u * Math.PI * 2 * (wv.freq * 1.65) + ph * 0.72)
          const y = midY - (carrier + harmonic) * waveAmp * env * 0.72
          if (s === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.shadowColor = `rgba(${wv.color}, ${light ? 0.25 : 0.65})`
        ctx.shadowBlur = light ? 6 : 14
        ctx.strokeStyle = light
          ? `rgba(${wv.color}, ${Math.min(1, wv.alpha * 0.96).toFixed(3)})`
          : `rgba(255, 255, 255, ${Math.min(1, 0.28 + wv.alpha * 0.52).toFixed(3)})`
        ctx.lineWidth = i === waves.length - 1 ? 1.75 : 1.15
        ctx.stroke()
        ctx.shadowBlur = 0
      }

      // Soft central luminous baseline tapering gently toward both ends
      const baseGrad = ctx.createLinearGradient(0, 0, w, 0)
      baseGrad.addColorStop(0, 'rgba(255,255,255,0)')
      baseGrad.addColorStop(0.18, light ? 'rgba(30,41,59,0.08)' : 'rgba(255,255,255,0.14)')
      baseGrad.addColorStop(0.5, light ? 'rgba(30,41,59,0.28)' : 'rgba(255,255,255,0.58)')
      baseGrad.addColorStop(0.82, light ? 'rgba(30,41,59,0.08)' : 'rgba(255,255,255,0.14)')
      baseGrad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.beginPath()
      ctx.moveTo(w * 0.04, midY)
      ctx.lineTo(w * 0.96, midY)
      ctx.strokeStyle = baseGrad
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.restore()
    }

    if (prefersStill()) {
      drawFrame(phaseTime)
      return () => { if (ro) ro.disconnect() }
    }

    let lastTs = 0
    const tick = (ts) => {
      if (disposed) return
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000))
      lastTs = ts
      phaseTime += dt * 1.45
      drawFrame(phaseTime)
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      if (ro) ro.disconnect()
    }
  }, [isOpen])

  if (!isOpen) return null

  const secElapsed = Math.max(0, Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000))
  const rawCaption = view.voiceInterimText
    || (view.secLatestReply && view.secLatestReply.text ? view.secLatestReply.text : '')
  const captionText = formatVoiceCaption(rawCaption, 220)
  const vadHeard = Boolean(view.voiceVadHeardSpeech)
  const handoffDraft = typeof view.voiceHandoffDraft === 'string' ? view.voiceHandoffDraft.trim() : ''
  const wakeHint = (() => {
    const shortN = chiefShortName(view)
    return shortN && shortN !== '助手' ? `${shortN} / 助手` : '助手'
  })()

  const statusTitle = stageState === 'recording'
    ? bi(`正在聆听 · ${secElapsed}s`, `Listening · ${secElapsed}s`)
    : (stageState === 'thinking'
        ? (view.voiceRecState === 'transcribing'
            ? bi('正在转写语音…', 'Transcribing…')
            : bi(`${chiefDisplayName(view)} 正在思考…`, `${chiefDisplayName(view)} is thinking…`))
        : (stageState === 'speaking'
            ? bi(`${chiefDisplayName(view)} 正在说话…`, `${chiefDisplayName(view)} is speaking…`)
            : (isStandby
                ? bi('静默待命中 · 喊名字继续', 'Standby · Say Chief Name to Resume')
                : bi(`与 ${chiefDisplayName(view)} 语音聊天`, `Voice Chat · ${chiefDisplayName(view)}`))))

  const statusSub = stageState === 'recording'
    ? (isHandsFree
        ? (vadHeard
            ? bi('已听见声音 · 说完停顿自动发送', 'Speech detected · pauses auto-send')
            : bi('免提倾听中 · 直接开口说话', 'Hands-free listening · speak naturally'))
        : bi('轻点声波结束并发送', 'Tap the wave to send'))
    : (stageState === 'thinking'
        ? bi('完成后会自动开口回复', 'Auto-speaks reply when ready')
        : (stageState === 'speaking'
            ? bi('轻点声波随时打断', 'Tap the wave to interrupt')
            : (isStandby
                ? bi(`喊「${wakeHint}」继续，或轻点声波开口`, `Say "${wakeHint}" or tap the wave`)
                : bi('轻点声波开始说话 · 按 Esc 退出', 'Tap the wave to speak · Esc to exit'))))

  const onWaveClick = () => {
    if (stageState === 'thinking') return
    if (store.voiceHandsFreeStandby) patch({ voiceHandsFreeStandby: false })
    if (stageState === 'speaking') {
      stopChiefSpeech()
      if (isHandsFree && typeof runtimeRefs.triggerVoiceAction === 'function') {
        setTimeout(() => {
          if (store.voiceModeActive && store.voiceRecState === 'idle' && typeof runtimeRefs.triggerVoiceAction === 'function') {
            void runtimeRefs.triggerVoiceAction('voice_chat')
          }
        }, 120)
      }
      return
    }
    if (typeof runtimeRefs.triggerVoiceAction === 'function') {
      void runtimeRefs.triggerVoiceAction('voice_chat')
    }
  }

  const toggleHandsFree = () => {
    const next = !isHandsFree
    patch({ voiceHandsFree: next, voiceHandsFreeStandby: false })
    if (!next && stageState === 'recording' && typeof runtimeRefs.cancelVoiceCapture === 'function') {
      runtimeRefs.cancelVoiceCapture({ enterStandby: false })
      return
    }
    if (next && stageState === 'idle' && typeof runtimeRefs.triggerVoiceAction === 'function') {
      void runtimeRefs.triggerVoiceAction('voice_chat')
    }
  }

  return h(
    'div',
    {
      className: 'dnb-voice-stage cui-voice-stage cui-ios-voice',
      'data-state': stageState,
      'data-standby': isStandby ? '1' : '0',
      'data-cui-theme': activeTheme,
      role: 'dialog',
      'aria-label': bi('语音聊天模式', 'Voice Chat Mode'),
    },
    h('div', { className: 'cui-ios-voice-aurora', 'aria-hidden': true }),
    h('button', {
      type: 'button',
      className: 'cui-ios-settings-btn',
      'data-cui-ios-voice-settings': '1',
      'data-active': settingsOpen ? '1' : '0',
      'aria-expanded': settingsOpen,
      'aria-label': bi('语音设置', 'Voice settings'),
      title: bi('切换发音与识别引擎', 'Switch TTS / STT engine'),
      onClick: () => setSettingsOpen(v => !v),
    },
      h(Icon, { name: 'sliders', size: 13 }),
      h('span', null, bi('语音设置', 'Voice'))),
    settingsOpen
      ? h('div', {
          className: 'cui-ios-settings-sheet',
          role: 'region',
          'aria-label': bi('语音设置', 'Voice settings'),
        },
          h('div', { className: 'cui-ios-settings-head' },
            h('span', { className: 'cui-ios-settings-title' },
              h(Icon, { name: 'sliders', size: 13 }),
              h('span', null, bi('语音引擎与唤醒', 'Voice Engine & Wake'))),
            h('button', {
              type: 'button',
              className: 'cui-ios-settings-close',
              'aria-label': bi('关闭语音设置', 'Close voice settings'),
              onClick: () => setSettingsOpen(false),
            }, h(Icon, { name: 'x', size: 14 }))),
          h(CuiVoiceQuickSettings, { view, surface: 'ios', onClose: () => setSettingsOpen(false) }))
      : null,
    h(
      'div',
      { className: 'cui-ios-voice-top' },
      h('div', { className: 'cui-ios-status-pill', 'data-state': stageState, 'data-standby': isStandby ? '1' : '0' },
        h('span', { className: 'cui-ios-status-dot', 'aria-hidden': true }),
        h('span', null, statusTitle)),
      h('div', { className: 'cui-ios-voice-sub' }, statusSub),
      isStandby && view.voiceWakeLastHeard
        ? h('div', { className: 'cui-ios-heard' },
            h(Icon, { name: 'mic', size: 11 }),
            h('span', null, bi(`刚听到「${view.voiceWakeLastHeard}」`, `Heard "${view.voiceWakeLastHeard}"`)))
        : null,
    ),
    h(
      'div',
      { className: 'cui-ios-voice-center' },
      captionText
        ? h('div', { className: 'cui-ios-caption dnb-voice-caption' }, captionText)
        : null,
      handoffDraft
        ? h(
            'div',
            { className: 'cui-ios-handoff dnb-voice-handoff-card' },
            h('div', { className: 'cui-ios-handoff-k' },
              h(Icon, { name: 'target', size: 12 }),
              bi('整理好的待办（确认后发给主对话）', 'Task draft for @lead')),
            h('div', { className: 'cui-ios-handoff-t' }, handoffDraft),
            h('div', { className: 'cui-ios-handoff-ops' },
              h('button', {
                type: 'button',
                className: 'cui-ios-mini-btn is-primary',
                disabled: Boolean(view.secBusy),
                onClick: () => {
                  const msg = handoffDraft
                  patch({ voiceHandoffDraft: '' })
                  void submitChiefBar(msg, '', { voiceChat: false })
                },
              }, bi('确认发送', 'Send')),
              h('button', {
                type: 'button',
                className: 'cui-ios-mini-btn',
                onClick: () => patch({ voiceHandoffDraft: '' }),
              }, bi('忽略', 'Dismiss'))),
          )
        : null,
    ),
    h(
      'div',
      { className: 'cui-ios-voice-bottom' },
      h(
        'button',
        {
          type: 'button',
          className: 'cui-ios-wave-trigger',
          disabled: stageState === 'thinking',
          'aria-label': statusSub,
          title: statusSub,
          onClick: onWaveClick,
        },
        h('canvas', { ref: canvasRef, className: 'cui-ios-wave-canvas', 'aria-hidden': true }),
      ),
      h(
        'div',
        { className: 'cui-ios-controls dnb-voice-stage-actions' },
        h('button', {
          type: 'button',
          className: 'cui-ios-circle-btn',
          'data-active': isHandsFree ? '1' : '0',
          title: isHandsFree
            ? (view.voiceHandsFreeStandby ? bi('免提连续：待命', 'Hands-Free: Standby') : bi('免提连续：开', 'Hands-Free: ON'))
            : bi('免提连续：关', 'Hands-Free: OFF'),
          'aria-label': isHandsFree
            ? (view.voiceHandsFreeStandby ? bi('免提连续：待命', 'Hands-Free: Standby') : bi('免提连续：开', 'Hands-Free: ON'))
            : bi('免提连续：关', 'Hands-Free: OFF'),
          onClick: toggleHandsFree,
        },
        h(Icon, { name: 'waves', size: 18 }),
        h('span', { className: 'cui-ios-btn-lbl' },
          isHandsFree
            ? (view.voiceHandsFreeStandby ? bi('免提连续：待命', 'Standby') : bi('免提中', 'Hands-Free'))
            : bi('免提连聊', 'Hands-Free'))),
        stageState === 'speaking'
          ? h('button', {
              type: 'button',
              className: 'cui-ios-circle-btn is-primary',
              title: bi('打断播报', 'Interrupt speech'),
              'aria-label': bi('打断播报', 'Interrupt speech'),
              onClick: () => stopChiefSpeech(),
            },
            h(Icon, { name: 'stop', size: 17 }),
            h('span', { className: 'cui-ios-btn-lbl' }, bi('打断', 'Stop')))
          : (stageState === 'recording'
              ? h('button', {
                  type: 'button',
                  className: 'cui-ios-circle-btn is-primary',
                  title: bi('结束并发送', 'Finish & send'),
                  'aria-label': bi('结束并发送', 'Finish & send'),
                  onClick: onWaveClick,
                },
                h(Icon, { name: 'arrowUp', size: 18 }),
                h('span', { className: 'cui-ios-btn-lbl' }, bi('发送', 'Send')))
              : (view.secLatestReply && view.secLatestReply.text
                  ? h('button', {
                      type: 'button',
                      className: 'cui-ios-circle-btn',
                      title: bi('重听上句回答', 'Replay last reply'),
                      'aria-label': bi('重听上句回答', 'Replay last reply'),
                      onClick: () => void speakChiefText(view.secLatestReply.text, {
                        itemId: `voice-replay:${view.secLatestReply.at || 1}`,
                        label: bi('重听回答', 'Replay'),
                        style: 'full',
                      }),
                    },
                    h(Icon, { name: 'volume', size: 18 }),
                    h('span', { className: 'cui-ios-btn-lbl' }, bi('重听', 'Replay')))
                  : h('button', {
                      type: 'button',
                      className: 'cui-ios-circle-btn is-primary',
                      disabled: stageState === 'thinking',
                      title: bi('开口说话', 'Speak'),
                      'aria-label': bi('开口说话', 'Speak'),
                      onClick: onWaveClick,
                    },
                    h(Icon, { name: 'mic', size: 18 }),
                    h('span', { className: 'cui-ios-btn-lbl' }, bi('说话', 'Speak'))))),
        h('button', {
          type: 'button',
          className: 'cui-ios-circle-btn is-hangup',
          title: bi('退出语音模式 (Esc)', 'Exit Voice Mode (Esc)'),
          'aria-label': bi('退出语音模式', 'Exit Voice Mode'),
          onClick: exitVoice,
        },
        h(Icon, { name: 'x', size: 19 }),
        h('span', { className: 'cui-ios-btn-lbl' }, bi('退出', 'Exit'))),
      ),
    ),
  )
}
