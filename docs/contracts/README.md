# `dsh-chief` v3.0.0 公共 DIY 扩展契约总览

> **状态**：`v3.0.0` 冻结契约（在 `3.x` 及 `v4.0.0` 中继续保持 `v1` 字段与语义向后兼容）。

`dsh-chief` 核心聚焦于**任务线跨对话接力、安全合规调度、跨会话认知记忆与开放语音通道**；所有第三方插件、语音引擎、提示词包与视觉皮肤包均通过以下公共契约与主面板解耦协作。

## 契约清单

| 契约 ID | 版本 | 说明 | 文档 |
| --- | --- | --- | --- |
| `dsh-chief.extension` / `dsh-chief.provider` | `v1` | 外挂卫星面板、`slotPanels` 槽位挂载、只读上下文贡献（8K–12K 预算）与 15 类事件订阅 | [extension-v1.md](./extension-v1.md) |
| `stt-provider` | `v1` | 开放语音识别协议：OpenAI 兼容、`local-http`、扩展运行时注册、双路轻量唤醒与连通探测 | [stt-provider-v1.md](./stt-provider-v1.md) |
| `PROMPTS.json` | `v1` | 外置角色/记忆整理提示词热覆盖契约与白名单占位符 | [prompts-v1.md](./prompts-v1.md) |
| `custom-skin-v1` / `chief-pet-pack` / `chief-tavern-pack` | `v1` | 自研皮肤配色变量、桌宠动作帧包与酒馆立绘人设包的 JSON Schema | [themes-and-packs-v1.md](./themes-and-packs-v1.md) |

## 安全红线与零污染约定

1. **凭据只进不出**：所有通过扩展配置或 STT 配置写入的密钥字段（`apiKey`、`wakeApiKey`、`extraHeadersJson` 等）在 UI 读接口与诊断导出包中强制脱敏（返回空串 + `has*` 布尔标记）。
2. **禁止覆盖安全内核**：任何扩展、提示词覆盖或外部 Pack 不得尝试绕过 `chief-executor.js` 与 `safety/*.js` 红线校验。
3. **只读历史文件原则**：扩展不得直接修改或删除 `%DSH_HOME%/sessions/*.jsonl`。
4. **退役会话只读锁**：挂载于已退役会话（`retired: true`）时，扩展事件只读消费，不得绕过写锁发起看板/指令写操作。
