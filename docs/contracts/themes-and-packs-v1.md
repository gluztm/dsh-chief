# 视觉皮肤、桌宠与角色包契约：`custom-skin-v1` / `chief-pet-pack` / `chief-tavern-pack`

> 本契约定义自研主题、内置「外接 DIY 工坊」及社区静态索引仓（如 `chief-hub` / 可选纯静态页面）之间的只读 JSON 格式约定。

## 1. `custom-skin-v1`（主题配色与材质皮肤）

当前已内建支持在配置中同步的自定义皮肤结构（`store.customSkin` / `config.customSkin`）：

```json
{
  "schema": "custom-skin-v1",
  "id": "my-cobalt-night",
  "name": "钴蓝夜航",
  "baseTheme": "glass",
  "updatedAt": 1765369000000,
  "tokens": {
    "accent": "#38bdf8",
    "surface": "rgba(15, 23, 42, 0.78)",
    "card": "rgba(30, 41, 59, 0.65)",
    "text": "#f8fafc",
    "muted": "#94a3b8",
    "radius": "12px"
  }
}
```

## 2. `chief-pet-pack/v1`（桌宠 / 精灵挂件包）

通过 `extension-bus` 挂入浮动徽标或角标槽位时的精灵包清单格式：

```json
{
  "schema": "chief-pet-pack/v1",
  "id": "pixel-shiba",
  "name": "像素柴犬副官",
  "author": "community",
  "states": {
    "idle": { "sprite": "./sprites/idle.png", "frames": 4, "fps": 6 },
    "thinking": { "sprite": "./sprites/think.png", "frames": 4, "fps": 8 },
    "alert": { "sprite": "./sprites/alert.png", "frames": 2, "fps": 4 }
  },
  "lines": {
    "onSwap": ["新车换胎完毕，出发！"],
    "onBlocked": ["注意安全红线！"]
  }
}
```

## 3. `chief-tavern-pack/v1`（酒馆 / 角色卡与差分立绘包）

```json
{
  "schema": "chief-tavern-pack/v1",
  "id": "tactical-adjutant-01",
  "name": "银翼参谋",
  "voiceProfile": {
    "provider": "openai-compatible",
    "voiceId": "alloy"
  },
  "expressions": {
    "neutral": "./portraits/neutral.webp",
    "focused": "./portraits/focused.webp",
    "warning": "./portraits/warning.webp"
  },
  "personaPrompt": "简练干脆、以任务线全局与风险收敛优先的副官口吻"
}
```

## 安全约束

所有外部资源包不得包含内联 `<script>`、不得外泄用户密钥，也不得声明修改项目源码或绕过审批流的权限。
