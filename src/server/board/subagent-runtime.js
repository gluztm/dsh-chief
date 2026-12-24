/**
 * subagent-runtime.js — 子代理运行时总控门面（1 总控 + 2 扁平渠道）
 *
 *   - 渠道 1：subagent-telemetry.js （遥测采集、树解析、工作区/上下文查询、会话压缩）
 *   - 渠道 2：subagent-actions.js   （makeChiefDeps、动作执行、回执同步、团队任务）
 */
import { createSubagentTelemetry } from './subagent-telemetry.js'
import { createSubagentActions } from './subagent-actions.js'

export function createSubagentRuntime(deps) {
  const makeChiefDepsRef = { fn: null }
  const telemetry = createSubagentTelemetry(deps, {
    getMakeChiefDeps: () => makeChiefDepsRef.fn,
  })
  const actions = createSubagentActions(deps, telemetry)
  makeChiefDepsRef.fn = actions.makeChiefDeps

  const {
    collectAgentTelemetry,
    resolveRootSessionId,
    resolveAgentIdentity,
    refreshSubagentTree,
    getSubagentRoster,
    probeSubagentSupport,
    agentOf,
    sessionOf,
    sessionName,
    dateStamp,
    transcriptTimes,
    sanitizeSubagentName,
    buildTaskDispatchBrief,
    isInternalProfileCwd,
    listWorkspaceRows,
    resolveWorkspaceIdForSession,
    getSessionCwd,
    getSessionContextBreakdown,
    linkedPeersForSession,
    executeHostSessionCompaction,
  } = telemetry
  void collectAgentTelemetry

  return {
    resolveRootSessionId,
    resolveAgentIdentity,
    refreshSubagentTree,
    getSubagentRoster,
    probeSubagentSupport,
    agentOf,
    sessionOf,
    sessionName,
    dateStamp,
    transcriptTimes,
    sanitizeSubagentName,
    buildTaskDispatchBrief,
    isInternalProfileCwd,
    listWorkspaceRows,
    resolveWorkspaceIdForSession,
    getSessionCwd,
    getSessionContextBreakdown,
    linkedPeersForSession,
    executeHostSessionCompaction,
    ...actions,
  }
}
