<div align="center">

# DSH 参谋长 (`dsh-chief`)

**对话可以换，任务接着做。**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/zh/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<!-- HERO_BANNER_SLOT: replace this image when the next-gen custom hero artwork is ready -->
<img src="assets/hero-banner.webp?v=3.0.0" alt="dsh-chief v3.0.0 深海琉璃虎鲸与棱镜安全护盾主视觉" width="100%" />

<sub>普通对话零介入 · 新会话默认 L0 只读 · 0 外部依赖 · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">B 站实机演示 (BV1Fksq6iEw8)</a></sub>

**简体中文** · [English](README.en.md) · [30 秒上手](#30-秒上手) · [工作方式](#10-秒选对工作方式) · [界面一览](#核心界面一览) · [深入了解](#深入了解) · [更新日志](CHANGELOG.md)

</div>

---

## v3.0.0 的范式革命：从管理对话到管理任务

在 DeepSeek Harness（DSH）里，一件事可能要聊好几轮。**参谋长用一条「任务线」把这些对话串起来。** 目标、任务板和工程档案跟着任务走，每段对话负责其中一段工作。

比如你在修运费计算。第一段对话查明了「超出首重不足 500 克也要按 500 克计费」，改好了代码，还差边界测试。以前换个窗口，你得把计费规则、改动和待办再讲一遍。

现在，把规则记进工程档案，把「验证 1000、1001、1500、1501 克」留在任务板上。打开 **「任务线」→「在新对话中继续」**，新对话就能接着做这四个测试。旧对话锁定为只读，随时可以回看当时的判断。

第一次用，精简模式的「主页」就能看进度和卡点。想让另一个模型复核，点「检查风险」请只读顾问看一遍。需要细调权限和记忆时，再切到专家模式。

[查看 v3.0.0 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v3.0.0)

> **权限边界**：小助手的权限设置只约束它自己；主对话、子代理和外部工具各自保留独立权限。未启用助手的普通对话保持严格 **0 字节、0 界面、0 拦截** 隔离。

<details>
<summary>展开查看 v3.0.0 全部核心能力</summary>

- **✨ 精简 / 专家双轨界面**：首次打开默认进入清爽的「精简模式」（仅保留主页 / 任务 / 任务线 3 个入口与底栏左下角工作方式切换）；顶栏一键切入「专家模式」即可解锁 L0–L3 权限、安全拦截墙、边栏图标平滑拖拽排序与全套控制台。
- **🧵 任务线跨对话接力**：将任务板、三层工程档案与助手记录绑定在逻辑任务线上，三层卡片呈现「目标进度 → 多段接力历史 → 跨窗协同」；一键「在新对话中继续」开启全新 0 历史对话，绝不修改宿主原生 JSONL 日志。
- **🎤 开放语音识别（Open STT）**：接入 5+1 类引擎（宿主本地、OpenAI 兼容接口、自定义本地 HTTP、DeepSeek、插件扩展与浏览器听写）并支持自动兜底；唤醒词监听与正式听写可独立分流（契约见 [docs/contracts/](docs/contracts/README.md)）。
- **🎨 DIY 工坊、动态视频壁纸 & 五套固定主题**：工坊整合「社区 / 皮肤壁纸 / 插件」三栏，支持桌面端一键装卫星插件与本地静态图 / GIF / 带声音动态视频壁纸；五套主题（经典 / 岩板 / 亚麻 / 琉璃 / 棱镜）顺序永久固定、只高亮当前项。
- **🛡️ 安全拦截与按需预设包**：内置删盘、强推与 `.env`/私钥路径硬拦截；新安装不再自带内置预设包，可前往「DIY 工坊 → 社区 → 拦截墙」按需安装与停用/卸载（旧版已有规则照常生效）；合并规则卡片等高对齐、去套娃命名。
- **🧠 记忆与档案双层隔离**：自带记忆拆分为「全局记忆」与「本项目记忆」，关闭记忆总开关时同步停止向主对话注入记忆段落；工程定论通过 `2,400T` 认知桌面按需拉取，支持隔夜冷对话瘦身（保护热 KV 缓存）与已完成子代理归档。
- **🔌 卫星扩展总线（`dsh-chief.extension/v1`）**：开放工程上下文槽、隔离语音/人格通道、15 类脱敏事件流与官方插槽，带一键断开总闸与免打扰模式（不装任何卫星插件同样 100% 完整可用）。
- **💰 省钱且随时急停**：`关停 / 巡检` 空闲 0 后台调用；输入栏红钮 `⏹ 急停` 立即打断所有后台动作。

</details>

---

## 30 秒上手

1. **安装插件**（在 [DSH 插件市场](https://www.dsh.so/zh/artifact/dsh-chief/) 搜 **`dsh-chief`** 一键安装）。以下命令适用于桌面版自带的 CLI。通过 npm 安装的独立 CLI 不能管理桌面配置，网页版可将 `desktop` 换成 `web`。
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **打开并启用**：刷新或重启 DSH，点右上角「DSH 参谋长」。新对话默认未启用，点 **「启用助手」** 开始；停用助手会同步关闭本对话的插件拦截。
3. **试一次只读检查**：在精简模式主页点「认识这个项目」或「检查风险」（会直接发起模型请求，可能产生用量）。
4. **按需切工作方式**：点输入框左下角切换工作方式；想只看不改就留在「只读旁观」。顶栏切换「精简 / 专家」只改变界面，不会扩大权限。

<details>
<summary>更多安装方式（GitHub / 离线包）、拦截预设与外部派单说明</summary>

```bash
# 从 GitHub main 最新代码安装
dsh plugin --profile desktop add github:gluztm/dsh-chief

# 安装 v3.0.0 预构建离线包
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v3.0.0/dsh-chief-3.0.0.tgz
```

- **按需安装拦截墙预设包**：前往 **「DIY 工坊 → 社区 → 拦截墙」** 挑选安装；安装后在工坊或安全边界页的「已安装预设包」即可切换 `全局 / 仅本工程 / 已暂停` 或移除（删除仅移除本地规则，不会关闭内置防误操作检查）。
- **协同直连 Codex 派单**：面板直接给 Codex 派单默认采用**本机只读模式**，旧后台未声明只读能力时会直接拒发；确需改文件时需手动勾选「允许修改文件」。结果不明时请先查运行记录，避免重复派发。

| DeepSeek Harness (DSH) 版本 | 面板 / 看板 / 档案 / 拦截 | 命名子代理树 (`task.dispatch` / `team.*`) | 说明 |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5`（含 `0.2.3+` / `0.3.0-rc.1`）** | 完整可用 | 完整可用 | 已适配 Cordis 4.2、三代 fail-closed HTTP 鉴权、侧栏热重载防重挂载与原生确认弹窗 |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | 完整可用 | 完整可用 | 原生支持子代理名称解析与 `tools/pre-execute` 拦截 |
| `0.2.0 ~ 0.2.2-rc.1` | 正常挂载 | 提示升级 | 自动限缩高风险子代理派发并提示升级宿主 |

</details>

---

## 10 秒选对工作方式

从输入框左下角直接选择工作方式；切到专家模式后可分别细调写入权限与后台频率。

| 你的场景 | 选这个预设 | 它会做什么 | 后台额外花钱吗？ |
| :--- | :--- | :--- | :--- |
| 先观望，绝对不碰工作区 | `👁 只读旁观`（`L0 · 关停`） | 只看不改，只在你主动发问时回答 | 0 后台模型调用 |
| **日常写代码、跑长任务（推荐）** | **`🤝 日常协作`（`L2 · 巡检`）** | 平时静默省钱；仅在报错、断流或安全拦截时协助，写改前问你 | 空闲时 0 调用 |
| 离开电脑，挂机跑完长任务 | `🚀 离桌托管`（`L3 · 托管`） | 持续盯进度，80% 自动存档并压缩，防休眠 + 音箱/手机告警（需双重确认） | 会调用，默认 `30 次 / 300K` 硬熔断 |

---

## 核心界面一览

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/09-v3-task-lines.webp" width="100%" alt="09 - v3.0.0 任务线跨对话接力" /><br />
<b>任务线：在新对话中继续 (`v3.0.0`)</b><br />
<sub>看板与档案随任务线走，一键开启 0 历史新对话原地接力，旧对话只读归档</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/06-safety-guards.webp" width="100%" alt="06 - v3.0.0 安全拦截与给 AI 的规矩" /><br />
<b>执行前安全拦截 &amp; 给 AI 的规矩 (`v3.0.0`)</b><br />
<sub>内置防删盘泄密 + 工坊按需装拦截墙 + 等高三态卡片与合并规则去套娃</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/08-v3-themes.webp" width="100%" alt="08 - v3.0.0 五套固定主题与壁纸 DIY" /><br />
<b>五套固定主题体系 &amp; 动态壁纸 DIY (`v3.0.0`)</b><br />
<sub>经典 / 岩板 / 亚麻 / 琉璃 / 棱镜位置固定不跳位，支持本地图片与动态视频壁纸</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/03-archives-desktop.webp" width="100%" alt="03 - 认知桌面与三层工程档案柜" /><br />
<b>认知桌面 &amp; 记忆 / 档案正交分家</b><br />
<sub><code>2,400T</code> 置顶上限、中英双语检索、5 版回滚与 0 字节冷库</sub>
</td>
</tr>
</table>

<details>
<summary>展开更多界面截图（任务流光图 · 记忆星图 · 协同 2.0 · 6 通道传呼 · 10 秒对比动图）</summary>

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/02-tasks-flow.webp" width="100%" alt="02 - 目标圆环与蛇形任务流" /><br />
<b>目标圆环 &amp; 蛇形任务流</b><br />
<sub>区分「待前置」与真「受阻」，点击步骤就地大白话解释，一键导出交接单</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/04-memory-studio.webp" width="100%" alt="04 - 专属记忆工作台与 2D/3D 星图" /><br />
<b>专属记忆工作台 &amp; 2D/3D 星图</b><br />
<sub>全局记忆与本项目记忆物理隔离，对主对话 0 字节打扰，线索一键沉淀为档案</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/05-collab-2.webp" width="100%" alt="05 - 协同系统 2.0 与本机外协直连" /><br />
<b>协同系统 2.0 &amp; 本机外协直连</b><br />
<sub>直连 Codex（默认只读护栏）/ Claude Code / Gemini CLI 与跨窗信箱，工作态 409 锁编</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/07-settings-pager.webp" width="100%" alt="07 - 设置页、开放语音与 6 通道传呼" /><br />
<b>顶栏设置 · 开放语音 · 6 通道手机传呼</b><br />
<sub>支持 5+1 类语音识别引擎与飞书 / 钉钉 / 企微 / Telegram / Discord / Webhook 脱敏推送</sub>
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
<summary>v3.0.0 核心更新亮点（双轨界面 · 任务线接力 · 开放语音 · DIY 工坊 · 安全重排）</summary>

- **✨ 精简 / 专家双轨模式**：默认精简模式 3 入口清爽上手，顶栏一键切专家模式；支持 5 套主题边栏图标拖拽排序，命令面板支持点空白 / `Esc` 收起。
- **🧵 任务线：在新对话中继续**：任务板、档案与助手记录与单次对话解耦；上下文聊长后一键开 0 历史新对话继续推进，旧对话锁定只读可回看，运行中子代理醒目提醒。
- **🎤 开放语音识别（Open STT）**：支持 5+1 类引擎与自动兜底，唤醒监听与正式听写独立分流，内置在线连通测试与密钥脱敏。
- **🎨 DIY 工坊与五套固定主题**：工坊三栏整合社区 / 皮肤壁纸 / 卫星插件，支持动态视频壁纸（含音量控制）；五套主题位置永久固定不跳位，记忆支持全局与本项目双层隔离。
- **🛡️ 安全与拦截规则升级**：面板直连 Codex 默认只读拒发无声明旧后台；拦截墙预设改去工坊按需安装；合并规则卡片等高对齐、去套娃命名。

查看 `v1.0.0` – `v3.0.0` 完整变更明细：👉 **[更新日志 (`CHANGELOG.md`)](CHANGELOG.md)**。

</details>

<details>
<summary>常见问题与名词速查（会不会乱花钱？数据存哪？怎么急停？）</summary>

- **会不会偷偷花钱？** 不会。`⏸ 关停` 与 `🛡 巡检` 空闲时 `0` 后台模型调用；只有 `🤖 托管` 主动巡检整理，默认 `30 次 / 300K Token` 硬熔断，可在 `⚙️ 设置` 分项查看账本。
- **不想普通聊天也挂着安全拦截怎么办？** 新对话默认**未启用**，不注提示词也不拦截；需要全自动保护可去 `⚙️ 设置` 开启「新会话默认自动启用」。
- **会不会乱改文件或被 AI 绕过规矩？** 默认 `L0 只读`；删盘、强推、`git reset --hard` 与 `.env`/私钥符号链接在已启用会话由程序硬拦截，任何模型均无法私自删除你锁定的拦截规则。
- **怎么立刻叫停？** 点输入栏最右侧红色 `⏹ 急停` 按钮立即打断全部后台动作；切回 `⏸ 关停` 即完全静默。
- **数据存哪？会上传吗？** 全部状态、档案与审计日志仅存于本机 `~/.dsh/chief/`，0 外部 npm 依赖、0 遥测；疑似密钥写入前自动替换为 `[REDACTED]`。
- **不写代码也能用吗？** 可以，派单、建规矩全支持大白话，任务图任意步骤可点「解释」看通俗说明。

| 术语 | 一句话大白话 |
| :--- | :--- |
| `主对话 (@lead)` / `小助手` | 主对话专心写代码改工程；小助手待在对话之外盯进度、记档案、查安全 |
| `任务线` / `在新对话中继续` | 跨多次对话串起同一个长期项目，聊长了带着进度一键换新对话不丢上下文 |
| `L0–L3` / `关停·巡检·托管` | `L0` 只读默认值，与后台积极度解耦；日常推荐 `L2 + 巡检` |
| `🛡️ 安全拦截` / `📝 给 AI 的规矩` | 前者是程序在工具执行前硬拦（AI 绕不过），后者是每轮文字提醒 |
| `📌 认知桌面` / `档案柜` | 只有摆上桌面的 ≤6 份 / `2,400T` 才每轮进主对话，其余 `0` 字节放抽屉 |
| `🌙 梦境漫游 2.0` / `6 通道传呼` | 后台比对原文审计旧档综合 Wiki；异常/收工秒推飞书/钉钉/企微/TG 等 |

</details>

<details>
<summary>模块架构、5 个模型工具与本地安全边界（v3.0.0）</summary>

`v3.0.0` 采用 **0 外部 npm 依赖、无环依赖、无 `export let`** 的模块化架构（`src/server/` 75 模块 + `index.js` 与 `src/client/` 92 模块），完整结构与演进取舍见 **[架构设计 (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**、**[演进之路 (`EVOLUTION.md`)](docs/EVOLUTION.md)** 与 **[公共扩展契约 (`docs/contracts/`)](docs/contracts/README.md)**。

| 分层 | 模块范围 | 关键边界与机制 |
| :--- | :--- | :--- |
| **前端视图 (`src/client/`)** | `92` 模块（含 `v3/` 五套主题与单层静态毛玻璃、`mission-room`、`diy-workshop`、`stt-settings`、`blocker-bar`、原生 `markdown` 渲染等） | 右侧栏与顶部大屏双形态；38 条同源环回 API（三代 fail-closed 鉴权 `401/403`） |
| **安全与存储内核 (`src/server/safety/` 等)** | `src/server/safety/` 9 模块 + `chief-executor.js`（MD5 校验锁定） | `O_EXCL` 跨进程/线程原子文件锁；反管道/内联脚本/引号变形/符号链接探测；秘钥落盘 `[REDACTED]` |
| **扩展总线与长程防膨胀 (`src/server/extensions/` 等)** | `extension-bus.js`、`mission-store.js`、`chief-stt.js`、`hygiene-cold-compact.js`、`hygiene-subagent-retire.js` | Pipe A 工程槽 / Pipe B 0 字节隔离、任务线指针解耦、开放 STT 路由与冷对话三阶段瘦身 |

| 注册工具 | 用途 | 常用动作 (`action`) |
| :--- | :--- | :--- |
| `chief_advisor` | 独立 L0 只读顾问会诊（支持多模态截图与 3 档上下文）及正向请求支持 | `consult`、`request_support` |
| `chief_board` | 任务流、档案检索拉取、协同传信、安全墙查询与压缩 | `graph.plan`、`task.update`、`archive.search`、`archive.pull`、`wall.list`、`context.compact` |
| `chief_memory` | 会话热记忆读写（决策 / 进展 / 验证 / 风险） | `list`、`get`、`add`、`update`、`remove` |
| `chief_boundaries` | 全局 `📌` 红线、必做检查与注意事项 | `get`、`set`、`add`、`pin`、`remove` |
| `chief_handoff` | 预览并生成自包含跨窗口 Markdown 交接单 | `preview` / 会话接力 |

<div align="center">
<img src="assets/evolution-roadmap.gif?v=3.0.0" width="90%" alt="dsh-chief 30 天从右侧记事本到 v3.0.0 双轨多智能体控制中心的演进路线" />
</div>

</details>

---

## 贡献者

| 贡献者 | 主要工作 |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | 项目发起、产品设计与长期维护 |
| [Gemini](https://github.com/gemini-code-assist) | 多轮接力核心研发、全量安全审计主审与 `src/server/safety/` 安全内核、测试门禁、桌面端实机验收与主题风格参考 |
| [Codex](https://github.com/codex) | 多轮接力模块化拆分、R9 体验整改、并发压测、红队边界审计与主题风格参考 |
| [Claude](https://github.com/claude) | 多轮接力安全审计复核、文档与界面大白话重构、沙盒 E2E 闭环打磨与主题风格参考 |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness 宿主运行时、SuperAgent 支持与预设主题风格参考 |

---

## 开源协议

基于 **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)** 开源。
