# 通用运维卫星契约：`dsh-chief.ops-provider/v1`

> **状态**：定案锁定（规划于 `dsh-chief v4.1.0` 期间，不改动 `v4.1.0` 业务代码）  
> **联合发版排期**：**`dsh-chief v4.2.0` + `@gluztm/dsh-guard v2.10.0`** 联合发版并完成联调压测后，再同步将 `@gluztm/dsh-guard` 重新上架 `dsh-chief-hub`。  
> **归属体系**：`dsh-chief.extension/v1` 横向增量能力子契约（沿用 [stt-provider-v1.md](./stt-provider-v1.md) 的 `register*Provider` 注册范式，详见 [extension-v1.md](./extension-v1.md)）。

---

## 1. 契约定位与排期定案

- **通用能力抽象**：契约 ID 为 `dsh-chief.ops-provider/v1`。`dsh-chief` 按 `capabilities` 发现并调度优先级最高（`priority` 数值最小）的可用运维卫星，**严禁在宿主核心中写死 `dshGuard` 特例**。
- **产品定位与分工**：运维卫星作为 `dsh-chief` 的「底座听诊器 + 可逆自愈机械臂」后台运行；用户无需打开卫星侧边栏即可在 `dsh-chief` 对话与白话确认弹窗内完成底座感知、故障分锅与可逆治理。与桌宠等陪伴卫星正交互补。
- **双向零耦合与安全铁律**：
  1. **未装零开销**：未安装任何运维卫星时，`dsh-chief` 各挂载点 O(1) 早退，保持 0 字节零开销；运维卫星脱离 `dsh-chief` 独立安装时照常工作。
  2. **零外部依赖 & 锁定安全内核 0 触碰**：不新增任何 npm 运行时依赖，不修改 `src/server/safety/*` 与 `src/server/chief-executor.js` 共 10 个 MD5 锁定文件。
  3. **严禁静默改底座**：任何 L1/L2 配置写入必须经人工白话确认弹窗显式点击批准，L3 `chief` 权限档亦不得豁免。
  4. **严格服从总闸与勿扰态**：受 `dsh-chief` 卫星总闸（`allDisconnected` / `disabledSatellites`）与勿扰模式（`presenceDnd`）统一约束。

---

## 2. 运行时注册与向后兼容（`registerOpsProvider`）

运维卫星在插件 `apply(ctx)` 中通过 Cordis 注入 `dshChief` 后注册运维能力，**必须先检测方法存在性**以兼容低版本 `dsh-chief`：

```js
// 外部运维卫星插件（如 @gluztm/dsh-guard v2.10.0）
export const inject = ['dshChief']

export function apply(ctx) {
  const chief = ctx.dshChief
  if (!chief) return

  // 1. 先按 dsh-chief.extension/v1 注册卫星身份
  chief.registerSatellite({
    id: 'dsh-guard',
    name: 'DSH Guard',
    version: '2.10.0',
    description: 'DSH 运行时底座体检、故障分锅与可逆自愈卫星',
    capabilities: ['health-summary', 'usage-telemetry', 'routing-audit', 'change-plans', 'escalation-tickets'],
    settingsSlot: 'chief.settings.extensions',
  })

  // 2. 向后兼容：仅在宿主支持时注册 dsh-chief.ops-provider/v1
  const unregisterOps = typeof chief.registerOpsProvider === 'function'
    ? chief.registerOpsProvider({
        id: 'dsh-guard:ops',
        satelliteId: 'dsh-guard',
        apiVersion: 'dsh-chief.ops-provider/v1',
        priority: 20, // 数值越小优先级越高
        capabilities: ['preflight', 'mcp-probe', 'log-radar', 'change-plan'],
        getPreflightSummary,
        probeMcp,
        getLogRadar,
        draftChangePlan,
        executeApprovedPlan,
        cancelChangePlan,
      })
    : () => {}

  ctx.effect(() => () => {
    unregisterOps()
    chief.unregisterSatellite('dsh-guard')
  })
}
```

### 通用调用约定

- **全异步 & 支持取消**：6 个方法均为异步函数，接收 `(params?, signal?)`，其中 `signal?: AbortSignal` 用于超时取消与优雅收尾。
- **统一响应信封**：一律返回 `{ ok: boolean, code?: string, message?: string, ... }`，**绝不向宿主抛出未捕获异常**。
- **生命周期自动回收**：调用 `chief.unregisterSatellite(id)` 时，总线自动同步回收该 `satelliteId` 名下的 `opsProviders`、`contextProviders` 与事件订阅。
- **卫星自有服务向后兼容**：`@gluztm/dsh-guard` 继续保留原有 `ctx.provide('dshGuard', guardService)`（`dsh-guard.service/v1`），不影响既有消费方。

---

## 3. Pipe A 高信号静默约定

运维卫星的 Pipe A 上下文提供器（如 `dsh-guard:status`）沿用 [extension-v1.md](./extension-v1.md) 约束：**600ms 硬超时**、连续失败 **3 次熔断 60s**、出站/入站密钥过滤。

1. **禁止热路径慢操作**：严禁在 Pipe A `collect()` 中发起实时端口探测或全量日志文件扫描；只能读取内存缓存与增量投影。
2. **常态 0 字节注入**：无新增高信号异常时**必须返回 `{ text: '' }`**，保护主模型 prefix-cache 不被常驻噪音打穿。
3. **4 类高信号触发条件**（命中才输出，单次文本 `<= 280` 字符且全量脱敏）：
   - 新增 MCP 探活失败；
   - 24h 日志雷达新爆高频报错（含最近请求错误码如 `429` / `5xx` 通道聚合异常）；
   - **`context` 开机上下文负荷超硬水位（如 `>= 32,000` tokens）或较历史基线显著突增**（常态轻微波动不告警）；
   - 24h 消费/用量异常突增。
4. **静音表并集一致性（硬约定）**：卫星本地静音表（如已知常驻单条缺失凭据键、用户显式忽略项）与 `dsh-chief` 传入的 `mutedFingerprints` **必须取并集**，确保 Pipe A 与 `getPreflightSummary` 静默口径完全一致。

---

## 4. 6 个核心方法最小接口契约

| 方法 | 硬超时 | 返回体积上限 | 写入性质 |
| :--- | :---: | :--- | :--- |
| `getPreflightSummary` | `1,200ms` | `alerts <= 6` 条；单条 `detail <= 160` 字 | 只读（优先读缓存） |
| `probeMcp` | `3,000ms`（单条 `<= 1,200ms`） | `results <= 24` 条 | 只读、SSRF 安全 |
| `getLogRadar` | `2,000ms` | `signatures <= 10` 条；单条 `sample <= 180` 字 | 只读、强制脱敏 |
| `draftChangePlan` | `2,000ms` | `diffPreview <= 8` 行；每行 `<= 140` 字 | Dry-Run（仅写待审变更单，不改目标配置） |
| `executeApprovedPlan` | `8,000ms` | 单条回执（`message <= 220` 字） | 原子执行（前序快照 + 互斥锁） |
| `cancelChangePlan` | `1,000ms` | 单条状态回执 | 仅变更单状态收敛 |

### 4.1 `getPreflightSummary(params?, signal?)`

用于场景 2（切入托管/长任务开工前静默体检）及按需状态检查。

- **入参**：
  ```ts
  {
    target?: 'web' | 'desktop',        // 省略则取当前活跃 profile
    force?: boolean,                   // 是否跳过短缓存
    mutedFingerprints?: string[],      // chief 侧静音指纹（须与卫星本地静音表取并集过滤）
  }
  ```
- **返回**：
  ```ts
  {
    ok: true,
    target: 'web' | 'desktop',
    checkedAt: string,                 // ISO-8601
    status: 'ok' | 'warn' | 'critical',
    alerts: Array<{
      fingerprint: string,             // 稳定问题指纹，用于冷却与静音去重
      severity: 'warn' | 'critical',
      category: 'mcp' | 'context' | 'links' | 'logs' | 'usage',
      title: string,
      detail: string,                  // <= 160 字，已脱敏
      suggestedOp?: { operation: string, params: Record<string, unknown> } | null,
    }>,                                // <= 6 条
    contextSummary: {
      level: string,
      estimatedBaseTokens: number,
      baselineTokens?: number,
      deltaRatio?: number,
    },
  }
  ```
- **约束**：
  - `alerts` 必须按「卫星本地静音表 ∪ `mutedFingerprints`」统一过滤，与 Pipe A 保持同一套静默口径。
  - `context` 类高信号告警仅在达到硬水位（如 `estimatedBaseTokens >= 32000`）或较历史基线显著突增时触发，避免低水位误报。

### 4.2 `probeMcp(params?, signal?)`

用于场景 1（工具/MCP 连续超时或报错时自动分锅）。

- **入参**：
  ```ts
  {
    target?: 'web' | 'desktop',
    serverIds?: string[],              // 精准点探指定 MCP，分锅优先传报错目标
    timeoutMs?: number,                // 单条目超时（服务端封顶 1,200ms）
  }
  ```
- **返回**：
  ```ts
  {
    ok: true,
    target: 'web' | 'desktop',
    checkedAt: string,
    total: number,
    activeCount: number,
    unhealthyCount: number,
    truncated?: boolean,               // 命中总预算提前返回时为 true
    results: Array<{
      id: string,
      serverName: string,
      transport: string,
      status: string,
      healthy: boolean,
      latencyMs?: number,
      errorCode?: string,
      detail: string,
    }>,                                // <= 24 条
  }
  ```
- **约束**：
  - **SSRF 安全**：仅允许探测本机回环地址（`127.0.0.1` / `localhost` / `::1`）TCP 端口可达性，以及 `stdio` 可执行命令/脚本路径的静态存在性；远端 URL 跳过探测，**严禁执行第三方代码**。
  - **必须并行探测**：严禁串行 `for ... await` 循环。推荐有限并发（`concurrency = 4`），支持 `serverIds` 精准点探，并响应 `AbortSignal`；达到 3,000ms 总预算时立即返回已完成结果并标记 `truncated: true`。

### 4.3 `getLogRadar(params?, signal?)`

用于场景 1（快速区分「业务代码问题」还是「本地运行时/模型通道底座问题」）。

- **入参**：
  ```ts
  {
    hours?: number,                    // 默认 24，范围 1..72
    maxGroups?: number,                // 默认 6，范围 1..10
    sinceIso?: string,
    components?: string[],
  }
  ```
- **返回**：
  ```ts
  {
    ok: true,
    checkedAt: string,
    hoursWindow: number,
    errorCount: number,
    warnCount: number,
    uniqueCount: number,
    signatures: Array<{
      signature: string,
      severity: 'error' | 'warn',
      component: string,
      count: number,
      firstSeen: string,
      lastSeen: string,
      sample: string,                  // <= 180 字，强制脱敏
      suggestion: string,
    }>,                                // <= 10 条
    requestErrors?: {                  // 可选：最近请求错误码通道聚合
      windowMinutes: number,
      total: number,
      byCode: Array<{
        code: string,                  // 如 '429' | '502' | '503' | 'timeout'
        channel?: string,              // 模型/路由通道标识（脱敏）
        count: number,
        lastSeen: string,
        suggestion?: string,
      }>,
    },
  }
  ```
- **约束**：
  - **`requestErrors` 可选附带**：用于补齐 DSH `0.4.0` 桌面版常态不写 `~/.dsh/logs` 时的盲区，通过聚合最近请求错误码（如 `429` / `5xx` 通道）避免故障分锅空转。
  - 所有日志 `sample`、通道标识与本地目录路径必须先完成凭据与家目录脱敏。

### 4.4 `draftChangePlan(params, signal?)`

Dry-Run 起草 L1/L2 可逆变更单，**绝不修改目标配置文件**。

- **入参**：
  ```ts
  {
    operation: string,                 // 必须在下方 9 项白名单内
    target?: 'web' | 'desktop',
    params?: Record<string, unknown>,
    reason?: string,
    requestedBy?: 'dsh-chief',
    idempotencyKey?: string,           // 防重幂等键
    ttlMinutes?: number,               // 默认 30，范围 5..120（与 chief 审批 TTL 对齐）
  }
  ```
- **操作白名单（9 项 L1/L2 可逆操作）**：
  - `scene-apply`
  - `toggle-entry`
  - `mcp-timeout`
  - `routing-toggle-model`
  - `routing-tune`
  - `snapshot-create`（`tier: 'L1'`, `requiresRestart: false`，纯创建基线快照）
  - `snapshot-restore`
  - `storage-recycle`
  - `repair-links`
  > 5 类带外重操作（`process-unlock`、`cold-package-op`、`vault-dpapi`、`runtime-upgrade`、`host-restart`）**严禁**进入 `draftChangePlan`，继续严格走 `escalation-tickets` 带外工单。
- **返回**：
  ```ts
  {
    ok: true,
    deduplicated?: boolean,            // 命中未过期同 idempotencyKey pending 单时为 true
    plan: {
      planId: string,
      tier: 'L1' | 'L2',
      operation: string,
      target: 'web' | 'desktop',
      summary: string,
      diffPreview: string[],           // <= 8 行，每行 <= 140 字
      estimatedChanges: number,
      requiresRestart: boolean,
      rollbackPolicy: 'auto-pre-snapshot' | 'recycle-batch' | 'reversible-link' | 'none',
      rollbackSnapshotId: null,        // Dry-Run 阶段不提前生成垃圾快照
      configDigest: string,            // 目标配置文件 SHA-256，供 execute 防漂移校验
      expiresAt: string,               // ISO-8601
    },
  }
  ```
- **核心语义（必守）**：
  1. **不提前造垃圾快照**：Dry-Run 阶段 `rollbackSnapshotId` 恒为 `null`，改以 `rollbackPolicy` 向白话确认弹窗承诺回滚策略、以 `configDigest` 锚定目标配置摘要。
  2. **零改动不落盘**：**除 `snapshot-create` 外，若 `estimatedChanges === 0`，必须直接返回 `{ ok: false, code: 'NOOP_CHANGE', message }` 且不写入变更单存储**。
  3. **幂等复用**：若传入 `idempotencyKey` 且命中未过期的同键 `pending` 变更单，**直接复用该单并返回 `deduplicated: true`**，不重复落盘。

### 4.5 `executeApprovedPlan(params, signal?)`

经用户显式点击白话确认弹窗「允许」后由 `dsh-chief` 回调执行。

- **入参**：
  ```ts
  {
    planId: string,
    approvedBy: 'user',
    approvalId: string,                // chief 侧审批单 ID，便于双端审计串联
    expectedConfigDigest?: string,     // draft 时返回的 configDigest，用于防漂移校验
  }
  ```
- **返回**：
  ```ts
  {
    ok: boolean,
    planId: string,
    status: 'executed' | 'failed',
    rollbackSnapshotId: string | null, // 执行前原子创建的真实快照/回收批次 ID
    requiresRestart: boolean,
    message: string,                   // <= 220 字，脱敏回执
    executedAt: string,
  }
  ```
- **约束**：
  - 同一 `target` profile 必须在**进程内串行互斥锁**下完成校验与写入，防并发双写；若锁忙返 `PLAN_EXEC_CONFLICT`。
  - 写锁内依次校验：存在性（`PLAN_NOT_FOUND`）、状态（`PLAN_ALREADY_EXECUTED` / `PLAN_CANCELLED` / `PLAN_EXPIRED`）、以及 `expectedConfigDigest` 一致性（不一致返 **`PLAN_DRIFTED`** 拒绝盲写）。
  - 执行前原子创建前序快照并在回执返回真实 `rollbackSnapshotId`，写入脱敏审计日志。

### 4.6 `cancelChangePlan(params, signal?)`

当 `dsh-chief` 侧审批被用户拒绝或过期时回调，用于双向状态收敛。

- **入参**：
  ```ts
  {
    planId: string,
    cancelledBy?: 'user' | 'dsh-chief',
    reason?: string,
  }
  ```
- **返回**：
  ```ts
  {
    ok: true,
    planId: string,
    status: 'cancelled' | 'already_final',
    finalStatus?: string,              // 若已处于 executed/cancelled/expired/failed，如实回传
  }
  ```

---

## 5. 统一结构化错误码（14 项）

当任一方法返回 `ok: false` 时，须携带下列标准 `code`：

| `code` | 触发场景 | `dsh-chief` 宿主侧确定性处置 |
| :--- | :--- | :--- |
| `OPS_TIMEOUT` | 超过超时预算或被 `AbortSignal` 取消 | Fail-open 跳过本次调用，计入熔断器失败计数，不阻塞主对话 |
| `OPS_UNAVAILABLE` | 卫星未就绪或 `dshHome` 不可读 | 静默跳过探测，不弹错误弹窗 |
| `UNSUPPORTED_OP` | `operation` 不在 9 项 L1/L2 白名单内 | 终止起草，引导用户按带外方式处理 |
| `INVALID_PARAMS` | 参数缺失或非法（如越界路径、非法 `timeoutMs`） | 终止起草并写入审计日志，不弹窗 |
| `PROTECTED_TARGET` | 企图修改受保护文件或非 `web`/`desktop` 私有档案 | 硬拦截并记入安全审计日志 |
| `NOOP_CHANGE` | 非 `snapshot-create` 操作 Dry-Run 计算 `estimatedChanges === 0` | 不落盘、不弹确认卡，静默收敛 |
| `PLAN_NOT_FOUND` | `planId` 不存在 | 清理本地失效审批单，白话提示「该变更单已失效」 |
| `PLAN_EXPIRED` | 变更单超过 TTL | 本地审批单标为 `expired`，提示可按需重新体检起草 |
| `PLAN_ALREADY_EXECUTED` | 变更单已在卫星侧边栏提前执行 | 优雅收敛为「已在底座插件中完成，无需重复执行」（非报错） |
| `PLAN_CANCELLED` | 变更单已在卫星侧边栏提前取消 | 静默关闭本地审批单，不报错 |
| `PLAN_DRIFTED` | `draft` 至 `execute` 期间目标配置 SHA-256 发生变化 | **拒绝盲写**，提示「配置已被外部改动，请重新预览起草」 |
| `PLAN_EXEC_CONFLICT` | 同 `planId` 或同 profile 已有并发变更正在执行 | 提示「正在执行另一项配置写入，请稍后重试」 |
| `RESTART_REQUIRED_OUT_OF_BAND` | 需停机或带外处理（文件锁/凭据库/宿主升级） | 仅展示指引或建议建带外工单，不走一键执行 |
| `SECRET_REJECTED` | 入参或输出命中密钥/凭据特征拦截 | 丢弃载荷并记录脱敏审计 |

---

## 6. 三大联动场景与 `dsh-chief v4.2.0` 宿主挂点规划

以下路径为 `v4.2.0` 开发阶段拟新增或挂接的宿主模块（均在 10 个安全内核锁定文件之外）：

| 联动场景 / 层次 | 拟挂接模块 | 职责边界 |
| :--- | :--- | :--- |
| **总线与门控层** | `src/server/extensions/extension-bus.js` | 增量新增 `registerOpsProvider(adapter)` / `getActiveOpsProvider(capability)`；注销卫星同步清理；统一执行总闸、勿扰与熔断门控 |
| **运维桥接深模块** | `src/server/extensions/ops-bridge.js`（新增） | 唯一调用收口：硬超时封装、`containsLeakedSecret` 入站二次脱敏、`issueFingerprint` 冷却与静音表并集、单会话待审上限与 `cancelChangePlan` 反向收敛 |
| **场景 1 · 故障自动分锅** | `src/server/core/runtime-hooks-events.js`、`src/server/core/chief-review.js` | 在 `tools/result` 维护滑动窗口（同工具/MCP 短时连续超时或报错 ≥ 2 次）；在复核异常路径**异步旁路**调 `probeMcp({ serverIds })` + `getLogRadar()`，压缩结论注入复核上下文，区分「业务代码锅」与「底座/通道锅」 |
| **场景 2 · 托管前底座体检** | `src/server/core/api-handlers-chief.js` | 切入 `runMode === 'managed'` 或强介入开工前异步旁路调 `getPreflightSummary()`（fail-open 不阻断启动）；正常零打扰，有隐患仅轻提醒或按需起草 1 张 `ops_plan` 建议卡 |
| **场景 3 · 白话审批借手自愈** | `src/server/core/state-schema.js`、`src/server/core/chief-approvals.js`、`src/client/components/modals.js`、`src/client/simple/progress.js` | 审批枚举增量新增 `kind: 'ops_plan'` / `category: 'runtime_ops'`；精简与专家双模式复用白话确认卡（展示 L1/L2 风险、Diff 预览、回滚策略与重启提示）；批准时复检总闸/纪元并调 `executeApprovedPlan`，拒绝/过期回调 `cancelChangePlan` |
| **契约回归门禁** | `tests/verify-v420-ops-satellite-gate.mjs`（新增） | 覆盖零耦合早退、总闸/勿扰 TOCTOU、静音并集、`NOOP_CHANGE`、幂等复用、`PLAN_DRIFTED` 与脱敏双检 |

---

## 7. 安全红线、压测风险与边界验收清单

1. **总闸与勿扰防 TOCTOU 穿透**：Pipe A、旁路诊断（场景 1/2）、审批「允许」回调前（场景 3）**三段全部复检** `allDisconnected` 与 `disabledSatellites`；`presenceDnd === true` 时禁止主动弹新确认卡、聊天提醒或自动分锅唤醒，仅响应用户显式点名排障。
2. **防重复弹窗与骚扰**：同会话同一时刻最多允许挂 **1 张** `status === 'pending' && kind === 'ops_plan'` 确认卡；按 `issueFingerprint` 执行 15 分钟冷却与 `dedupeKey: 'ops:' + fingerprint` 去重；用户拒绝/忽略后自动写入会话永久静音 + 全局 24h 静音，并通过 `mutedFingerprints` 与卫星本地静音表取并集。
3. **离桌托管防误中断与跨档位硬锁**：托管前体检严格 fail-open，绝不阻断托管启动；底座预警**严禁置位 `runtimeGuard.circuitBroken`**；`kind === 'ops_plan'` 在 L3 `chief` 权限档下仍强制要求人工显式点击确认，且禁止进入批量自动执行；`requiresRestart: true` 的 L2 计划在无人值守态仅挂草稿等待回桌拍板。
4. **双端双检脱敏与写隔离**：卫星出站必经脱敏，`dsh-chief` 在 `ops-bridge` 入站**二次过筛** `containsLeakedSecret`（命中即整条丢弃并记 `SECRET_REJECTED`）；变更单严禁触碰 `.credentials.yaml`、`guard-walls.json`、`chief-state.json` 及自定义非 `web`/`desktop` 档案。
5. **双端状态撕裂与并发竞态收敛**：`chief` 起草默认 `ttlMinutes: 30` 与审批单 TTL 对齐；`configDigest` + `expectedConfigDigest` 阻断漂移盲写；单 profile 进程内互斥锁阻断双写；`controlEpoch` 校验使急停/重置后的旧弹窗自动失效；拒绝/过期回调 `cancelChangePlan`；收到 `PLAN_ALREADY_EXECUTED` / `PLAN_CANCELLED` 时温和收敛卡片而非报红错。
6. **慢探活防拖死主链路**：`probeMcp` 与 `getLogRadar` 严禁进入 `agent/pre-step` 同步热路径；`probeMcp` 强制并行 + `serverIds` 点探 + `AbortSignal` 总预算截断；`ops-bridge` 对同目标探活结果缓存 30s，连续 3 次超时自动熔断 60s。
