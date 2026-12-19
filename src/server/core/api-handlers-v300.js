/**
 * api-handlers-v300.js — DSH Chief v3.0.0 Mission 解耦 & 开放 STT 接口路由处理器
 */

import { loadChiefState, resolveWorkspaceConfig } from './chief.js'
import { normalizeSttConfig, redactSttConfigForUi } from './state-schema.js'
import { getSttProvidersCatalog, probeChiefStt } from '../extensions/chief-stt.js'
import '../extensions/chief-tts.js'
import { deliverCrossMessage } from './chief-network.js'
import { resolveProjectKey } from '../memory/archives.js'
import { distillMissionSopDraft } from '../memory/memory-sop-reuse.js'

export async function handleMissions(ctx, req, res) {
  const { deps, runtime, sendJson, readBody, requirePost, resolveBoundRootSid } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const op = typeof body.op === 'string' ? body.op.trim() : 'list'
    const sessionId = typeof body.session === 'string' ? body.session.trim() : ''
    const rootSid = resolveBoundRootSid(sessionId)

    if (op === 'answer' || op === 'revision') {
      const chief = ctx.makeChiefDeps(runtime)
      const result = await deps.receipts.respond(rootSid, body, chief.decisionScope, async (target, text, stillAllowed) => {
        const sid = target.worker.sid
        if (!/^[\w-]+$/.test(sid)) return false
        const out = await deliverCrossMessage(chief, {
          fromSession: rootSid, fromLabel: '任务线答复', mode: 'followup',
          target: sid === rootSid ? 'lead' : 'peer-session:' + sid, expectedRoot: sid, stillAllowed,
          subject: op === 'revision' ? '用户提出修改' : '工程取舍（不改变权限）',
          text: (target.task ? '任务 #' + target.task + '\n' : '') + text,
          clientMessageId: typeof body.clientMessageId === 'string' ? body.clientMessageId.trim() : '',
          instanceId: sid,
          recordMailbox: false, recordBoardLog: false,
        })
        return out.deliveredPhysical && out.resolvedAgentId === sid
      })
      sendJson(res, result.ok ? 200 : 409, result)
      return
    }

    if (op === 'list') {
      const missions = typeof deps.listMissions === 'function' ? deps.listMissions(runtime) : []
      const current = (rootSid && typeof deps.buildMissionMetaForSnapshot === 'function')
        ? deps.buildMissionMetaForSnapshot(runtime, rootSid)
        : null
      const liveSessionsRaw = typeof deps.listLiveSessionPulse === 'function'
        ? deps.listLiveSessionPulse(runtime, '')
        : []
      const liveSessions = liveSessionsRaw.map(s => ({
        ...s,
        isCurrent: Boolean(rootSid && rootSid !== 'global' && s.sessionId === rootSid),
      }))
      sendJson(res, 200, { ok: true, missions, current, liveSessions })
      return
    }

    if (op === 'get') {
      const msn = typeof deps.getMission === 'function' ? deps.getMission(String(body.missionId || '')) : null
      if (!msn) {
        sendJson(res, 404, { ok: false, error: '未找到指定任务线' })
        return
      }
      sendJson(res, 200, { ok: true, mission: msn })
      return
    }

    if (op === 'create') {
      if (typeof deps.createStandbyMission !== 'function') {
        sendJson(res, 500, { ok: false, error: 'missionStore 未初始化' })
        return
      }
      const msn = deps.createStandbyMission(runtime, {
        title: typeof body.title === 'string' ? body.title : '',
        cwd: typeof body.cwd === 'string' ? body.cwd : '',
        workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : '',
        objective: typeof body.objective === 'string' ? body.objective : '',
        fallbackSessionId: rootSid || sessionId,
      })
      let launchedSessionId = ''
      let kickedOff = false
      let kickBriefText = ''
      if (body.launchSession === true && runtime && typeof runtime.get === 'function') {
        const controller = runtime.get('sessionController')
        if (controller && typeof controller.create === 'function') {
          const reqOpts = msn.workspaceId
            ? { workspaceId: msn.workspaceId }
            : (msn.cwd ? { cwd: msn.cwd } : {})
          try {
            const created = await controller.create(reqOpts)
            launchedSessionId = created && created.sessionId ? String(created.sessionId).trim() : ''
            if (launchedSessionId && typeof deps.bindSessionToMission === 'function') {
              deps.bindSessionToMission(runtime, {
                missionId: msn.id,
                sessionId: launchedSessionId,
                retirePrevious: false,
                reason: 'mission_launch',
              })
            }
            if (launchedSessionId && body.autoStart !== false && typeof deps.kickoffMissionSession === 'function') {
              const kickRes = await deps.kickoffMissionSession(runtime, {
                sessionId: launchedSessionId,
                missionId: msn.id,
                isSwap: false,
              })
              kickedOff = Boolean(kickRes && kickRes.ok)
              kickBriefText = kickRes && kickRes.briefText ? String(kickRes.briefText) : ''
            }
          } catch {}
        }
      }
      sendJson(res, 200, {
        ok: true,
        mission: (typeof deps.getMission === 'function' ? deps.getMission(msn.id) : null) || msn,
        ...(launchedSessionId ? { sessionId: launchedSessionId, kickedOff, ...(kickBriefText ? { briefText: kickBriefText } : {}) } : {}),
      })
      return
    }

    if (op === 'rename') {
      const out = typeof deps.renameMission === 'function'
        ? deps.renameMission(String(body.missionId || ''), String(body.title || ''), runtime)
        : { ok: false, error: 'missionStore 未初始化' }
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'status') {
      const out = typeof deps.setMissionStatus === 'function'
        ? deps.setMissionStatus(String(body.missionId || ''), String(body.status || ''), runtime)
        : { ok: false, error: 'missionStore 未初始化' }
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'remove') {
      const out = typeof deps.removeMission === 'function'
        ? deps.removeMission(String(body.missionId || ''))
        : { ok: false, error: 'missionStore 未初始化' }
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'bind') {
      const out = typeof deps.bindSessionToMission === 'function'
        ? deps.bindSessionToMission(runtime, {
            missionId: String(body.missionId || ''),
            sessionId: rootSid || sessionId,
            retirePrevious: body.retirePrevious !== false,
            reason: 'manual_bind',
          })
        : { ok: false, error: 'missionStore 未初始化' }
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'independent' || op === 'detach') {
      const out = typeof deps.createIndependentMissionForSession === 'function'
        ? deps.createIndependentMissionForSession(runtime, rootSid || sessionId, typeof body.title === 'string' ? body.title : '')
        : { ok: false, error: 'missionStore 未初始化' }
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'swap') {
      if (typeof deps.pitStopSwapMission !== 'function') {
        sendJson(res, 500, { ok: false, error: 'missionStore 未初始化' })
        return
      }
      const out = await deps.pitStopSwapMission(runtime, {
        sessionId: rootSid || sessionId,
        missionId: typeof body.missionId === 'string' ? body.missionId : '',
        customNote: typeof body.customNote === 'string' ? body.customNote : '',
        title: typeof body.title === 'string' ? body.title : '',
        autoStart: body.autoStart !== false,
      })
      sendJson(res, out && out.ok ? 200 : (out && out.retired ? 409 : 400), out)
      return
    }

    if (op === 'kickoff') {
      if (typeof deps.kickoffMissionSession !== 'function') {
        sendJson(res, 500, { ok: false, error: 'missionStore 未初始化' })
        return
      }
      const mId = typeof body.missionId === 'string' ? body.missionId.trim() : ''
      const mObj = mId && typeof deps.getMission === 'function' ? deps.getMission(mId) : null
      const out = await deps.kickoffMissionSession(runtime, {
        sessionId: typeof body.targetSessionId === 'string' && body.targetSessionId.trim()
          ? body.targetSessionId.trim()
          : ((mObj && mObj.activeSessionId) || rootSid || sessionId),
        missionId: mId,
        customNote: typeof body.customNote === 'string' ? body.customNote : '',
        isSwap: Boolean(mObj && Number(mObj.generation || 1) > 1),
      })
      sendJson(res, out && out.ok ? 200 : 400, out)
      return
    }

    if (op === 'distill_sop') {
      const mId = typeof body.missionId === 'string' ? body.missionId.trim() : ''
      const mObj = mId && typeof deps.getMission === 'function' ? deps.getMission(mId) : null
      const targetSid = (mObj && mObj.activeSessionId) || rootSid || sessionId
      const chief = typeof ctx.makeChiefDeps === 'function' ? ctx.makeChiefDeps(runtime) : null
      const cwd = (chief && typeof chief.getSessionCwd === 'function' && targetSid) ? chief.getSessionCwd(targetSid) : ''
      const projKey = resolveProjectKey(cwd || '')
      const cfgNow = resolveWorkspaceConfig(loadChiefState(), targetSid || 'global')
      const customVaultDir = (cfgNow.externalMemory && cfgNow.externalMemory.memorySlot && cfgNow.externalMemory.memorySlot.vaultPath) || ''
      let boardSnap = null
      if (targetSid && typeof ctx.boardForSession === 'function' && typeof ctx.boardFileFor === 'function') {
        try { boardSnap = ctx.boardForSession(ctx.boardFileFor(targetSid)) } catch {}
      }
      const out = distillMissionSopDraft({
        title: typeof body.title === 'string' ? body.title : (mObj && mObj.title) || '',
        mission: mObj,
        board: boardSnap,
        notes: typeof body.notes === 'string' ? body.notes : '',
        scope: projKey ? 'workspace' : 'global',
        projectKey: projKey,
        customDir: customVaultDir,
      })
      sendJson(res, out && out.ok ? 200 : 400, { ...out, missionId: mId })
      return
    }

    sendJson(res, 400, { ok: false, error: `未知任务线操作：${op}` })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleSttProbe(ctx, req, res) {
  const { deps, runtime, sendJson, readBody, requirePost, sameNormalizedUrl, resolveBoundRootSid } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const op = typeof body.op === 'string' ? body.op.trim() : 'probe'
    const sessionId = typeof body.session === 'string' ? body.session.trim() : ''
    const rootSid = resolveBoundRootSid(sessionId) || 'global'
    const st = loadChiefState()
    const effCfg = resolveWorkspaceConfig(st, rootSid)
    const extBus = deps && deps.hostState ? deps.hostState.extensionBus : null

    if (op === 'providers') {
      sendJson(res, 200, {
        ok: true,
        stt: redactSttConfigForUi(effCfg.stt),
        catalog: getSttProvidersCatalog(runtime, extBus),
      })
      return
    }

    const rawOverride = (body.stt && typeof body.stt === 'object')
      ? body.stt
      : ((body.config && typeof body.config === 'object') ? body.config : null)
    const savedStt = normalizeSttConfig(effCfg.stt)
    let effectiveProbeStt = savedStt
    if (rawOverride) {
      const mainUrlChanged = Boolean(rawOverride.baseUrl && !sameNormalizedUrl(rawOverride.baseUrl, savedStt.baseUrl))
      const wakeUrlChanged = Boolean(rawOverride.wakeBaseUrl && !sameNormalizedUrl(rawOverride.wakeBaseUrl, savedStt.wakeBaseUrl))
      const safeBase = {
        ...savedStt,
        ...(mainUrlChanged ? { apiKey: '', apiKeyEnv: '', extraHeadersJson: '' } : {}),
        ...(wakeUrlChanged ? { wakeApiKey: '', wakeApiKeyEnv: '' } : {}),
      }
      effectiveProbeStt = normalizeSttConfig(rawOverride, safeBase)
    }

    const target = body.target === 'wake' ? 'wake' : 'main'
    const out = await probeChiefStt(
      runtime,
      { ttsCfg: effCfg.tts, sttCfg: effectiveProbeStt, extensionBus: extBus },
      { target },
    )
    sendJson(res, out && out.ok ? 200 : 400, {
      ...out,
      catalog: getSttProvidersCatalog(runtime, extBus),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}
