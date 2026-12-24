/**
 * mission-store.js — 常驻战线（Mission）注册表总控门面（1 总控 + 2 渠道，ADR-08）
 *
 *   - 渠道 1：./mission-store-storage.js （存储持久化、跨进程锁、会话绑定与归档对账）
 *   - 渠道 2：./mission-store-views.js   （活跃脉搏、看板摘要、进站换胎交接卡与启动简报）
 */
import { createMissionStoreStorage } from './mission-store-storage.js'
import { createMissionStoreViews } from './mission-store-views.js'

export function createMissionStore(deps) {
  const storage = createMissionStoreStorage(deps)
  const views = createMissionStoreViews(deps, storage)

  return {
    missionBindingsFile: storage.missionBindingsFile,
    resolveMissionId: storage.resolveMissionId,
    getSessionBinding: storage.getSessionBinding,
    isRetiredSession: storage.isRetiredSession,
    ensureImplicitMissionForSession: storage.ensureImplicitMissionForSession,
    createStandbyMission: storage.createStandbyMission,
    bindSessionToMission: storage.bindSessionToMission,
    createIndependentMissionForSession: storage.createIndependentMissionForSession,
    renameMission: storage.renameMission,
    setMissionStatus: storage.setMissionStatus,
    removeMission: storage.removeMission,
    getMission: storage.getMission,
    listMissions: views.listMissions,
    listLiveSessionPulse: views.listLiveSessionPulse,
    findCandidateMissionsForCwd: views.findCandidateMissionsForCwd,
    buildMissionMetaForSnapshot: views.buildMissionMetaForSnapshot,
    kickoffMissionSession: views.kickoffMissionSession,
    pitStopSwapMission: views.pitStopSwapMission,
  }
}
