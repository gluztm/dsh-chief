/**
 * chief-network-delivery.js — Cross-session message delivery, pre-step delta consumption, mailbox reader & lead wake.
 * Extracted from chief-network.js using acyclic DI for listPeerDirectory / matchTargetPeer.
 */
import fs from 'node:fs'
import {
  MAIL_CAP,
  CHAT_CAP,
  CHIEF_UPDATE_SOURCE,
  CHIEF_RELAY_SOURCE,
  CHIEF_INQUIRY_SOURCE,
  CHIEF_EXEC_REQ_SOURCE,
  persistChiefImagesToWorkspace,
  admitChiefImages,
  nextId,
  clamp,
  cleanMultiline,
  normalizeMail,
  loadChiefState,
  mutateChiefState,
  answerChiefInquiry,
  expireDueInquiries,
  appendChiefAuditLog,
  recordWorkspaceAlertEvent,
  getLinkedCluster,
  ensureWorkspace,
  resolveWorkspaceConfig,
  clusterView,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
} from './chief-state.js'
import { isChiefSessionEnabled } from './state-schema.js'
import { loadDshLlm } from './chief-models.js'
import { stripQuotedMentions, checkRelayHopLimit } from './collab-guardrails.js'
import { loadRepoChiefPolicy } from '../extensions/repo-policy-loader.js'
import {
  computeBubbleState,
  resolveExternalHarnessTarget,
  dispatchBubbleHarness,
} from './network-harness.js'
import {
  getChiefDirectRequestHook,
  formatDeliveryFailureHint,
  buildMessageEnvelope,
  clearPeerDropState,
} from './chief-network-envelope.js'

export function createChiefNetworkDelivery({ listPeerDirectory, matchTargetPeer }) {
  /**
   * Deliver a message across conversations (lead <-> subagent, subagent <-> subagent, session <-> session).
   * Modes:
   * - 'steer': cut into next step boundary immediately if running, or wake if idle.
   * - 'followup': queue for next turn / wake idle session without cutting running step.
   * - 'silent': record in chief mailbox so the recipient sees it cleanly at its next pre-step without waking an idle session.
   */
  function buildSavedImageNotice(savedImagePaths) {
    const list = Array.isArray(savedImagePaths) ? savedImagePaths.filter(item => item && item.path) : []
    if (!list.length) return ''
    return [
      '',
      '🖼️ [用户原图已落盘至工作区路径]：',
      ...list.map(item => `- ${item.path}${item.name ? ` (${item.name})` : ''}`),
      '⚠️ 请直接查阅附带图片或使用读图/文件工具读取上述原始路径后再动手，严禁只凭助手转述文本猜测或编造未确认的图内信息！',
    ].join('\n')
  }

  async function deliverCrossMessage(deps, {
    fromSession = '',
    fromLabel = 'DSH 助手',
    target = 'lead',
    text = '',
    subject = '',
    mode = 'steer',
    envelopeKind = 'relay',
    taskId = '',
    inquiryId = '',
    channel = '',
    expectedRoot = '',
    stillAllowed = null,
    recordMailbox = true,
    readOnly = false,
    images = [],
    imageBlocks: preAdmittedBlocks = null,
    savedImagePaths: preSavedPaths = null,
    recordBoardLog = true,
    relayDepth = 0,
    relayLimit = 0,
    clientMessageId = '',
    instanceId = '',
    allowAutoEnroll = true,
    enforceExternalHarnessSetting = false,
  }) {
    let effRelayLimit = Number(relayLimit) || 0
    if (!(effRelayLimit > 0) && typeof deps?.getSessionCwd === 'function') {
      try {
        const rootPre = (deps.resolveRootSessionId && deps.resolveRootSessionId(fromSession)) || String(fromSession || '')
        const cwdPre = rootPre ? deps.getSessionCwd(rootPre) : ''
        const rp = cwdPre ? loadRepoChiefPolicy(cwdPre) : null
        if (rp && !rp.blocked && rp.policy && rp.policy.reviewLimits && rp.policy.reviewLimits.relayLimit) {
          effRelayLimit = Number(rp.policy.reviewLimits.relayLimit) || 0
        }
      } catch {}
    }
    const hopCheck = checkRelayHopLimit(relayDepth, effRelayLimit)
    if (!hopCheck.allowed) {
      return { ok: false, error: hopCheck.reason || 'relay_hop_limit_exceeded', code: hopCheck.code, relayDepth: hopCheck.depth, relayLimit: hopCheck.limit }
    }
    const fence = deps && deps.hostState && deps.hostState.cancelFence
    if (fence && typeof fence.check === 'function') {
      const probes = [instanceId, target, fromSession]
        .map(v => String(v || '').trim().replace(/^@/, ''))
        .filter(Boolean)
      if (probes.some(id => fence.check(id)?.fenced)) {
        return { ok: false, fenced: true, error: 'cancel_fence_active' }
      }
    }
    const idem = deps && deps.hostState && deps.hostState.deliveryIdempotency
    const idemCid = clientMessageId
      ? `${String(instanceId || '').trim()}:${String(fromSession || '').trim()}:${String(target || '').trim()}:${String(clientMessageId).trim()}`
      : ''
    if (idemCid && idem && typeof idem.registerBeforeSend === 'function') {
      const reg = idem.registerBeforeSend({ clientMessageId: idemCid, target: String(target || ''), content: String(text || '') })
      if (reg && !reg.allowed && reg.duplicate) {
        return { ok: true, deduped: true, idempotent: true, status: reg.status, clientMessageId: String(clientMessageId) }
      }
    }
    let deliveryFinalized = false
    const finishDelivery = (result) => {
      deliveryFinalized = true
      if (idemCid && idem && typeof idem.markOutcome === 'function') {
        idem.markOutcome(idemCid, result && result.ok ? 'delivered' : 'failed', {
          detail: result && result.error ? String(result.error) : (result && result.routedStatus ? String(result.routedStatus) : ''),
        })
      }
      return result
    }
    try {
    const cleanBody = stripQuotedMentions(cleanMultiline(text, 2400))
    const rawImages = Array.isArray(images) ? images : []
    const hasPreAdmitted = Array.isArray(preAdmittedBlocks) && preAdmittedBlocks.length > 0
    let savedPaths = Array.isArray(preSavedPaths) ? preSavedPaths : []
    if (!savedPaths.length && rawImages.length > 0) {
      try {
        savedPaths = persistChiefImagesToWorkspace(deps, fromSession, rawImages)
      } catch {}
    }

    if (!cleanBody && !rawImages.length && !hasPreAdmitted && !savedPaths.length) {
      return { ok: false, error: '递话内容不能为空' }
    }

    let admittedBlocks = hasPreAdmitted ? preAdmittedBlocks : []
    if (!hasPreAdmitted && rawImages.length > 0) {
      try {
        admittedBlocks = await admitChiefImages(deps, rawImages)
      } catch (err) {
        if (!savedPaths.length) {
          return { ok: false, error: String(err && err.message ? err.message : err) }
        }
        // Degrade cleanly to path-based image delivery if host attachments service is unavailable
        admittedBlocks = []
      }
    }
    const effectiveText = cleanBody || (admittedBlocks.length || savedPaths.length ? '请查看随信附带的图片与落盘路径。' : '')
    const totalImgCount = Math.max(admittedBlocks.length, savedPaths.length)
    const imgTag = totalImgCount > 0 ? ` [附图 ×${totalImgCount}]` : ''

    const rootId = (deps.resolveRootSessionId && deps.resolveRootSessionId(fromSession)) || String(fromSession || directoryRootFallback(fromSession))
    const rawTargetPre = String(target || 'lead').trim().replace(/^@/, '')
    if (expectedRoot && !['lead', 'peer-session:' + expectedRoot].includes(rawTargetPre)) return { ok: false }
    const isAdvisorTarget = /^(?:advisor|顾问)$/i.test(rawTargetPre)
    const isChiefRouterTarget = /^(?:chief|dsh-chief|chief_router|router|助手|参谋长|参谋)$/i.test(rawTargetPre)
    if ((envelopeKind === 'inquiry_reply' && (isChiefRouterTarget || isAdvisorTarget)) || isChiefRouterTarget) {
      const cleanChiefBody = cleanMultiline(text, 2400)
      if (envelopeKind === 'inquiry_reply') {
        if (!cleanChiefBody) return { ok: false, error: 'inquiry.reply 必须提供非空答复文本 (text)' }
        const effInqId = String(inquiryId || taskId || '').trim()
        const effChannel = isAdvisorTarget ? 'advisor' : (channel === 'advisor' ? 'advisor' : (channel === 'chief_router' ? 'chief_router' : ''))
        const ansRes = answerChiefInquiry(rootId || 'global', {
          inquiryId: effInqId,
          answer: cleanChiefBody,
          by: fromLabel,
          senderId: fromSession,
          channel: effChannel,
        })
        const ansCh = (ansRes && ansRes.inquiry && ansRes.inquiry.channel) || effChannel || 'chief_router'
        const isAdvReply = ansCh === 'advisor'
        if (recordBoardLog && rootId && typeof deps.appendBoardLog === 'function' && ansRes && ansRes.ok && ansRes.inquiry) {
          deps.appendBoardLog(rootId, `${isAdvReply ? '🩺' : '⚡'} ${fromLabel} 已原路回传${isAdvReply ? 'Advisor' : 'Chief+Router'}问询 #${ansRes.inquiry.inquiryId}`, fromLabel)
        }
        return finishDelivery({
          ok: Boolean(ansRes && ansRes.ok),
          target: isAdvReply ? 'DSH 顾问' : 'DSH 助手',
          targetId: isAdvReply ? 'advisor' : 'chief',
          channel: ansCh,
          deliveryMode: 'inquiry-reply',
          inquiryAnswered: ansRes && ansRes.inquiry ? ansRes.inquiry : null,
          continueOwnWork: true,
          ...(ansRes && !ansRes.ok ? { error: ansRes.error, ...(ansRes.code ? { code: ansRes.code } : {}) } : {}),
        })
      }
      if (!cleanChiefBody) return { ok: false, error: '传话给助手的内容不能为空' }
      const chiefMail = normalizeMail({
        id: nextId('mail'),
        from: fromLabel,
        fromSession,
        fromRootId: rootId,
        to: 'chief',
        toSession: 'chief',
        toRootId: rootId,
        participantRoots: rootId ? [rootId] : [],
        channelType: 'internal',
        subject: subject || '主对话求助与协同请求',
        text: cleanChiefBody,
        mode: mode || 'followup',
        deliveredPhysical: true,
        readBy: ['chief'],
        at: Date.now(),
      })
      mutateChiefState((state) => {
        const ws = ensureWorkspace(state, rootId || 'global')
        if (chiefMail) {
          ws.mailbox.push(chiefMail)
          if (ws.mailbox.length > MAIL_CAP) ws.mailbox = ws.mailbox.slice(-MAIL_CAP)
        }
      })
      if (recordBoardLog && rootId && typeof deps.appendBoardLog === 'function') {
        deps.appendBoardLog(rootId, `📨 ${fromLabel} → @助手：${clamp(cleanChiefBody, 56)}`, fromLabel)
      }
      if (getChiefDirectRequestHook()) {
        try {
          const hookRes = await getChiefDirectRequestHook()(deps, {
            fromSession: rootId || fromSession,
            fromLabel,
            subject,
            text: cleanChiefBody,
            mail: chiefMail,
          })
          if (hookRes && typeof hookRes === 'object') {
            return finishDelivery({
              ok: hookRes.ok !== false,
              target: 'DSH 助手',
              targetId: 'chief',
              deliveryMode: 'chief-direct-request',
              deliveredPhysical: true,
              mail: chiefMail,
              ...hookRes,
            })
          }
        } catch (err) {
          return finishDelivery({
            ok: false,
            target: 'DSH 助手',
            mail: chiefMail,
            error: String(err && err.message ? err.message : err),
          })
        }
      }
      return finishDelivery({
        ok: true,
        target: 'DSH 助手',
        targetId: 'chief',
        deliveryMode: 'chief-mailbox',
        deliveredPhysical: true,
        mail: chiefMail,
      })
    }

    const directory = await listPeerDirectory(deps, rootId || fromSession)
    const senderRootId = rootId || directory.rootId || ''
    const rawTarget = rawTargetPre

    // Broadcast support: 'all' / '全体' / 'team' (deduplicated single mailbox record for clean drawer UI)
    if (['all', 'team', '全体', '所有人'].includes(rawTarget.toLowerCase())) {
      const recipients = directory.targets.filter(t =>
        t && t.kind !== 'stale' && t.routable !== false && t.id && t.id !== fromSession,
      )
      const deliveries = []
      const deliveredReadMarks = []
      for (const peer of recipients) {
        const res = await deliverSinglePeer(deps, directory, peer, {
          fromSession,
          fromRootId: senderRootId,
          fromLabel,
          text: effectiveText,
          subject,
          mode,
          imageBlocks: admittedBlocks,
          savedImagePaths: savedPaths,
          recordBoardLog: false,
          recordMailbox: false,
          relayDepth,
        })
        deliveries.push({ target: peer.handle, ok: res.ok, mode: res.deliveryMode })
        if (res.deliveredPhysical) {
          if (peer.id) deliveredReadMarks.push(peer.id)
          if (peer.key) deliveredReadMarks.push(peer.key)
          if (peer.name) deliveredReadMarks.push(peer.name)
        }
      }
      const participantRoots = [...new Set([senderRootId, ...(directory.cluster || [])].filter(Boolean))].sort()
      const imgNoticeBlock = buildSavedImageNotice(savedPaths)
      const textWithImagePaths = imgNoticeBlock ? `${effectiveText}\n${imgNoticeBlock}` : effectiveText
      const broadcastId = nextId('bcast')
      const mailItem = normalizeMail({
        id: nextId('mail'),
        from: fromLabel,
        fromSession,
        fromRootId: senderRootId,
        to: 'all',
        toSession: 'all',
        toRootId: 'all',
        participantRoots,
        channelType: participantRoots.length > 1 ? 'broadcast' : 'internal',
        broadcastId,
        subject,
        text: totalImgCount > 0 ? `${textWithImagePaths}${imgTag}` : textWithImagePaths,
        imageCount: totalImgCount,
        mode,
        deliveredPhysical: deliveries.some(d => d.ok && d.mode !== 'mailbox-queued'),
        readBy: [...new Set(deliveredReadMarks)],
        at: Date.now(),
      })
      if (mailItem) {
        mutateChiefState((state) => {
          const ws = ensureWorkspace(state, senderRootId || directory.rootId)
          ws.mailbox.push(mailItem)
          if (ws.mailbox.length > MAIL_CAP) ws.mailbox = ws.mailbox.slice(-MAIL_CAP)
        })
      }
      if (recordBoardLog && rootId) {
        deps.appendBoardLog(rootId, `📡 ${fromLabel} 向全体成员广播递话（${deliveries.filter(d => d.ok).length} 个目标）：${clamp(effectiveText, 56)}${imgTag}`, fromLabel)
      }
      return finishDelivery({ ok: true, broadcast: true, target: 'all', mail: mailItem, deliveries, savedImagePaths: savedPaths })
    }

    // Multi-target comma-separated support (e.g. "sessionA,sessionB" or "worker1,worker2")
    if (/[,，]/.test(rawTarget)) {
      const parts = rawTarget.split(/[,，]/).map(s => s.trim().replace(/^@/, '')).filter(Boolean)
      const matched = []
      const seenKeys = new Set()
      for (const part of parts) {
        const hit = matchTargetPeer(directory.targets, part)
        if (hit && !hit._ambiguous && hit.kind !== 'stale' && hit.routable !== false && !seenKeys.has(hit.key)) {
          seenKeys.add(hit.key)
          matched.push(hit)
        }
      }
      if (matched.length >= 2) {
        const deliveries = []
        const readMarks = []
        const roots = new Set([senderRootId].filter(Boolean))
        for (const peer of matched) {
          if (peer.rootId) roots.add(peer.rootId)
          const res = await deliverSinglePeer(deps, directory, peer, {
            fromSession,
            fromRootId: senderRootId,
            fromLabel,
            text: effectiveText,
            subject,
            mode,
            imageBlocks: admittedBlocks,
            savedImagePaths: savedPaths,
            recordBoardLog: false,
            recordMailbox: false,
            relayDepth,
          })
          deliveries.push({ target: peer.handle, ok: res.ok, mode: res.deliveryMode })
          if (res.deliveredPhysical) {
            if (peer.id) readMarks.push(peer.id)
            if (peer.key) readMarks.push(peer.key)
            if (peer.name) readMarks.push(peer.name)
          }
        }
        const participantRoots = [...roots].sort()
        const imgNoticeBlock = buildSavedImageNotice(savedPaths)
        const textWithImagePaths = imgNoticeBlock ? `${effectiveText}\n${imgNoticeBlock}` : effectiveText
        const mailItem = normalizeMail({
          id: nextId('mail'),
          from: fromLabel,
          fromSession,
          fromRootId: senderRootId,
          to: matched.map(m => m.handle).join('、'),
          toSession: matched.map(m => m.id || m.key).join(','),
          toRootId: participantRoots.length > 1 ? 'multi' : (participantRoots[0] || ''),
          participantRoots,
          channelType: participantRoots.length >= 3 ? 'multi' : (participantRoots.length === 2 ? 'pair' : 'internal'),
          broadcastId: nextId('multi'),
          subject,
          text: totalImgCount > 0 ? `${textWithImagePaths}${imgTag}` : textWithImagePaths,
          imageCount: totalImgCount,
          mode,
          deliveredPhysical: deliveries.some(d => d.ok && d.mode !== 'mailbox-queued'),
          readBy: [...new Set(readMarks)],
          at: Date.now(),
        })
        if (mailItem) {
          mutateChiefState((state) => {
            const ws = ensureWorkspace(state, senderRootId || directory.rootId)
            ws.mailbox.push(mailItem)
            if (ws.mailbox.length > MAIL_CAP) ws.mailbox = ws.mailbox.slice(-MAIL_CAP)
          })
        }
        return finishDelivery({ ok: true, multi: true, target: matched.map(m => m.handle).join('、'), mail: mailItem, deliveries, savedImagePaths: savedPaths })
      }
    }

    const peer = matchTargetPeer(directory.targets, rawTarget)
    if (expectedRoot && (peer?.rootId !== expectedRoot || peer?.id !== expectedRoot || peer?.routable === false)) {
      return { ok: false, error: '接收窗口已变化，请核对投递状态' }
    }
    if (peer && peer._ambiguous) {
      return {
        ok: false,
        error: `目标 "${rawTarget}" 在多个联动会话中存在同名代理（${peer.candidates.map(c => c.handle).join('、')}），请使用带会话前缀的完整句柄（如 "${peer.candidates[0].handle}"）或直接发给目标会话 lead。`,
        ambiguousTargets: peer.candidates.map(c => c.handle),
      }
    }
    // Only bare board owners can fall through. Explicit peer addresses and diagnostics stay local.
    const boardOwner = peer?.placeholder && !/[:/]/.test(rawTarget)
      && peer.name.toLowerCase() === rawTarget.toLowerCase()
    if (!peer || boardOwner) {
      const extHit = resolveExternalHarnessTarget(deps && deps.runtime, deps && deps.hostState, senderRootId, rawTarget)
      if (extHit) {
        if (enforceExternalHarnessSetting) {
          const cfgNow = resolveWorkspaceConfig(loadChiefState(), senderRootId)
          const autoExternalHarnessOn = Boolean(cfgNow && cfgNow.tacticalModes && cfgNow.tacticalModes.autoExternalHarness)
          if (!autoExternalHarnessOn) {
            const blockedReason = `当前会话已关闭「自主外部 Harness 协同」开关，禁止自主调用外部工具（@${extHit.provider}）。请由主对话自行处理，或调用 chief.request 向参谋长求助。`
            appendChiefAuditLog(senderRootId, {
              mode: (cfgNow && cfgNow.permissionMode) || 'strategist',
              stage: 'setting_gate',
              rule: 'auto_external_harness_disabled_agent_mail',
              decision: 'blocked',
              operation: 'mail.send → 外部工具',
              target: String(extHit.provider || rawTarget),
              reason: blockedReason,
              outcome: 'blocked',
              by: String(fromLabel || 'agent'),
            })
            return finishDelivery({
              ok: false,
              blockedBySetting: true,
              error: blockedReason,
            })
          }
        }
        const disp = await dispatchBubbleHarness(deps, {
          rootId: senderRootId,
          provider: extHit.provider,
          readOnly: readOnly === true || (boardOwner && extHit.provider === 'codex'),
          text: effectiveText,
          label: subject || clamp(effectiveText, 48),
          fromLabel,
          allowAutoEnroll: allowAutoEnroll !== false,
        })
        if (!disp.ok) {
          return {
            ok: false,
            error: disp.error || `外部工具 ${extHit.label || extHit.provider} 派单失败`,
            locked: Boolean(disp.locked),
          }
        }
        if (recordBoardLog && rootId && typeof deps.appendBoardLog === 'function') {
          deps.appendBoardLog(rootId, `⚡ ${fromLabel} → @${extHit.provider} 外部派单：${clamp(effectiveText, 56)}`, fromLabel)
        }
        return {
          ok: true,
          target: extHit.label || extHit.provider,
          targetId: extHit.provider,
          deliveryMode: 'bubble-harness',
          routedStatus: 'delivered',
          resolvedVia: 'bubble-harness',
          targetKind: 'harness',
          ...(disp.sandbox ? { sandbox: disp.sandbox } : {}),
          transport: disp.transport,
          runId: disp.runId,
          childId: disp.childId,
          deliveredPhysical: true,
          bubbleLocked: true,
        }
      }
    }
    if (!peer) {
      const cfgChoice = enforceExternalHarnessSetting ? resolveWorkspaceConfig(loadChiefState(), senderRootId) : null
      const allowExtChoices = !enforceExternalHarnessSetting || Boolean(cfgChoice && cfgChoice.tacticalModes && cfgChoice.tacticalModes.autoExternalHarness)
      const bAvail = allowExtChoices ? computeBubbleState(deps, senderRootId) : { enrolledHarnesses: [], availableHarnesses: [] }
      const availHarnesses = [...(bAvail.enrolledHarnesses || []), ...(bAvail.availableHarnesses || [])]
        .filter(h => h && h.installed !== false)
        .map(h => h.provider)
      const targetChoices = [
        ...directory.targets.filter(t => t && t.kind !== 'stale' && t.routable !== false).map(t => t.handle),
        ...new Set(availHarnesses),
      ].filter(Boolean)
      return {
        ok: false,
        error: `未找到目标对话 "${rawTarget}"。当前可用目标：${targetChoices.join('、') || '无'}`,
      }
    }

    if (fence && typeof fence.check === 'function' && peer && peer.id) {
      const peerFence = fence.check(peer.id)
      if (peerFence && peerFence.fenced) {
        return finishDelivery({ ok: false, fenced: true, error: 'cancel_fence_active', targetId: peer.id })
      }
    }
    const singleRes = await deliverSinglePeer(deps, directory, peer, {
      stillAllowed,
      fromSession,
      fromRootId: senderRootId,
      fromLabel,
      text: effectiveText,
      subject,
      mode,
      envelopeKind,
      taskId,
      imageBlocks: admittedBlocks,
      savedImagePaths: savedPaths,
      recordBoardLog,
      recordMailbox,
      relayDepth,
    })
    return finishDelivery(singleRes)
    } finally {
      if (!deliveryFinalized) {
        finishDelivery({ ok: false, error: 'delivery_aborted_early' })
      }
    }
  }

  function directoryRootFallback(fromSession) {
    return String(fromSession || 'global')
  }

  async function deliverSinglePeer(deps, directory, peer, {
    stillAllowed = null,
    fromSession,
    fromRootId = '',
    fromLabel,
    text,
    subject,
    mode,
    envelopeKind = 'relay',
    taskId = '',
    imageBlocks = [],
    savedImagePaths = [],
    recordBoardLog,
    recordMailbox = true,
    relayDepth = 0,
  }) {
    const runtime = deps.runtime
    const agentsSvc = runtime ? runtime.get('agents') : null
    const subagentsSvc = runtime ? runtime.get('subagents') : null
    const senderRoot = String(fromRootId || (fromSession && deps.resolveRootSessionId && deps.resolveRootSessionId(fromSession)) || directory.rootId || '').trim()
    const targetRoot = String(peer.rootId || directory.rootId || '').trim()
    const participantRoots = [...new Set([senderRoot, targetRoot].filter(Boolean))].sort()
    const channelType = participantRoots.length >= 2 ? 'pair' : 'internal'
    const auditRootId = targetRoot || directory.rootId || ''

    const cleanFromLabel = String(fromLabel || '').trim()
    const isFromChief = !fromSession || /^(?:DSH\s*助手|chief|dsh-chief|助手|参谋长|参谋|系统)/i.test(cleanFromLabel)
    const isCrossSession = Boolean(senderRoot && targetRoot && senderRoot !== targetRoot)
    const senderIsChild = Boolean(fromSession && senderRoot && fromSession !== senderRoot)

    const safeBlocks = Array.isArray(imageBlocks) ? imageBlocks : []
    const safePaths = Array.isArray(savedImagePaths) ? savedImagePaths : []
    const imgCount = Math.max(safeBlocks.length, safePaths.length)
    const imgSuffix = imgCount > 0 ? ` [附图 ×${imgCount}]` : ''
    const imgNoticeBlock = buildSavedImageNotice(safePaths)
    const textWithImagePaths = imgNoticeBlock ? `${text}\n${imgNoticeBlock}` : text
    if (isCrossSession && envelopeKind === 'execution_request' && deps.receipts && !taskId) {
      taskId = deps.receipts.taskKey(senderRoot, targetRoot, subject, text)
    }
    const headerTag = envelopeKind === 'execution_request'
      ? `[EXECUTION_REQUEST${taskId ? ' #' + taskId : ''} · 来自 ${fromLabel}]`
      : (envelopeKind === 'inquiry'
          ? `[INQUIRY${taskId ? ' #' + taskId : ''} · DSH 助手优先问询]`
          : (mode === 'steer'
              ? `[DSH 助手插话 · 来自 ${fromLabel}]`
              : `[DSH 助手递话 · 来自 ${fromLabel}]`))
    let footerGuide = `（如遇到需要助手协调、建议、或提权执行的需求，可调用 chief_board({ action: "chief.request", text: "…" }) 或 mail.send({ target: "chief", text: "…" })）`
    if (envelopeKind === 'inquiry') {
      footerGuide = '（请顺手调用 chief_board({ action: "inquiry.reply", text: "…" }) 原路作答，无需中断手头当前任务！）'
    } else if (isCrossSession && !isFromChief) {
      const replyTarget = senderIsChild ? fromSession : senderRoot
      const senderTitle = (deps.sessionName && deps.sessionName(runtime, (agentsSvc && agentsSvc.get(senderRoot)) || senderRoot))
        || ('会话 ' + senderRoot.replace(/^session-/, '').slice(0, 8))
      const replyDisplay = (cleanFromLabel && !/^(?:agent|lead)$/i.test(cleanFromLabel))
        ? cleanFromLabel
        : senderTitle
      footerGuide = `（处理完毕或需向发件方「${replyDisplay}」回传结果时，请调用 chief_board({ action: "mail.send", target: "${replyTarget}", text: "结果或回复内容" }) 原路回信，切勿只发给 "chief"（那仅通知本窗口助手）；如需本窗口助手协助可另调 chief_board({ action: "chief.request", text: "…" })）`
    } else if (!isCrossSession && !isFromChief && fromSession && peer.id && fromSession !== peer.id) {
      const localReplyTarget = fromSession === targetRoot
        ? 'lead'
        : ((cleanFromLabel && !/^agent$/i.test(cleanFromLabel)) ? cleanFromLabel : fromSession)
      footerGuide = `（如需回复发件方「${localReplyTarget}」，请调用 chief_board({ action: "mail.send", target: "${localReplyTarget}", text: "…" })；如需本窗口助手协助可另调 chief_board({ action: "chief.request", text: "…" })）`
    }
    if (isCrossSession && envelopeKind === 'execution_request' && deps.receipts && taskId) {
      footerGuide += ' 仅在委派真正完成或取消时调用 chief_advisor(mode="report_task", taskId=上述编号, outcome="completed" 或 "cancelled")。'
    }
    const formatted = `${headerTag}${subject ? ' ' + subject : ''}\n${textWithImagePaths}\n\n${footerGuide}`

    let deliveredPhysical = false
    let deliveryMode = 'mailbox-queued'
    let routedStatus = 'queued'
    let resolvedAgentId = ''
    let resolvedVia = ''
    let errorNote = ''
    let resolveErrorCode = ''
    let resolveError = ''
    let hadHardError = false
    let pathBBlocked = false

    // Gate 0: Refuse unbacked / stale phantom entries outright (no Path A/B, never mark readBy)
    if (peer.kind === 'stale' || peer.routable === false) {
      deliveryMode = 'unrouted'
      routedStatus = 'stale_target'
      resolvedAgentId = ''
      resolvedVia = 'rejected:stale_target'
      errorNote = `目标 "${peer.handle}" 当前无运行实例（kind=stale），已拒绝投递以防误投主对话`
      hadHardError = true
      const mailItem = normalizeMail({
        id: nextId('mail'),
        from: fromLabel,
        fromSession,
        fromRootId: senderRoot,
        to: peer.handle,
        toSession: peer.key || '',
        toRootId: peer.placeholder ? '' : targetRoot,
        participantRoots: peer.placeholder ? [senderRoot] : participantRoots,
        channelType: peer.placeholder ? '' : channelType,
        subject,
        text: imgCount > 0 ? `${textWithImagePaths}${imgSuffix}` : textWithImagePaths,
        imageCount: imgCount,
        mode,
        deliveredPhysical: false,
        routedStatus: 'stale_target',
        resolvedAgentId: '',
        resolvedVia: 'rejected:stale_target',
        readBy: [],
        at: Date.now(),
      })
      if (recordMailbox && mailItem) {
        mutateChiefState((state) => {
          const ws = ensureWorkspace(state, auditRootId || directory.rootId)
          ws.mailbox.push(mailItem)
          if (ws.mailbox.length > MAIL_CAP) ws.mailbox = ws.mailbox.slice(-MAIL_CAP)
        })
      }
      if (recordBoardLog && auditRootId) {
        deps.appendBoardLog(auditRootId, `⚠️ 未送达 ${fromLabel} → ${peer.handle}（${clamp(errorNote, 110)}）：${clamp(text, 48)}${imgSuffix}`, fromLabel)
      }
      if (auditRootId) {
        try {
          appendChiefAuditLog(auditRootId, {
            stage: 'mail_routing',
            decision: 'blocked',
            operation: 'mail.send',
            target: peer.handle,
            reason: `kind=stale expected=none@${targetRoot || 'none'} resolved=none via=rejected:stale_target err=${errorNote}`,
            outcome: 'stale_target',
            by: clamp(fromLabel || 'agent', 40),
          })
        } catch {}
      }
      return {
        ok: false,
        error: errorNote,
        deliveryError: errorNote,
        mail: mailItem,
        target: peer.handle,
        targetId: '',
        deliveredPhysical: false,
        deliveryMode: 'unrouted',
        routedStatus: 'stale_target',
        resolvedAgentId: '',
        resolvedVia: 'rejected:stale_target',
        targetKind: peer.kind || '',
        targetRootId: peer.placeholder ? '' : targetRoot,
        crossSession: !peer.placeholder && Boolean(senderRoot && targetRoot && senderRoot !== targetRoot),
        savedImagePaths: safePaths,
      }
    }

    if (mode !== 'silent') {
      const singleFence = deps && deps.hostState && deps.hostState.cancelFence
      if (singleFence && typeof singleFence.check === 'function') {
        const fPeer = peer && peer.id ? singleFence.check(String(peer.id)) : null
        const fSender = senderRoot ? singleFence.check(String(senderRoot)) : null
        if ((fPeer && fPeer.fenced) || (fSender && fSender.fenced)) {
          return { ok: false, fenced: true, error: 'cancel_fence_active', target: peer.handle, targetId: peer.id || '' }
        }
      }
      // Path A: Subagent delivery via DSH native subagents service
      if (peer.kind === 'subagent' && subagentsSvc) {
        let caller = agentsSvc && peer.rootId ? agentsSvc.get(peer.rootId) : null
        if (!caller && peer.rootId) {
          const ctrl = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null
          if (ctrl && typeof ctrl.resolveAgent === 'function') {
            try {
              const resRoot = await ctrl.resolveAgent(peer.rootId)
              if (resRoot && resRoot.agent) {
                caller = resRoot.agent
              } else if (resRoot && resRoot.error) {
                resolveErrorCode = String(resRoot.error.code || '')
                resolveError = String(resRoot.error.message || resRoot.error)
                errorNote = formatDeliveryFailureHint(resolveErrorCode, resolveError)
              }
            } catch (errRoot) {
              resolveErrorCode = String((errRoot && errRoot.code) || '')
              resolveError = String((errRoot && errRoot.message) || errRoot)
              errorNote = formatDeliveryFailureHint(resolveErrorCode, resolveError)
            }
          }
        }
        if (!caller && typeof deps.findLiveCallerAgent === 'function') {
          const candCaller = deps.findLiveCallerAgent(runtime, peer.rootId, null)
          const candId = candCaller && candCaller.id ? String(candCaller.id) : ''
          const candRoot = candId && typeof deps.resolveRootSessionId === 'function'
            ? String(deps.resolveRootSessionId(candId, candCaller) || '')
            : ''
          if (candCaller && (!peer.rootId || candRoot === peer.rootId || candId === peer.rootId)) {
            caller = candCaller
          }
        }
        if (caller) {
          try {
            let targetChildId = (peer.id && peer.id !== peer.rootId && (!fromSession || peer.id !== fromSession))
              ? String(peer.id).trim()
              : ''
            if (!targetChildId && typeof subagentsSvc.resolveName === 'function') {
              const candId = await subagentsSvc.resolveName(caller, peer.name, AbortSignal.timeout(5000))
              const cleanCand = candId ? String(candId).trim() : ''
              if (cleanCand && cleanCand !== peer.rootId && cleanCand !== caller.id && (!fromSession || cleanCand !== fromSession)) {
                targetChildId = cleanCand
              }
            }
            if (targetChildId) {
              await subagentsSvc.sendMessage(caller, targetChildId, [...safeBlocks, { type: 'text', text: formatted }], {
                signal: AbortSignal.timeout(10_000),
              })
              deliveredPhysical = true
              deliveryMode = 'subagent-send'
              routedStatus = 'delivered'
              resolvedAgentId = targetChildId
              resolvedVia = 'subagents.sendMessage'
            } else {
              errorNote = `原生 subagents 服务未解析到 "${peer.name}" 的有效子代理实例`
              resolvedVia = 'subagents.resolveName:empty'
            }
          } catch (err) {
            errorNote = String(err && err.message ? err.message : err)
            resolvedVia = 'subagents.sendMessage:error'
            hadHardError = true
          }
        }
      }

      // Path B: Direct Agent handle delivery (strictly verified against self-bounce & root mismatch)
      if (!deliveredPhysical && peer.id) {
        if (peer.kind === 'subagent' && (peer.id === peer.rootId || (fromSession && peer.id === fromSession))) {
          pathBBlocked = true
          deliveryMode = 'unrouted'
          routedStatus = 'unrouted'
          resolvedAgentId = String(peer.id)
          resolvedVia = 'blocked:subagent_id_matches_root_or_sender'
          errorNote = '子代理目标 ID 指向根会话或发件人自身，已阻止 Path B 自回旋误投'
          hadHardError = true
        } else if (peer.kind === 'peer-session' && fromSession && peer.id === fromSession) {
          pathBBlocked = true
          deliveryMode = 'unrouted'
          routedStatus = 'unrouted'
          resolvedAgentId = String(peer.id)
          resolvedVia = 'blocked:self_peer_session'
          errorNote = '目标联动会话与发件人相同，已阻止自回旋投递'
          hadHardError = true
        }

        let targetAgent = null
        let lookupSource = ''
        if (!pathBBlocked) {
          targetAgent = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(peer.id) : null
          if (targetAgent) lookupSource = 'agents.get'
          const controller = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null
          if (!targetAgent && controller && typeof controller.resolveAgent === 'function') {
            try {
              const resolved = await controller.resolveAgent(peer.id)
              if (resolved && resolved.agent) {
                targetAgent = resolved.agent
                lookupSource = 'sessionController.resolveAgent'
              } else if (resolved && resolved.error) {
                resolveErrorCode = String(resolved.error.code || '')
                resolveError = String(resolved.error.message || resolved.error)
                errorNote = formatDeliveryFailureHint(resolveErrorCode, resolveError)
                if (resolveErrorCode !== 'session/not-found') hadHardError = true
              }
            } catch (err) {
              resolveErrorCode = String((err && err.code) || '')
              resolveError = String((err && err.message) || err)
              errorNote = formatDeliveryFailureHint(resolveErrorCode, resolveError)
              if (resolveErrorCode !== 'session/not-found') hadHardError = true
            }
          } else if (!targetAgent && !errorNote && !agentsSvc && !controller) {
            errorNote = '宿主 agents 与 sessionController 服务均未就绪'
          }
        }

        if (targetAgent) {
          const actualId = String((targetAgent && targetAgent.id) || '').trim()
          const actualRootId = actualId && typeof deps.resolveRootSessionId === 'function'
            ? String(deps.resolveRootSessionId(actualId, targetAgent) || '').trim()
            : ''
          const bindingViolation = !actualId
            || actualId !== peer.id
            || Boolean(peer.rootId && actualRootId && actualRootId !== peer.rootId)
            || (peer.kind === 'subagent' && (actualId === peer.rootId || (Boolean(fromSession) && actualId === fromSession)))
            || (peer.kind === 'peer-session' && Boolean(fromSession) && actualId === fromSession)
          if (bindingViolation) {
            targetAgent = null
            pathBBlocked = true
            deliveryMode = 'unrouted'
            routedStatus = 'unrouted'
            resolvedAgentId = actualId
            resolvedVia = `blocked:binding_mismatch(${lookupSource || 'unknown'})`
            errorNote = `目标解析绑定校验未通过（expected=${peer.id}@${peer.rootId || 'none'}, actual=${actualId || 'none'}@${actualRootId || 'none'}），已阻止误投并记为 unrouted`
            hadHardError = true
          }
        }

        if (targetAgent) {
          const actualId = String(targetAgent.id || peer.id).trim()
          const envelopeSourceKind = envelopeKind === 'execution_request'
            ? CHIEF_EXEC_REQ_SOURCE
            : (envelopeKind === 'inquiry' ? CHIEF_INQUIRY_SOURCE : CHIEF_RELAY_SOURCE)
          const envelope = await buildMessageEnvelope(formatted, envelopeSourceKind, {
            senderName: fromLabel,
            ...(fromSession ? { senderSessionId: String(fromSession) } : {}),
            role: envelopeKind === 'execution_request'
              ? 'execution_request'
              : (envelopeKind === 'inquiry' ? 'inquiry' : (mode === 'steer' ? 'steer' : 'relay')),
            ...(taskId ? { taskId } : {}),
          }, safeBlocks)
          try {
            if (stillAllowed && !stillAllowed()) return { ok: false, error: '投递前权限或任务线发生了变化' }
            let claim
            if (stillAllowed && typeof targetAgent.followup !== 'function') return { ok: false, error: '缺少排队接口' }
            if (isCrossSession && envelopeKind === 'execution_request' && deps.receipts) {
              if (!deps.decisionScope(senderRoot) || !deps.decisionScope(targetRoot) || !taskId || actualId !== targetRoot) {
                return { ok: false, error: '需有效派单编号和两个已启用、未停止的主窗口' }
              }
              claim = deps.receipts.claim(senderRoot, targetRoot, taskId, deps.getSessionCwd(targetRoot))
              if (!claim) return { ok: false, error: '该派单可能已送达或现场不可核对，请先核对任务状态，勿重复执行' }
            }
            if (mode === 'steer' && targetAgent.status === 'running' && typeof targetAgent.steer === 'function') {
              const r = targetAgent.steer(envelope)
              if (r && typeof r.then === 'function') await r
              deliveredPhysical = true
              deliveryMode = 'agent-steer'
              routedStatus = 'delivered'
              resolvedAgentId = actualId
              resolvedVia = `${lookupSource}:agent-steer`
              errorNote = ''
              hadHardError = false
            } else if ((targetAgent.status !== 'running' || stillAllowed) && typeof targetAgent.followup === 'function') {
              const r = targetAgent.followup(envelope)
              if (r && typeof r.then === 'function') await r
              deliveredPhysical = true
              deliveryMode = 'agent-followup'
              routedStatus = 'delivered'
              resolvedAgentId = actualId
              resolvedVia = `${lookupSource}:agent-followup`
              errorNote = ''
              hadHardError = false
            } else if (typeof targetAgent.inject === 'function') {
              const r = targetAgent.inject(envelope)
              if (r && typeof r.then === 'function') await r
              deliveredPhysical = true
              deliveryMode = 'agent-inject'
              routedStatus = 'delivered'
              resolvedAgentId = actualId
              resolvedVia = `${lookupSource}:agent-inject`
              errorNote = ''
              hadHardError = false
            } else if (typeof targetAgent.steer === 'function') {
              targetAgent.steer(safeBlocks.length ? formatted + imgSuffix : formatted)
              deliveredPhysical = true
              deliveryMode = 'agent-steer-text'
              routedStatus = 'delivered'
              resolvedAgentId = actualId
              resolvedVia = `${lookupSource}:agent-steer-text`
              errorNote = ''
              hadHardError = false
            }
            if (claim && deliveredPhysical) {
              try { deps.receipts.assigned(claim) }
              catch (err) { console.warn('[chief] assignment receipt unavailable', err?.code || 'storage') }
            }
          } catch (err) {
            errorNote = String(err && err.message ? err.message : err)
            resolvedVia = `${lookupSource || 'pathB'}:error`
            hadHardError = true
          }
        }
      }
    } else {
      routedStatus = 'queued'
      deliveryMode = 'mailbox-queued'
      resolvedVia = 'silent-mailbox'
    }

    if (!deliveredPhysical && mode !== 'silent') {
      if (pathBBlocked || routedStatus === 'unrouted' || peer.kind === 'subagent') {
        routedStatus = 'unrouted'
        deliveryMode = 'unrouted'
        if (!resolvedVia) resolvedVia = 'unrouted:no_live_subagent'
        if (!errorNote) errorNote = `目标 "${peer.handle}" 无可用运行实例，消息未投递（已记为 unrouted）`
      } else {
        routedStatus = 'queued'
        deliveryMode = 'mailbox-queued'
        if (!resolvedVia) resolvedVia = 'mailbox-queued'
      }
    }

    const isHardDeliveryFailure = !deliveredPhysical && mode !== 'silent' && (routedStatus === 'unrouted' || (hadHardError && Boolean(errorNote) && resolveErrorCode !== 'session/not-found'))

    // Strict readBy invariant: NEVER mark recipient readBy unless physical delivery to a verified agent succeeded!
    const recipientMarks = (deliveredPhysical && resolvedAgentId)
      ? [...new Set([resolvedAgentId, peer.id, peer.key, peer.name].filter(Boolean))]
      : []

    const mailItem = normalizeMail({
      id: nextId('mail'),
      from: fromLabel,
      fromSession,
      fromRootId: senderRoot,
      to: peer.handle,
      toSession: peer.id || peer.key,
      toRootId: targetRoot,
      participantRoots,
      channelType,
      subject,
      text: imgCount > 0 ? `${textWithImagePaths}${imgSuffix}` : textWithImagePaths,
      imageCount: imgCount,
      mode,
      deliveredPhysical,
      routedStatus,
      resolvedAgentId,
      resolvedVia,
      readBy: recipientMarks,
      at: Date.now(),
    })

    if (recordMailbox && mailItem) {
      mutateChiefState((state) => {
        const ws = ensureWorkspace(state, auditRootId || directory.rootId)
        ws.mailbox.push(mailItem)
        if (ws.mailbox.length > MAIL_CAP) ws.mailbox = ws.mailbox.slice(-MAIL_CAP)
        if (
          channelType === 'pair'
          && senderRoot
          && targetRoot
          && senderRoot !== targetRoot
          && !String(senderRoot).startsWith('harness:')
        ) {
          const senderWs = ensureWorkspace(state, senderRoot)
          if (!senderWs.mailbox.some(m => m && m.id === mailItem.id)) {
            senderWs.mailbox.push({
              ...mailItem,
              readBy: Array.isArray(mailItem.readBy) ? [...mailItem.readBy] : [],
            })
            if (senderWs.mailbox.length > MAIL_CAP) senderWs.mailbox = senderWs.mailbox.slice(-MAIL_CAP)
          }
        }
      })
    }

    if (recordBoardLog && auditRootId) {
      const badge = mode === 'steer' ? '⚡ 插话' : mode === 'silent' ? '📌 备忘纸条' : '📨 递话'
      const logMsg = isHardDeliveryFailure
        ? `⚠️ 未送达 ${fromLabel} → ${peer.handle}（${clamp(errorNote, 110)}）：${clamp(text, 48)}${imgSuffix}`
        : `${badge} ${fromLabel} → ${peer.handle}：${clamp(text, 56)}${imgSuffix}`
      deps.appendBoardLog(auditRootId, logMsg, fromLabel)
    }

    if (mode !== 'silent' && auditRootId) {
      try {
        appendChiefAuditLog(auditRootId, {
          stage: 'mail_routing',
          decision: routedStatus === 'unrouted' ? 'blocked' : (routedStatus === 'delivered' ? 'executed' : 'queued'),
          operation: 'mail.send',
          target: peer.handle,
          reason: `kind=${peer.kind} expected=${peer.id || 'none'}@${targetRoot || 'none'} resolved=${resolvedAgentId || 'none'} via=${resolvedVia || deliveryMode}${errorNote ? ' err=' + clamp(errorNote, 90) : ''}`,
          outcome: routedStatus,
          by: clamp(fromLabel || 'agent', 40),
        })
      } catch {}
    }

    const finalOk = routedStatus !== 'unrouted' && routedStatus !== 'stale_target'
    if (deliveredPhysical && deps && deps.hostState) {
      try {
        if (!(deps.hostState.lastRelayDepthBySession instanceof Map)) {
          deps.hostState.lastRelayDepthBySession = new Map()
        }
        const depthMap = deps.hostState.lastRelayDepthBySession
        const rec = { depth: Math.max(0, Number(relayDepth) || 0), at: Date.now() }
        for (const k of [resolvedAgentId, peer.id, targetRoot].filter(Boolean)) {
          depthMap.delete(k)
          depthMap.set(k, rec)
          while (depthMap.size > 256) {
            const oldestKey = depthMap.keys().next().value
            if (oldestKey === undefined) break
            depthMap.delete(oldestKey)
          }
        }
      } catch {}
    }
    if (channelType === 'pair' && finalOk && senderRoot) {
      try { clearPeerDropState(senderRoot) } catch {}
    }
    return {
      ok: finalOk,
      ...(finalOk ? {} : { error: errorNote || '消息未能路由到已确认的目标运行实例' }),
      mail: mailItem,
      target: peer.handle,
      targetId: peer.id,
      deliveredPhysical,
      deliveryMode,
      routedStatus,
      resolvedAgentId,
      resolvedVia,
      targetKind: peer.kind || '',
      targetRootId: targetRoot,
      crossSession: Boolean(senderRoot && targetRoot && senderRoot !== targetRoot),
      savedImagePaths: safePaths,
      ...(resolveErrorCode ? { resolveErrorCode } : {}),
      ...(resolveError ? { resolveError } : {}),
      ...(isHardDeliveryFailure ? { deliveryError: errorNote } : {}),
      ...(errorNote && !deliveredPhysical
        ? {
            note: isHardDeliveryFailure
              ? `${peer.kind === 'lead' ? '未能送达主对话' : '未能送达目标'}：${errorNote}（未写入 readBy，未触发虚假投递）`
              : `目标暂未在线运行，已存入助手部协同信箱，将在其下一步自动送达（${errorNote}）`,
          }
        : {}),
    }
  }

  /* -------------------------------------------------------------------------- */
  /* KV-Cache Friendly Pre-Step Delta Note (`agent/pre-step`)                   */
  /* -------------------------------------------------------------------------- */

  async function consumePreStepDelta(deps, agent) {
    const sessionId = String(agent && agent.id ? agent.id : '').trim()
    if (!sessionId) return null
    const rootId = deps.resolveRootSessionId(sessionId, agent) || sessionId
    const identity = deps.resolveAgentIdentity(deps.runtime, sessionId, agent)
    const myHandles = new Set(
      [
        sessionId,
        identity && identity.self ? identity.self : '',
        identity && !identity.isChild ? 'lead' : '',
        identity && !identity.isChild ? '主对话' : '',
      ].filter(Boolean).map(s => s.toLowerCase()),
    )

    const inquiryLines = []
    const deltaLines = []
    let hasPriorityInquiry = false
    mutateChiefState((state) => {
      const view = clusterView(state, rootId)
      const ownWs = ensureWorkspace(state, rootId)

      // 0. Highest priority: Dual-Channel Silent Inquiry (Chief+Router & Advisor; answer without interrupting own task!)
      if (Array.isArray(ownWs.inquiries)) {
        const nowInq = Date.now()
        expireDueInquiries(ownWs, nowInq)
        for (const inq of ownWs.inquiries) {
          if (!inq || (inq.status !== 'pending' && inq.status !== 'delivered')) continue
          const tLower = String(inq.target || 'lead').trim().replace(/^@/, '').toLowerCase()
          const matchesMe = tLower === 'lead' || tLower === '主对话'
            ? sessionId === rootId && !identity?.isChild
            : myHandles.has(tLower)
          if (!matchesMe) continue

          let isReminder = false
          if (inq.status === 'pending') {
            inq.status = 'delivered'
            inq.deliveredAt = nowInq
          } else {
            const remindCount = Number(inq.remindCount) || 0
            const lastAt = Number(inq.lastRemindedAt) || Number(inq.deliveredAt) || 0
            const waitMs = Number(inq.reRemindAfterMs) >= 1000 ? Number(inq.reRemindAfterMs) : 90_000
            if (remindCount >= 1 || !lastAt || nowInq - lastAt < waitMs) continue
            inq.remindCount = remindCount + 1
            inq.lastRemindedAt = nowInq
            isReminder = true
          }

          hasPriorityInquiry = true
          const isAdvisorCh = inq.channel === 'advisor' || inq.by === 'advisor'
          const remindTag = isReminder ? ' · 温和重提(末次)' : ''
          const chTitle = isAdvisorCh
            ? `🩺 [INQUIRY #${inq.inquiryId}${inq.taskId ? ' / ' + inq.taskId : ''} · Advisor 只读通道 · 无感核查问询${remindTag} · 答复后继续原动作勿中断]`
            : `⚡ [INQUIRY #${inq.inquiryId}${inq.taskId ? ' / ' + inq.taskId : ''} · Chief+Router 通道 · 无感优先问询${remindTag} · 答复后继续原动作勿中断]`
          const replyHintLine = isAdvisorCh
            ? `  ↳ 请在当前回合顺手调用 chief_advisor({ mode: "reply_inquiry", inquiryId: "${inq.inquiryId}", text: "基于真实代码与状态的准确答复" })（亦兼容 chief_board({ action: "inquiry.reply", ... })）原路回传，然后立即继续你刚才的工作，切勿打断当前计划！`
            : `  ↳ 请在当前回合顺手调用 chief_router({ mode: "reply_inquiry", inquiryId: "${inq.inquiryId}", text: "基于真实代码与状态的准确答复" })（亦兼容 chief_board({ action: "inquiry.reply", ... })）原路回传，然后立即继续你刚才的工作，切勿打断当前计划！`
          inquiryLines.push(
            chTitle
            + `\n  问题：${inq.question}`
            + (inq.context ? `\n  背景：${inq.context}` : '')
            + `\n${replyHintLine}`,
          )
        }
      }

      // 1. Unread mailbox messages addressed to this session/handle (STRICT cluster isolation: ignore detached external peers!)
      for (const mail of view.mailbox) {
        if (mail.detachedFromCluster) continue
        if (mail.routedStatus === 'stale_target' || mail.routedStatus === 'unrouted') continue
        const mailFromRoot = mail.fromRootId || (mail.fromSession && deps.resolveRootSessionId ? deps.resolveRootSessionId(mail.fromSession) : '')
        if (mailFromRoot && !String(mailFromRoot).startsWith('harness:') && mailFromRoot !== rootId && !view.cluster.includes(mailFromRoot)) continue
        const toLower = String(mail.toSession || mail.to || '').trim().toLowerCase()
        const toHandleLower = String(mail.to || '').trim().toLowerCase()
        const shortHandleLower = toHandleLower.split('/').pop()
        const isInstanceSpecific = Boolean(toLower && toLower !== 'all' && toLower !== toHandleLower && toLower !== shortHandleLower)
        const isMine = toLower === 'all'
          || toHandleLower === 'all'
          || myHandles.has(toLower)
          || (!isInstanceSpecific && (myHandles.has(toHandleLower) || myHandles.has(shortHandleLower)))
        if (!isMine) continue
        if (mail.fromSession && mail.fromSession === sessionId) continue
        const alreadyRead = (mail.readBy || []).some(r => myHandles.has(String(r).toLowerCase()))
        if (alreadyRead) continue

        mail.readBy = [...new Set([...(mail.readBy || []), sessionId, ...(identity?.self ? [identity.self] : [])])]
        const isCrossInbound = Boolean(
          mail.fromRootId
          && mail.fromRootId !== rootId
          && !String(mail.fromRootId).startsWith('harness:')
          && mail.resolvedVia !== 'peer-drop-sync',
        )
        const replyTarget = isCrossInbound
          ? ((mail.fromSession && mail.fromSession !== mail.fromRootId) ? mail.fromSession : mail.fromRootId)
          : ''
        const replyHint = replyTarget
          ? `（原路回信请调 chief_board({ action: "mail.send", target: "${replyTarget}", text: "…" })）`
          : ''
        deltaLines.push(`- 📨 来自 **${mail.from}** 的协同来信${mail.subject ? '（' + mail.subject + '）' : ''}：${mail.text}${replyHint}`)
      }

      // 2. Newly added/updated durable facts since this session last checked
      const lastSeenFact = Number(ownWs.seenFactsAt[sessionId] || 0)
      const now = Date.now()
      if (lastSeenFact === 0) {
        // First step: freeze baseline without injecting noise if already covered, unless facts exist
        ownWs.seenFactsAt[sessionId] = now
        if (view.facts.length > 0) {
          const topFacts = view.facts.slice(-8)
          for (const f of topFacts) {
            deltaLines.push(`- 📌 团队记忆与纪律：${f.text}`)
          }
        }
      } else {
        const freshFacts = view.facts.filter(f => (f.updatedAt || f.addedAt || 0) > lastSeenFact)
        if (freshFacts.length > 0) {
          ownWs.seenFactsAt[sessionId] = Math.max(...freshFacts.map(f => f.updatedAt || f.addedAt || now))
          for (const f of freshFacts.slice(-6)) {
            deltaLines.push(`- 📌 最新记忆变更（${f.by || '助手'}）：${f.text}`)
          }
        }
      }
    })

    if (inquiryLines.length === 0 && deltaLines.length === 0) return null

    const sections = []
    if (inquiryLines.length > 0) {
      sections.push([
        '## 双通道无感问询（不中断当前步骤 · 原路回传）',
        '以下问询随当前步骤尾插送达，请按所属通道顺手回传后继续你手头原动作：',
        '',
        ...inquiryLines,
      ].join('\n'))
    }
    if (deltaLines.length > 0) {
      sections.push([
        '## DSH 助手 · 跨对话协同与记忆增量',
        '以下是自你上一轮以来收到的跨对话来信或最新团队纪律变更（仅作上下文参考与协同配合）：',
        '',
        ...deltaLines,
      ].join('\n'))
    }
    const text = sections.join('\n\n')

    return buildMessageEnvelope(
      text,
      hasPriorityInquiry ? CHIEF_INQUIRY_SOURCE : CHIEF_UPDATE_SOURCE,
      { form: hasPriorityInquiry ? 'priority_inquiry' : 'snapshot' },
    )
  }

  /* -------------------------------------------------------------------------- */
  /* Concise Structured Bullet Summary ("摘要" · 宰相简报)                       */
  /* -------------------------------------------------------------------------- */

  function readMailboxForAgent(deps, { sessionId, callerAgent, unreadOnly = false }) {
    const sid = String(sessionId || (callerAgent && callerAgent.id) || '').trim()
    const rootId = deps.resolveRootSessionId(sid, callerAgent) || sid || 'global'
    const identity = deps.resolveAgentIdentity(deps.runtime, sid, callerAgent)
    const myHandles = new Set(
      [
        sid,
        identity && identity.self ? identity.self : '',
        identity && !identity.isChild ? 'lead' : '',
      ].filter(Boolean).map(v => v.toLowerCase()),
    )

    const out = []
    mutateChiefState((state) => {
      const view = clusterView(state, rootId)
      for (const m of view.mailbox) {
        const toLower = String(m.toSession || m.to || '').trim().toLowerCase()
        const toHandleLower = String(m.to || '').trim().toLowerCase()
        const shortHandleLower = toHandleLower.split('/').pop()
        const isInstanceSpecific = Boolean(toLower && toLower !== 'all' && toLower !== toHandleLower && toLower !== shortHandleLower)
        const relevant = !sid
          || toLower === 'all'
          || toHandleLower === 'all'
          || myHandles.has(toLower)
          || (!isInstanceSpecific && (myHandles.has(toHandleLower) || myHandles.has(shortHandleLower)))
          || m.fromSession === sid
        if (!relevant) continue
        const isRead = (m.readBy || []).some(r => myHandles.has(String(r).toLowerCase()))
        if (unreadOnly && isRead) continue
        if (!isRead && sid && m.fromSession !== sid) {
          m.readBy = [...new Set([...(m.readBy || []), sid, ...(identity?.self ? [identity.self] : [])])]
        }
        out.push({ ...m, unread: !isRead })
      }
    })
    return out.slice(-25)
  }
  async function wakeLeadAfterHarnessSettlement(deps, {
    rootId = '',
    provider = '',
    label = '',
    ok = true,
    timedOut = false,
    bodyText = '',
    mailId = '',
  } = {}) {
    const rid = String(rootId || '').trim()
    if (!rid || rid === 'global') return { woken: false, reason: 'missing_root' }
    try {
      const st = loadChiefState()
      if (!isChiefSessionEnabled(st, rid)) return { woken: false, reason: 'session_muted' }
      const runtime = deps && deps.runtime
      const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      let targetAgent = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(rid) : null
      if (!targetAgent) {
        const ctrl = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null
        if (ctrl && typeof ctrl.resolveAgent === 'function') {
          try {
            const resolved = await ctrl.resolveAgent(rid)
            if (resolved && resolved.agent) targetAgent = resolved.agent
          } catch {}
        }
      }
      if (!targetAgent) return { woken: false, reason: 'no_agent' }

      const cleanProvider = String(provider || '').trim() || 'harness'
      const stateTag = timedOut ? '超时终止' : (ok ? '完成' : '异常结束')
      const wakeText = [
        `[外部 Harness 交卷 · @${cleanProvider}] 任务「${label || cleanProvider}」已${stateTag}`,
        String(bodyText || '').trim(),
        '（请基于上述外部工具结果继续推进任务或向用户汇总结论）',
      ].filter(Boolean).join('\n')
      const envelope = await buildMessageEnvelope(wakeText, CHIEF_RELAY_SOURCE, {
        senderName: `@${cleanProvider}`,
        role: 'harness_receipt',
        provider: cleanProvider,
      })

      let usedMethod = ''
      if (targetAgent.status === 'running' && typeof targetAgent.steer === 'function') {
        const r = targetAgent.steer(envelope)
        if (r && typeof r.then === 'function') await r
        usedMethod = 'agent-steer'
      } else if (typeof targetAgent.followup === 'function') {
        const r = targetAgent.followup(envelope)
        if (r && typeof r.then === 'function') await r
        usedMethod = 'agent-followup'
      } else if (typeof targetAgent.inject === 'function') {
        const r = targetAgent.inject(envelope)
        if (r && typeof r.then === 'function') await r
        usedMethod = 'agent-inject'
      } else {
        return { woken: false, reason: 'no_delivery_method' }
      }

      const resolvedId = String(targetAgent.id || rid).trim()
      if (mailId) {
        mutateChiefState((state) => {
          const ws = ensureWorkspace(state, rid)
          const mail = Array.isArray(ws.mailbox) ? ws.mailbox.find(m => m && m.id === mailId) : null
          if (mail) {
            mail.deliveredPhysical = true
            mail.routedStatus = 'delivered'
            mail.resolvedAgentId = resolvedId
            mail.resolvedVia = `harness-wake:${usedMethod}`
            mail.readBy = [...new Set([...(mail.readBy || []), rid, 'lead'])]
          }
        })
      }
      return { woken: true, method: usedMethod, resolvedAgentId: resolvedId }
    } catch (err) {
      return { woken: false, reason: String((err && err.message) || err || 'wake_failed') }
    }
  }

  return {
    deliverCrossMessage,
    deliverSinglePeer,
    consumePreStepDelta,
    readMailboxForAgent,
    wakeLeadAfterHarnessSettlement,
  }
}
