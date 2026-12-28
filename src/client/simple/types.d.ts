/**
 * Ambient domain types for DSH Chief core JS type-checking (`npm run check:types`).
 * Zero runtime cost — ignored by `scripts/build-client.mjs`.
 */

declare interface ReactElementLike {
  type: any
  props: Record<string, any> | null
  key?: string | number | null
}

declare interface DeliveredFile {
  relPath: string
  name: string
  size: number
  kind: string
  mtimeMs?: number
}

declare interface BoardTask {
  id?: string
  title?: string
  status?: 'todo' | 'doing' | 'blocked' | 'done' | string
  owner?: string
  planStepId?: string
  createdAt?: number
  updatedAt?: number
  [key: string]: any
}

declare interface BoardState {
  tasks?: BoardTask[]
  plan?: Array<{ id?: string; text?: string; done?: boolean; [key: string]: any }>
  cursor?: { step?: string; next?: string; blocked?: any; [key: string]: any }
  [key: string]: any
}

declare interface AdvisorConsultState {
  active?: { source?: string; id?: string; turn?: number; status?: string; stageLabel?: string; modelLabel?: string; startedAt?: number } | null
  holds?: Array<{ id?: string; reason?: string; status?: string; [key: string]: any }>
  history?: Array<Record<string, any>>
  sessionEnabled?: boolean
  [key: string]: any
}

declare interface TacticalModesConfig {
  advisorReviewEnabled?: boolean
  autoExternalHarness?: boolean
  multiSessionEnabled?: boolean
  maxInterventionTurns?: number | string
  coldResumeEnabled?: boolean
  coldResumeAutoSilent?: boolean
  coldCacheTtlMin?: number
  coldResumeMinTokens?: number
  cleanIntermediateArtifacts?: boolean
  [key: string]: any
}

declare interface ChiefMeta {
  sessionEnabled?: boolean
  permissionMode?: string
  runMode?: string
  paceMode?: string
  stopped?: boolean
  chiefName?: string
  modelRef?: string
  routerModelRef?: string
  advisorModelRef?: string
  advisorEnabled?: boolean
  advisorDisabled?: boolean
  advisorConsults?: AdvisorConsultState
  tacticalModes?: TacticalModesConfig
  pendingApprovals?: Array<Record<string, any>>
  pendingElevation?: Record<string, any> | null
  safetyGuardReminder?: Record<string, any> | null
  liveToolActivity?: {
    running?: boolean
    leadRunning?: boolean
    leadDispatchAt?: number
    lastTool?: string
    lastTarget?: string
    lastCommand?: string
    toolCalls?: number
    editedFilesCount?: number
    startedAt?: number
    updatedAt?: number
    endedAt?: number
    phases?: Array<{ key?: string; startedAt?: number; updatedAt?: number; endedAt?: number; segStart?: number; ms?: number; count?: number; lastTarget?: string }>
  } | null
  activeExternalRuns?: Array<Record<string, any>>
  contextUsage?: Record<string, any> | null
  liveTelemetry?: Record<string, any> | null
  [key: string]: any
}

declare interface ChiefSecView {
  chat?: Array<{ id?: string; role?: string; kind?: string; text?: string; at?: number; receiptEvent?: Record<string, any>; [key: string]: any }>
  peers?: Array<Record<string, any>>
  suggestions?: Array<Record<string, any>>
  hostJobs?: Array<Record<string, any>>
  deliveredFiles?: DeliveredFile[]
  safetyGuardReminder?: Record<string, any> | null
  advisorConsults?: AdvisorConsultState
  models?: { models?: Array<Record<string, any>>; [key: string]: any }
  llmLedger?: Record<string, any>
  contextUsage?: Record<string, any> | null
  liveTelemetry?: Record<string, any> | null
  [key: string]: any
}

declare interface TeamRunState {
  status?: string
  goal?: string
  startedAt?: number
  updatedAt?: number
  steps?: Array<Record<string, any>>
  [key: string]: any
}

declare interface TeamState {
  sid?: string
  run?: TeamRunState | null
  [key: string]: any
}

declare interface ResultSpec {
  kind?: string
  title?: string
  columns?: any[]
  rows?: any[]
  [key: string]: any
}

declare interface ResultOutput {
  id?: string
  sid?: string
  label?: string
  version?: number
  spec?: ResultSpec | null
  book?: { id?: string; revision?: number; [key: string]: any } | null
  direct?: { busy?: boolean; token?: string; target?: any; [key: string]: any } | null
  receipt?: string | Record<string, any> | null
  edit?: boolean
  [key: string]: any
}

declare interface ChiefView {
  sessionId?: string
  sessionEpoch?: number
  tab?: string
  open?: boolean
  dock?: boolean
  panel?: string
  convView?: boolean
  settingsOpen?: boolean
  uiSkin?: string
  hostGlass?: boolean
  uiExperienceMode?: 'simple' | 'expert' | string
  uiLangPref?: string
  fontScale?: string
  claudeFont?: string
  secInput?: string
  secBusy?: boolean
  secBusyStartedAt?: number
  dismissedWaitIds?: Record<string, boolean>
  hostPendingInteractions?: Record<string, any>
  approvalBusyId?: string
  elevationBusy?: boolean
  secPendingPrompt?: { text?: string; at?: number; sessionId?: string } | null
  secImages?: any[]
  secTarget?: string
  secMode?: string
  secQuoteTask?: any
  secLatestReply?: Record<string, any> | null
  secModelsCatalog?: Record<string, any> | null
  secView?: ChiefSecView | null
  chiefMeta?: ChiefMeta | null
  board?: BoardState | null
  c4Output?: ResultOutput | null
  c4Shelf?: Record<string, any> | null
  c4Team?: TeamState | null
  voiceModeActive?: boolean
  voiceRecState?: string
  customSkin?: Record<string, any> | null
  placementPref?: Record<string, any> | null
  notice?: string
  error?: string
  [key: string]: any
}

declare interface SimpleConsoleState {
  sessionEnabled: boolean
  isStopped: boolean
  isManaged: boolean
  autonomy: 'collab' | 'away'
  phase: 'idle' | 'running' | 'blocked' | 'done' | string
  busy: boolean
  freshTurnPending?: boolean
  advisorOn: boolean
  autoHarnessOn: boolean
  hasCustomCollab: boolean
  [key: string]: any
}

declare interface ChiefActionResponse {
  ok?: boolean
  error?: string
  notice?: string
  view?: any
  file?: { name?: string; size?: number; mime?: string; contentBase64?: string; [key: string]: any }
  [key: string]: any
}

declare interface Window {
  __ModuleLoader__?: { load: (spec: { id: string; factory: (require: (name: string) => any) => any }) => void }
  dsh?: any
  __DSH_CHIEF__?: any
}

declare interface ProcessEnv {
  [key: string]: string | undefined
}

declare var process: {
  env: ProcessEnv
  platform: string
  execPath: string
  cwd: () => string
  exit: (code?: number) => never
  argv: string[]
  versions: Record<string, string>
}

declare module 'node:fs' {
  const fs: any
  export default fs
  export const existsSync: any
  export const readFileSync: any
  export const writeFileSync: any
  export const mkdirSync: any
  export const readdirSync: any
  export const statSync: any
  export const lstatSync: any
  export const realpathSync: any
  export const unlinkSync: any
  export const renameSync: any
  export const copyFileSync: any
}

declare module 'node:path' {
  const path: any
  export default path
  export const join: any
  export const resolve: any
  export const dirname: any
  export const basename: any
  export const extname: any
  export const relative: any
  export const sep: string
}

declare module 'node:os' {
  const os: any
  export default os
  export const homedir: () => string
  export const tmpdir: () => string
}

declare module 'node:child_process' {
  export const spawn: any
  export const execFileSync: any
}

declare var Buffer: any

