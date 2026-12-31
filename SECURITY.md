# 安全政策 (Security Policy)

## 支持版本

| 版本 | 是否接收安全修复 |
| :--- | :---: |
| `4.1.x` | ✅ 支持 |
| `4.0.x` | ✅ 支持 |
| `3.x` | ⚠️ 仅关键安全修复（建议升级至最新版） |
| `<= 2.x` | ❌ 请升级至最新版 |

## 数据存储与服务请求

Chief 默认将状态、档案和审计记录保存在本机 `~/.dsh/chief/`。插件无外部 npm 运行时依赖，未内置使用情况遥测。以下操作的数据流取决于所选服务。

| 操作 | 需要核对的边界 |
| --- | --- |
| 主对话、路由或顾问调用 | 使用远程模型时，请求中包含的提示词、上下文和附件会发送给相应服务。不同角色可能使用不同提供商。 |
| 模型单价 | 支持的官方 API 模型默认按需访问固定的 DeepSeek 公开价格页，可在「模型单价与明细」关闭自动同步。请求不附带密钥、对话、用量或模型参数。本地 chief/model-prices.json 保存价格版本、自定义模型标识与同步设置。 |
| 语音识别与合成 | 云端识别需要传输音频，云端合成需要传输待朗读文本。选择系统语音时，另行核对系统的联网设置。 |
| 对外分享 | 导出或发送日志、截图前，请检查项目路径、对话内容和凭据。自动脱敏无法识别所有敏感信息。 |

## 核心安全边界

- **普通对话零介入**：未启用助手的会话严格保持 0 字节注入、0 写盘、0 拦截。
- **安全内核锁定**：`src/server/chief-executor.js` 与 `src/server/safety/*.js` 共 10 个安全核心文件受 MD5 校验与自动化门禁保护；除 `chief-executor.js` 外，其余服务端模块禁止引入 `child_process`。
- **凭据脱敏**：配置接口、审计日志与迁移导出包会将识别到的疑似密钥替换为 `[REDACTED]`。
- **Fail-Closed 鉴权**：全部 38 条本地 HTTP 路由默认启用同源环回鉴权，异常一律拒止（`401` / `403`）。

## 外部备份工具（`dsh.dataDirs`）边界

`package.json` 声明 `dsh.dataDirsVersion: 2` **Fail-closed 细粒度白名单子集**（共 8 条纯知识与工程资产，供 `dsh-config-manager` 等兼容工具按需备份迁移）：

- **仅开放纯知识与工程资产**：`chief/cabinets`、`chief/global-vault`、`chief/precipitated`、`chief/archive-evidence`、`chief/archives.json`、`chief/board.json`、`chief/boards`、`chief/mission-bindings.json`。全部 5 个目录项均配置 `exclude` 排除 `*.lock`、`*.tmp`、`*.tmp.*`、`*.bak`、`*.bak-*`。
- **严禁声明顶层 `chief/` 并硬排除以下内容**：
  - 含明文凭据与历史全量快照：`chief-state.json*`、`backups/`、`rollbacks/`；
  - 需人工二次确认或单栏锁定保护：`guard-walls.json`、`memory/USER_PROFILE.json`；
  - 只读审计账本（防还原时盲覆盖）：`chief-audit.jsonl`；
  - 可重建缓存与跨机脏运行态：`indexes/`、`memory/EMBEDDINGS_CACHE.json`、`state-archive/`、`receipts/`、`waiting/`、`results/`、`teams/`、`voice-inbox/`、`uploads/`。
- **完整脱敏配置与安全规则迁移**：请继续使用参谋长内置三域 `.chief-bundle.zip` 导出/预览/导入流程（走 `SecretRedactor` 脱敏、`guard-walls.json` 二次确认与审计只读隔离）。

## 静态安全护栏与宿主/操作系统职责边界

`safety/command-analyzer.js`、`safety/invariant-guards.js`、`safety/path-guard.js` 与 `safety/guard-walls.js` 共同构成执行前**静态命令与路径分析层**，用于在工具落地前拦截已知凭据路径触及、破坏性命令、用户红线违例以及无法静态证明安全的动态 Shell 构造（已知凭据路径与破坏性命令直接 `deny`，非常规或动态命令默认转为人工确认 `ask`；全载荷扫描覆盖多字段及嵌套编辑参数）。

**静态分析护栏不等价于操作系统级沙箱**，以下能力与风险边界由宿主（DeepSeek Harness）和操作系统本身承接，不纳入插件静态层的“绝对拦截”承诺：

1. **底层文件系统链接**：预置硬链接、符号链接、NTFS Junction 指向凭据文件等在纯命令文本中无法预判的文件系统级别名。
2. **宿主环境与执行链预置风险**：进程环境变量预注入（如 `NODE_OPTIONS`）、`PATH` 劫持、本地二进制替换或工作区内已有 Git / npm 脚本钩子（插件侧已将 `git`、本地脚本与 `npm` 执行子命令统一交由人工确认）。
3. **进程级隔离与权限控制**：宿主进程环境变量净化、网络访问控制与操作系统级真实文件打开权限边界。
4. **人工显式覆盖**：用户主动关闭「安全拦截」总开关，或在人工确认弹窗中明确点击放行后的执行后果。
5. **协同定论复用范围**：跨窗复用历史工程定论时，命中项仅作 `advisoryHint` 参考；涉及审批/授权类决策强制保留人工弹窗确认，绝不自动跳过。

## 报告安全漏洞

如发现越权写入、拦截绕过、凭据泄露或鉴权漏洞，请**不要**直接在公开 Issue 中披露复现细节：

1. 请通过 GitHub 仓库的 **Security → Advisories → Report a vulnerability** 提交私密报告；
2. 附上复现步骤、环境版本（操作系统、DSH 版本、`dsh-chief` 版本）及脱敏后的日志片段；
3. 请务必先抹去真实 API Key、Token 与个人隐私路径。
