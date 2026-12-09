/**
 * constants.js
 *
 * Static UI labels, permission meta, tab descriptors, and shared client constants.
 */

export const API = 'api/dsh-chief'

export const SIDE_ID = 'dsh-chief'

export const BRAND_NAME = 'DSH 参谋长'

export const EXPECTED_BACKEND_BUILD = '2.6.0'

export const CHIEF_PERMISSION_LABELS = {
  advisor: 'L0 · 顾问模式',
  assistant: 'L1 · 助手模式',
  strategist: 'L2 · 参谋模式',
  chief: 'L3 · 参谋长模式',
}

export const INTERVENTION_TIER_DESC = {
  advisor: 'L0 顾问档：只看并给建议。不改项目文件、看板或档案，也不打断主对话。',
  assistant: 'L1 助手档：含 L0 全部只读分析与建议，另会自动整理记忆、档案和看板；不改代码也不插话或压缩。',
  strategist: 'L2 参谋档：含 L1 全部能力；改文件、递话和压缩前都会弹窗问你同意后再执行。',
  chief: 'L3 参谋长档：含 L2 全部能力；直接带主对话和子代理干活、纠偏、压缩并续跑，带防死循环保护。',
}

export const RUN_MODE_OPTIONS = [
  { key: 'off', label: '关停', shortLabel: '关停', hint: '平时完全不动不花钱，只有你主动问它或点按钮时才干活。' },
  { key: 'patrol', label: '巡检', shortLabel: '巡检', hint: '平时不动不花钱，只有在出错、断线或被安全拦截时才出来帮忙。' },
  { key: 'managed', label: '托管', shortLabel: '托管', hint: '一直在后台盯着把事做完，有空时顺手整理资料；闲置 15 分钟自动停，带费用上限。' },
]

export const THINKING_EFFORT_OPTIONS = [
  { key: 'auto', label: '自适应', shortLabel: '自动', badge: '自动换挡', hint: '按任务难易自动调思考深度。写摘要或梦境漫游时关闭，排查或设拦截规则时调高。' },
  { key: 'off', label: '关闭思考', shortLabel: '关', badge: '关闭思考', hint: '直接输出回答，不做深度思考，速度最快。' },
  { key: 'low', label: '低强度', shortLabel: '低', badge: '低思考', hint: '简单检查和日常问答。' },
  { key: 'medium', label: '中强度', shortLabel: '中', badge: '中思考', hint: '日常推理、写代码和复盘。' },
  { key: 'high', label: '高强度', shortLabel: '高', badge: '高思考', hint: '处理复杂问题、设拦截规则、强介入和总结经验。' },
  { key: 'xhigh', label: '极高强度', shortLabel: '极高', badge: '极高思考', hint: '处理多条规则冲突、严重故障和复杂分析。' },
]

export const STATUSES = ['todo', 'doing', 'blocked', 'done']

export const STATUS_LABEL = { todo: '待推进', doing: '推进中', blocked: '受阻', done: '已完成' }

export const STATUS_BADGE = { todo: '○ 待推进', doing: '推进中', blocked: '⚠ 受阻', done: '✓ 已完成' }

export const STATUS_HEX = {
  todo: '#8e8e93',
  doing: '#0a84ff',
  blocked: '#ff453a',
  done: '#30d158',
}

export const STATUS_BG = {
  todo: 'rgba(142, 142, 147, 0.16)',
  doing: 'rgba(10, 132, 255, 0.16)',
  blocked: 'rgba(255, 69, 58, 0.18)',
  done: 'rgba(48, 209, 88, 0.15)',
}

export const TABS = [
  { key: 'chief', label: '主页' },
  { key: 'tasks', label: '任务' },
  { key: 'peers', label: '协同' },
  { key: 'archive', label: '资料' },
  { key: 'extmem', label: '记忆' },
  { key: 'boundaries', label: '边界' },
]

export const RELAY_MODES = [
  { key: 'steer', label: '插话', hint: '对方正在干活时，下一步立刻插进去提醒。' },
  { key: 'followup', label: '递话', hint: '排在当前话后面发，对方空闲时直接唤醒。' },
  { key: 'silent', label: '备忘', hint: '先放到收件箱里，不打断也不叫醒对方。' },
]

export const BOUND_LISTS = [
  { field: 'allowed', label: '必须做', dot: 'var(--dnb-sage, #63d1b0)' },
  { field: 'forbidden', label: '不要做', dot: 'var(--dnb-coral, #f28b88)' },
  { field: 'notes', label: '注意', dot: 'var(--dnb-amber, #f3be6d)' },
]

export const BOUND_CAP = 20

/* ------------------------------------------------------------------ store */

export const GENERIC_OWNERS = new Set(['', 'agent', 'lead', 'user', 'operator', 'chief', 'main', 'root'])

export const SEC_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

export const SEC_MAX_IMAGES = 4

export const SESSION_PALETTE = [
  { dot: '#3b82f6', bg: 'rgba(59,130,246,0.12)', border: 'rgba(59,130,246,0.38)', text: '#60a5fa', label: '蓝' },
  { dot: '#10b981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.38)', text: '#34d399', label: '绿' },
  { dot: '#f59e0b', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.38)', text: '#fbbf24', label: '橙' },
  { dot: '#a855f7', bg: 'rgba(168,85,247,0.12)', border: 'rgba(168,85,247,0.38)', text: '#c084fc', label: '紫' },
  { dot: '#ec4899', bg: 'rgba(236,72,153,0.12)', border: 'rgba(236,72,153,0.38)', text: '#f472b6', label: '粉' },
  { dot: '#06b6d4', bg: 'rgba(6,182,212,0.12)', border: 'rgba(6,182,212,0.38)', text: '#22d3ee', label: '青' },
]

export const PAPERCLIP_META = {
  gold: {
    color: '#ffe033',
    pinStroke: '#ffe44d',
    glow: 'drop-shadow(0 0 3.5px rgba(255, 224, 51, 0.62))',
    bg: 'rgba(255, 224, 51, 0.17)',
    border: 'rgba(255, 224, 51, 0.56)',
    label: '金别针（核心）',
    short: '核心',
    tip: '金别针：核心资料，优先留桌面（点一下切换）',
  },
  silver: {
    color: '#cbd5e1',
    pinStroke: '#cbd5e1',
    glow: 'none',
    bg: 'rgba(203, 213, 225, 0.13)',
    border: 'rgba(203, 213, 225, 0.38)',
    label: '银别针（日常）',
    short: '实录',
    tip: '银别针：日常记录和资料（点一下切换）',
  },
  copper: {
    color: '#9a583b',
    pinStroke: '#7c4329',
    glow: 'none',
    bg: 'rgba(124, 67, 41, 0.18)',
    border: 'rgba(124, 67, 41, 0.44)',
    label: '铜别针（旧档）',
    short: '归档',
    tip: '铜别针：旧资料，不够放先撤（点一下切换）',
  },
}

export const FOLDER_EAR_TAG = {
  coords: 'COORDS · 坐标',
  incidents: 'CASE · 实录',
  contracts: 'SPEC · 契约',
  ops: 'OPS · 运维',
  plans: 'PLAN · 蓝图',
  inbox: 'INBOX · 待分拣',
}

export const SIX_GOAL_ROWS_META = [
  { key: '总目标', shortKey: '总目标', role: 'goal', aliases: ['总目标'], color: 'var(--dnb-text)', bg: 'transparent' },
  { key: '当前推进目标', shortKey: '当前推进', role: 'progress', aliases: ['当前推进目标', '当前推进'], color: 'var(--dnb-text-3)', bg: 'transparent' },
  { key: '受阻目标', shortKey: '当前受阻', role: 'blocked', aliases: ['受阻目标', '卡点', '受阻'], color: 'var(--dnb-coral, #f28b88)', bg: 'var(--dnb-coral-soft, rgba(242, 139, 136, 0.13))' },
  { key: '需要什么', shortKey: '还需补齐', role: 'need', aliases: ['需要什么', '尚需条件'], color: 'var(--dnb-text-3)', bg: 'transparent' },
  { key: '用户需要提供什么', shortKey: '需你确认', role: 'userNeed', aliases: ['用户需要提供什么', '用户需要提供', '需用户提供'], color: 'var(--dnb-amber, #f3be6d)', bg: 'var(--dnb-amber-soft, rgba(243, 190, 109, 0.14))' },
  { key: '参谋长建议', shortKey: '行动建议', role: 'advice', aliases: ['行动建议', '建议', '助手建议', '助手的建议', '参谋长建议', '参谋长的建议', '参谋建议'], color: 'var(--dnb-accent)', bg: 'var(--dnb-accent-soft, rgba(159, 142, 255, 0.14))' },
]

export const DOCK_POLL_MS = 600

export const DEFAULT_UI_SKIN = 'glass'

export const UI_SKIN_OPTIONS = [
  {
    key: 'classic',
    zh: '精密蓝图',
    en: 'Blueprint Craft',
    tagZh: '工程机能',
    tagEn: 'Engineering',
    descZh: '工程蓝图点阵画布 · 机械压痕景深 · 多语义状态灯与精密左轨',
    descEn: 'Blueprint dot-grid · recessed mechanical depth · semantic LEDs & dock rail',
    swatches: ['#2F7CF6', '#3BC868', '#F25C54'],
  },
  {
    key: 'editorial',
    zh: '温润纸感',
    en: 'Warm Paper',
    tagZh: '书卷编辑',
    tagEn: 'Editorial',
    descZh: '暖调羊皮纸与衬线混排 · 零外框书页阅读流与圆角悬浮输入卡',
    descEn: 'Warm parchment & serif/sans mix · borderless editorial flow & floating card',
    swatches: ['#D97757', '#D4B06D', '#8CA87E'],
  },
  {
    key: 'botanical',
    zh: '晨雾琉璃',
    en: 'Frosted Mist',
    tagZh: '云母玻璃',
    tagEn: 'Mica Glass',
    descZh: '悬浮云母毛玻璃三岛 · 细腻光雾通透层与高反差纯色交互',
    descEn: 'Floating frosted Mica islands · translucent depth & monochrome actions',
    swatches: ['#339CFF', '#FAFAFA', '#40C977'],
  },
  {
    key: 'starlight',
    zh: '星夜幻想',
    en: 'Starlight Prism',
    tagZh: '棱镜光谱',
    tagEn: 'Optical Prism',
    descZh: '零缝蚀刻便当矩阵 · 禅意晶石侧轨与四色光谱折光棱边',
    descEn: 'Zero-gap etched bento · zen glide rail & 4-stop prism refraction',
    swatches: ['#4C8DF6', '#9B72CB', '#D96570'],
  },
  {
    key: 'glass',
    zh: '精密蓝图',
    en: 'Blueprint Craft',
    tagZh: '默认起点',
    tagEn: 'Default',
    descZh: '工程蓝图点阵画布 · 机械压痕景深 · 多语义状态灯与精密左轨',
    descEn: 'Default blueprint engineering workbench',
    swatches: ['#2F7CF6', '#4BB8F0', '#3BC868'],
  },
  {
    key: 'class',
    zh: '经典纯粹',
    en: 'Classic Pure',
    tagZh: '标准基线',
    tagEn: 'Baseline',
    descZh: '零背景纹理 · 顶部分段切换 · 清晰边界卡片，回归清爽本色',
    descEn: 'Plain solid canvas · top segmented tabs · crisp bordered cards',
    swatches: ['#3B82F6', '#1E1F24', '#F4F6FA'],
  },
  {
    key: 'tide',
    community: true,
    zh: '潮汐蓝',
    en: 'Tide Blue',
    tagZh: '深海潮汐 (@iridiumgit)',
    tagEn: 'Deep Tide (@iridiumgit)',
    descZh: '深海蓝底与清透天蓝强调色，配薄荷绿与暖橙点缀（@iridiumgit 贡献）',
    descEn: 'Deep tide navy & sky blue with mint & amber accents (by @iridiumgit)',
    swatches: ['#7aaaf0', '#35c98b', '#f2bc68'],
    diySeed: {
      name: '潮汐蓝微调',
      accentHex: '#7aaaf0',
      secondaryHex: '#35c98b',
      warmHex: '#f2bc68',
      bgTintHex: '#0b1420',
      ambientGlow: true,
      radius: 'round',
      serifTitle: false,
    },
  },
  {
    key: 'custom',
    zh: '自定义 DIY',
    en: 'Custom DIY',
    tagZh: '导图取色 / AI 定制',
    tagEn: 'Image / AI DIY',
    descZh: '导入图片自动提色，或让助手按你的想法 DIY 专属主题',
    descEn: 'Extract palette from an image or let Chief DIY your custom theme',
    swatches: ['#8b7cf6', '#5cc9a7', '#f0b868'],
  },
]

export const CHIEF_BRAND_EASTER_EGGS = {
  claude: {
    key: 'claude',
    label: 'Claude',
    skin: 'editorial',
    skinLabelZh: '温润纸感',
    skinLabelEn: 'Warm Paper',
    nicknames: ['小克', '克老师', '克总', '大小姐', '克宝', '克妹', '小螃蟹', 'Clawd', '克劳德', 'Claude'],
  },
  gpt: {
    key: 'gpt',
    label: 'GPT',
    skin: 'botanical',
    skinLabelZh: '晨雾琉璃',
    skinLabelEn: 'Frosted Mist',
    nicknames: ['小G', '白龙娘', 'G宝', '恰特', '小茶', 'GPT老师', 'GPT酱', 'Codex', 'ChatGPT', '小欧'],
  },
  gemini: {
    key: 'gemini',
    label: 'Gemini',
    skin: 'starlight',
    skinLabelZh: '星夜幻想',
    skinLabelEn: 'Starlight',
    nicknames: ['哈基米', '极其猫', '故障极其猫', '小笨猫', '芥末泥', '双子星', '小Gem', '谷歌娘', '小基米', '星米', '杰米尼', 'Gemini'],
  },
  deepseek: {
    key: 'deepseek',
    label: 'DeepSeek',
    skin: 'classic',
    skinLabelZh: '原生简约',
    skinLabelEn: 'Classic Clean',
    nicknames: ['鲸鱼娘', '小鲸鱼', '小肥鲸', '大肥鱼', '哦鲸鲸', '小蓝鲸', 'D老师', '鲸宝', '深度君', 'DeepSeek'],
  },
}

export const COMPACT_MODES_META = {
  smart: {
    key: 'smart',
    labelZh: '✦ 智选压缩',
    labelEn: '✦ Smart Compact',
    shortDescZh: '活跃期按任务收口时机先存档再压缩',
    shortDescEn: 'Save key notes & compact when a phase wraps up',
    tipTitleZh: '✦ 智选压缩 · 活跃期任务收口自动压',
    tipTitleEn: '✦ Smart Compact · Phase Wrap-Up',
    tipMetaZh: '活跃期 · 需 L2/L3 生效',
    tipMetaEn: 'Active Phase · L2/L3',
    tipZh: '对话进行中每轮自动盯紧节奏：等当前一小段任务做完、时机合适时，先帮你抢救存档再自动压缩，无需手调固定百分比。适合连续推进长任务。（区别于「🧊 裁剪冷缓存」：后者只在闲置超时、KV 缓存自然过期后触发。）',
    tipEn: 'Checks each active turn and compacts automatically after key notes are archived at phase wrap-up without fixed limits (unlike Trim Cold Cache, which waits for idle cache expiry).',
  },
  threshold: {
    key: 'threshold',
    labelZh: '📏 定额自动压缩',
    labelEn: '📏 Quota Auto-Compact',
    shortDescZh: '活跃期达到固定百分比或 Token 水位线触发',
    shortDescEn: 'Compact at fixed usage % or token threshold',
    tipTitleZh: '📏 定额自动压缩 · 按固定水位线触发',
    tipTitleEn: '📏 Quota Auto-Compact · Fixed Threshold',
    tipMetaZh: '活跃期 · 百分比 / Token',
    tipMetaEn: 'Active Phase · Pct / Tokens',
    tipZh: '每轮检查主对话占用：一旦达到你设定的百分比（如 80%）或 Token 上限，先抢救存档再自动压缩。适合有固定预算红线的场景；若想按任务收口时机智能判断，请切换为「✦ 智选压缩」。',
    tipEn: 'Monitors active turns and archives + compacts as soon as conversation reaches your configured % or token cap. Switch to Smart Compact for phase-aware timing.',
  },
  cold: {
    key: 'cold',
    labelZh: '🧊 裁剪冷缓存',
    labelEn: '🧊 Trim Cold Cache',
    shortDescZh: '闲置过期后零缓存损耗剪枝并压缩',
    shortDescEn: 'Prune, archive & compact after idle cache expiry',
    tipTitleZh: '🧊 裁剪冷缓存 · 为什么要等“冷”了再剪？',
    tipTitleEn: '🧊 Trim Cold Cache · Why Wait Until Cold?',
    tipMetaZh: '省钱保脑 · L3 可自动 / L0–L2 仅建议',
    tipMetaEn: 'KV Cache Safe · Auto in L3 Only',
    tipWhyZh: '为什么需要它：刚聊完几分钟内，历史对话还在便宜的「前缀热缓存」里，此时强行压缩反而会打碎缓存、触发全量重算更花钱。当你离开一段时间（默认 ≥60 分钟）后，热缓存本就自然过期，回来续聊势必要重算——趁这会儿先裁掉旧工具的冗长输出、留住精华再压缩，零额外缓存损耗，既省 Token 又让模型更清醒。',
    tipWhyEn: 'Why it exists: while actively chatting, history sits in cheap warm KV cache, so compacting mid-burst wastes money. Once idle past TTL (default 60m), the warm cache has already expired — trimming bloated old tool outputs and archiving before resuming avoids extra cache misses and lowers cost.',
    tipHowZh: '操作步骤：① 剪枝过时工具长输出 → ② 抢救关键进展写入本局档案 → ③ 合规压缩（上方完整记录仍可上翻，不删原日志）。严格按四级权限：仅「L3 参谋长 + 到点自动裁剪」会静默执行，L0–L2 仅给建议。',
    tipHowEn: 'Steps: 1) prune stale tool outputs, 2) archive key details locally, 3) run compliant compact (full scrollback stays readable). Strict 4-tier rule: L3 Chief + Auto ON only.',
    tipZh: '为什么需要它：刚聊完几分钟内，历史对话还在便宜的「前缀热缓存」里，此时强行压缩反而会打碎缓存、触发全量重算更花钱。当你离开一段时间（默认 ≥60 分钟）后，热缓存本就自然过期，回来续聊势必要重算——趁这会儿先裁掉旧工具的冗长输出、留住精华再压缩，零额外缓存损耗，既省 Token 又让模型更清醒。 操作步骤：① 剪枝过时工具长输出 → ② 抢救关键进展写入本局档案 → ③ 合规压缩（上方完整记录仍可上翻，不删原日志）。严格按四级权限：仅「L3 参谋长 + 到点自动裁剪」会静默执行，L0–L2 仅给建议。',
    tipEn: 'Why it exists: while actively chatting, history sits in cheap warm KV cache, so compacting mid-burst wastes money. Once idle past TTL (default 60m), the warm cache has already expired — trimming stale tool outputs and archiving highlights first lowers cost with zero extra cache loss. Auto-run only in L3 Chief mode with Auto ON; L0-L2 suggest only.',
  },
}
