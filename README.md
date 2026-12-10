<div align="center">

# DSH 参谋长 (`dsh-chief`)

**DeepSeek Harness（DSH）安全督导与参谋插件：默认静默零打扰、五套主题与摸头三档说话频率、关键关口自主顾问会诊、常驻认知桌面调容、改文件前物理拦险、记忆与工程档案分家，离开座位还能语音播报与 6 通道传呼。**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/zh/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<!-- HERO_BANNER_SLOT: replace this image when the next-gen custom hero artwork is ready -->
<img src="assets/hero-banner.webp?v=2.5.0" alt="dsh-chief v2.6.0 深海琉璃虎鲸与棱镜安全护盾主视觉" width="100%" />

<sub>普通窗口默认零介入 · 新会话 L0 只读 · 0 外部依赖 · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">B 站实机演示 (BV1Fksq6iEw8)</a></sub>

**简体中文** · [English](README.en.md) · [30 秒上手](#30-秒上手) · [选哪个预设](#10-秒选对预设) · [核心界面](#核心界面一览) · [深入了解](#深入了解) · [更新日志](CHANGELOG.md)

</div>

---

## 这是什么？

在 DeepSeek Harness（DSH）中，主对话 AI 负责读代码、写文件、跑命令；**`DSH 参谋长`** 驻守右侧栏或顶部大屏，担任不抢主对话风头的**「安全员 + 长任务督导」**。

- **普通窗口零介入**：不点「在本会话启用」，绝不注入提示词、不写看板文件、不拦截日常聊天。
- **默认 `L0` 只读 + 硬拦截**：删盘、强推、符号链接或相对路径偷读 `.env` / 私钥，执行前直接物理拦下。
- **记忆与档案正交分家**：个人习惯在参谋侧 `0` 字节隔离，工程定论靠 `2,400T` 认知桌面按需拉取；支持隔夜冷对话压缩（不伤热 KV 缓存）与已完成子代理联动归档收纳。
- **Phase 2 伴侣扩展总线 (`dsh-chief.extension/v1`)**：开放 Pipe A 工程扩展上下文槽、Pipe B 伴侣对话与 `vibe` 记忆频道、13 类脱敏生命周期事件流及官方 Child Slots，带一键断开总闸与免打扰模式（不装任何伴侣插件同样开箱完整）。
- **省钱且随时急停**：`关停 / 巡检` 空闲 `0` 后台调用；输入栏红钮 `⏹ 急停` 一键打断所有后台动作。

> **工作流**：你下达任务 ──▶ 主对话 AI 干活 ──▶ 参谋长执行前检查 ──▶ 安全放行 / 弹窗确认 / 硬拦下（顺手留档）

---

## 30 秒上手

1. **安装插件**（在 [DSH 插件市场](https://www.dsh.so/zh/artifact/dsh-chief/) 搜 **`dsh-chief`** 一键安装，或运行下方命令行；网页版把 `desktop` 换成 `web`）：
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **打开面板**：刷新或重启 DSH，点击工作区右上角 `✦ DSH 参谋长` 图标（新会话默认保持「已静音 · 0 字节隔离」，点 **`立即唤醒`** 即进入「主页」工作台，支持切到顶部大屏模式）。
3. **挑一个预设开始用**：点顶栏 `⋯` → 偏好设置选 **🤝 日常协作**（或保持新会话默认 `L0 只读`，主对话遇到卡点或在动手/换方案/完工前也能自动请助手做只读顾问会诊）；点顶栏助手昵称「摸头」可切换 **沉默 / 关键点插话 / 话痨** 三档频率，右侧唯一状态胶囊一键管免打扰、模式与用量，随时可点右下角红色 `⏹ 急停`。

<details>
<summary>更多安装方式（GitHub / 预构建包）与宿主版本兼容表</summary>

```bash
# 从 GitHub main 最新代码直接安装
dsh plugin --profile desktop add github:gluztm/dsh-chief

# 安装 v2.6.0 预构建 Release 包
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v2.6.0/dsh-chief-2.6.0.tgz
```

| DeepSeek Harness (DSH) 版本 | 面板 / 看板 / 三层档案 / 安全拦截 | 命名子代理树 (`task.dispatch` / `team.*`) | 说明 |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5`（含 `0.2.3-alpha` / `0.2.3+`）** | 完整可用 | 完整可用 | 已适配 Cordis 4.2 隔离预设、三代 HTTP 鉴权兼容（`peer` / `requestRejection` / `admit`）、侧栏热重载幂等容错、`dsh-tool-fs`、`str_replace_editor`、热调 `reasoningEffort` 与原生 `{ kind: 'ask' }` 弹窗 |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | 完整可用 | 完整可用 | 原生支持 `subagents.resolveName` / `rootOf` / `namesOf` 与 `tools/pre-execute` |
| `0.2.0 ~ 0.2.2-rc.1` | 正常挂载 | 提示升级 | 自动限缩高风险子代理派发并提示升级宿主 |

</details>

---

## 10 秒选对预设

点顶栏 `⋯` → 偏好设置（或宿主原生设置）即可切换三档场景预设（`L0–L3` 写权限与后台运行模式独立受控），状态胶囊可一键切换免打扰与运行模式：

| 你的场景 | 选这个预设 | 它会做什么 | 后台额外花钱吗？ |
| :--- | :--- | :--- | :--- |
| 先观望，绝对不碰工作区 | `👁 只读旁观`（`L0 · 关停`） | 只看不改，只在你主动发问时回答 | 0 后台模型调用 |
| **日常写代码、跑长任务（推荐）** | **`🤝 日常协作`（`L2 · 巡检`）** | 平时静默省钱；仅在报错、断流或安全拦截时协助，写改前问你 | 空闲时 0 调用 |
| 离开电脑，挂机跑完长任务 | `🚀 离桌托管`（`L3 · 托管`） | 持续盯进度，80% 自动存档并 `/compact`，关键节点音箱/手机告警（需双重确认） | 会调用，默认 `30 次 / 300K` 硬熔断 |

---

## 核心界面一览

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/01-chief-cockpit.webp" width="100%" alt="01 - 参谋主控台与行内语音舞台" /><br />
<b>参谋主控台 &amp; 行内语音舞台</b><br />
<sub><code>Alt+V</code> 降噪唤醒发令、大白话派单、顶部昵称与一键急停</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/03-archives-desktop.webp" width="100%" alt="03 - 认知桌面与由近及远三层档案柜" /><br />
<b>认知桌面 &amp; 记忆 / 档案正交分家</b><br />
<sub><code>2,400T</code> 置顶上限、CJK+Latin BM25、5 版回滚与 0 字节冷库</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/06-safety-guards.webp" width="100%" alt="06 - 安全拦截与给 AI 的规矩" /><br />
<b>执行前安全拦截 &amp; 给 AI 的规矩</b><br />
<sub>内置防删盘泄密 + 预设包 v3 + 统一「全局 | 本对话 | 暂挂」三态切换，AI 绕不过</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/08-v3-themes.webp" width="100%" alt="08 - V3 五套视觉主题与护眼浅色" /><br />
<b>V3 五套主题体系 &amp; 护眼浅色</b><br />
<sub>经典纯粹置顶 + 精密蓝图 / 温润纸感 / 晨雾琉璃 / 星夜幻想，DIY 只换色不改骨架</sub>
</td>
</tr>
</table>

<details>
<summary>展开更多界面截图（任务流光图 · 记忆星图 · 协同 2.0 · 6 通道传呼 · 10 秒对比动图）</summary>

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/02-tasks-flow.webp" width="100%" alt="02 - Bento 目标圆环与蛇形流光图" /><br />
<b>Bento 目标圆环 &amp; 蛇形流光图</b><br />
<sub>锁住核心目标，点击步骤就地大白话「解释」，导出交接单</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/04-memory-studio.webp" width="100%" alt="04 - 参谋专属记忆工作台与三协议向量" /><br />
<b>参谋专属记忆工作台 &amp; 2D/3D 星图</b><br />
<sub><code>MEMORY.md</code> 与 5 维画像对主对话 0 字节隔离，线索一键沉淀为档案</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/05-collab-2.webp" width="100%" alt="05 - 协同系统 2.0 与本机三端 CLI" /><br />
<b>协同系统 2.0 &amp; 本机外协直连</b><br />
<sub>直连 Codex / Claude Code / Gemini CLI 与跨窗信箱，工作态 409 锁编</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/07-settings-pager.webp" width="100%" alt="07 - 设置页、语音告警与 6 通道传呼" /><br />
<b>顶栏设置 · 语音告警 · 6 通道手机传呼</b><br />
<sub>支持飞书 / 钉钉 / 企微 / Telegram / Discord / Webhook 脱敏直达手机</sub>
</td>
</tr>
</table>

<div align="center">
<img src="assets/chief-10s-compare.gif?v=2.0.1" width="90%" alt="原生长会话与挂载 dsh-chief 对比" /><br />
<sub>10 秒对比：普通窗口零介入 vs. 启用后的防误删、防压缩失忆与跨窗协同</sub>
</div>

</details>

---

## 深入了解

<details>
<summary>v2.6.0 核心更新亮点（长程防膨胀 · 扩展总线 · 0.2.3+ 兼容 · 零干涉体验打磨）</summary>

- **🧊 长程防膨胀与极简 2 选 1 压控**：`+` 控制面板收口为 `✦ 智选压缩` / `📏 定额压缩`，**隔夜冷对话压缩**退居轻提醒与设置页（热 KV 前缀缓存严格保护，精准识别压缩边界与 `/compact` 跳过 `noop` 护栏，零误报红框）；任意压缩成功后联动归档已冷子代理（零修改原生 JSONL）；主对话渲染极简默认折叠压缩分隔线。
- **🔌 Phase 2 Core 扩展总线（`dsh-chief.extension/v1`）与渲染根治**：开放 Pipe A 工程上下文槽、Pipe B 隔离本体槽、13 类脱敏生命周期事件与官方 Child Slots（不装伴侣 100% 完整）；将跟随壁纸与晨雾琉璃的多层毛玻璃收敛为单通道静态 `::before`，根治 Chromium GPU 掉块并保持 `<head>` 单例按序注入。
- **🛡️ DSH `0.2.3+` 兼容（Issue #11）与零干涉长程打磨**：36 条 HTTP 路由统一 `kind: 'exact'` / `auth: 'required'` 三代 fail-closed 鉴权与 `sidebarRightTabs` 重复注册容错；区分 DAG 串行 `待前置`（琥珀色）与真实 `受阻`（红色），统一步骤与任务计数，新增零 Token 内存工具脉搏条 `liveToolActivity`、清晰 L0 只读巡检提示及「给 AI 的规矩」三态卡片。

查看 `v1.0.0` – `v2.6.0` 完整变更明细：👉 **[更新日志 (`CHANGELOG.md`)](CHANGELOG.md)**。

</details>

<details>
<summary>常见问题与名词速查（会不会乱花钱？数据存哪？怎么急停？）</summary>

- **会不会偷偷花钱？** 不会。`⏸ 关停` 与 `🛡 巡检` 空闲时 `0` 后台模型调用；只有 `🤖 托管` 主动巡检整理，默认 `30 次 / 300K Token` 硬熔断，可在 `⚙️ 设置` 分项查看 `chat / review / dream` 账本。
- **不想普通聊天也挂着安全拦截怎么办？** 新对话默认**未启用**参谋长，不注提示词也不拦截；需要全自动保护可去 `⚙️ 设置` 开启「新会话默认自动启用」。
- **会不会乱改文件或被 AI 绕过规矩？** 默认 `L0 只读`；删盘、强推、`git reset --hard` 与 `.env`/私钥符号链接在已启用会话由程序硬拦截，任何 `L0–L3` 模型均无法私自删除或关停你锁定的自定义拦截规则。
- **怎么立刻叫停？** 点输入栏最右侧红色 `⏹ 急停` 按钮立即打断全部后台动作；切回 `⏸ 关停` 即完全静默。
- **数据存哪？会上传吗？** 全部状态、档案与 `chief-audit.jsonl` 仅存于本机 `~/.dsh/chief/`，0 外部 npm 依赖、0 遥测；疑似密钥写入前自动替换为 `[REDACTED]`。
- **不写代码也能用吗？** 可以，派单、建规矩全支持大白话，任务图任意步骤可点「解释」看通俗说明。

| 术语 | 一句话大白话 |
| :--- | :--- |
| `主对话 (@lead)` / `参谋长` | 主对话专心写代码改工程；参谋长在旁盯进度、记档案、查安全 |
| `L0–L3` / `关停·巡检·托管` | `L0` 只读默认值，与后台积极度解耦；推荐日常用 `L2 + 巡检` |
| `🛡️ 安全拦截` / `📝 给 AI 的规矩` | 前者是程序在工具执行前硬拦（AI 绕不过），后者是每轮文字提醒 |
| `📌 认知桌面` / `档案柜` | 只有摆上桌面的 ≤6 份 / `2,400T` 才每轮进主对话，其余 `0` 字节放抽屉 |
| `[[双链]]` / `5 版回滚` | 工程档案支持双向跳转、作废预警与 `history[]` 无损恢复 |
| `🌙 梦境漫游 2.0` / `6 通道传呼` | 后台比对原文审计旧档综合 Wiki；异常/收工秒推飞书/钉钉/企微/TG 等 |

</details>

<details>
<summary>模块架构、5 个模型工具与本地安全边界（v2.6.0）</summary>

`v2.6.0` 采用 **74 个后端模块 + 87 个前端模块**（0 外部 npm 依赖、无环依赖、无 `export let`），完整结构与演进取舍见 **[架构设计 (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** 与 **[演进之路 (`EVOLUTION.md`)](docs/EVOLUTION.md)**。

| 分层 | 模块范围 | 关键边界与机制 |
| :--- | :--- | :--- |
| **前端视图 (`src/client/`)** | `87` 模块（含 `v3/` 五套主题与单层静态毛玻璃、`compaction-divider`、`blocker-bar`、`markdown` 渲染、`extension-slots` 等） | 右侧栏与顶部大屏双形态；36 条同源环回 API（三代 fail-closed 鉴权 `401/403`） |
| **安全与存储内核 (`src/server/safety/` 等)** | `src/server/safety/` 9 模块 + `chief-executor.js`（MD5 校验锁定） | `O_EXCL` 跨进程/线程原子文件锁；反管道/内联脚本/引号变形/符号链接探测；秘钥落盘 `[REDACTED]` |
| **扩展总线与长程防膨胀 (`src/server/extensions/` 等)** | `extension-bus.js`、`hygiene-cold-compact.js`、`hygiene-subagent-retire.js`、`src/server/memory/*` | Pipe A 工程槽 / Pipe B 0 字节隔离、冷对话三阶段压缩与零破坏子代理归档；纯内存零 Token `liveToolActivity` |

| 注册工具 | 用途 | 常用动作 (`action`) |
| :--- | :--- | :--- |
| `chief_advisor` | 独立 L0 只读顾问会诊（支持多模态截图与 3 档上下文）及正向请求支持 | `consult`、`request_support` |
| `chief_board` | 任务流、档案检索拉取、协同传信、安全墙查询与压缩 | `graph.plan`、`task.update`、`archive.search`、`archive.pull`、`wall.list`、`context.compact` |
| `chief_memory` | 会话热记忆读写（决策 / 进展 / 验证 / 风险） | `list`、`get`、`add`、`update`、`remove` |
| `chief_boundaries` | 全局 `📌` 红线、必做检查与注意事项 | `get`、`set`、`add`、`pin`、`remove` |
| `chief_handoff` | 预览并生成自包含跨窗口 Markdown 交接单 | `preview` / 会话接力 |

<div align="center">
<img src="assets/evolution-roadmap.gif?v=2.0.1" width="90%" alt="dsh-chief 从右侧记事本到四架构控制中心的演进路线" />
</div>

</details>

---

## 贡献者

| 贡献者 | 主要工作 |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | 项目发起、产品设计与长期维护 |
| [Claude](https://github.com/claude) | 安全审计复核、文档与界面大白话重构、前端交互整改与预设主题风格参考 |
| [Gemini](https://github.com/gemini-code-assist) | 全量安全审计主审与加固修复、核心功能与 `src/server/safety/` 安全内核研发、测试门禁、前端精修与预设主题风格参考 |
| [Codex](https://github.com/codex) | 模块化拆分、并发压测、红队边界审计与预设主题风格参考 |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness 宿主运行时、SuperAgent 支持与预设主题风格参考 |

---

## 开源协议

基于 **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)** 开源。
