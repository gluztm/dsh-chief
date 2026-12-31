# `dsh-chief` 模块架构说明（开发参考）

## 从问题找到实现与验证

下表按任务过程列出关键入口。测试链接指向可检查的断言，实际宿主版本范围见 [README](../README.md#安装与兼容性)。运行方法见[贡献指南](../CONTRIBUTING.md)。

| 问题 | 先看哪里 | 验证范围 |
| --- | --- | --- |
| 换对话后如何认出原任务？ | [任务线存储与会话绑定](../src/server/board/mission-store.js) | [任务线测试](../tests/verify-v300-mission-gate.mjs)检查任务状态和摘要。 |
| 作业退出后，谁确认交付？ | [等待中心](../src/server/board/waiting-center.js)的 `reduceWaitingTimeline` 分别处理作业、交付、复核和决策。 | [回执回放](../tests/verify-v340-receipt-regressions.mjs)覆盖重试、并发作业和迟到事件。 |
| 复核限频时会复用什么？ | [顾问复核](../src/server/core/advisor-consult.js)的 `findRecentMatchingApprove` 检查阶段、时效和阻断。会话与任务分开匹配，任务复用须核对任务 ID、尝试次数和交付版本。 | [现场回归](../tests/verify-v402-field-hotfix.mjs)覆盖过期与阻断，[版本回归](../tests/verify-v403-doc-and-repo-gate.mjs)覆盖换版与重试。 |
| 界面什么时候提示用户处理？ | [精简模式状态](../src/client/simple/console-state.js)的 `deriveSimpleConsoleState` 汇总待审批、等待项和宿主提示。 | [界面状态回归](../tests/verify-v402-field-hotfix.mjs)含过期审批和压缩请求。 |
| 旧版本如何继续编辑？ | [作品库](../src/server/core/result-library.js)管理快照与版本关系。 | [隔离作品库测试](../tests/verify-v400-library.mjs)覆盖分支、回滚、冲突和重新打开。 |

工具执行前的静态检查从 [执行器](../src/server/chief-executor.js) 和 [安全模块](../src/server/safety/) 查起。文件系统权限、进程隔离和网络控制的职责见[安全政策](../SECURITY.md)。

## 模块概览

`4.0.0` 正式版（2026-12-24 发布，基于 `3.4.0` 全面重构）将前台收口为「精简模式默认全屏大屏 × 专家模式默认侧栏」双轨工作台，并完成全仓模块化拆解（<!-- auto:metrics:arch-top-metrics -->当前包含 **157 个前端 JS 模块** 与 **124 个后端 JS 模块**，**38 条** `/api/dsh-chief/*` 同源环回路由，**6 个**模型工具，**0** 外部运行时依赖<!-- /auto:metrics:arch-top-metrics -->）：

- **精简模式前端层（`src/client/simple/`，20 个 JS 模块 + `types.d.ts`）**：入口在 `home.js`，由单一权威 ViewModel `deriveSimpleConsoleState`（`console-state.js`）驱动状态展示、进度与协作控件；所有动作统一走 `callChiefAction`（`src/client/api/transport.js`，零裸 `/api/` 调用）。主要模块包括 `deliverables.js`、`direct-edit.js`、`result-card.js`、`result-library.js`、`result-output.js`、`stage-inspector.js`、`stage-visuals.js`、`team.js`、`collab-controls.js`、`composer-minimal.js`、`download-fallback.js`、`host-interactions.js`、`progress.js`、`style.js` 及 `styles/{base,cards,stage,stage-extras}.js`。精简输入框优先使用浏览器内容自适应高度，本地刷新连续输入，跨组件状态变化时再通知面板；动效遵循系统减少动态效果设置。
- **作品库与多轮转换后端（`src/server/core/result-*.js`，6 模块）**：`result-spec.js`（结构化作品规范与封装）、`result-library.js`（持久化作品库）、`result-edit.js`（局部点选修订）、`result-transform.js`（跨作品类型转换）、`result-intent.js`（约束继承与锁校验）、`result-links.js`（联动草稿与回退）。
- **语音与视觉精修（`src/client/v3/`、`src/client/`）**：经典 iOS 5 层发光丝绸声波浮层（`v3/voice-stage.js`）、可复用随时语音设置（`v3/voice-quick-settings.js`）、零依赖全字库拼音模糊音唤醒引擎（`voice-phonetics.js`）；五套主题厂牌罗盘（`v3/styles/compass.js`）、鼠标驱动光感波动场（`v3/wave-field.js`，DPR 上限 `1.25x`、闲时降帧与安静态 `0fps` 休眠）及圣诞限定装饰层（`v3/wave-holiday.js`，2027-01-04 后自动退场）；三角色模型配置收口于 `MinimalModelSelector` 弹窗，`CuiTooltipLayer` 升级至浏览器 `popover="manual"` Top Layer。
- **Poteto Gates 1–8 架构门禁（`tests/verify-v400-poteto-gate.mjs`）**：
  1. 单一请求契约（`callChiefAction`，精简层零裸 `/api/` 调用）；
  2. `simple/` 物理隔离（零退役垂类残留、零可变导出、禁止直引 `v3/styles/` 或 `v3/shell.js`）；
  3. CSS `@layer` 四层级联与 `!important` 硬预算（`simpleStyle <= 20`、`v3/styles <= 80`）；
  4. 单一权威 ViewModel `deriveSimpleConsoleState`；
  5. 结构化 `receiptEvent` 优先于旧正则回退；
  6. 单文件 `< 2,000` 行上限与拆分目录无可变导出约束；
  7. `ctx` 配置包 `<= 35` 键、`useStoreSelector` 精细订阅与 `build-client.mjs` 模块级 ESM 作用域检查；
  8. 零依赖 JSDoc/tsc 类型检查（`tsconfig.check.json`、`scripts/check-types.mjs`）。
- <!-- auto:metrics:arch-dir-dist -->**目录分布核验（`4.1.0`）：`src/server/` 共 **124** 个 JS 模块（`board`: 17、`core`: 60、`extensions`: 15、`memory`: 22、`safety`: 9、根级 `chief-executor.js`: 1）；`src/client/` 共 **157** 个 JS 模块（`api`: 9、`components`: 10、`simple`: 22、`styles`: 14、`tabs`: 31、`v3`: 57、根级: 14）**<!-- /auto:metrics:arch-dir-dist -->，另加 `simple/types.d.ts`（含 `v4.0.2` 新增 `state-archive.js` 状态瘦身与冷归档模块）。专家工作台沿用既有入口。

以下为 3.x 版本的模块分层与演进记录。

历史版本 `3.4.0` 在 `3.3.0` 基础之上新增独立等待中心与四节点委派回执状态机（`src/server/board/waiting-center.js`、`src/client/v3/waiting-center.js`），严格分离作业结束、执行者交付、复核结束、采纳或退回四个证据节点并落地六项工程不变量（复合幂等去重、官方任务可空关联、取消后迟到事件只留账不复活、重启对账显式标 `unknown`、版本单调性防旧覆新与唯一唤醒方 `singleWakeupOwner`）；延续 W-0～W-8 宿主 Monitor（`ctx.jobs`）/ 官方编队（`agentTeams`）只读融合、`.dsh-chief.json` 只紧不松仓库策略、协作护栏与控制纪元急停、独立双模型（`chief` / `advisor`）路由以及工作流评审桥接与本地注意力回执账单（以及 `M-1` 至 `M-5` 可信记忆、正向命令行白名单与 `SECURITY.md` 边界声明）。

> 想用大白话和互动动画快速看懂全部模块，可直接在线打开 [互动全景图解（GitHub Pages）](https://gluztm.github.io/dsh-chief/visual-guide.html)（离线源码见 [visual-guide.html](visual-guide.html)）。

> **依赖规范**
> 1. **依赖方向**：`index.js` ──装配──▶ `{ board-store, subagent-runtime, board-actions, board-handoff, model-tools, api-routes, runtime-hooks }` ──跨域仅走门面──▶ `chief.js` / `archives.js` ──安全执行唯一通路──▶ `chief-executor.js` ──安全内核──▶ `safety/*.js`
> 2. **边界规则**：
>    - 子模块禁止反向导入门面（`index.js` / `chief.js` / `archives.js`）。
>    - 禁止循环依赖与跨模块 `export let` / `export var` 可变导出。
>    - `safety/*.js` 仅允许相对导入 `./`，禁止依赖业务模块或 `child_process`；`chief-executor.js` 与 `safety/*.js` 受 MD5 校验保护（见 `audit-v130-redteam-boundaries.mjs` 与 `verify-chief-facade-split.mjs`）。
> 3. **构建同步**：修改 `src/client/` 下任何源码后，必须运行 `npm run build:client` 重新生成 [client.js](../client.js)（由 [build-client.mjs](../scripts/build-client.mjs) 拼装）。

---

<!-- auto:metrics:arch-sec1-heading -->

## 一、宿主装配与后端业务层（124 个后端模块，含 9 个安全模块）

<!-- /auto:metrics:arch-sec1-heading -->

> 指标由 [sync-doc-metrics.mjs](../scripts/sync-doc-metrics.mjs) 自动与源码同步并在 CI 中校验（`npm run check:docs`）。

### 1. 宿主装配入口与看板 / 工具 / 路由 / 外设外延（`index.js` + 拆分模块）

- **`index.js`（DI Hub，保留 6 项公开导出）**
  - 持有进程唯一 `hostState`（含 `activeAutoContinue`、`subagentRootMap`、`extensionBus`、`coldCompactInFlight` 与纯内存零写盘 `liveToolActivity` 脉搏 Map 等）与 `deps` 总线，按序装配工厂模块并对外转调：`apply`、`resolveWorkspaceIdForSession`、`getSessionCwd`、`executeHostSessionCompaction`、`deployStateToTargetChief`、`transferChief`。
  - 避免多实例各自持锁导致状态冲突。
- **`board-schema.js` & `board-store.js` & `mission-store.js` & `subagent-runtime.js`**
  - `board-schema.js`：维护常量、字段长度上限（`BODY_LIMIT` 等）、任务 DAG 归一化、工作流进度推演、`normalizeCursorBlocked`、`emptyBoard` 与版本标识 `BACKEND_BUILD`（与 `package.json` 自动校验对齐）。
  - `board-store.js`：负责看板 JSON 文件缓存、跨进程 `O_EXCL` 文件锁与带 `threadId` 的原子重命名写盘，自动合并全局红线 `pinnedBounds`；`sessionBoardFile` 支持按 `resolveMissionId` 解析常驻任务线载体。
  - `mission-store.js`（`v3.0.0` 新增 `ADR-08`）：维护 `%DSH_HOME%/chief/mission-bindings.json` 指针绑定表，实现物理执行尺（`resolveRootSessionId`）× 逻辑资产尺（`resolveMissionId`）双寻址、单活会话锁（退役会话写拒绝与只读锁定）与「在新对话中继续 `pitStopSwapMission`」（原位零拷贝切换 `@lead` 并落盘交班卡），绝不改动 `%DSH_HOME%/sessions/*.jsonl`。
  - `subagent-runtime.js`：解析子代理树谱系、工作区 `cwd` / `workspaceId`、会话 Token 用量（精确在 `compaction/summary` / `compaction/applied` 边界截断历史 `usage` 扫描，防止压后虚高）；`executeHostSessionCompaction` 优先走原生 `commands:/compact` 并回退 `compaction.compactNow`，将宿主温和跳过提示（`could not produce a useful/smaller summary` 等）归类为 `noop` 避免误报红框。
- **`board-actions.js` & `board-handoff.js`**
  - `board-actions.js` 处理任务、计划、边界、档案、记忆写操作及单条边界「暂挂」；`board-handoff.js` 生成长程交接单并支持跨会话部署。
- **`api-routes.js` & `api-handlers-{board,chief,ext,portability,v260,v300}.js`**
  - `api-routes.js` 注册全部 38 条 `/api/dsh-chief/*` 同源 HTTP 路由（含 `v3.0.0` `/missions` 与 `/stt/probe`；统一声明 `kind: 'exact'` 与 `auth: 'required'`），入口首行执行 `if (!guard(req, res)) return` 并实现跨代 fail-closed 三级鉴权（`WebServer` 3rd-arg `peer` → `connection.requestRejection` → `connection.admit` + `webCtx.root` 兜底探测，异常一律 `401/403`）；`api-handlers-board.js` 通过 `/snapshot` 只读附带 `chiefMeta.liveToolActivity`、`missionMeta`、`stt`（脱敏只进不出）、压缩状态与待审队列；`api-handlers-v300.js` 承担任务线管理/接力切换与开放 STT 在线连通探测（含端点切换密钥隔离）。
- **目录结构补充（`v3.1`–`v4.0.3`）**：`src/server/board/` 另含 `waiting-center.js`（四节点委派回执与六项工程不变量）、`turn-receipts.js`（回合回执状态机）、`attention-ledger.js`（本地注意力账单）与 `workflow-review-bridge.js`（工作流评审桥接）；`src/server/extensions/` 另含 `host-jobs-monitor.js`（`ctx.jobs` 只读融合）、`host-teams-bridge.js`（官方 `agentTeams` 只读融合）与 `repo-policy-loader.js`（`.dsh-chief.json` 只紧不松仓库策略）；根目录 [scripts/sync-doc-metrics.mjs](../scripts/sync-doc-metrics.mjs) 负责全仓文档指标自动同步与 CI 校验。
- **`model-tools.js` & `runtime-hooks.js`**
  - `collectFieldSnapshot` 按根会话汇总看板、`agentTeams.listTasks`、子代理与 Monitor。每类最多 8 条明细，另附统计、可用性和风险告警。快照不包含作业原始日志。普通 Chief 对话、自动巡检、Router 与 Advisor 共用这一采集函数。同次内部送审复用同一份快照。
  - Router 命中硬规则时先送审，再由 Chief 综合。主动送审时 Chief 可以先返回 `REQUEST_ADVISOR`，普通对话用单字段 `advisorReview` 请求。每次只允许一次内部送审，复核只返回文字，不能派发工具。相同现场和请求短时复用结果。顾问停用、超时、节流或输出无法解析时不推定通过。
  - `advisorHolds` 按工作区和任务保存严重问题，两个模型工具的 `report_task` 共用完成检查。取消不受影响。解除已有阻断需要同一任务的非空补证及终检明确通过，不接受截断结果或仍有核查请求的答复。
  - 注册 `chief_board`（含 `chief.consult` 兼容入口）、`chief_advisor`（独立轻量顾问会诊 `mode="consult"` + 正向支持请求 `mode="request_support"`）、`chief_memory`、`chief_boundaries`、`chief_handoff`、`chief_router` 6 个模型工具；`runtime-hooks.js` 注册 Cordis `apply(ctx)` 生命周期钩子，在 `tools/pre-execute` 校验 `sessionEnabled` 与 `safetyGuardEnabled` / 物理驻墙（仅对顾问 `consult` 与路由 `route` 两种默认咨询模式直接放行，答复、报结、支持和请示进入常规检查），在 `session/event`（严格位于 `isSessionActive` 放行后）记录纯内存 `liveToolActivity` 脉搏与压缩落盘时间戳 `lastCompactedAt` / `lastCompactedSeq`，跟踪 `approval/request` 与 `user-questions/request` 外部等待态，并在异常/拦停/完工节点联动语音播报与远程传呼。
- **扩展能力模块（`v1.8` – `v2.6`）**
  - `chief-tts.js` & `chief-stt.js` (`v3.0.0` `ADR-09`) & `voice-inbox.js`：多引擎语音合成与开放语音识别路由（支持 `auto` 回落链 / `dsh-local` / `openai-compatible` / `local-http` / `deepseek` / `extension` / `browser`，支持 `wakeSeparateEngine` 唤醒轻量独立分流、静音 WAV 在线探测与 `SecretRedactor` 只进不出脱敏）、口语脱敏、叫名唤醒及 `~/.dsh/chief/voice-inbox/` 语音手记收件箱。
  - `remote-pager.js`：6 通道手机远程传呼（飞书 / 钉钉 / 企业微信 / Telegram / Discord / 自定义 Webhook），带密钥脱敏、HMAC 签名与防刷屏冷却。
  - 规则包由 DIY 工坊按需导入。工坊和规矩页共用同一份规则，按 ID 删除，启动时不补装旧预设。
  - `chief-theme-diy.js` & `github-star.js`：AI 主题配色生成与服务端 `~/.dsh/chief/` 多端同步、实时 GitHub Star 计数与 `gh` CLI 直连点星。
  - `external-memory.js` / `external-memory-connectors.js` / `external-memory-studio.js`：参谋专属 `MEMORY.md`（含 `sup=<id>` 演进标记、`vibe` 卫星类别、`src`/`w` 源与权重标记及 200 行索引封顶）+ 5 维画像 + 艾宾浩斯曲线、OpenAI/Ollama/Gemini 三协议向量客户端，以及 `mcp-http` / `chief-http` / 只读 Obsidian / `cordis-provider` 桥接（严格对 `@lead` 0 字节隔离）。
  - `portability-{zip,redactor,bundle}.js`：零依赖 ZIP 编解码、`SecretRedactor` 防泄露脱敏、三域体检快照、4 步安全导入与 3 份自动回滚，并集成 `collectFootprintCheckup` 轻量体积体检。
  - `hygiene-cold-compact.js` & `hygiene-subagent-retire.js`：隔夜冷对话三阶段压缩（严格保护热 KV 前缀缓存、压缩边界 `inspectPostCompactionState` 防重、极短消息区 `<12K` 保护、冷却时间持久化；先 `toolResultPruner` 剪枝 → 抢救档案柜 → 宿主合规 `/compact`）与已完成冷子代理零破坏自动归档（支持任何上下文压缩成功后联动收纳，绝不动 `%DSH_HOME%/sessions/` 原生 JSONL）。
  - `extension-bus.js`（`dsh-chief.extension/v1`）：Phase 2 Core 双管道扩展总线（卫星注册表与总闸 `allDisconnected`、Pipe A 工程白名单 + `600ms` 熔断 + SHA-1 去重 + `1500/3000T` 截断、Pipe B `chiefPersona` 配额/降级与 `vibe` 隔离写入、15 类脱敏 `chiefEvents` 含 `chief:mission-switched`/`chief:mission-swapped`、`registerSttProvider` 语音拓展点与 `presenceMode` 推导；公共 DIY 契约冻结于 [docs/contracts/](contracts/README.md)）。

---

## 二、安全内核与执行层（`chief-executor.js` + `safety/` 9 模块）

- **`safety/`（9 个无业务依赖模块，与 `chief-executor.js` 共受 MD5 锁）**
  - `safety/audit-log.js`：写入只追加审计日志 `chief-audit.jsonl`，自动将疑似凭据脱敏为 `[REDACTED]`。
  - `safety/command-analyzer.js`：命令规范化、复合管道分段与内联脚本载荷提取（`node -e` / `python -c` / `pwsh` / `iex` + Base64）。
  - `safety/guard-walls.js`：维护 `~/.dsh/chief/guard-walls.json`（`global` / `workspace` / `paused`），提供 `verifyBoundsWriteAuth` 与 `evaluatePreExecuteDefense`（先判用户手工物理驻墙，再读 `safetyGuardEnabled` 决定是否执行内置硬规则）。
  - `safety/path-guard.js`：工作区真实路径与多级未建目录校验、Symlink/Junction 检测、Windows 保留设备名/ADS 流拦截与 `HUMAN_BOUNDS_CONFIRM_TOKEN` 校验。
  - `safety/invariant-guards.js`：高危命令、`isDestructiveShellCommand`（剥离非可执行 heredoc 与只读 `grep`/`git log/commit` 分段）、凭据路径与工作区越界检查；支持接收 `safetyGuardEnabled` 开关控制内置规则放行。
  - `safety/policy-plugin.js`：只紧不松 JSON 策略插件校验，拒绝试图削弱内置防线的键。
  - `safety/policy-engine.js`：四档 `role + capabilities` 能力解析与单次授权 `capabilityScope` 防复用。
  - `safety/tool-gate.js`：串联 `Hard Guard -> Guard Walls -> Policy Plugin -> Role+Capabilities -> CapabilityScope` 的统一入口。
  - `safety/index.js`：安全内核统一导出入口。
- **`chief-executor.js`**
  - 对外沙箱与工具执行门面（唯一允许调用 `node:child_process`），承担工具描述、DSML/XML 清洗、物理驻墙检验、L2/L3 懒介入派单给 `@lead` 与 `runChiefAgenticLoop`。

---

<!-- auto:metrics:arch-sec3-heading -->

## 三、参谋长核心引擎、状态、作品与督导层（`src/server/core/` 60 模块，含 `chief.js` 67 项门面导出）

<!-- /auto:metrics:arch-sec3-heading -->

- **`chief.js`（纯门面，严格保持 67 项导出）**：聚合以下单向 DAG 分层模块（位于 `src/server/{core,board,memory}/`）：
  - **`state-schema.js` / `schema-{media-ext,text-utils}.js` & `state-media.js` & `chief-state.js` / `state-config-ops.js` (L1)**：状态结构标准化（含 `chatterMode` 全局 3 档交互频率、`advisorEnabled` / `advisorDefaultModelRef` / `advisorDisabled` / `advisorContextTier` / `advisorVision` 三层顾问配置及 `__none__` 无损留存、`support_request` 正向支持建议）、媒体持久化与 `chief-state.json` `O_EXCL` 互斥锁管理；支持 `sessionEnabled` / `defaultAutoEnableSessions`、人类专控 `globalSafetyGuardEnabled`、3 档情景预设、`taskLedger` / `llmLedger` / `managedRun` 熔断及 `alertEvents`（5s 去重 + 20 条上限）。
  - **`chief-models.js` (L2)**：可用模型目录缓存、失败冷却队列、`llm.resolveModelInfo` 能力自适应、`allowFollowFallback` 独立顾问保护（超时 `timeoutMs` 可配、禁止代答）、Token 预算核查与 `ctx.llm` 调用。
  - **`network-harness.js` & `chief-network.js` (L3) & `chief-view.js` (L4)**：免 `ccSwitch` 探测并派发本机 `Codex` / `Claude Code`（`pair` 渠道 + 虚拟根）、跨窗口信封与邮箱管理、待命池过滤及 `getChiefView` 六行态势汇总。
  - **`chief-archives.js` (L5) & `chief-compaction.js` (L6) & `memory/{memory-retrieval,memory-lifecycle,dream-consolidation,memory-sop-reuse}.js`**：回合收割、经验沉淀、托管后台「🌙 梦境漫游 3.0」（真值/索引分离、软归档、融合检索、来源分级与生命周期折半、`整合 N` 原子回滚及轻版 `slot: sop:*` 候选规程提炼），以及空闲等待、Token 测算和抢救压缩。
  - **`turn-digest.js` & `advisor-consult.js` & `command-helpers.js` / `command-ops.js` / `command-{prompt-builder,post-actions}.js` / `chief-commands.js` (L7)**：无环对话摘要提取（含多模态图片与 `stripUndefinedDeep`）、独立顾问会诊引擎（`consultChiefAdvisor`，5 分钟限时、`AbortController` 即时取消、`truncated` 截断标示、fail-open 及 `/advisor` 零消耗斜杠指令）与 `submitAdvisorSupportRequest` 正向支持通道、自然语言指令解析（`askOrCommandChief`）、双通道档案注入、思考强度调控与 `lockedModelEfforts` 锁定校验。
  - **`chief-approvals.js` (L8) & `chief-review.js` / `review-helpers.js` (L9)**：建议卡与一站式批量执行、`payloadHash` 核验、审批后自动续跑恢复，以及基于 `runMode` (`off`/`patrol`/`managed`) 的巡检、首尾初心摘要与 4 项审稿纪律、3 档 `chatterMode` 旁白与 5 条件自动休眠守护。
  - **`state-archive.js` & `simple-router.js` & `delivered-files.js` & `evidence-provenance.js` & `collab-guardrails.js` & `team-*.js`**：`state-archive.js`（`v4.0.2` 新增）负责 `chief-state.json` 紧凑序列化、磁盘侧 `resumeTasks` 去重与超期非保护历史会话原子冷归档（按需透明读回）；`simple-router.js` 与 `delivered-files.js` 支撑精简模式意图分发与成品文件定位；`evidence-provenance.js`、`model-tier-router.js`、`native-team.js`、`collab-guardrails.js` 与 `team-{checks,constraints,run}.js` 支撑四源同快照复核、双模型路由与控制纪元急停；`result-{spec,library,edit,transform,intent,links}.js` 构成作品库与多轮转换后端。
  - 辅助模块：`auto-continue.js`（适配 DSH 紧凑流终态识别）、`digest.js`、`handoff.js`、`idle-guard.js`。

---

<!-- auto:metrics:arch-sec4-heading -->

## 四、三层工程档案与记忆演化层（`src/server/memory/` 22 模块，含 `archives.js` 42 项门面导出）

<!-- /auto:metrics:arch-sec4-heading -->

- **单向依赖 `archive-dossiers.js` / `dossier-{ranking,mutations}.js` → `archive-precipitated.js` → `archive-cabinets.js` → `archive-core.js`（外部只走 `archives.js` 42 项导出）**：
  - `archive-core.js`：统一管理锁集合、缓存、`DESKTOP_TOKEN_BUDGET` / `DESKTOP_MAX_ITEMS`、密钥脱敏 `[REDACTED]`、CJK+Latin 双语 BM25 检索引擎（含 `supersededBy` `0.35×` 降权与 `wiki` 加权）、`dossierKind` / `compiledFrom` 及 `history[]` 版本快照数据结构。
  - `archive-cabinets.js`：多柜注册与旧版数据迁移。
  - `archive-precipitated.js`：冷藏冷库管理，未人工翻出恒保持 0 字节隔离。
  - `archive-dossiers.js` & `dossier-{ranking,mutations}.js`：三层卷宗 CRUD、谁在看计算（`computeArchiveViewerStatus`）、`[[双链]]` 解析与失效预警、`supersede` / `mergeDossiers`、`rollbackHistory` 无损回滚及认知桌面容量与元数据估算。
  - **可信记忆演化与外部桥接（`memory/` 其余模块）**：`memory-retrieval.js`（`min-max`+MMR 融合检索）、`memory-lifecycle.js`（来源分级与折半衰减）、`dream-consolidation.js`（梦境 3.0 原子回滚）、`memory-sop-reuse.js`（轻版 `slot: sop:*` 候选规程复用），以及 `external-memory-{connectors,studio}.js`、`extmem-{builtin-crud,builtin-format,discovery,http-connector,markdown-vault,mcp-connector}.js`、`digest.js`、`memory.js`。

---

<!-- auto:metrics:arch-sec5-heading -->

## 五、客户端 ES Module 结构（`src/client/` 157 模块 → `client.js`）

<!-- /auto:metrics:arch-sec5-heading -->

由 [build-client.mjs](../scripts/build-client.mjs) 按拓扑顺序打包为单文件 [client.js](../client.js)<!-- auto:metrics:arch-sec5-ver -->（`157` 模块，`package.json`、`board-schema.js` 与 `src/client/constants.js` 统一对齐 `4.1.0`）<!-- /auto:metrics:arch-sec5-ver -->，含 `simple/` 双轨成品台、`v3/wave-field.js` & `wave-holiday.js` 光感物理背景、`v3/voice-quick-settings.js` 随时语音设置与 `voice-phonetics.js` 全字库模糊音唤醒。

- **宿主入口与语音基础**：`entry.js`（注册右侧栏、主页面及 `13` 个 UI 槽，带 `sidebarRightTabs` 热重载防重注册容错）、`react-runtime.js`、`constants.js`、`i18n.js`（`zh/en` 切换）、`store.js`（唯一客户端可变状态，含 `archiveInFlightScopes` 按作用域并发刷新锁与宿主毛玻璃持久化）、`utils.js`、`notify.js`、`report.js`、`custom-theme.js`（WCAG 双模派生 + 社区配色 + JSON 导入导出 + 服务端同步）、`tts.js`（跨热重载/标签页全局音频互斥协调器）与 `voice-recorder.js`（去直流/增益归一化、600ms 自适应预录 VAD 与三层唤醒匹配）。
- **通信与样式**：`api.js` + `api/{archives,board,chief,transport,v300}.js`（含 `api/chief/{advisor-portability,approvals-team,extmem,voice-pager}.js` 拆分、`setBoundScope` 规矩三态切换、L0 巡检只读明示，及 `/missions` 任务线管理/接力切换与 `/stt/probe` 在线探测调用）；`styles.js` + `styles/{archives,base,bubble,chief,extmem,modals,skins,tasks-flow,theme,tts,v180}.js` 及 `styles/skins/{flow-bento,palettes,surfaces}.js`（遵循 `<head>` 单例按序注入、`hostGlass`/`Glass` 单通道静态 `::before` 毛玻璃及 `[data-status="waiting"]` 琥珀排队态配色）。
- **组件与弹窗**：`components/{common,modals,Panel,PortabilityPanel}.js` + `components/modals/{intervention,pickers,safety,theme-diy,workflow}.js`（含模型选择器互补与隐私提示、顶栏昵称摸头/版本号/极简星星及合一主状态胶囊、三域迁移与排障导出/Dry-Run 预览/3 槽回滚面板，以及 `Alt+K` 极速搜索与命令面板）。
- **V3 五套主题与样式层（`v3/`，57 模块）**：新增任务线视图/认领条/「在新对话中继续」弹窗（`mission-room` 与 `mission/{banner-and-swap,command-room-view}.js`）、等待中心与回执摘要（`waiting-center`、`receipt-summary`、`advisor-turn-tail`）、底层变速减速光学波动场（`wave-field.js`、`wave-holiday.js`）、指南针装饰体系（`styles/compass.js`）、零侵入阻断队列坞（`blocker-bar`）、零依赖原生渲染（`markdown`）、Top-Layer `CuiTooltipLayer`、开放 STT 5 引擎 + 唤醒分流 + 实时探测配置栏（`stt-settings`），以及 `diy/`、`shell/`、`styles/{core,tactile,voice-settings}/` 等细粒度拆分目录；旧版独立 `theme-pickers.js` 与 `tabs/archives*.js` 已收口移除，主题切换统一归入设置页皮肤中心与 DIY 工坊。
- **页签视图（`tabs/`，31 模块）**：`tabs/{chief,chief-composer,chief-tactical-menu,chief-voice-controller,tasks,tasks-flow,tasks-widgets,peers,extmem,extmem-starfield,extmem-starfield-shared,extmem-starfield-2d,extmem-starfield-3d,extmem-starfield-engine,extmem-studio,boundaries,plan,settings}.js` 及拆分目录 `tabs/{chief,extmem,peers,settings,tasks-flow}/*`、`v3/docs-view.js`、`v3/docs-subviews.js`（`主页 / 任务 / 协同 / 资料 / 记忆` + `边界 / 设置`）。
