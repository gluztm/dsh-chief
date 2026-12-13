/**
 * ChiefVoiceController persistent headless voice component extracted from tabs/chief.js.
 */
import { React } from '../react-runtime.js'
import { bi, chiefDisplayName, chiefShortName } from '../i18n.js'
import { store, patch, runtimeRefs } from '../store.js'
import { submitChiefBar, recordBrowserVoiceTranscriptApi } from '../api.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import {
  voiceRecCanRecord,
  voiceRecHasBrowserStt,
  startChiefVoiceRecording,
  startContinuousWakeMonitor,
  startBrowserSpeechDictation,
  transcribeRecordedWaveApi,
  matchChiefWakeCall,
  shouldRunWakeStandby,
} from '../voice-recorder.js'

/**
 * Persistent headless voice capture & wake-standby controller mounted inside
 * PanelInner so switching tabs/themes or collapsing the composer never tears down
 * the microphone listener or runtimeRefs.
 */
export function ChiefVoiceController({ view }) {
  const ownerRef = React.useRef(Symbol('voice-ctrl'))
  const voiceRecCtrlRef = React.useRef(null)
  const browserRecCtrlRef = React.useRef(null)
  const wakeRecCtrlRef = React.useRef(null)
  const wakeLoopActiveRef = React.useRef(false)
  const wakeFailCountRef = React.useRef(0)
  const wakeCooldownRef = React.useRef(0)
  const wakeBusyRef = React.useRef(false)
  const wakeHeardTimerRef = React.useRef(null)
  const wakeStartSeqRef = React.useRef(0)
  const recStartSeqRef = React.useRef(0)
  const voiceLevelTickRef = React.useRef(0)
  const voiceUseBrowserSttRef = React.useRef(false)
  const voiceSttErrorStreakRef = React.useRef(0)
  const voiceToggleSeqRef = React.useRef(0)
  const sttRaw = (view && view.chiefMeta && view.chiefMeta.stt) || (store.chiefMeta && store.chiefMeta.stt) || null
  const sttSig = sttRaw && typeof sttRaw === 'object'
    ? [
        sttRaw.provider || '',
        sttRaw.baseUrl || '',
        sttRaw.model || '',
        sttRaw.extensionProviderId || '',
        sttRaw.wakeSeparateEngine ? '1' : '0',
        sttRaw.wakeProvider || '',
        sttRaw.wakeBaseUrl || '',
        sttRaw.wakeModel || '',
      ].join('|')
    : ''
  React.useEffect(() => {
    voiceUseBrowserSttRef.current = false
    voiceSttErrorStreakRef.current = 0
  }, [sttSig])
  const resolveBrowserSttPref = (forWake = false) => {
    const s = (store.chiefMeta && store.chiefMeta.stt) || sttRaw || {}
    if (forWake && s.wakeSeparateEngine) return s.wakeProvider === 'browser'
    return s.provider === 'browser'
  }
  const resolveSttLang = () => {
    const s = (store.chiefMeta && store.chiefMeta.stt) || sttRaw || {}
    return String(s.language || '').trim() || 'zh-CN'
  }

  const getWakeNames = () => {
    const meta = store.chiefMeta || {}
    const customView = String((view && view.chiefMeta && view.chiefMeta.chiefName) || '').trim()
    const customStore = String(meta.chiefName || '').trim()
    const shortN = chiefShortName(store || view)
    const dispN = chiefDisplayName(store || view)
    return Array.from(new Set([customView, customStore, shortN, dispN, '助手', '小助手', '参谋长', '小参谋'].filter(Boolean)))
  }

  const formatWakeCallHint = () => {
    const shortN = chiefShortName(store || view)
    return shortN && shortN !== '参谋长' ? `${shortN} / 助手` : '助手'
  }

  const checkMicUnavailable = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions && typeof navigator.permissions.query === 'function') {
        const st = await navigator.permissions.query({ name: 'microphone' })
        if (st && st.state === 'denied') return true
      }
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const devs = await navigator.mediaDevices.enumerateDevices()
        if (Array.isArray(devs) && devs.length > 0 && !devs.some(d => d && d.kind === 'audioinput')) {
          return true
        }
      }
    } catch {}
    return false
  }

  const stopActiveVoiceCapture = (cancelOnly = false) => {
    recStartSeqRef.current += 1
    if (browserRecCtrlRef.current) {
      const ctrl = browserRecCtrlRef.current
      browserRecCtrlRef.current = null
      try { if (cancelOnly) ctrl.abort(); else ctrl.stop() } catch {}
      return null
    }
    if (voiceRecCtrlRef.current) {
      const ctrl = voiceRecCtrlRef.current
      voiceRecCtrlRef.current = null
      if (cancelOnly) {
        try { ctrl.cancel() } catch {}
        return null
      }
      try { return ctrl.stop() } catch { return null }
    }
    return null
  }

  const stopWakeWordListener = (disableSetting = false) => {
    wakeStartSeqRef.current += 1
    wakeLoopActiveRef.current = false
    wakeBusyRef.current = false
    if (wakeHeardTimerRef.current) {
      clearTimeout(wakeHeardTimerRef.current)
      wakeHeardTimerRef.current = null
    }
    try {
      if (wakeRecCtrlRef.current) {
        if (typeof wakeRecCtrlRef.current.cancel === 'function') wakeRecCtrlRef.current.cancel()
        else if (typeof wakeRecCtrlRef.current.abort === 'function') wakeRecCtrlRef.current.abort()
      }
    } catch {}
    wakeRecCtrlRef.current = null
    patch({
      voiceWakeListening: false,
      voiceWakeLastHeard: '',
      voiceWakeError: '',
      ...(disableSetting ? { voiceWakeEnabled: false } : {}),
    })
  }

  const cancelVoiceCapture = ({ enterStandby = false } = {}) => {
    stopActiveVoiceCapture(true)
    const shouldStandby = Boolean(enterStandby && store.voiceModeActive && store.voiceHandsFree)
    patch({
      voiceRecState: 'idle',
      voiceRecPurpose: '',
      voiceRecLevel: 0,
      voiceRecElapsedMs: 0,
      voiceInterimText: '',
      voiceVadHeardSpeech: false,
      voiceHandsFreeStandby: shouldStandby,
    })
  }

  const handleVoiceCaptureFinish = async (captured, purpose) => {
    const canEnterStandby = () => purpose === 'voice_chat' && Boolean(store.voiceModeActive && store.voiceHandsFree)
    if (!captured || !captured.audioBase64 || captured.durationMs < 250 || captured.peak < 0.002) {
      patch({
        voiceRecState: 'idle',
        voiceRecPurpose: '',
        voiceRecLevel: 0,
        voiceRecElapsedMs: 0,
        voiceInterimText: '',
        voiceHandsFreeStandby: canEnterStandby(),
        notice: canEnterStandby()
          ? bi(
              `🎙️ 声音太轻，已转入静默待命；喊「${formatWakeCallHint()}」或轻触光球继续`,
              '🎙️ Too quiet; switched to wake standby — say Chief name or tap orb',
            )
          : bi('🎙️ 录音太短或声音太轻，请靠近麦克风再试一次', '🎙️ Recording too short or quiet, please try again'),
      })
      return
    }
    patch({
      voiceRecState: 'transcribing',
      voiceRecPurpose: purpose,
      voiceRecLevel: 0,
      voiceInterimText: '',
      voiceVadHeardSpeech: false,
      voiceHandsFreeStandby: false,
    })
    try {
      const res = await transcribeRecordedWaveApi({
        audioBase64: captured.audioBase64,
        mimeType: captured.mimeType || 'audio/wav',
        mode: purpose,
        durationMs: captured.durationMs || 0,
      })
      if (!res || !res.ok || !res.text) {
        const errCode = String((res && res.code) || '').trim()
        const isEmptyRes = Boolean(res && (res.empty || errCode === 'EMPTY_TRANSCRIPT' || errCode === 'EMPTY_AUDIO'))
        const isHardSttUnavailable = Boolean((res && res.useBrowser === true) || /^(?:BROWSER_STT_ONLY|STT_UNAVAILABLE|NO_API_KEY|UNAUTHORIZED|UNSUPPORTED|DISABLED)/i.test(errCode))
        if (!isEmptyRes) {
          voiceSttErrorStreakRef.current += 1
          if (voiceRecHasBrowserStt() && (isHardSttUnavailable || voiceSttErrorStreakRef.current >= 2)) {
            voiceUseBrowserSttRef.current = true
          }
        }
        patch({
          voiceRecState: 'idle',
          voiceRecPurpose: '',
          voiceRecLevel: 0,
          voiceRecElapsedMs: 0,
          voiceHandsFreeStandby: canEnterStandby(),
          notice: `⚠️ ${(res && res.error) || bi('语音转写失败', 'Transcription failed')}`,
        })
        return
      }
      voiceSttErrorStreakRef.current = 0
      if (purpose === 'voice_chat') {
        patch({ voiceRecState: 'idle', voiceRecPurpose: '', voiceRecLevel: 0, voiceRecElapsedMs: 0, voiceHandsFreeStandby: false })
        await submitChiefBar(res.text, '', {
          voiceChat: true,
          voiceTranscriptId: res.voiceTranscriptId || '',
        })
      } else {
        const prevText = String(store.secInput || '').trim()
        const nextText = prevText ? `${prevText} ${res.text}` : res.text
        patch({
          secInput: nextText,
          voiceRecState: 'idle',
          voiceRecPurpose: '',
          voiceRecLevel: 0,
          voiceRecElapsedMs: 0,
          notice: bi('🎤 已转文字放入许愿框（并同步存入语音手记）', '🎤 Inserted into composer & saved to Voice Inbox'),
        })
        if (runtimeRefs.secInputEl && typeof runtimeRefs.secInputEl.focus === 'function') {
          runtimeRefs.secInputEl.focus()
        }
      }
    } catch (err) {
      patch({
        voiceRecState: 'idle',
        voiceRecPurpose: '',
        voiceRecLevel: 0,
        voiceRecElapsedMs: 0,
        voiceHandsFreeStandby: canEnterStandby(),
        notice: `⚠️ ${String((err && err.message) || err || bi('语音识别异常', 'Voice error'))}`,
      })
    }
  }

  const handleVoiceAction = async (purpose = 'dictation') => {
    if (store.secBusy || store.voiceRecState === 'transcribing') return
    if (store.voiceRecState === 'recording') {
      const activePurpose = store.voiceRecPurpose || purpose
      const captured = stopActiveVoiceCapture(false)
      if (captured) {
        await handleVoiceCaptureFinish(captured, activePurpose)
      } else {
        patch({
          voiceRecState: 'idle',
          voiceRecPurpose: '',
          voiceRecLevel: 0,
          voiceRecElapsedMs: 0,
          voiceInterimText: '',
          voiceHandsFreeStandby: false,
        })
      }
      return
    }

    stopWakeWordListener(false)
    stopChiefSpeech()
    voiceLevelTickRef.current = 0
    const meta = store.chiefMeta || {}
    const vadActive = purpose === 'voice_chat' && Boolean(store.voiceHandsFree)
    const vadSilenceMs = Number(meta.tts && meta.tts.vadSilenceMs) || 1300
    const recSeq = ++recStartSeqRef.current

    if (voiceRecCanRecord() && !voiceUseBrowserSttRef.current && !resolveBrowserSttPref(false)) {
      try {
        patch({
          voiceRecState: 'recording',
          voiceRecPurpose: purpose,
          voiceRecLevel: 0,
          voiceRecElapsedMs: 0,
          voiceInterimText: '',
          voiceVadHeardSpeech: false,
          voiceHandsFreeStandby: false,
        })
        const ctrl = await startChiefVoiceRecording({
          onLevel: (lv, ms) => {
            const now = Date.now()
            if (now - voiceLevelTickRef.current >= 80) {
              voiceLevelTickRef.current = now
              patch({
                voiceRecElapsedMs: ms,
                voiceRecLevel: Math.min(1, Math.max(0, Number(lv) * 4.5)),
              })
            }
          },
          onMaxDuration: () => {
            const cap = stopActiveVoiceCapture(false)
            if (cap) void handleVoiceCaptureFinish(cap, purpose)
          },
          vad: vadActive
            ? {
                enabled: true,
                silenceMs: vadSilenceMs,
                onSpeechStart: () => patch({ voiceVadHeardSpeech: true }),
                onAutoStop: reason => {
                  if (reason === 'idle-timeout') {
                    stopActiveVoiceCapture(true)
                    wakeCooldownRef.current = 0
                    const wakeHint = formatWakeCallHint()
                    patch({
                      voiceRecState: 'idle',
                      voiceRecPurpose: '',
                      voiceRecLevel: 0,
                      voiceRecElapsedMs: 0,
                      voiceInterimText: '',
                      voiceVadHeardSpeech: false,
                      voiceHandsFreeStandby: true,
                      notice: bi(
                        `🎧 一段时间未听到声音，免提已进入静默待命；直接喊「${wakeHint}」或轻触光球随时继续`,
                        `🎧 Silence standby active; say "${wakeHint}" or tap the orb to resume`,
                      ),
                    })
                    return
                  }
                  const cap = stopActiveVoiceCapture(false)
                  if (cap) void handleVoiceCaptureFinish(cap, purpose)
                },
              }
            : null,
        })
        if (recSeq !== recStartSeqRef.current || store.voiceRecState !== 'recording') {
          try { if (ctrl && typeof ctrl.cancel === 'function') ctrl.cancel() } catch {}
          return
        }
        voiceRecCtrlRef.current = ctrl
        return
      } catch (err) {
        voiceRecCtrlRef.current = null
        if (!voiceRecHasBrowserStt()) {
          patch({
            voiceRecState: 'idle',
            voiceRecPurpose: '',
            voiceRecLevel: 0,
            voiceRecElapsedMs: 0,
            voiceHandsFreeStandby: false,
            notice: `⚠️ ${String((err && err.message) || err || bi('无法打开麦克风', 'Microphone unavailable'))}`,
          })
          return
        }
      }
    }

    if (voiceRecHasBrowserStt()) {
      patch({
        voiceRecState: 'recording',
        voiceRecPurpose: purpose,
        voiceRecLevel: 0.18,
        voiceRecElapsedMs: 0,
        voiceInterimText: '',
        voiceHandsFreeStandby: false,
      })
      browserRecCtrlRef.current = startBrowserSpeechDictation({
        lang: resolveSttLang(),
        onInterim: t => {
          patch({ voiceInterimText: t })
        },
        onResult: async finalTxt => {
          browserRecCtrlRef.current = null
          const isHfChat = purpose === 'voice_chat' && Boolean(store.voiceModeActive && store.voiceHandsFree)
          patch({
            voiceRecState: 'idle',
            voiceRecPurpose: '',
            voiceRecLevel: 0,
            voiceRecElapsedMs: 0,
            voiceInterimText: '',
            voiceHandsFreeStandby: !finalTxt && isHfChat,
          })
          if (!finalTxt) return
          const rec = await recordBrowserVoiceTranscriptApi({
            text: finalTxt,
            mode: purpose,
            provider: 'browser',
          })
          const vTid = (rec && rec.ok && rec.id) ? rec.id : ''
          if (purpose === 'voice_chat') {
            await submitChiefBar(finalTxt, '', { voiceChat: true, voiceTranscriptId: vTid })
          } else {
            const prevText = String(store.secInput || '').trim()
            patch({ secInput: prevText ? `${prevText} ${finalTxt}` : finalTxt })
          }
        },
        onError: errCode => {
          browserRecCtrlRef.current = null
          const code = String(errCode || '').toLowerCase()
          const isPermErr = code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture'
          const isHfChat = purpose === 'voice_chat' && Boolean(store.voiceModeActive && store.voiceHandsFree)
          const errMap = {
            'not-allowed': bi('未允许麦克风权限，请在浏览器地址栏允许后再试（或检查 DeepSeek 凭据走云端转写）', 'Microphone permission denied; allow access in browser settings'),
            'service-not-allowed': bi('当前浏览器限制了在线语音识别服务，请授予麦克风权限或改用文字输入', 'Speech recognition service disallowed'),
            'audio-capture': bi('未检测到可用的麦克风设备，请检查电脑录音输入设置', 'No working microphone device found'),
            'no-speech': bi('刚才没有听到说话声音，请靠近麦克风再试一次', 'No speech heard, please try again'),
            network: bi('浏览器语音识别连不上云端服务，建议改用文字或检查网络连接', 'Browser speech recognition network error'),
            aborted: bi('语音录制已取消', 'Voice input cancelled'),
          }
          const friendlyMsg = errMap[code] || `${bi('语音识别遇到问题：', 'Speech error: ')}${errCode}`
          patch({
            voiceRecState: 'idle',
            voiceRecPurpose: '',
            voiceRecLevel: 0,
            voiceRecElapsedMs: 0,
            voiceInterimText: '',
            voiceHandsFreeStandby: !isPermErr && isHfChat,
            notice: `⚠️ ${friendlyMsg}`,
          })
        },
        onEnd: () => {
          browserRecCtrlRef.current = null
          if (store.voiceRecState === 'recording') {
            const isHfChat = purpose === 'voice_chat' && Boolean(store.voiceModeActive && store.voiceHandsFree)
            patch({
              voiceRecState: 'idle',
              voiceRecPurpose: '',
              voiceRecLevel: 0,
              voiceRecElapsedMs: 0,
              voiceInterimText: '',
              voiceHandsFreeStandby: isHfChat,
            })
          }
        },
      })
      return
    }

    patch({
      voiceHandsFreeStandby: false,
      notice: bi('当前环境未检测到可用麦克风接口，请检查系统录音权限。', 'No microphone capture API detected in current environment.'),
    })
  }

  const activateVoiceByWakeCall = async (matchInfo, rawText, fromMic = false) => {
    stopWakeWordListener(false)
    const micUnavailable = await checkMicUnavailable()
    const handsFreeReady = fromMic && !micUnavailable
    patch({
      voiceModeActive: true,
      voiceStageMinimized: false,
      voiceHandsFree: handsFreeReady,
      voiceHandsFreeStandby: false,
      voiceVadHeardSpeech: false,
      voiceHandoffDraft: '',
      voiceInterimText: '',
      secInput: '',
    })
    if (matchInfo && matchInfo.isGreetingOnly) {
      const chiefTitle = chiefShortName(store)
      const replyText = bi(
        `我在呢！我是${chiefTitle}，直接说吧～`,
        `I'm here! This is ${chiefTitle}, go ahead.`,
      )
      patch({
        secLatestReply: {
          text: replyText,
          actions: ['🎙️ 叫名唤醒'],
          at: Date.now(),
        },
      })
      const speakRes = await speakChiefText(replyText, {
        itemId: `wake:${Date.now()}`,
        label: bi('叫名唤醒', 'Wake Reply'),
        style: 'full',
      })
      if (speakRes && speakRes.cancelled) {
        if (store.voiceModeActive && store.voiceHandsFree && !store.secBusy && store.voiceRecState === 'idle') {
          patch({ voiceHandsFreeStandby: true })
        }
        return
      }
      if (
        fromMic
        && !micUnavailable
        && store.voiceModeActive
        && !store.secBusy
        && store.voiceRecState === 'idle'
      ) {
        setTimeout(() => {
          if (store.voiceModeActive && !store.secBusy && store.voiceRecState === 'idle') {
            void handleVoiceAction('voice_chat')
          }
        }, 280)
      }
      return
    }
    const prompt = (matchInfo && matchInfo.remainder) ? matchInfo.remainder : rawText
    await submitChiefBar(prompt, '', { voiceChat: true })
  }

  const startBrowserWakeFallback = (standbyOnly = false) => {
    if (!voiceRecHasBrowserStt()) return false
    const handleWakeTranscript = (txt) => {
      const clean = String(txt || '').trim()
      if (!clean || !shouldRunWakeStandby(store)) return
      const now = Date.now()
      if (now - wakeCooldownRef.current < 2400) return
      const hit = matchChiefWakeCall(clean, getWakeNames(), { allowAnywhere: true })
      if (hit.matched) {
        wakeCooldownRef.current = now
        void activateVoiceByWakeCall(hit, clean, true)
      } else {
        patch({ voiceWakeLastHeard: clean.slice(0, 18), voiceWakeLastHeardAt: now })
      }
    }
    wakeRecCtrlRef.current = startBrowserSpeechDictation({
      lang: resolveSttLang(),
      continuous: true,
      onInterim: handleWakeTranscript,
      onResult: handleWakeTranscript,
      onError: () => {
        wakeRecCtrlRef.current = null
        stopWakeWordListener(false)
      },
      onEnd: () => {
        wakeRecCtrlRef.current = null
        if (wakeLoopActiveRef.current && shouldRunWakeStandby(store)) {
          const seqSnapshot = wakeStartSeqRef.current
          setTimeout(() => {
            if (wakeLoopActiveRef.current && seqSnapshot === wakeStartSeqRef.current && shouldRunWakeStandby(store) && !wakeRecCtrlRef.current) {
              startBrowserWakeFallback(standbyOnly)
            }
          }, 600)
        } else {
          patch({ voiceWakeListening: false })
        }
      },
    })
    return Boolean(wakeRecCtrlRef.current)
  }

  const startLocalContinuousWake = async (seq, standbyOnly = false) => {
    if (
      !wakeLoopActiveRef.current
      || seq !== wakeStartSeqRef.current
      || !shouldRunWakeStandby(store)
      || wakeRecCtrlRef.current
    ) {
      return
    }
    try {
      const ctrl = await startContinuousWakeMonitor({
        preRollMs: 600,
        silenceMs: 550,
        minSpeechMs: 180,
        maxSpeechMs: 6500,
        minRmsThreshold: 0.008,
        onSegment: async (cap) => {
          if (!wakeLoopActiveRef.current || !shouldRunWakeStandby(store)) return
          if (wakeBusyRef.current) return
          if (!cap || !cap.audioBase64 || cap.durationMs < 180 || cap.peak < 0.004) return
          wakeBusyRef.current = true
          try {
            const res = await transcribeRecordedWaveApi({
              audioBase64: cap.audioBase64,
              mimeType: cap.mimeType || 'audio/wav',
              mode: 'wake',
              durationMs: cap.durationMs || 0,
              prefer: 'auto',
              saveToInbox: false,
            })
            const isEmptyCode = res && (res.code === 'EMPTY_TRANSCRIPT' || res.code === 'EMPTY_AUDIO' || res.empty)
            if (res && (res.ok || isEmptyCode)) {
              wakeFailCountRef.current = 0
              const heardText = String(res.text || '').trim()
              if (heardText) {
                const now = Date.now()
                if (now - wakeCooldownRef.current < 2400) return
                const hit = matchChiefWakeCall(heardText, getWakeNames(), { allowAnywhere: true })
                if (hit.matched) {
                  wakeCooldownRef.current = now
                  await activateVoiceByWakeCall(hit, heardText, true)
                  return
                }
                patch({ voiceWakeLastHeard: heardText.slice(0, 18), voiceWakeLastHeardAt: now, voiceWakeError: '' })
                if (wakeHeardTimerRef.current) clearTimeout(wakeHeardTimerRef.current)
                wakeHeardTimerRef.current = setTimeout(() => {
                  if (store.voiceWakeLastHeard) patch({ voiceWakeLastHeard: '' })
                }, 4000)
              }
            } else {
              wakeFailCountRef.current += 1
            }
          } catch {
            wakeFailCountRef.current += 1
          } finally {
            wakeBusyRef.current = false
          }
          if (wakeFailCountRef.current >= 5) {
            stopWakeWordListener(false)
            if (startBrowserWakeFallback(standbyOnly)) {
              wakeLoopActiveRef.current = true
              patch({
                voiceWakeListening: true,
                ...(standbyOnly ? {} : { voiceWakeEnabled: true }),
              })
              return
            }
            patch({
              voiceHandsFreeStandby: false,
              voiceWakeError: bi('本地语音转写暂不可用', 'Local speech recognition unavailable'),
              notice: bi(
                `本地语音转写连续异常；直接在输入框喊「${chiefShortName(store)}」也能唤醒语音模式`,
                `Local speech recognition unavailable; typing "${chiefShortName(store)}" also wakes Voice Mode`,
              ),
            })
          }
        },
      })
      if (seq !== wakeStartSeqRef.current || !wakeLoopActiveRef.current || !shouldRunWakeStandby(store)) {
        try { if (ctrl && typeof ctrl.cancel === 'function') ctrl.cancel() } catch {}
        return
      }
      wakeRecCtrlRef.current = ctrl
    } catch {
      wakeRecCtrlRef.current = null
      wakeLoopActiveRef.current = false
      if (seq === wakeStartSeqRef.current && shouldRunWakeStandby(store) && startBrowserWakeFallback(standbyOnly)) {
        wakeLoopActiveRef.current = true
        patch({
          voiceWakeListening: true,
          ...(standbyOnly ? {} : { voiceWakeEnabled: true }),
        })
        return
      }
      stopWakeWordListener(false)
      patch({
        voiceHandsFreeStandby: false,
        voiceWakeError: bi('无法打开麦克风', 'Cannot open microphone'),
        notice: bi(
          `无法打开麦克风；直接在输入框喊「${chiefShortName(store)}」也能自动进入语音模式`,
          `Cannot open mic; typing "${chiefShortName(store)}" also enters Voice Mode`,
        ),
      })
    }
  }

  const startWakeWordListener = async ({ standbyOnly = false, silentNotice = false } = {}) => {
    const canRunNow = shouldRunWakeStandby(standbyOnly ? store : { ...store, voiceWakeEnabled: true })
    if (!standbyOnly && !canRunNow) {
      const wakeShort = chiefShortName(store || view)
      patch({
        voiceWakeEnabled: true,
        voiceWakeListening: false,
        voiceWakeError: '',
        ...(silentNotice
          ? {}
          : {
              notice: bi(
                `🎙️ 已开启叫名唤醒：当前通话忙碌，暂停或退出语音模式后自动待命，喊「${wakeShort}」即可唤醒`,
                `🎙️ Wake Call ON: will listen for "${wakeShort}" once paused or idle`,
              ),
            }),
      })
      return
    }
    if (!canRunNow) return
    if (wakeLoopActiveRef.current || wakeRecCtrlRef.current) return
    const seq = ++wakeStartSeqRef.current
    const micUnavailable = await checkMicUnavailable()
    if (seq !== wakeStartSeqRef.current || !shouldRunWakeStandby(standbyOnly ? store : { ...store, voiceWakeEnabled: true })) return
    if (micUnavailable) {
      patch({
        ...(standbyOnly ? {} : { voiceWakeEnabled: false }),
        voiceWakeListening: false,
        voiceHandsFreeStandby: false,
        voiceWakeError: bi('未检测到可用麦克风权限', 'No mic permission'),
        ...(silentNotice
          ? {}
          : {
              notice: bi(
                `未检测到可用麦克风权限；直接在输入框喊「${chiefShortName(store || view)}」同样可自动唤醒语音模式`,
                `No mic permission detected; typing "${chiefShortName(store || view)}" also wakes Voice Mode`,
              ),
            }),
      })
      return
    }
    if (voiceRecCanRecord() && !resolveBrowserSttPref(true)) {
      wakeLoopActiveRef.current = true
      wakeFailCountRef.current = 0
      const wakeShort = chiefShortName(store || view)
      patch({
        ...(standbyOnly ? {} : { voiceWakeEnabled: true }),
        voiceWakeListening: true,
        voiceWakeError: '',
        ...(silentNotice
          ? {}
          : {
              notice: bi(
                `🎙️ 叫名唤醒已开启：随时喊「${wakeShort && wakeShort !== '助手' ? `${wakeShort} / 助手` : '助手'}」自动进入语音模式`,
                `🎙️ Wake Call ON: say "${wakeShort || 'Chief'}" anytime to enter Voice Mode`,
              ),
            }),
      })
      void startLocalContinuousWake(seq, standbyOnly)
      return
    }
    if (voiceRecHasBrowserStt()) {
      wakeLoopActiveRef.current = true
      patch({
        ...(standbyOnly ? {} : { voiceWakeEnabled: true }),
        voiceWakeListening: true,
        voiceWakeError: '',
      })
      if (startBrowserWakeFallback(standbyOnly)) return
    }
    patch({
      ...(standbyOnly ? {} : { voiceWakeEnabled: false }),
      voiceWakeListening: false,
      voiceHandsFreeStandby: false,
      ...(silentNotice
        ? {}
        : {
            notice: bi(
              `当前环境不支持麦克风识别；直接在输入框喊「${chiefShortName(store || view)}」也能唤醒语音模式`,
              `Mic recognition unavailable; typing "${chiefShortName(store || view)}" also wakes Voice Mode`,
            ),
          }),
    })
  }

  const toggleWakeWord = async () => {
    if (store.voiceWakeEnabled) {
      if (store.voiceHandsFreeStandby) {
        patch({
          voiceWakeEnabled: false,
          notice: bi('已关闭全局叫名唤醒（当前免提仍在静默待命）', 'Global Wake Call OFF (Hands-Free standby active)'),
        })
      } else {
        stopWakeWordListener(true)
        patch({ notice: bi('已关闭叫名唤醒待命', 'Wake Call OFF') })
      }
      return
    }
    if (wakeLoopActiveRef.current && wakeRecCtrlRef.current) {
      patch({
        voiceWakeEnabled: true,
        voiceWakeListening: true,
        notice: bi(
          `🎙️ 已开启叫名唤醒：随时喊「${formatWakeCallHint()}」自动进入语音模式`,
          `🎙️ Wake Call ON: say "${formatWakeCallHint()}" anytime`,
        ),
      })
      return
    }
    await startWakeWordListener({ standbyOnly: false, silentNotice: false })
  }

  const exitVoiceModeAll = () => {
    stopActiveVoiceCapture(true)
    stopChiefSpeech()
    patch({
      voiceModeActive: false,
      voiceStageMinimized: false,
      voiceHandsFree: false,
      voiceHandsFreeStandby: false,
      voiceVadHeardSpeech: false,
      voiceHandoffDraft: '',
      voiceRecState: 'idle',
      voiceRecPurpose: '',
      voiceRecLevel: 0,
      voiceRecElapsedMs: 0,
      voiceInterimText: '',
    })
    if (!store.voiceWakeEnabled && (wakeLoopActiveRef.current || wakeRecCtrlRef.current)) {
      stopWakeWordListener(false)
    }
  }

  const toggleVoiceMode = async () => {
    const seq = ++voiceToggleSeqRef.current
    const next = !store.voiceModeActive
    if (!next) {
      exitVoiceModeAll()
      return
    }
    stopWakeWordListener(false)
    const meta = store.chiefMeta || {}
    let defaultHandsFree = Boolean(meta.tts && meta.tts.handsFreeVad)
    const micUnavailable = await checkMicUnavailable()
    if (seq !== voiceToggleSeqRef.current) return
    if (micUnavailable) defaultHandsFree = false
    patch({
      voiceModeActive: true,
      voiceStageMinimized: false,
      voiceHandsFree: defaultHandsFree,
      voiceHandsFreeStandby: false,
      voiceVadHeardSpeech: false,
      voiceHandoffDraft: '',
    })
    if (defaultHandsFree && !micUnavailable) {
      setTimeout(() => {
        if (seq !== voiceToggleSeqRef.current) return
        if (store.voiceModeActive && store.voiceHandsFree && store.voiceRecState === 'idle' && !store.secBusy) {
          void handleVoiceAction('voice_chat')
        }
      }, 120)
    }
  }

  const ttsStatus = view.ttsPlayer && view.ttsPlayer.status

  React.useEffect(() => {
    if (runtimeRefs.voiceControllerOwner && runtimeRefs.voiceControllerOwner !== ownerRef.current) {
      return undefined
    }
    runtimeRefs.voiceControllerOwner = ownerRef.current
    runtimeRefs.triggerVoiceAction = handleVoiceAction
    runtimeRefs.cancelVoiceCapture = cancelVoiceCapture
    runtimeRefs.activateVoiceByWakeCall = activateVoiceByWakeCall
    runtimeRefs.exitVoiceMode = exitVoiceModeAll
    runtimeRefs.toggleVoiceMode = toggleVoiceMode
    runtimeRefs.toggleWakeWord = toggleWakeWord
    return undefined
  })

  React.useEffect(() => () => {
    if (runtimeRefs.voiceControllerOwner !== ownerRef.current) return
    runtimeRefs.voiceControllerOwner = null
    wakeStartSeqRef.current += 1
    recStartSeqRef.current += 1
    wakeLoopActiveRef.current = false
    wakeBusyRef.current = false
    if (wakeHeardTimerRef.current) {
      clearTimeout(wakeHeardTimerRef.current)
      wakeHeardTimerRef.current = null
    }
    try { if (voiceRecCtrlRef.current) voiceRecCtrlRef.current.cancel() } catch {}
    try { if (browserRecCtrlRef.current) browserRecCtrlRef.current.abort() } catch {}
    try {
      if (wakeRecCtrlRef.current) {
        if (typeof wakeRecCtrlRef.current.cancel === 'function') wakeRecCtrlRef.current.cancel()
        else if (typeof wakeRecCtrlRef.current.abort === 'function') wakeRecCtrlRef.current.abort()
      }
    } catch {}
    voiceRecCtrlRef.current = null
    browserRecCtrlRef.current = null
    wakeRecCtrlRef.current = null
    runtimeRefs.triggerVoiceAction = null
    runtimeRefs.cancelVoiceCapture = null
    runtimeRefs.activateVoiceByWakeCall = null
    runtimeRefs.exitVoiceMode = null
    runtimeRefs.toggleVoiceMode = null
    runtimeRefs.toggleWakeWord = null
  }, [])

  React.useEffect(() => {
    if (runtimeRefs.voiceControllerOwner && runtimeRefs.voiceControllerOwner !== ownerRef.current) {
      return undefined
    }
    const wantWake = shouldRunWakeStandby(view)
    if (wantWake && !wakeLoopActiveRef.current && !wakeRecCtrlRef.current) {
      const t = setTimeout(() => {
        if (shouldRunWakeStandby(store) && !wakeLoopActiveRef.current && !wakeRecCtrlRef.current) {
          void startWakeWordListener({ standbyOnly: !store.voiceWakeEnabled, silentNotice: true })
        }
      }, 350)
      return () => clearTimeout(t)
    }
    if (!wantWake && (wakeLoopActiveRef.current || wakeRecCtrlRef.current)) {
      stopWakeWordListener(false)
    }
    return undefined
  }, [
    view.voiceWakeEnabled,
    view.voiceModeActive,
    view.voiceHandsFree,
    view.voiceHandsFreeStandby,
    view.voiceRecState,
    view.secBusy,
    ttsStatus,
  ])

  return null
}
