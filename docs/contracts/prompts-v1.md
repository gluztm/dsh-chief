# 外置记忆提示词覆盖契约：`PROMPTS.json` (`v1`)

对应实现：`src/server/memory/external-memory-studio.js`、`src/server/core/api-handlers-ext.js`。

## 1. 适用范围与读写接口

允许用户在面板或外部工具中查看、微调与还原助手记忆工作台的 4 个内置整理/注入提示词，而无需修改源码。

- **落盘位置**：当前记忆目录下的 `PROMPTS.json`（默认 `~/.dsh/chief/memory/PROMPTS.json`）
- **HTTP 接口**：`POST /api/dsh-chief/chief/fact`
  - `op: 'ext_mem.prompts_get'`：读取全部槽位当前生效文本与默认模板
  - `op: 'ext_mem.prompts_save'`：传入 `key` 与 `content` 保存定制模板（空内容等同于重置）
  - `op: 'ext_mem.prompts_reset'`：传入 `key`（或 `'all'`）还原内建默认

## 2. 4 个可定制槽位与白名单变量

| 槽位 `key` | 作用说明 | `expectsJson` | 允许的模板变量 |
| :--- | :--- | :---: | :--- |
| `memory_extract` | 记忆提炼规则（输出 `memories: [{ text, category, pinned, scope }]`） | `true` | `{{conversation}}`、`{{current_date}}`、`{{existing_memories}}` |
| `diary_write` | 里程碑笔记风格（输出 `diary` 对象或 `null`） | `true` | `{{conversation}}`、`{{current_date}}`、`{{user_profile}}` |
| `profile_update` | 五维用户画像增量融合规则（输出 `profileUpdates`） | `true` | `{{conversation}}`、`{{current_date}}`、`{{user_profile}}` |
| `recall_inject` | 助手侧记忆召回目录前的可选引导语 | `false` | `{{current_date}}`、`{{memory_count}}` |

### `PROMPTS.json` 落盘结构示例

```json
{
  "version": 1,
  "updatedAt": 1765369000000,
  "prompts": {
    "recall_inject": "以下是截至 {{current_date}} 检索到的 {{memory_count}} 条高相关助手记忆线索（目录优先，按需结合当前上下文判别采用，勿生硬复读）："
  }
}
```

## 3. 硬边界约定

1. 外置 `PROMPTS.json` **仅用于助手侧（`@lead` 0 字节隔离）的记忆提炼、日记画像整理与召回引导**，绝不注入或覆盖安全内核系统指令与红线审批策略。
2. 模板插值采用严格的字符串精确替换（仅限上表白名单变量），禁用任意脚本求值。
3. 任意槽位均可通过 UI「还原系统默认」或 `ext_mem.prompts_reset` 即时回退至默认提示词。
