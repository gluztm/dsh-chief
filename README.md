<div align="center">

# DSH 参谋长 (`dsh-chief`)

在 DeepSeek Harness（DSH）里写代码时，参谋长帮你看懂进度、检查风险。对话太长了，可以带着已保存的进度换个对话继续。

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/zh/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<!-- HERO_BANNER_SLOT: replace this image when the next-gen custom hero artwork is ready -->
<img src="assets/hero-banner.webp?v=3.0.0" alt="dsh-chief v3.0.0 深海琉璃虎鲸与棱镜安全护盾主视觉" width="100%" />

<sub>普通窗口默认零介入 · 新会话 L0 只读 · 0 外部依赖 · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">B 站实机演示 (BV1Fksq6iEw8)</a></sub>

**简体中文** · [English](README.en.md) · [30 秒上手](#30-秒上手) · [选哪个预设](#10-秒选对预设) · [核心界面](#核心界面一览) · [深入了解](#深入了解) · [更新日志](CHANGELOG.md)

</div>

---

## 这是什么？

主对话负责干活。参谋长在旁边帮你看三件事。

- **做到哪了？** 在主页查看进度和卡点。
- **还有什么不放心？** 点「检查风险」，让顾问再看一遍。
- **下次怎么接着做？** 打开「任务线」，选择「在新对话中继续」即可带走进度。

<details>
<summary>展开查看进阶功能</summary>

- **前端双轨制：「✨ 精简模式（默认）」×「⚡ 专家模式」（`v3.0.0`）**：首次打开默认进入清爽大字精简视图（仅保留主页 / 任务 / 任务线 3 个核心入口与白话工作方式切换），点顶栏胶囊一键切入「⚡ 专家模式」即可解锁 L0–L3 细粒度权限、安全拦截墙、边栏图标平滑实时拖拽 DIY 与全套专业控制台。
- **用「任务线」换新对话继续工作（`v3.0.0`）**：将常驻看板、三层档案柜与参谋私聊绑定在逻辑任务线上，通过三层可视卡片呈现「目标进度 → 多段接力时间线 → 跨窗协同拓扑」；上下文变长时一键切到全新 0 历史对话原地继续，旧对话锁定只读归档且绝不改动原生日志，支持可逆归档与同仓库认领横幅联动。
- **开放 STT 语音识别（`v3.0.0`）**：支持 `dsh-local` / `openai-compatible`（OpenAI、Groq、硅基流动、`faster-whisper`）/ `local-http` 自定义适配器 / `deepseek` / 插件扩展与 `auto` 兜底链，支持**唤醒检测独立轻量通道**与一键探测连通（公共契约详见 [docs/contracts/](docs/contracts/README.md)）。
- **外接 DIY 工坊、边栏实时拖拽 & 记忆工作区隔离（`v3.0.0`）**：内置「社区 / 皮肤壁纸 / 插件」三页签工坊与桌面端一键装卫星插件，支持本地静态图/GIF/MP4 动态视频壁纸（含可选声音与音量）及 5 套主题边栏图标滑块实时换位 DIY；关闭记忆总开关时联动停用主对话摘要记忆注入（避免与第三方记忆插件冲突），自带记事本支持「全局 `MEMORY.md` + 本项目工作区」双层物理隔离。
- **普通窗口零介入**：默认未启用时，绝不注入提示词、不写看板文件、不拦截日常聊天。
- **默认 `L0` 只读 + 硬拦截**：删盘、强推、符号链接或相对路径偷读 `.env` / 私钥，执行前直接物理拦下。
- **记忆与档案正交分家**：个人习惯在参谋侧 `0` 字节隔离，工程定论靠 `2,400T` 认知桌面按需拉取；支持隔夜冷对话压缩（不伤热 KV 缓存）与已完成子代理联动归档收纳。
- **卫星扩展总线 (`dsh-chief.extension/v1`)**：开放 Pipe A 工程扩展上下文槽、Pipe B 卫星对话与 `vibe` 记忆频道、15 类脱敏生命周期事件流及官方 Child Slots，带一键断开总闸与免打扰模式（不装任何卫星插件同样开箱完整）。
- **省钱且随时急停**：`关停 / 巡检` 空闲 `0` 后台调用；输入栏红钮 `⏹ 急停` 一键打断所有后台动作。

</details>

需要现成的规则时，到 DIY 工坊的「社区 → 拦截墙」选包。安装后，在本地工坊或规矩页的「已安装预设包」查看生效范围。点条件数量展开详情，选择范围可暂停或重新启用，点「删除」立即移除。删除只影响本地这条规则，不会删除社区原包，也不会关闭内置安全检查。

> 参谋长的权限只约束参谋长。主对话、子代理和外部工具可能有各自的写入权限。

---

## 30 秒上手

1. **安装插件**（在 [DSH 插件市场](https://www.dsh.so/zh/artifact/dsh-chief/) 搜 **`dsh-chief`** 一键安装，或运行下方命令行；网页版把 `desktop` 换成 `web`）：
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **打开面板**。刷新或重启 DSH，点右上角「DSH 参谋长」。新对话默认未启用，点「启用助手」开始。停用助手也会关闭本对话的插件拦截。
3. **试一次只读检查**。在精简模式的主页点「认识这个项目」，已有进度时可点「检查风险」。这些按钮会直接发起模型请求，可能产生用量。
4. **按需调整权限**。点输入框左下角的工作方式。只想听建议就选「只读旁观」。切换精简或专家模式只改变界面。

在「协同」里直接给 Codex 派单时，默认使用本机只读模式，不自动转交。需要改文件时勾选「允许修改文件」。只读派单需要本机 Codex CLI 和可用的本机登录，插件会将 OpenAI 和 Azure 的 API 密钥环境变量置空。发送结果不明时，先查看运行记录，避免重复执行。

<details>
<summary>更多安装方式（GitHub / 预构建包）与宿主版本兼容表</summary>

```bash
# 从 GitHub main 最新代码直接安装
dsh plugin --profile desktop add github:gluztm/dsh-chief

# 安装 v3.0.0 预构建 Release 包
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v3.0.0/dsh-chief-3.0.0.tgz
```

| DeepSeek Harness (DSH) 版本 | 面板 / 看板 / 三层档案 / 安全拦截 | 命名子代理树 (`task.dispatch` / `team.*`) | 说明 |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5`（含 `0.2.3-alpha` / `0.2.3+`）** | 完整可用 | 完整可用 | 已适配 Cordis 4.2 隔离预设、三代 HTTP 鉴权兼容（`peer` / `requestRejection` / `admit`）、侧栏热重载幂等容错、`dsh-tool-fs`、`str_replace_editor`、热调 `reasoningEffort` 与原生 `{ kind: 'ask' }` 弹窗 |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | 完整可用 | 完整可用 | 原生支持 `subagents.resolveName` / `rootOf` / `namesOf` 与 `tools/pre-execute` |
| `0.2.0 ~ 0.2.2-rc.1` | 正常挂载 | 提示升级 | 自动限缩高风险子代理派发并提示升级宿主 |

</details>

---

## 10 秒选对预设

从输入框左下角选择工作方式。专家模式还可分别调整写入权限和后台运行方式。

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
<summary>v2.6.0 核心更新亮点（隔夜防膨胀 · 伴侣扩展总线 · 0.2.3+ 兼容 · 长任务看板打磨）</summary>

- **🧊 长对话防膨胀 & 极简二选一压控**：`+` 菜单精简为 **智选压缩 / 定额压缩**；隔夜放冷的大对话支持一键瘦身且严护热缓存，压缩后自动归档已完工的旧子代理（可随时还原），主对话新增清爽折叠压缩线，告别红框误报与大窗口误判。
- **🔌 开放伴侣扩展总线 & 毛玻璃稳帧**：开放桌宠等外部伴侣插件接入与一键断开总闸（不装伴侣 100% 完整）；重构单层静态毛玻璃渲染，彻底解决偶发掉块与文字发虚。
- **🛡️ 兼容 DSH `0.2.3+`（Issue #11）& 长任务看板打磨**：适配新版 DSH 鉴权与热重载防中断；串行排队改标温和琥珀色 **「待前置」** 不再误红、统一计划步数与任务计数、新增零消耗顶部实时工具脉搏条、精简 L0 提示并统一「给 AI 的规矩」三态胶囊。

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
<summary>模块架构、5 个模型工具与本地安全边界（v3.0.0）</summary>

`v3.0.0` 采用 **77 个后端模块 + 91 个前端模块**（0 外部 npm 依赖、无环依赖、无 `export let`），完整结构与演进取舍见 **[架构设计 (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** 与 **[演进之路 (`EVOLUTION.md`)](docs/EVOLUTION.md)**。

| 分层 | 模块范围 | 关键边界与机制 |
| :--- | :--- | :--- |
| **前端视图 (`src/client/`)** | `91` 模块（含 `v3/` 五套主题与单层静态毛玻璃、`mission-room`、`diy-workshop`、`stt-settings`、`blocker-bar`、`markdown` 渲染等） | 右侧栏与顶部大屏双形态；38 条同源环回 API（三代 fail-closed 鉴权 `401/403`） |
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
