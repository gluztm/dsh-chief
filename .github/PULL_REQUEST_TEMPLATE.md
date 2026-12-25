## 变更说明

<!-- 用 1–3 句大白话说明本次改动解决了什么问题或新增了什么能力 -->

## 验收检查

- [ ] `npm run check:client`、`npm run check:syntax`、`npm run check:types` 与 `npm run check:docs` 通过
- [ ] `npm run test:ci` 全部门禁通过
- [ ] 未破坏普通对话默认 **0 字节 / 0 界面 / 0 拦截** 隔离原则
- [ ] 未改动安全内核锁定文件（`src/server/chief-executor.js` 与 `src/server/safety/*.js`），或在 PR 说明中明确解释原因并同步更新校验
- [ ] 相关中英文文档 / `CHANGELOG.md` 已同步更新（如适用）
