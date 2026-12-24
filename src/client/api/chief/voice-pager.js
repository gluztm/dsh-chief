/**
 * src/client/api/chief/voice-pager.js — TTS, browser voice transcript, inbox mutation & remote pager APIs.
 * Extracted from src/client/api/chief.js.
 */
import { store, patch } from '../../store.js'
import { apiBridge, call } from '../transport.js'

export async function fetchChiefTtsStatusApi() {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.status',
      }),
    })
    if (out && out.ok) {
      patch({ ttsStatusInfo: out })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取语音状态失败') }
  }
}

export async function probeChiefTtsApi({ config = null, text = '' } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.probe',
        ...(config && typeof config === 'object' ? { config } : {}),
        ...(typeof text === 'string' && text.trim() ? { text: text.trim() } : {}),
      }),
    })
    if (out && out.ttsStatus) {
      patch({ ttsStatusInfo: out.ttsStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '试听请求失败') }
  }
}

export async function recordBrowserVoiceTranscriptApi({
  text = '',
  mode = 'dictation',
  provider = 'browser',
  durationMs = 0,
  chiefReply = '',
} = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_record',
        text,
        mode,
        provider,
        durationMs,
        ...(chiefReply ? { chiefReply } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
}

export async function deleteVoiceInboxApi(id = '', scope = 'session') {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_delete',
        id,
      }),
    })
    if (out && out.ok) void apiBridge.fetchVoiceInboxApi(40, scope)
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '删除失败') }
  }
}

export async function dreamDigestVoiceInboxApi(scope = 'session') {
  const cleanScope = scope === 'all' ? 'all' : 'session'
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_dream_now',
        scope: cleanScope,
      }),
    })
    if (out && out.ok) void apiBridge.fetchVoiceInboxApi(40, cleanScope)
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '梦境整理失败') }
  }
}

export async function fetchRemotePagerStatusApi() {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.status',
      }),
    })
    if (out && out.ok) {
      patch({ pagerStatusInfo: out })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取传呼状态失败') }
  }
}

export async function testRemotePagerApi({ config = null, text = '' } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.test',
        ...(config && typeof config === 'object' ? { config } : {}),
        ...(typeof text === 'string' && text.trim() ? { text: text.trim() } : {}),
      }),
    })
    if (out && out.pagerStatus) {
      patch({ pagerStatusInfo: out.pagerStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '传呼测试失败') }
  }
}

export async function sendRemotePagerDigestApi({ title = '', body = '', level = 'info', config = null } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.send',
        ...(title ? { title } : {}),
        ...(body ? { body } : {}),
        level,
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
    if (out && out.pagerStatus) {
      patch({ pagerStatusInfo: out.pagerStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '发送远程传呼失败') }
  }
}
