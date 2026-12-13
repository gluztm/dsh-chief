# 扩展总线契约：`dsh-chief.extension/v1` & `dsh-chief.provider/v1`

对应后端实现：`src/server/extensions/extension-bus.js`、`src/server/core/runtime-hooks.js`、`src/server/core/api-handlers-v260.js`。

## 1. 服务定位与注册方式

`dsh-chief` 在插件启动阶段通过 Cordis 服务向同进程扩展暴露两个冻结服务句柄：

- `dshChief`：扩展总线主句柄（`dsh-chief.extension/v1`，即 `extensionBus.publicApi`）
- `chiefMemoryHost`：外部记忆/心境提供者注册句柄（`dsh-chief.provider/v1`）

```js
// 在外部 DSH 扩展插件中通过 Cordis 注入获取：
export const inject = ['dshChief']

export function apply(ctx) {
  const api = ctx.dshChief
  if (!api) return

  // 1. 注册卫星身份（显示在「外接 DIY 工坊 → 插件与社区」总控列表）
  const sat = api.registerSatellite({
    id: 'my-studio-pack',
    name: '我的外挂工坊',
    version: '1.0.0',
    description: '工程状态摘要与卫星播报',
    capabilities: ['context', 'events', 'stt'],
  })

  // 2. 注册 Pipe A 工程上下文提供器（仅对已启用参谋长的会话生效，普通对话 0 字节隔离）
  const unregCtx = api.registerContextProvider({
    id: 'my-studio-ctx',
    satelliteId: 'my-studio-pack',
    category: 'engineering', // 白名单: 'engineering' | 'knowledge' | 'telemetry' | 'status' | 'workspace'
    title: '环境体检',
    priority: 50,
    async collect({ sessionId, agentId, agentName, isMain }) {
      return { text: '当前外部环境检查正常' }
    },
  })

  // 3. 订阅脱敏生命周期事件
  const unregEvt = api.chiefEvents.subscribe(
    ['chief:mission-switched', 'chief:mission-swapped', 'chief:task-done'],
    (payload, evt) => {
      // evt: { type, at, payload }
    },
    { satelliteId: 'my-studio-pack' },
  )

  ctx.effect(() => () => {
    unregEvt()
    unregCtx()
    api.unregisterSatellite('my-studio-pack')
  })
}
```

调用 `api.unregisterSatellite(id)` 时，总线会自动回收该 `satelliteId` 名下的 `contextProviders`、事件订阅者与已注册的 STT 驱动。

## 2. 公开接口速查 (`publicApi`)

- `registerSatellite(meta)` / `unregisterSatellite(id)` / `listSatellites()`
- `registerContextProvider({ id, satelliteId, category, title, priority, collect })` / `invalidateExtContextCache(sessionId)`
- `registerSttProvider(adapter)` / `listSttProviders()`（详见 [stt-provider-v1.md](stt-provider-v1.md)）
- `chiefEvents`: `{ EVENT_TYPES, subscribe(ev, fn, opts), emit(type, payload), derivePresenceMode(sid), getPresenceMode(sid), snapshot(sid) }`
- `chiefPersona`: `{ say({ satelliteId, sessionId, prompt, mood, contextSummary, maxTokens, fallbackText }), remember({ satelliteId, sessionId, text, pinned }), retract({ satelliteId, sessionId, ids }), complete({ satelliteId, sessionId, system, prompt, maxTokens }) }`
  - Pipe B 卫星频道：`remember` 仅允许写入低权重 `vibe` 记忆且经过凭据脱敏拦截；`say` / `complete` 受每日娱乐配额、免打扰 (`presenceDnd`) 与托管降级约束。
- `memoryHost`: `dsh-chief.provider/v1`（也可直接 `ctx.inject(['chiefMemoryHost'])`）
- `getStatusSummary(sid)` / `getThreeDomainSummary(sid)` / `getThemeApi(sid)` / `guardExtensionRoute(req, res)`

## 3. 上下文预算与熔断约束

- **Pipe A 总注入上限**：`extContextMaxTokens` 默认 `1500` tokens，硬上限 `3000` tokens（可配置下限 `200`）；超出上限按块截断并记入诊断摘要。
- **单提供器超时与熔断**：单次 `collect` 超时 `600ms`，连续失败 `3` 次自动熔断 `60s`，且自动执行 SHA-1 内容去重与凭据泄露过滤（命中密钥直接丢弃）。

## 4. 事件总线（`CHIEF_EVENT_TYPES`，共 15 类）

`extension-bus.js` 向已启用插件派发以下标准化脱敏事件：

- 会话与推进：`chief:turn-start`、`chief:turn-end`、`chief:digest-updated`、`chief:session-compact`、`chief:task-done`
- 审批、红线与巡检：`chief:approval-pending`、`chief:approval-resolved`、`chief:guard-blocked`、`chief:advisor-state`、`chief:dream-state`
- 语音与陪伴：`chief:voice-state`、`chief:speak`、`chief:presence-mode`
- `v3.0.0` 任务线切换与在新对话中继续：`chief:mission-switched`、`chief:mission-swapped`

### 任务线事件负载示例

```json
{
  "type": "chief:mission-swapped",
  "at": 1765369000000,
  "payload": {
    "missionId": "msn_abc123",
    "oldSessionId": "sess_01",
    "newSessionId": "sess_02",
    "generation": 2
  }
}
```

## 5. 治理与断连降级

用户可在「外接 DIY 工坊 → 插件与社区」随时禁用/启用单个卫星或一键断开所有扩展；后台接口遵循同源回环与 fail-closed 鉴权：
- `POST /api/dsh-chief/extensions/status`：查询总线、上下文预算与卫星状态
- `POST /api/dsh-chief/extensions/control`：控制单插件启停、全部断开或调整免打扰/预算
