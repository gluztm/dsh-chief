# 参与贡献 (Contributing)

感谢你关注 **`dsh-chief`**！

## 投稿渠道分流

- **皮肤主题 / 动态壁纸 / 提示词 / 拦截墙预设包**：请直接前往静态社区资产仓 **[gluztm/dsh-chief-hub](https://github.com/gluztm/dsh-chief-hub)** 提交，无需修改主插件代码。
- **卫星插件 / 开放语音适配器**：请先阅读 [docs/contracts/README.md](docs/contracts/README.md) 中的 `v3.0.0` 冻结契约（`4.0.x` 继续向后兼容）。
- **核心功能修复与改进**：欢迎在本仓库提 Issue 或 Pull Request。

## 本地开发与校验

需要 **Node.js `>= 22.13.0`**，本仓库 **0 外部 npm 依赖**，克隆后可直接运行校验：

<!-- auto:metrics:contrib-ci-block -->

```bash
# 1. 修改 src/client/ 后重新拼装 client.js
npm run build:client

# 2. 校验前端拼装产物、全量语法、类型检查与文档指标同步
npm run check:client
npm run check:syntax
npm run check:types
npm run check:docs   # 文档版本/模块数漂移时运行 npm run sync:docs 自动回填

# 3. 运行全量 CI 门禁（53 项 verify-*.mjs 版本门禁）
npm run test:ci
```

<!-- /auto:metrics:contrib-ci-block -->

## 开发约束

1. **普通对话零介入**：未启用助手的会话绝不注入提示词、不写盘、不拦截。
2. **安全内核红线**：`src/server/chief-executor.js` 与 `src/server/safety/*.js` 受 MD5 校验保护，非必要请勿改动；除 `chief-executor.js` 外禁止使用 `child_process`。
3. **无环模块化**：保持单向依赖、零循环依赖、零 `export let`。
4. **文档同步**：面向用户的新增能力与变更请同步更新 `README.md` / `README.en.md` 与 `CHANGELOG.md`（使用大白话，避免堆砌内部函数名）。
