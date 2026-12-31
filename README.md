<div align="center">

# DSH 参谋长 (`dsh-chief`)

**DeepSeek Harness 的任务协作与交付插件** · <!-- auto:metrics:readme-zh-ver -->`v4.1.0`<!-- /auto:metrics:readme-zh-ver -->

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/zh/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

[安装与兼容性](#安装与兼容性) · [架构与验证](docs/ARCHITECTURE.md) · [安全边界](SECURITY.md) · [English](README.en.md)

<a href="https://www.bilibili.com/video/BV1q3Suz8EGg/" title="▶ 观看 4K60 实机演示 · B 站"><img src="assets/hero-banner.webp?v=4.0.0-xmas" alt="DSH Chief 4.0 · 说出想要的结果，拿到能用的成品。戴圣诞帽和红围巾的琉璃虎鲸从输入框跃出，带出网页、图表和清单三张成品卡。" width="76%" /></a>

**[▶ 观看 4K60 实机演示 · B 站](https://www.bilibili.com/video/BV1q3Suz8EGg/)**　·　[互动全景图解](https://gluztm.github.io/dsh-chief/visual-guide.html)

</div>

<a id="核心界面一览"></a>

## 双模式

<table>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/02-v4-simple-stage-deliverables.png"><img src="assets/readme/v4-simple-stage.webp?v=4.0.3" width="100%" alt="v4.0 精简模式工作舞台与成品交付卡（晨雾琉璃）" /></a><br />
<b>精简模式 · 查看交付的网页和文档</b>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/05-expert-tasks-and-collab.png"><img src="assets/screenshots/05-expert-tasks-and-collab.png?v=4.0.3" width="100%" alt="v4.0 专家模式任务流与看板" /></a><br />
<b>专家模式 · 追踪任务和代理分工</b>
</td>
</tr>
</table>

<sub>点击截图查看大图。图中使用演示数据，部分界面来自开发版。</sub>

<details>
<summary>欢迎页、语音、主题与专家工具</summary>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-welcome.webp"><img src="assets/readme/v4-simple-welcome.webp?v=4.0.3" width="100%" alt="v4.0 精简模式大屏欢迎页（暗色星夜幻想 + 可拖动罗盘 + 双模式卡片 + 双直达语音键）" /></a><br />
<b>精简大屏欢迎页（星夜幻想 · 暗色）</b><br />
<sub>可拖动指南针 · 人机协作/离桌托管 · 双直达语音键 · 三角色模型</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-ios-voice-mode.webp"><img src="assets/readme/v4-ios-voice-mode.webp" width="100%" alt="v4.0 经典 iOS 模糊声波语音浮层与随时语音设置" /></a><br />
<b>经典 iOS 模糊声波浮层 & 随时语音设置</b><br />
<sub>五层发光丝绸声波 · DeepSeek / 本机 / 云端 TTS 与 STT 随时切换</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-five-themes-daylight.webp"><img src="assets/readme/v4-five-themes-daylight.webp?v=4.0.3" width="100%" alt="v4.0 五套主题日间模式光学波纹对照" /></a><br />
<b>五套主题日间模式光学波纹对照</b><br />
<sub>星夜幻想 / 精密蓝图 / 晨雾琉璃 / 温润纸感 / 经典纯粹</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/06-expert-archives-and-desktop.png"><img src="assets/screenshots/06-expert-archives-and-desktop.png?v=4.0.3" width="100%" alt="v4.0 专家模式工程档案柜与认知桌面" /></a><br />
<b>工程档案柜与 2,400T 认知桌面</b><br />
<sub>桌面常驻核心 · 抽屉零字节按需拉取</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/07-expert-memory-and-profile.png"><img src="assets/screenshots/07-expert-memory-and-profile.png?v=4.0.3" width="100%" alt="v4.0 专家模式记忆库与用户画像" /></a><br />
<b>记忆库与画像（专家模式）</b><br />
<sub>全局与项目记忆 · 历史快照与星图整理</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/08-expert-safety-walls-and-tiers.png"><img src="assets/screenshots/08-expert-safety-walls-and-tiers.png?v=4.0.3" width="100%" alt="v4.0 专家模式安全拦截墙与权限分级" /></a><br />
<b>安全拦截墙与权限分级</b><br />
<sub>工具执行前硬拦截 · 规则锁定与分级授权</sub>
</td>
</tr>
</table>

- **经典 iOS 声波语音**：输入框底部分成两个按钮，「录制音频」把语音转成文字填进输入框，「语音模式」（`Alt+V`）直接和参谋长说话。5 层发光声波浮层跟随主题和明暗变色，右上角随时切换 DeepSeek / 本机系统 / OpenAI 兼容的语音合成与识别。
- **全字库模糊音唤醒**：零依赖的拼音引擎内置 GB2312 一级字库 **394** 条音节边界，覆盖平翘舌、前后鼻音、`n/l/r`、`f↔h` 和英文近音，喊名字被识别成同音字也能唤醒，同时保留防误触护栏。
- **五套主题与厂牌罗盘**：星夜幻想、精密蓝图、晨雾琉璃、温润纸感、经典纯粹，各有明暗两版；鼠标划过会激起光学波纹。另有圣诞限定雪景，2027 年 1 月 4 日后自动收起。
- **低配电脑友好**：背景画布分辨率上限 1.25 倍，闲时动效降到 20fps，安静时进入 0fps 休眠，毛玻璃模糊半径也收紧了。
- **三角色模型配置**：在输入框底部的一个弹窗里设置「主对话 · 路由 · 顾问」三个模型和思考深度。

</details>

从侧边栏到双模式 · [五代架构演进](docs/EVOLUTION.md)

<div align="center">
  <!-- auto:metrics:readme-zh-evo-gif --><img src="assets/evolution-roadmap.gif?v=4.1.0" alt="dsh-chief v1.0 到 v4.0 五大时代架构演进动图" width="92%" /><!-- /auto:metrics:readme-zh-evo-gif -->
</div>

## 为什么用 Chief

在 DeepSeek Harness（DSH）里换一个对话，仍能接着同一条任务线推进。主对话负责执行，子代理按需分工，顾问独立复核。精简模式直接查看成品，专家模式可以追踪每次委派和复核。

| 工作中的问题 | Chief 如何处理 |
| --- | --- |
| 对话太长，换窗口后如何接续？ | [任务线](src/server/board/mission-store.js)保存目标和进度，新对话可以接回原任务。 |
| 后台作业退出，算交付了吗？ | [等待中心](src/server/board/waiting-center.js)分开记录作业退出、执行者交付、复核和采纳。 |
| 复核发现问题，怎么跟进？ | [顾问](src/server/core/advisor-consult.js)按任务记录阻断理由，修复后带上同一任务 ID 和证据再审。 |
| 想从旧版成品继续改？ | [作品库](src/server/core/result-library.js)为结构化作品保留版本快照，支持回滚和从历史版本分支。 |

<!-- auto:metrics:readme-zh-release-top -->

[v4.1.0 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v4.1.0) · [更新日志](CHANGELOG.md) · [安全边界 (SECURITY.md)](SECURITY.md)

<!-- /auto:metrics:readme-zh-release-top -->

<a id="30-秒上手"></a>

## 安装与兼容性

1. **安装插件**（在 [DSH 插件市场](https://www.dsh.so/zh/artifact/dsh-chief/) 搜 **`dsh-chief`** 一键安装）。以下命令适用于桌面版自带的 CLI。通过 npm 安装的独立 CLI 不能管理桌面配置，网页版可将 `desktop` 换成 `web`。
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **打开参谋长**：刷新或重启 DSH，点右上角「DSH 参谋长」，默认进入精简大屏。参谋长只在你启用的对话里工作，其他普通对话不受影响。
3. **说出第一个需求**：在欢迎页写下想要的结果并发送，会自动新建对话开工。发送会发起模型请求，产生用量。
4. **按需切换**：欢迎页可以在「人机协作」和「离桌托管」之间选；需要完整工程工作台（任务线、看板、档案、记忆、安全墙等）时，点右上角「更多选项 → 切换到专家模式」。切换模式只改变界面，不会扩大权限。

| DeepSeek Harness (DSH) 版本 | 面板 / 看板 / 档案 / 拦截 | 命名子代理树 (`task.dispatch` / `team.*`) | 说明 |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5`（含 `0.2.3+` / `0.3.x` / `0.4.0-rc.1` / `0.4.0-rc.2`）** | 完整可用 | 完整可用 | 已适配 Cordis 4.2/4.3（`:` 关联服务键）、Workspace v3 环境目录、会话标题同步、`job/detached` 与前台任务过滤、三代 fail-closed HTTP 鉴权、侧栏热重载防重挂载、原生确认弹窗 |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | 完整可用 | 完整可用 | 原生支持子代理名称解析与 `tools/pre-execute` 拦截 |
| `0.2.0 ~ 0.2.2-rc.1` | 正常挂载 | 提示升级 | 自动限缩高风险子代理派发并提示升级宿主 |

<details>
<summary>更多安装方式（GitHub / 离线包）、拦截预设与外部派单说明</summary>

<!-- auto:metrics:readme-zh-tarball -->

```bash
# 从 GitHub main 最新代码安装
dsh plugin --profile desktop add github:gluztm/dsh-chief

# 安装 v4.1.0 预构建离线包
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v4.1.0/dsh-chief-4.1.0.tgz
```

<!-- /auto:metrics:readme-zh-tarball -->

- **按需安装拦截墙预设包**：前往 **「DIY 工坊 → 社区 → 拦截墙」** 挑选安装；安装后在工坊或安全边界页的「已安装预设包」即可切换 `全局 / 仅本工程 / 已暂停` 或移除（删除仅移除本地规则，不会关闭内置防误操作检查）。
- **协同直连 Codex 派单**：面板直接给 Codex 派单默认采用**本机只读模式**，旧后台未声明只读能力时会直接拒发；确需改文件时需手动勾选「允许修改文件」。结果不明时请先查运行记录，避免重复派发。

**子代理模型选择**

新建子代理时，`chief_board` 的 `task.dispatch` 优先使用本次传入的 `modelRef`，其次使用任务上保存的 `modelRef`，最后读取 DSH 的默认子代理模型。格式为 `provider/model`，例如 `worker/org/model-b`。`provider` 参数仍只表示启动方式 `spawn` 或 `fork`。

启用白名单时，所选模型必须在名单内。未指定模型时，若名单只有一项则使用该项。若有多项且父模型不在其中，请指定一个允许的模型。未启用白名单时，未指定模型且无宿主默认值才继承父模型，显式选择仅允许当前父模型。已有会话续发不切换模型。

</details>

## 权限、费用与数据

- **权限** · 默认按会话启用。人机协作会在关键写操作和派单前请求确认。输入栏的「急停」可中断后台动作。
- **费用** · 主对话和顾问复核都会消耗模型额度。离桌托管默认不限次数和额度，可在专家模式设置上限。
- **数据** · 默认状态目录为 `~/.dsh/chief/`。使用远程模型时，请求中的上下文会发送给对应服务。语音数据的处理位置取决于所选服务。通过 `dsh.dataDirs` v2 细粒度安全白名单仅开放纯知识与工程档案供 `dsh-config-manager` 等工具迁移，凭据、安全红线与审计账本硬排除（完整脱敏迁移请走内置 `.chief-bundle.zip`）。详见[安全边界](SECURITY.md)。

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

<details>
<summary>流程示例 · 修复分页问题</summary>


以修一个分页 bug 为例，你只需要说「最后一页少了，帮我修好并补上测试」：

| 阶段 | 你看到的 | 后台在做的 |
| :--- | :--- | :--- |
| 收到 | 正在确认问题 | 绑定对话、项目和这次需求 |
| 制作 | 已复现最后一页遗漏，正在修复 | 按真实的测试结果推进，并行的子任务各自计数 |
| 需要决定 | 需要修改一个文件并运行测试 | 列出文件和命令，你可以确认、拒绝或补充说明 |
| 复核 | 正在验证修复 | 顾问对照实际改动、退出码和回归结果，只重做没通过的部分 |
| 交付 | 修复记录和测试结果 | 差异和核验凭据可以展开查看；只做了诊断时会写明「待授权」 |

</details>

## 架构与验证

从[实现与测试索引](docs/ARCHITECTURE.md)追踪任务线、委派回执、顾问复核与作品版本。复现步骤见[贡献指南](CONTRIBUTING.md)。[扩展契约](docs/contracts/README.md)说明插件与外部适配器的接口。

## Chief 4.x · 从需求到成品

### 同一项任务，两种视图

在精简大屏提出需求，跟踪制作、复核和交付。想知道哪一步受阻、顾问提出了什么意见，就切到专家侧栏查看任务和复核记录。两种视图共享任务状态，切换时权限保持不变。

### 成品交付与版本管理

以上方的书店经营汇报为例，交付后可以从成品卡分别打开 HTML 汇报页和 Markdown 摘要。要改版式，可以接着说「把营收图表移到首屏，保留原来的摘要」。

点右上角「作品库」查看当前会话收录的作品。成品文件可从更多菜单收录，库里只记文件路径和基本信息，移出不会删除原文件。对已存入[作品库](src/server/core/result-library.js)的结构化作品，可以比较版本、回滚，或从历史快照创建分支。原稿留作存档，演示版可以沿着新分支继续改。

点「主对话」查看最近回复和操作。任务完成后，「协作与耗时」默认收起，点开就能回看过程。

点进展卡片里的「用量与设置」或「费用与设置」，查看上下文占用、生成速度和用量构成，或切换模型和思考强度。开启顾问把关后，可在「顾问对话」里点「立即请顾问复核」。

展开「模型单价与明细」可手动同步或关闭自动同步。使用官方 API 的 Flash 或 V4 Pro 时，查看进展会在本地价格超过 6 小时后后台检查 [DeepSeek 官方价格表](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)。失败时沿用缓存或内置参考价。按请求的北京时间区分忙闲时段，节假日依据 [2026 年](https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm)和 [2027 年](https://www.gov.cn/zhengce/zhengceku/202611/content_7085102.htm)放假安排。中转服务可按提供商和模型填写每百万 Token 的人民币单价，同一台机器上的会话共用。新价格从同步或保存时生效。

优先显示宿主回传的费用，Plan 等值单列。缺少费用时，按未命中输入、缓存命中和输出估算，标有 ≈ 的金额仅供参考。缺少可靠的用量或历史单价时跳过估算，实际扣费以服务商账单为准。

<details>
<summary>会话、安全拦截、急停与术语</summary>

- **不想普通聊天也挂着安全拦截怎么办？** 新对话默认**未启用**，不注提示词也不拦截；需要全自动保护可去 `⚙️ 设置` 开启「新会话默认自动启用」。
- **哪些操作会被拦截？** 启用安全拦截后，程序检查已知危险命令和敏感路径。宿主与操作系统负责进程和文件权限隔离，详见[安全政策](SECURITY.md)。
- **怎么立刻叫停？** 点输入栏最右侧红色 `⏹ 急停` 按钮立即打断全部后台动作；切回 `⏸ 关停` 即完全静默。
- **不写代码也能用吗？** 可以。精简模式就是为此设计的：用大白话说需求，在成品卡上预览、点选修改、下载。

| 术语 | 一句话大白话 |
| :--- | :--- |
| `主对话 (@lead)` / `小助手` | 主对话专心写代码改工程；小助手待在对话之外盯进度、记档案、查安全 |
| `任务线` / `在新对话中继续` | 跨多次对话串起同一个长期项目，聊长了带着进度一键换新对话不丢上下文 |
| `L0–L3` / `关停·巡检·托管` | `L0` 只读默认值，与后台积极度解耦；日常推荐 `L2 + 巡检` |
| `🛡️ 安全拦截` / `📝 给 AI 的规矩` | 前者是程序在工具执行前硬拦（AI 绕不过），后者是每轮文字提醒 |
| `📌 认知桌面` / `档案柜` | 只有摆上桌面的 ≤6 份 / `2,400T` 才每轮进主对话，其余 `0` 字节放抽屉 |
| `梦境整理` / `6 通道传呼` | 后台比对原文审计旧档综合 Wiki；异常/收工秒推飞书/钉钉/企微/TG 等 |

</details>

<details>
<summary>模块架构、6 个模型工具与本地安全边界（v4.0）</summary>

<!-- auto:metrics:readme-zh-arch-summary -->

`v4.1.0` 采用 **0 外部 npm 依赖、无环依赖、无 `export let`** 的模块化架构（`src/server/` 124 模块 + `index.js` 与 `src/client/` 157 模块、38 条同源环回路由、6 个模型工具），完整结构与演进取舍见 **[架构设计 (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**、**[演进之路 (`EVOLUTION.md`)](docs/EVOLUTION.md)** 与 **[公共扩展契约 (`docs/contracts/`)](docs/contracts/README.md)**。

<!-- /auto:metrics:readme-zh-arch-summary -->

| 分层 | 模块范围 | 关键边界与机制 |
| :--- | :--- | :--- |
| **前端视图 (`src/client/`)** | <!-- auto:metrics:readme-zh-client-count -->`157` 模块<!-- /auto:metrics:readme-zh-client-count -->（含 `simple/` 精简双轨成品台、`v3/` 五套主题与 `wave-field`/`wave-holiday` 光感背景、`voice-phonetics` 全字库模糊音唤醒、`voice-quick-settings` 随时语音设置、`compass` 指南针体系、iOS 声波语音浮层等） | 精简大屏与专家侧栏双形态；38 条同源环回 API（三代 fail-closed 鉴权 `401/403`） |
| **安全与存储内核 (`src/server/safety/` 等)** | `src/server/safety/` 9 模块 + `chief-executor.js`（MD5 校验锁定） | `O_EXCL` 跨进程/线程原子文件锁；反管道/内联脚本/引号变形/符号链接探测；秘钥落盘 `[REDACTED]` |
| **扩展总线与长程防膨胀 (`src/server/extensions/` 等)** | `extension-bus.js`、`mission-store.js`、`chief-stt.js`、`hygiene-cold-compact.js`、`hygiene-subagent-retire.js` | Pipe A 工程槽 / Pipe B 0 字节隔离、任务线指针解耦、开放 STT 路由与冷对话三阶段瘦身 |

Chief 和 Router 可以直接请 Advisor 复核，再把综合结论交给主对话。计划前、卡点和交付前可分别用 `chief_router` 的 `before_plan`、`stuck` 和 `before_done` 意图。

委派任务复核时请带 `taskId`。严重问题会阻止该任务通过 `report_task` 报告完成。修复后用相同的 `taskId`、`intent="before_done"` 和 `evidence` 提交验证结果，Advisor 明确通过后解除阻断。普通建议由 Chief 综合判断。未指定任务的终检只约束会话级复核，不会冻结其他任务。

协调任务用 Router，复核方案用 Advisor。顾问缺少关键事实时可随建议附一条核查问题。主对话下次工作时才会收到，空闲时不会被唤醒。每条最多提醒一次，超时后关闭。答复时请使用原通道并带上问询 ID。`chief_board` 的问询答复以及顾问的支持、报结入口同样可用。

| 注册工具 | 用途 | 常用动作或模式 |
| :--- | :--- | :--- |
| `chief_router` | 评估路由、发起协同、申请支持、报结任务和回传问询 | `route`、`request`、`support`、`report_task`、`reply_inquiry` |
| `chief_advisor` | 独立只读会诊（支持截图与 3 档上下文）和核查答复 | `consult`、`reply_inquiry` |
| `chief_board` | 任务流、档案检索拉取、协同传信、安全墙查询与压缩 | `graph.plan`、`task.update`、`archive.search`、`archive.pull`、`wall.list`、`context.compact` |
| `chief_memory` | 会话热记忆读写（决策 / 进展 / 验证 / 风险） | `list`、`get`、`add`、`update`、`remove` |
| `chief_boundaries` | 全局 `📌` 红线、必做检查与注意事项 | `get`、`set`、`add`、`pin`、`remove` |
| `chief_handoff` | 预览并生成自包含跨窗口 Markdown 交接单 | `preview` / 会话接力 |

</details>

---

<!-- auto:metrics:readme-zh-release-bottom -->

[v4.1.0 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v4.1.0) · [更新日志 (`CHANGELOG.md`)](CHANGELOG.md) · [安全边界 (`SECURITY.md`)](SECURITY.md)

<!-- /auto:metrics:readme-zh-release-bottom -->

---

## 贡献者

| 贡献者 | 主要工作 |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | 项目发起、产品设计、4.x 版本定位与仓库首页策划、长期维护 |
| [Gemini](https://github.com/gemini-code-assist) | 多轮接力核心研发、全量安全审计主审与 `src/server/safety/` 安全内核、测试门禁、桌面端实机验收与主题风格参考 |
| [Codex](https://github.com/codex) | 多轮接力模块化拆分、R9 体验整改、并发压测、红队边界审计与主题风格参考 |
| [Claude](https://github.com/claude) | 多轮接力安全审计复核、文档与界面大白话重构、沙盒 E2E 闭环打磨与主题风格参考 |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness 宿主运行时、SuperAgent 支持与预设主题风格参考 |

---

## 开源协议

基于 **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)** 开源。
