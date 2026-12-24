/**
 * src/client/api/chief/extmem.js — External memory, diary, locked profile, prompts & DIY theme APIs.
 * Extracted from src/client/api/chief.js.
 */
import { store, patch } from '../../store.js'
import { bi } from '../../i18n.js'
import { call } from '../transport.js'

export async function probeExternalMemoryApi({ slot = 'memory', query = '', config = null } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.probe',
        slot,
        query,
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
    if (value && value.externalMemoryStatus) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          externalMemoryStatus: value.externalMemoryStatus,
        },
      })
    }
    return value
  } catch (error) {
    return {
      ok: false,
      error: String((error && error.message) || error || '连通测试失败'),
    }
  }
}

export async function retractExternalMemoryApi(ids = []) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.retract',
        ids: Array.isArray(ids) ? ids : [ids],
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('↩️ 已从外部记忆库撤回指定条目', '↩️ Retracted item from external memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '撤回失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function discoverExternalMemoryApi() {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.discover',
      }),
    })
  } catch (error) {
    return { ok: false, sources: [], error: String((error && error.message) || error) }
  }
}

export async function listExternalMemoryApi(config = null, opts = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.list',
        ...(opts && Number.isFinite(Number(opts.limit)) && Number(opts.limit) > 0 ? { limit: Number(opts.limit) } : {}),
        ...(opts && typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, items: [], error: String((error && error.message) || error) }
  }
}

export async function addExternalMemoryApi(text, opts = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.add',
        text: String(text || ''),
        ...(typeof opts.category === 'string' && opts.category ? { category: opts.category } : {}),
        ...(typeof opts.pinned === 'boolean' ? { pinned: opts.pinned } : {}),
        ...(typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('✨ 新记忆星辰已点亮并写入记事本', '✨ New star lit & saved to Chief memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '写入失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function updateExternalMemoryApi({ id = '', text, category, pinned, reinforce = false, status, archivedReason, origin, slot, importance, ttlCategory, scope, currentScope } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.update',
        id: String(id || ''),
        ...(typeof text === 'string' ? { text } : {}),
        ...(typeof category === 'string' && category ? { category } : {}),
        ...(typeof pinned === 'boolean' ? { pinned } : {}),
        ...(typeof status === 'string' && status ? { status } : {}),
        ...(typeof archivedReason === 'string' ? { archivedReason } : {}),
        ...(typeof origin === 'string' && origin ? { origin } : {}),
        ...(typeof slot === 'string' ? { slot } : {}),
        ...(importance !== undefined ? { importance } : {}),
        ...(typeof ttlCategory === 'string' && ttlCategory ? { ttlCategory } : {}),
        ...(typeof scope === 'string' && scope ? { scope } : {}),
        ...(typeof currentScope === 'string' && currentScope ? { currentScope } : {}),
        ...(reinforce ? { reinforce: true } : {}),
      }),
    })
    if (value && value.ok) {
      patch({
        notice: reinforce
          ? bi('⚡ 记忆已强化，活力恢复 100%', '⚡ Memory reinforced to 100% vitality')
          : typeof pinned === 'boolean'
            ? (pinned ? bi('📌 已钉选为常驻星辰（永不衰减）', '📌 Pinned as permanent memory') : bi('已取消常驻钉选', 'Unpinned memory'))
            : bi('✅ 记忆内容与分类已更新', '✅ Memory updated'),
      })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '更新失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function archiveExternalMemoryApi({ id = '', reason = '', currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.archive',
        id: String(id || ''),
        ...(reason ? { reason } : {}),
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('📦 已退索引软归档（真值保留，可随时恢复）', '📦 Soft-archived (truth preserved)') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '归档失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function restoreExternalMemoryApi({ id = '', currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.restore',
        id: String(id || ''),
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('♻️ 已恢复为活跃记忆并重新加入检索索引', '♻️ Restored to active memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '恢复失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function rollbackExternalMemoryApi({ id = '', versionIndex = 0, currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.rollback',
        id: String(id || ''),
        versionIndex: Number(versionIndex) || 0,
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已回滚到历史版本', 'Rolled back to previous snapshot') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '回滚失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function distillSopMemoryApi({ missionId = '', title = '', notes = '', scope = 'workspace' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.distill_sop',
        ...(missionId ? { missionId: String(missionId) } : {}),
        ...(title ? { title: String(title) } : {}),
        ...(notes ? { notes: String(notes) } : {}),
        ...(scope ? { scope: String(scope) } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已生成规程草案，可在记忆页一键采用', 'SOP draft saved. Review & adopt it in Memory.') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '沉淀规程失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function adoptSopMemoryApi({ id = '', currentScope = '', promoteTo = 'user', targetSlot = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.adopt_sop',
        id: String(id || ''),
        ...(currentScope ? { currentScope } : {}),
        promoteTo: promoteTo === 'shared' ? 'shared' : 'user',
        ...(targetSlot ? { targetSlot: String(targetSlot) } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已采用规程并升格为确认定论（保留回滚快照）', 'SOP adopted as confirmed rule (rollback kept)') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '采用规程失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function removeExternalMemoryApi(id, opts = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.remove',
        id: String(id || ''),
        ...(opts && typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('🧹 已忘掉这条记忆', '🧹 Removed from Chief memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '删除失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function designCustomThemeApi({ prompt = '', currentTheme = null, images = [], extractedSwatches = [] } = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'theme.diy',
        prompt: String(prompt || ''),
        ...(currentTheme && typeof currentTheme === 'object' ? { currentTheme } : {}),
        ...(Array.isArray(images) && images.length > 0 ? { images: images.slice(0, 1) } : {}),
        ...(Array.isArray(extractedSwatches) && extractedSwatches.length > 0 ? { extractedSwatches: extractedSwatches.slice(0, 8) } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '自定义配色生成失败') }
  }
}

async function callExtMemStudioOp(op, payload = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op,
        ...payload,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '请求失败') }
  }
}

export function probeEmbeddingApi(embedding = null) {
  return callExtMemStudioOp('ext_mem.embedding_probe', embedding ? { embedding } : {})
}

export function listMemoryDiaryApi(limit = 40) {
  return callExtMemStudioOp('ext_mem.diary_list', { limit })
}

export function addMemoryDiaryApi({ title = '', summary = '', highlights = [], moodTag = '日常' } = {}) {
  return callExtMemStudioOp('ext_mem.diary_add', { title, summary, highlights, moodTag })
}

export function updateMemoryDiaryApi({ id = '', title, summary, highlights, moodTag } = {}) {
  return callExtMemStudioOp('ext_mem.diary_update', {
    id,
    ...(typeof title === 'string' ? { title } : {}),
    ...(typeof summary === 'string' ? { summary } : {}),
    ...(Array.isArray(highlights) ? { highlights } : {}),
    ...(typeof moodTag === 'string' ? { moodTag } : {}),
  })
}

export function deleteMemoryDiaryApi(id) {
  return callExtMemStudioOp('ext_mem.diary_delete', { id })
}

export function getMemoryProfileApi() {
  return callExtMemStudioOp('ext_mem.profile_get', {})
}

export function saveMemoryProfileApi(profile) {
  return callExtMemStudioOp('ext_mem.profile_save', { profile })
}

export function getMemoryPromptsApi() {
  return callExtMemStudioOp('ext_mem.prompts_get', {})
}

export function saveMemoryPromptApi(key, content) {
  return callExtMemStudioOp('ext_mem.prompts_save', { key, content })
}

export function resetMemoryPromptApi(key = 'all') {
  return callExtMemStudioOp('ext_mem.prompts_reset', { key })
}

export function distillMemoryNowApi(turns = null) {
  return callExtMemStudioOp('ext_mem.distill_now', Array.isArray(turns) ? { turns } : {})
}

export function importExternalMemorySourceApi(source, maxItems = 60) {
  return callExtMemStudioOp('ext_mem.import_source', {
    source: source && typeof source === 'object' ? source : {},
    maxItems,
  })
}
