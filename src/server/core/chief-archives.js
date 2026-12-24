/**
 * chief-archives.js — 工程档案总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：chief-archives-ops.js   （整理 / 采收 / 沉淀 / 蒸馏 / 递话）
 *   - 渠道 2：chief-archives-dream.js （梦境漫游 / Wiki 编译 / 稽核 / 修剪）
 */
export {
  organizeArchivesWithChief,
  harvestTurnDetailsToArchive,
  precipitateExperienceWithChief,
  distillSessionArchivesToGlobal,
  buildChiefArchiveUpsertFn,
  relayArchivesWithChief,
} from './chief-archives-ops.js'

export {
  runManagedDreamRoam,
} from './chief-archives-dream.js'
