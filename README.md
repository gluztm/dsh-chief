<div align="center">

# DSH 参谋长 (`dsh-chief`)

**说出想要的结果，拿到能用的成品。**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/zh/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<img src="assets/hero-banner.webp?v=4.0.0-xmas" alt="DSH Chief 4.0 · 说出想要的结果，拿到能用的成品。戴圣诞帽和红围巾的琉璃虎鲸从输入框跃出，带出网页、图表和清单三张成品卡。" width="100%" />

<sub>普通对话零介入 · 关键写操作先问你 · 0 外部依赖 · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">B 站实机演示 (BV1Fksq6iEw8)</a></sub>

**简体中文** · [English](README.en.md) · [互动全景图解](docs/visual-guide.html) · [一个入口](#一个入口交付成品) · [30 秒上手](#30-秒上手) · [工作方式](#选择工作方式) · [界面一览](#核心界面一览) · [深入了解](#深入了解) · [版本历程](#版本历程) · [更新日志](CHANGELOG.md)

</div>

---

## 一个入口，交付成品

3.x 的参谋长帮你管任务：看板、任务线、工程档案、等待中心，信息很全，但得先学会这些概念才用得顺。4.0 把前台从头重构了一遍：**打开后只看到参谋长和一个输入框。** 你说想要什么，它在后台调度主对话、顾问和子代理，把结果做成能预览、能修改、能导出的成品交给你。

### 你只做三件事

1. **说出想要的结果。** 在欢迎页直接输入，比如「把上半年销售表做成一页汇报网页」。不用先选模型、建任务线或学权限等级，发送后自动新建对话开工。
2. **只做必要的决定。** 普通步骤静默推进。遇到风格取舍、要写文件或跑命令、费用或权限有变化时，参谋长才停下来，用可点击的选项问你，并写清会影响什么。
3. **看进度，拿成品。** 一张状态卡显示当前阶段（规划、制作、核验、复核、交付）。做完后这张卡原地变成成品：可以预览、对比版本、下载、用本机应用打开，或者再说一句话继续改。

以修一个分页 bug 为例，你只需要说「最后一页少了，帮我修好并补上测试」：

| 阶段 | 你看到的 | 后台在做的 |
| :--- | :--- | :--- |
| 收到 | 正在确认问题 | 绑定对话、项目和这次需求 |
| 制作 | 已复现最后一页遗漏，正在修复 | 按真实的测试结果推进，并行的子任务各自计数 |
| 需要决定 | 需要修改一个文件并运行测试 | 列出文件和命令，你可以确认、拒绝或补充说明 |
| 复核 | 正在验证修复 | 顾问对照实际改动、退出码和回归结果，只重做没通过的部分 |
| 交付 | 修复记录和测试结果 | 差异和核验凭据可以展开查看；只做了诊断时会写明「待授权」 |

**界面上只有一个参谋长。** 主对话负责执行，顾问独立复核，子代理并行处理拆出来的部分。它们之间的来回沟通、推理过程和模型切换不会刷屏，你看到的是项目里实际发生的变化。想看全部细节，切到专家模式。

### 从 3.x 到 4.0 变了什么

| | 3.x | 4.0 |
| :--- | :--- | :--- |
| 打开后看到 | 侧栏里的多个管理面板 | 全屏欢迎页和一个输入框（精简模式默认大屏） |
| 你要管的 | 看板、任务线、档案、等待中心 | 只有对话和成品 |
| 多智能体协作 | 在协同页逐条查看委派和回执 | 参谋长统一对接，后台分工、复核、返工 |
| 拿到的结果 | 文字结论和交付文件列表 | 成品卡：预览、版本、下载、本机打开、继续修改 |
| 3.x 的完整工作台 | — | 收进专家模式（默认侧栏），随时切换 |
| 工程 | 基于 3.3 迭代 | 251 个文件重构，154 个前端模块 + 120 个后端模块 |

> **不用迁移**：任务线、工程档案、全局与项目记忆、自定义拦截规则自动沿用，不会改写宿主的聊天记录。没启用参谋长的普通对话依旧 **0 字节、0 界面、0 拦截**。

## 4.0 其他亮点

- **经典 iOS 声波语音**：输入框底部分成两个按钮，「录制音频」把语音转成文字填进输入框，「语音模式」（`Alt+V`）直接和参谋长说话。5 层发光声波浮层跟随主题和明暗变色，右上角随时切换 DeepSeek / 本机系统 / OpenAI 兼容的语音合成与识别。
- **全字库模糊音唤醒**：零依赖的拼音引擎覆盖平翘舌、前后鼻音、`n/l/r`、`f↔h` 和英文近音，喊名字被识别成同音字也能唤醒，同时保留防误触护栏。
- **五套主题与厂牌罗盘**：星夜幻想、精密蓝图、晨雾琉璃、温润纸感、经典纯粹，各有明暗两版；鼠标划过会激起光学波纹。另有圣诞限定雪景，2027 年 1 月 4 日后自动收起。
- **低配电脑友好**：背景画布分辨率上限 1.25 倍，闲时动效降到 20fps，安静时进入 0fps 休眠，毛玻璃模糊半径也收紧了。
- **三角色模型配置**：在输入框底部的一个弹窗里设置「主对话 · 路由 · 顾问」三个模型和思考深度。
- **省心默认值**：档案与记忆开箱全开；离桌托管默认不限次数与额度，专家模式可以设硬上限。

[v4.0.0 完整发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v4.0.0) · [更新日志](CHANGELOG.md)

---

## 30 秒上手

1. **安装插件**（在 [DSH 插件市场](https://www.dsh.so/zh/artifact/dsh-chief/) 搜 **`dsh-chief`** 一键安装）。以下命令适用于桌面版自带的 CLI。通过 npm 安装的独立 CLI 不能管理桌面配置，网页版可将 `desktop` 换成 `web`。
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **打开参谋长**：刷新或重启 DSH，点右上角「DSH 参谋长」，默认进入精简大屏。参谋长只在你启用的对话里工作，其他普通对话不受影响。
3. **说出第一个需求**：在欢迎页写下想要的结果并发送，会自动新建对话开工。发送会发起模型请求，产生用量。
4. **按需切换**：欢迎页可以在「人机协作」和「离桌托管」之间选；需要 3.x 的完整工作台时，点右上角「更多选项 → 切换到专家模式」。切换模式只改变界面，不会扩大权限。

<details>
<summary>更多安装方式（GitHub / 离线包）、拦截预设与外部派单说明</summary>

```bash
# 从 GitHub main 最新代码安装
dsh plugin --profile desktop add github:gluztm/dsh-chief

# 安装 v4.0.0 预构建离线包
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v4.0.0/dsh-chief-4.0.0.tgz
```

- **按需安装拦截墙预设包**：前往 **「DIY 工坊 → 社区 → 拦截墙」** 挑选安装；安装后在工坊或安全边界页的「已安装预设包」即可切换 `全局 / 仅本工程 / 已暂停` 或移除（删除仅移除本地规则，不会关闭内置防误操作检查）。
- **协同直连 Codex 派单**：面板直接给 Codex 派单默认采用**本机只读模式**，旧后台未声明只读能力时会直接拒发；确需改文件时需手动勾选「允许修改文件」。结果不明时请先查运行记录，避免重复派发。

| DeepSeek Harness (DSH) 版本 | 面板 / 看板 / 档案 / 拦截 | 命名子代理树 (`task.dispatch` / `team.*`) | 说明 |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5`（含 `0.2.3+` / `0.3.x`，已实测 `0.3.0-rc.4`）** | 完整可用 | 完整可用 | 已适配 Cordis 4.2、三代 fail-closed HTTP 鉴权、侧栏热重载防重挂载、原生确认弹窗、Monitor / 官方编队只读协同与 `0.3.x` 压缩摘要按需拉取 |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | 完整可用 | 完整可用 | 原生支持子代理名称解析与 `tools/pre-execute` 拦截 |
| `0.2.0 ~ 0.2.2-rc.1` | 正常挂载 | 提示升级 | 自动限缩高风险子代理派发并提示升级宿主 |

**子代理模型选择**（3.3.0）

新建子代理时，`chief_board` 的 `task.dispatch` 优先使用本次传入的 `modelRef`，其次使用任务上保存的 `modelRef`，最后读取 DSH 的默认子代理模型。格式为 `provider/model`，例如 `worker/org/model-b`。`provider` 参数仍只表示启动方式 `spawn` 或 `fork`。

启用白名单时，所选模型必须在名单内。未指定模型时，若名单只有一项则使用该项。若有多项且父模型不在其中，请指定一个允许的模型。未启用白名单时，未指定模型且无宿主默认值才继承父模型，显式选择仅允许当前父模型。已有会话续发不切换模型。

</details>

---

## 选择工作方式

欢迎页和输入框旁有两种协作方式，随时可以切换：

| 方式 | 参谋长会怎么做 |
| :--- | :--- |
| **人机协作**（默认） | 关键写操作和派单先请你确认 |
| **离桌托管** | 自动推进，不再逐步确认；守住安全红线，遇到死循环或硬阻塞自动暂停。默认不限次数与额度，可在专家模式设硬上限 |

模型在输入框底部的「主对话 · 路由 · 顾问」弹窗里设置。顾问会独立复核主对话的成果，复核消耗模型额度。

<details>
<summary>专家模式里更细的权限与后台档位</summary>

在专家模式打开「设置 → 模型与权限」，可以单独决定参谋长能做什么。这些权限只管参谋长，主对话由 DSH 单独管理。

| 你希望参谋长做什么 | 选择 |
| --- | --- |
| 看进度、提建议，不做修改 | 只给建议 |
| 整理看板、记忆和档案，不改项目文件 | 帮我整理 |
| 改文件、执行命令或派工前逐项确认 | 执行前问我 |

后台运行频率可以在输入框左下角选场景预设：

| 你的场景 | 选这个预设 | 它会做什么 | 后台额外花钱吗？ |
| :--- | :--- | :--- | :--- |
| 先观望，绝对不碰工作区 | `👁 只读旁观`（`L0 · 关停`） | 只看不改，只在你主动发问时回答 | 0 后台模型调用 |
| **日常写代码、跑长任务（推荐）** | **`🤝 日常协作`（`L2 · 巡检`）** | 平时静默省钱；仅在报错、断流或安全拦截时协助，写改前问你 | 空闲时 0 调用 |
| 离开电脑，挂机跑完长任务 | `🚀 离桌托管`（`L3 · 托管`） | 持续盯进度，80% 自动存档并压缩，防休眠 + 音箱/手机告警（需双重确认） | 会调用，默认不限次数与额度，可按需配置硬熔断上限 |

</details>

---

## 核心界面一览

以下是 **`dsh-chief v4.0.0`** 的无头 Chrome 实机渲染预览（使用隔离演示数据）。点击图片可查看原图。

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-welcome.webp"><img src="assets/readme/v4-simple-welcome.webp" width="100%" alt="v4.0.0 精简模式大屏欢迎页（暗色星夜幻想 + 可拖动罗盘 + 双直达语音键 + 冬日限定雪景）" /></a><br />
<b>精简大屏欢迎页（星夜幻想 · 暗色）</b><br />
<sub>可拖动指南针 · 双直达语音键 · 冬日限定雪景（1 月 4 日自动收起）</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-stage.webp"><img src="assets/readme/v4-simple-stage.webp" width="100%" alt="v4.0.0 精简模式工作舞台与成品交付卡（晨雾琉璃）" /></a><br />
<b>精简工作台与成品交付（晨雾琉璃 · 暗色）</b><br />
<sub>四阶段流水线 · 四节点协同拓扑 · 成品一键直开</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-ios-voice-mode.webp"><img src="assets/readme/v4-ios-voice-mode.webp" width="100%" alt="v4.0.0 经典 iOS 模糊声波语音浮层与随时语音设置" /></a><br />
<b>经典 iOS 模糊声波浮层 & 随时语音设置</b><br />
<sub>五层发光丝绸声波 · DeepSeek / 本机 / 云端 TTS 与 STT 随时切换</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-five-themes-daylight.webp"><img src="assets/readme/v4-five-themes-daylight.webp" width="100%" alt="v4.0.0 五套主题日间模式光学波纹对照" /></a><br />
<b>五套主题日间模式光学波纹对照</b><br />
<sub>星夜幻想 / 精密蓝图 / 晨雾琉璃 / 温润纸感 / 经典纯粹</sub>
</td>
</tr>
</table>

<details>
<summary>专家模式与 3.x 实机图（任务线、档案桌面、记忆星图、跨窗协同、DIY 工坊）</summary>

<div align="center">
<a href="assets/readme/09-v3-task-lines.webp"><img src="assets/readme/09-v3-task-lines.webp" width="100%" alt="亚麻 · 任务线接力 · 第一段对话已转为只读，第二段已打开，任务进度仍是 3/7。" /></a><br />
<b>亚麻 · 任务线接力</b><br />
<sub>第一段对话已转为只读，第二段已打开，任务进度仍是 3/7。</sub>
</div>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/01-chief-cockpit.webp"><img src="assets/readme/01-chief-cockpit.webp" width="100%" alt="经典 · 精简主页 · 7 步已完成 3 步，下一步补齐 8 组边界用例。" /></a><br />
<b>经典 · 精简主页</b><br />
<sub>7 步已完成 3 步，下一步补齐 8 组边界用例。</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/02-tasks-flow.webp"><img src="assets/readme/02-tasks-flow.webp" width="100%" alt="棱镜 · 横向任务流 · 沿连线查看已完成、进行中和待办步骤。" /></a><br />
<b>棱镜 · 横向任务流</b><br />
<sub>沿连线查看已完成、进行中和待办步骤。</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/03-archives-desktop.webp"><img src="assets/readme/03-archives-desktop.webp" width="100%" alt="岩板 · 工程档案 · 把回归检查清单放上桌面，计价规则和接口约定留在档案柜。" /></a><br />
<b>岩板 · 工程档案</b><br />
<sub>把回归检查清单放上桌面，计价规则和接口约定留在档案柜。</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/08-v3-themes.webp"><img src="assets/readme/08-v3-themes.webp" width="100%" alt="琉璃 · 主题预览 · 悬浮侧栏和独立输入区，五套布局可以随时切换。" /></a><br />
<b>琉璃 · 主题预览</b><br />
<sub>悬浮侧栏和独立输入区，五套布局可以随时切换。</sub>
</td>
</tr>
</table>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/04-memory-studio.webp"><img src="assets/readme/04-memory-studio.webp" width="100%" alt="亚麻 · 项目记忆 · 顶部切换全局和本项目，分开保存工作习惯与书店的计价规则。" /></a><br />
<b>亚麻 · 项目记忆</b><br />
<sub>顶部切换全局和本项目，分开保存工作习惯与书店的计价规则。</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/10-memory-map.webp"><img src="assets/readme/10-memory-map.webp" width="100%" alt="岩板 · 记忆星图 · 用星图查看两条偏好和三条项目经验。" /></a><br />
<b>岩板 · 记忆星图</b><br />
<sub>用星图查看两条偏好和三条项目经验。</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/05-collab-2.webp"><img src="assets/readme/05-collab-2.webp" width="100%" alt="岩板 · 跨窗口协同 · 主对话联动订单页回归测试和结算文案复核两个窗口。" /></a><br />
<b>岩板 · 跨窗口协同</b><br />
<sub>主对话联动订单页回归测试和结算文案复核两个窗口。</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/06-safety-guards.webp"><img src="assets/readme/06-safety-guards.webp" width="100%" alt="经典 · 安全边界 · 分别管理生产配置、签名文件和历史订单的保护规则。" /></a><br />
<b>经典 · 安全边界</b><br />
<sub>分别管理生产配置、签名文件和历史订单的保护规则。</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/07-settings-pager.webp"><img src="assets/readme/07-settings-pager.webp" width="100%" alt="岩板 · 通知设置 · 查看桌面提醒和六种手机推送渠道。示例未连接外部账号。" /></a><br />
<b>岩板 · 通知设置</b><br />
<sub>查看桌面提醒和六种手机推送渠道。示例未连接外部账号。</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/11-workshop.webp"><img src="assets/readme/11-workshop.webp" width="100%" alt="岩板 · DIY 工坊 · 在同一页选布局、设置壁纸和调整配色。" /></a><br />
<b>岩板 · DIY 工坊</b><br />
<sub>在同一页选布局、设置壁纸和调整配色。</sub>
</td>
</tr>
</table>

[早期演示 · v2.0 功能对比动图](assets/chief-10s-compare.gif)

</details>

---

## 深入了解

### 精简与专家双轨

精简模式默认大屏，用来说需求、拿成品。专家模式默认侧栏，保留 3.x 的完整工作台：任务线接力、看板与任务流、工程档案与记忆星图、协同页与等待中心、安全拦截墙、DIY 工坊和手机通知。两种模式读写同一份数据，可以随时来回切换。

### 协同页 · 官方编队联动（DSH 0.3.x）

在 DSH 0.3.0 中，展开协同摘要可查看正在运行的后台作业、等待依赖的官方任务和写入冲突。打开「官方编队」查看完整时间线。普通委派与共享任务分别计数，参谋长只读查看官方任务板，编辑本地看板不会创建官方任务。

宿主明确恢复会话后，任务线可重新显示。执行仍保持停用，请按需要手动启用。相似问题需分别答复，只有决策键、原文、写入范围和权限等条件一致时才共享答复。

<details>
<summary>常见问题与名词速查（会不会乱花钱？数据存哪？怎么急停？）</summary>

- **会不会偷偷花钱？** 不会。`⏸ 关停` 与 `🛡 巡检` 空闲时 `0` 后台模型调用；只有 `🤖 托管` 会主动巡检整理，默认不限次数与额度，可在专家模式 `⚙️ 设置` 中按需配置硬熔断上限并分项查看账本。
- **不想普通聊天也挂着安全拦截怎么办？** 新对话默认**未启用**，不注提示词也不拦截；需要全自动保护可去 `⚙️ 设置` 开启「新会话默认自动启用」。
- **会不会乱改文件或被 AI 绕过规矩？** 默认「人机协作」，关键写操作先问你；删盘、强推、`git reset --hard` 与 `.env`/私钥符号链接在已启用会话由程序硬拦截，任何模型均无法私自删除你锁定的拦截规则。
- **怎么立刻叫停？** 点输入栏最右侧红色 `⏹ 急停` 按钮立即打断全部后台动作；切回 `⏸ 关停` 即完全静默。
- **数据存哪？会上传吗？** 全部状态、档案与审计日志仅存于本机 `~/.dsh/chief/`，0 外部 npm 依赖、0 遥测；疑似密钥写入前自动替换为 `[REDACTED]`。
- **不写代码也能用吗？** 可以。精简模式就是为此设计的：用大白话说需求，在成品卡上预览、点选修改、下载。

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
<summary>模块架构、6 个模型工具与本地安全边界（v4.0.0）</summary>

`v4.0.0` 采用 **0 外部 npm 依赖、无环依赖、无 `export let`** 的模块化架构（`src/server/` 120 模块 + `index.js` 与 `src/client/` 154 模块），完整结构与演进取舍见 **[架构设计 (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**、**[演进之路 (`EVOLUTION.md`)](docs/EVOLUTION.md)** 与 **[公共扩展契约 (`docs/contracts/`)](docs/contracts/README.md)**。

| 分层 | 模块范围 | 关键边界与机制 |
| :--- | :--- | :--- |
| **前端视图 (`src/client/`)** | `154` 模块（含 `simple/` 精简双轨成品台、`v3/` 五套主题与 `wave-field`/`wave-holiday` 光感背景、`voice-phonetics` 全字库模糊音唤醒、`voice-quick-settings` 随时语音设置、`compass` 指南针体系、iOS 声波语音浮层等） | 精简大屏与专家侧栏双形态；38 条同源环回 API（三代 fail-closed 鉴权 `401/403`） |
| **安全与存储内核 (`src/server/safety/` 等)** | `src/server/safety/` 9 模块 + `chief-executor.js`（MD5 校验锁定） | `O_EXCL` 跨进程/线程原子文件锁；反管道/内联脚本/引号变形/符号链接探测；秘钥落盘 `[REDACTED]` |
| **扩展总线与长程防膨胀 (`src/server/extensions/` 等)** | `extension-bus.js`、`mission-store.js`、`chief-stt.js`、`hygiene-cold-compact.js`、`hygiene-subagent-retire.js` | Pipe A 工程槽 / Pipe B 0 字节隔离、任务线指针解耦、开放 STT 路由与冷对话三阶段瘦身 |

Chief 和 Router 可以直接请 Advisor 复核，再把综合结论交给主对话。计划前、卡点和交付前可分别用 `chief_router` 的 `before_plan`、`stuck` 和 `before_done` 意图。两边共享本地看板、官方编队、子代理和 Monitor 的现场摘要。服务不可用时会明确标记，明细优先保留受阻和活跃项。

委派任务复核时请带 `taskId`。严重问题会阻止该任务通过 `report_task` 报告完成。修复后用相同的 `taskId`、`intent="before_done"` 和 `evidence` 提交验证结果，Advisor 明确通过后解除阻断。普通建议由 Chief 综合判断。未指定任务的终检只约束会话级复核，不会冻结其他任务。

底部输入条在五种主题下默认单行显示，窄栏会收紧按钮间距。协调任务用 Router，复核方案用 Advisor。顾问缺少关键事实时可随建议附一条核查问题。主对话下次工作时才会收到，空闲时不会被唤醒。每条最多提醒一次，超时后关闭。答复时请使用原通道并带上问询 ID。旧版 `chief_board` 的问询答复和顾问的支持、报结入口仍可使用。

| 注册工具 | 用途 | 常用动作或模式 |
| :--- | :--- | :--- |
| `chief_router` | 评估路由、发起协同、申请支持、报结任务和回传问询 | `route`、`request`、`support`、`report_task`、`reply_inquiry` |
| `chief_advisor` | 独立只读会诊（支持截图与 3 档上下文）和核查答复 | `consult`、`reply_inquiry` |
| `chief_board` | 任务流、档案检索拉取、协同传信、安全墙查询与压缩 | `graph.plan`、`task.update`、`archive.search`、`archive.pull`、`wall.list`、`context.compact` |
| `chief_memory` | 会话热记忆读写（决策 / 进展 / 验证 / 风险） | `list`、`get`、`add`、`update`、`remove` |
| `chief_boundaries` | 全局 `📌` 红线、必做检查与注意事项 | `get`、`set`、`add`、`pin`、`remove` |
| `chief_handoff` | 预览并生成自包含跨窗口 Markdown 交接单 | `preview` / 会话接力 |

<div align="center">
<img src="assets/evolution-roadmap.gif?v=3.0.0" width="90%" alt="dsh-chief 30 天从右侧记事本到 v3.0.0 双轨多智能体控制中心的演进路线" />
</div>

</details>

---

## 版本历程

3.x 的能力都保留在 4.0 的专家模式里。展开查看各版本亮点，完整明细见 **[更新日志 (`CHANGELOG.md`)](CHANGELOG.md)**（`v1.0.0` – `v4.0.0`）。

<details>
<summary>v3.4.0 等待中心：四节点独立回执、多并发作业聚合与重启对账</summary>

在已启用参谋的会话打开「协同 → 等待中心」，展开一项委派，可分别查看作业退出、执行者交付、复核和最终决定。需要复核的交付在通过或给出建议后才能采纳，也可以退回修改。返工会清除旧版结论。独立作业不会按标题自动关联，重启后无法确认的任务显示为未知，可点「重新对账」。

超时提醒默认关闭。配置项 `waitingReminderEnabled` 和 `waitingTimeoutMin` 控制提醒和时限（1–60 分钟，默认 10 分钟）。可单独静默或恢复，勿扰和急停期间不提醒。

</details>

<details>
<summary>v3.3.0 升级亮点：双模型自主复核、DSH 0.3.x 原生融合与前端精简</summary>

- **双模型自主复核与双通道（`参谋 · 日常` × `复核 · 只读`）**：独立双模型槽与按角色用量归属；新增 `chief_router` 与 `chief_advisor` 双通道，同请求自动送审并按 `taskId` 落地 `advisorHolds` 严格阻断闭环（消除 `before_done` 自指死锁），升级双通道无感问询。
- **DSH `0.3.x` 原生融合与 `#14` 修复**：`task.dispatch` 新建子代理接入宿主默认模型与白名单校验并兼容 `0.3.0-rc.4` `resolveName` 单 token 透传；只读接入宿主 Monitor 后台作业与官方编队摘要（绝不隐式双写）。
- **许愿框补全、前端精简与清晰度升级**：输入框支持 `Tab` 填入下一句建议（`Esc` 忽略）；精简首页对齐专家模式可读性并恢复五主题经典单行输入条；统一 `参谋 · 日常 / 复核 · 只读 / 主对话 / 行动建议 / 上次复核` 称呼，修复 `@助手建议`，模型名中间省略保留版本号后缀。
- **只紧不松仓库策略与协同护栏**：支持 `.dsh-chief.json` 严格只紧不松策略加载、控制纪元锁与 23/23 面板动作直接 E2E 覆盖，已完成 DSH `0.3.0-rc.4` 六步真机验收。

</details>

<details>
<summary>v3.2.0 升级亮点：可信长期记忆、轻版 SOP 规程与静态安全边界收口</summary>

- **🧠 可信记忆与防幻觉固化（M-1 / M-2）**：真值原文与衍生索引分离、退索引软归档与 `min-max` 多路融合 + MMR 去重检索；区分 `user / ai / shared` 来源并落地「被动注入绝不强化」、热度折半与高优免衰减，全变更留快照可回滚。
- **🌙 梦境漫游 3.0 & 轻版 SOP 规程（M-3 / M-4）**：梦境纠错同步覆盖全局档案与内置 `MEMORY.md`，聚簇整合支持原子回滚；复杂任务结项提炼候选 SOP 规程卡（一键采用或回滚，0 额外表结构）。
- **🔗 跨窗定论建议与工具瘦身（M-5）**：跨窗工程疑问优先检索历史定论作为 `advisoryHint`（审批决策强制保留弹窗，绝不静默跳过）；沿 `dsh-chief.provider/v1` 支持零 Key 本地 Ollama 轻量向量，并附参谋输入框草稿盒、零依赖 LaTeX → MathML 公式渲染与语法高亮，适配 DSH `0.3.0-rc.3`。
- **🛡️ 安全白名单收口、并发防呆与 `SECURITY.md`**：修复红线误提取、全载荷扫描死角、路径别名/`apply_patch`/PowerShell 变形拦截、存储锁序死锁与 symlink/junction 穿越，发布边界声明 `SECURITY.md` 明确插件静态分析与宿主/OS 沙箱分工。

</details>

<details>
<summary>v3.1.0 专项硬化：考官可信度、三池硬预算与压缩摘要按需拉取</summary>

- **🛡️ 安全红线精准识别（H1）**：放行正常相对路径导入不再误伤编码流，同时保留完整内置凭据/删盘硬拦截，并完整支持中文/Unicode 文件名红线匹配（如 `配置.json`、`项目.db`）。
- **📋 改卷红牌与结构化语义审计（H2）**：识别复合断言、科学计数法、数字下划线、注释屏蔽、多语句失败分支（含向 `if (...) throw` 追加合取条件）与 `&& → ||` 降门行为；与 H3 共享引号感知命令分词器，区分合理 `cd <dir> && verify`、`node a/verify.mjs`、范围参数（`--full` / `--quick`）、多参数测试运行器及伪成功复合命令。
- **📎 考官证据台账防伪（H3）**：硬绑定「亲自实跑零退出命令」与「只读核查/失败/未知退出码命令」，精确区分不同目录/范围的验收身份，防止仅读二手报告、早期通过或跨项目验收冒充当前独立实测。
- **🏦 三池物理隔离硬预算（H4）**：`常规池`、`巡检子配额`、`完工终检保底池（默认 5 次）` 在途预占彻底分池存储且永不截断，支持并发 Token 预占、截断重试/切路/视觉降级前的实际请求级预算与急停复检及累积结算、本进程超时豁免、在途取消不误熔断，以及 `off` 模式统一拒发后台协同。
- **⚡ 增量看板防竞态与代次锁（H5）**：`pre-step` 仅在标题行/区块实质变动时推送增量 Diff，连续压缩失效时通过多轮代次对齐直接投递最新看板并保护缓存写回。
- **🧩 DSH 0.3.0-rc.2 压缩摘要按需拉取与硬超时（H6）**：按 `(会话地址, seq)` 惰性读取远程历史摘要并严格校验序号，Hook 启用切换安全无崩溃，远程拉取具备 12 秒硬竞速超时保护。
- **⭐ GitHub Star 全局三态持久化（H7）**：点星/取消状态同步落盘至 `~/.dsh/chief/github-star-state.json`（支持 `DSH_CHIEF_DATA_DIR` / `DSH_HOME`），通过三态（`unset` / `starred` / `unstarred`）与单调操作序号（`syncSeq`）防止旧窗口或并发乱序覆盖，磁盘写入失败时如实返回错误；该文件为单机全局状态（不按多 GitHub 账号隔离），公开计数波动（未处于取消等待期）不再误灭已点亮状态。

</details>

<details>
<summary>v3.0.0 范式革命：任务线接力、精简与专家双模式、开放语音与 DIY 工坊</summary>

在 DeepSeek Harness（DSH）里，一件事可能要聊好几轮。**参谋长用一条「任务线」把这些对话串起来。** 目标、任务板和工程档案跟着任务走，每段对话负责其中一段工作。

比如你在修运费计算。第一段对话查明了「超出首重不足 500 克也要按 500 克计费」，改好了代码，还差边界测试。以前换个窗口，你得把计费规则、改动和待办再讲一遍。

现在，把规则记进工程档案，把「验证 1000、1001、1500、1501 克」留在任务板上。打开 **「任务线」→「在新对话中继续」**，新对话就能接着做这四个测试。旧对话锁定为只读，随时可以回看当时的判断。

第一次用，精简模式的「主页」就能看进度和卡点。想让另一个模型复核，点「检查风险」请只读顾问看一遍。要换模型或调整参谋长能做的事，打开「设置 → 模型与权限」。

- **精简与专家模式**　默认显示主页、任务和任务线。有成员参与时会显示协同。切换到专家模式可调整托管、用量上限和安全规则，切换本身不会改变权限。
- **🧵 任务线跨对话接力**：将任务板、三层工程档案与助手记录绑定在逻辑任务线上，三层卡片呈现「目标进度 → 多段接力历史 → 跨窗协同」；一键「在新对话中继续」开启全新 0 历史对话，绝不修改宿主原生 JSONL 日志。
- **🎤 开放语音识别（Open STT）**：接入 5+1 类引擎（宿主本地、OpenAI 兼容接口、自定义本地 HTTP、DeepSeek、插件扩展与浏览器听写）并支持自动兜底；唤醒词监听与正式听写可独立分流（契约见 [docs/contracts/](docs/contracts/README.md)）。
- **🎨 DIY 工坊、动态视频壁纸 & 五套固定主题**：工坊整合「社区 / 皮肤壁纸 / 插件」三栏，支持桌面端一键装卫星插件与本地静态图 / GIF / 带声音动态视频壁纸；五套主题（经典 / 岩板 / 亚麻 / 琉璃 / 棱镜）顺序永久固定、只高亮当前项。
- **🛡️ 安全拦截与按需预设包**：内置删盘、强推与 `.env`/私钥路径硬拦截；新安装不再自带内置预设包，可前往「DIY 工坊 → 社区 → 拦截墙」按需安装与停用/卸载（旧版已有规则照常生效）；合并规则卡片等高对齐、去套娃命名。
- **🧠 记忆与档案双层隔离**：自带记忆拆分为「全局记忆」与「本项目记忆」，关闭记忆总开关时同步停止向主对话注入记忆段落；工程定论通过 `2,400T` 认知桌面按需拉取，支持隔夜冷对话瘦身（保护热 KV 缓存）与已完成子代理归档。
- **🔌 卫星扩展总线（`dsh-chief.extension/v1`）**：开放工程上下文槽、隔离语音/人格通道、15 类脱敏事件流与官方插槽，带一键断开总闸与免打扰模式（不装任何卫星插件同样 100% 完整可用）。
- **💰 省钱且随时急停**：`关停 / 巡检` 空闲 0 后台调用；输入栏红钮 `⏹ 急停` 立即打断所有后台动作。

</details>

[v3.4.0 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v3.4.0) · [v3.3.0](https://github.com/gluztm/dsh-chief/releases/tag/v3.3.0) · [v3.2.0](https://github.com/gluztm/dsh-chief/releases/tag/v3.2.0) · [v3.1.0](https://github.com/gluztm/dsh-chief/releases/tag/v3.1.0) · [v3.0.0 归档](https://github.com/gluztm/dsh-chief/releases/tag/v3.0.0) · [安全边界 (SECURITY.md)](SECURITY.md)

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
