#!/usr/bin/env node
/**
 * make-evolution-gif.mjs — dsh-chief v1.0 -> v4.0 精炼 5 幕演进动图生成器（Obsidian Prism 深空美学）
 *
 * 输出中英双版 10 FPS (200 帧 / 20.0 秒循环) 16:9 宽屏动图：
 *   - assets/evolution-roadmap.gif     (zh, 960x540, <= 1.5 MB)
 *   - assets/evolution-roadmap-en.gif  (en, 960x540, <= 1.5 MB)
 *
 * 特点：
 *   - 只聚焦 5 个标志性大时代（v1.0 → v1.4 → v2.0 → v3.0 → v4.0），告别细分版本堆砌
 *   - 克制玻璃质感、顶缘高光发丝线、微星点阵与无色带深空底色（#070a12）
 *   - 单 Chrome CDP 实例 + Python Pillow 255 色全局自适应调色板 + C 级帧间透明差分 (disposal=1)
 *   - 内置解码核验 (max_diff==0 零残影)
 *
 * 用法：
 *   node tools/make-evolution-gif.mjs
 *   node tools/make-evolution-gif.mjs --lang=zh
 *   node tools/make-evolution-gif.mjs --keep-samples=path/to/dir
 */
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PYTHON = process.env.PYTHON_PATH ?? 'python'
const W = 960
const H = 540
const FPS_DELAY = 100
const MAX_BYTES = 1.5 * 1024 * 1024

const MILESTONES = {
  zh: [
    { ver: 'v1.0', label: '起步副驾' },
    { ver: 'v1.4', label: '物理防线' },
    { ver: 'v2.0', label: '声图传呼' },
    { ver: 'v3.0', label: '任务线复核' },
    { ver: 'v4.0', label: '交付成品' },
  ],
  en: [
    { ver: 'v1.0', label: 'Origin' },
    { ver: 'v1.4', label: 'Guard Wall' },
    { ver: 'v2.0', label: 'Voice & Map' },
    { ver: 'v3.0', label: 'Task Relay' },
    { ver: 'v4.0', label: 'Results' },
  ],
}

const ACTS = {
  zh: [
    {
      id: 1,
      frames: 34,
      tag: 'ACT 01 · v1.0',
      tone: 'cyan',
      title: 'v1.0 · 从右侧记事本起步',
      sub: '压缩前自动抢救关键结论 · 四层冷档案平时 0 字节不烧上下文',
    },
    {
      id: 2,
      frames: 36,
      tag: 'ACT 02 · v1.4',
      tone: 'emerald',
      title: 'v1.4 · 执行前立起物理防线',
      sub: '独立安全内核卡死执行入口 · 参谋管督导，绝不抢主对话改代码',
    },
    {
      id: 3,
      frames: 36,
      tag: 'ACT 03 · v2.0',
      tone: 'violet',
      title: 'v2.0 · 听得见、叫得醒、记得住',
      sub: '音箱告警与喊名唤醒 · 6 通道离桌传呼 · 独立记忆星图与 5 主题',
    },
    {
      id: 4,
      frames: 38,
      tag: 'ACT 04 · v3.0',
      tone: 'blue',
      title: 'v3.0 · 跨对话接力，独立双模型把关',
      sub: '一键换新对话不丢进度 · 顾问独立复核与等待中心四节点回执',
    },
    {
      id: 5,
      frames: 56,
      tag: 'ACT 05 · v4.0',
      tone: 'prism',
      title: 'v4.0 · 一个入口，交付成品',
      sub: '精简大屏一句话拿成品 · 专家侧栏保留全套工程能力',
    },
  ],
  en: [
    {
      id: 1,
      frames: 34,
      tag: 'ACT 01 · v1.0',
      tone: 'cyan',
      title: 'v1.0 · Started as a Sidebar Co-Pilot',
      sub: 'Rescue key facts before /compact · 4-tier cold vaults stay 0 bytes idle',
    },
    {
      id: 2,
      frames: 36,
      tag: 'ACT 02 · v1.4',
      tone: 'emerald',
      title: 'v1.4 · Physical Guard Wall Before Execution',
      sub: 'Standalone safety kernel on tools/pre-execute · Never steals edits from @lead',
    },
    {
      id: 3,
      frames: 36,
      tag: 'ACT 03 · v2.0',
      tone: 'violet',
      title: 'v2.0 · Voice, Mobile Pager & Isolated Memory',
      sub: 'Speaker alerts & wake word · 6-channel pager · 0-byte memory starfield',
    },
    {
      id: 4,
      frames: 38,
      tag: 'ACT 04 · v3.0',
      tone: 'blue',
      title: 'v3.0 · Cross-Chat Task Lines & Dual-Model Review',
      sub: 'Continue in a fresh chat without losing state · Independent Advisor & 4-node receipts',
    },
    {
      id: 5,
      frames: 56,
      tag: 'ACT 05 · v4.0',
      tone: 'prism',
      title: 'v4.0 · One Entry, Finished Results',
      sub: 'One input box to finished deliverables · Full workbench kept in Expert Mode',
    },
  ],
}

function buildStageHtml(lang) {
  const isEn = lang === 'en'
  const actsJson = JSON.stringify(ACTS[lang])
  const milesJson = JSON.stringify(MILESTONES[lang])

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><style>
* { margin:0; padding:0; box-sizing:border-box; }
html, body {
  width:${W}px; height:${H}px; overflow:hidden;
  background:#070a12; color:#f1f5f9;
  font-family:"Segoe UI Variable Display","Segoe UI","PingFang SC","Microsoft YaHei UI",system-ui,sans-serif;
}
body {
  display:flex; flex-direction:column; position:relative;
  background-image:
    radial-gradient(rgba(148,163,184,0.14) 1px, transparent 1px),
    radial-gradient(rgba(56,189,248,0.08) 1px, transparent 1px);
  background-size:28px 28px, 84px 84px;
  background-position:0 0, 14px 14px;
}
.top {
  height:50px; flex:0 0 auto; display:flex; align-items:center; justify-content:space-between;
  padding:0 36px; background:#090d18; border-bottom:1px solid #172033;
}
.top-l { display:flex; align-items:center; gap:10px; }
.brand { font-size:15px; font-weight:700; color:#f8fafc; letter-spacing:0.3px; }
.sep { color:#334155; font-size:13px; }
.subtop { font-size:12.5px; color:#94a3b8; font-weight:500; letter-spacing:0.4px; }
.chip {
  font-size:11.5px; font-weight:700; padding:5px 14px; border-radius:999px;
  letter-spacing:0.6px; border:1px solid #1e3a5f; background:#0c1a2e; color:#bae6fd;
  white-space:nowrap;
}
.chip.cyan    { background:#0b1f2e; border-color:#22d3ee; color:#a5f3fc; }
.chip.emerald { background:#09211d; border-color:#34d399; color:#a7f3d0; }
.chip.violet  { background:#17152e; border-color:#a78bfa; color:#ddd6fe; }
.chip.blue    { background:#0d1e38; border-color:#60a5fa; color:#bfdbfe; }
.chip.prism   { background:#112329; border-color:#34d399; color:#e0f2fe; }

.hero {
  height:82px; flex:0 0 auto; display:flex; flex-direction:column;
  align-items:center; justify-content:center; padding:10px 48px 0; text-align:center; gap:6px;
}
.h1 { font-size:26px; font-weight:700; color:#f8fafc; line-height:1.18; letter-spacing:0.2px; }
.h2 { font-size:13.5px; font-weight:400; color:#94a3b8; line-height:1.25; letter-spacing:0.1px; }

.stage {
  height:326px; flex:0 0 auto; display:flex; align-items:center; justify-content:center; padding:0 40px;
}
.stage svg { width:880px; height:326px; display:block; overflow:visible; }

.timeline {
  height:82px; flex:0 0 auto; background:#090d18; border-top:1px solid #172033;
  padding:12px 76px 8px; position:relative; display:flex; align-items:flex-start; justify-content:space-between;
}
.track {
  position:absolute; left:136px; right:136px; top:23px; height:3px;
  background:#192338; border-radius:2px;
}
.fill { height:100%; background:#34d399; border-radius:2px; width:0%; }
.fill-dot {
  position:absolute; top:-3.5px; right:-5px; width:10px; height:10px;
  border-radius:50%; background:#67e8f9; border:2px solid #090d18;
}
.node {
  position:relative; z-index:2; display:flex; flex-direction:column; align-items:center; width:120px;
}
.dotwrap { height:26px; display:flex; align-items:center; justify-content:center; margin-bottom:4px; }
.ndot {
  width:20px; height:20px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  font-size:10px; font-weight:700; border:1.5px solid #2c3c57; background:#070a12; color:#64748b;
}
.node.done .ndot { background:#10b981; border-color:#34d399; color:#052e16; font-size:11px; }
.node.curr .ndot {
  width:26px; height:26px; background:#0c2238; border:2px solid #38bdf8;
  color:#e0f2fe; font-size:10.5px; outline:3px solid #12314d;
}
.nver { font-size:11.5px; font-weight:700; color:#64748b; line-height:1.15; letter-spacing:0.2px; }
.node.done .nver { color:#6ee7b7; }
.node.curr .nver { color:#e0f2fe; }
.nlab { font-size:10.5px; color:#64748b; line-height:1.2; margin-top:2px; white-space:nowrap; }
.node.done .nlab { color:#94a3b8; }
.node.curr .nlab { color:#bae6fd; font-weight:600; }
</style></head><body>
<div class="top">
  <div class="top-l">
    <svg width="24" height="24" viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="42" fill="#0d192e" stroke="#38bdf8" stroke-width="5"/>
      <circle cx="48" cy="48" r="30" fill="none" stroke="#1e3a5f" stroke-width="2.5"/>
      <polygon points="48,14 58,48 48,40 38,48" fill="#fbbf24"/>
      <polygon points="48,82 58,48 48,56 38,48" fill="#94a3b8"/>
      <circle cx="48" cy="48" r="5" fill="#070a12"/>
    </svg>
    <span class="brand">dsh-chief</span>
    <span class="sep">/</span>
    <span class="subtop">${isEn ? 'Evolution' : '演进之路'}</span>
  </div>
  <span id="chip" class="chip"></span>
</div>
<div class="hero" id="hero">
  <div class="h1" id="h1"></div>
  <div class="h2" id="h2"></div>
</div>
<div class="stage" id="stage"></div>
<div class="timeline">
  <div class="track"><div class="fill" id="fill"><span class="fill-dot" id="fill-dot"></span></div></div>
  <div id="nodes" style="display:flex;width:100%;justify-content:space-between;"></div>
</div>
<script>
const IS_EN = ${isEn ? 'true' : 'false'};
const ACTS = ${actsJson};
const MILES = ${milesJson};

const FRAME_MAP = [];
ACTS.forEach((ac, sIdx) => {
  for (let f = 0; f < ac.frames; f++) {
    FRAME_MAP.push({ ac, sIdx, f, n: ac.frames });
  }
});
window.__TOTAL_FRAMES = FRAME_MAP.length;
window.__SAMPLE_INDICES = ACTS.map((ac) => {
  let off = 0;
  for (const s of ACTS) {
    if (s.id === ac.id) return off + Math.floor(s.frames * 0.62);
    off += s.frames;
  }
  return 0;
});

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function easeOutCubic(x) { const c = clamp(x, 0, 1); return 1 - Math.pow(1 - c, 3); }
function lerp(a, b, t) { return a + (b - a) * t; }
function pointOnQuad(p0, p1, p2, t) {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

// Reusable Obsidian Prism glass card helper with crisp top highlight hairline (zero banding!)
function glassCard(x, y, w, h, accent, bg = '#0e1628', stroke = '#22314d', r = 16) {
  return \`
    <rect x="\${x}" y="\${y}" width="\${w}" height="\${h}" rx="\${r}" fill="\${bg}" stroke="\${stroke}" stroke-width="1.2"/>
    <line x1="\${x + r}" y1="\${y + 0.6}" x2="\${x + w - r}" y2="\${y + 0.6}" stroke="\${accent}" stroke-width="1.8" stroke-linecap="round"/>
  \`;
}

// ---------------------------------------------------------------------------
// ACT 1 · v1.0 — Origin: Context Rescue & 4-Tier Cold Vaults
// ---------------------------------------------------------------------------
function svgAct1(u) {
  let pct;
  if (u < 0.35) pct = lerp(52, 86, easeOutCubic(u / 0.35));
  else if (u < 0.50) pct = 86;
  else pct = lerp(86, 22, easeOutCubic((u - 0.50) / 0.35));

  const ringColor = pct > 70 ? '#f59e0b' : pct < 35 ? '#34d399' : '#38bdf8';
  const r = 68;
  const circ = 2 * Math.PI * r;
  const dash = (circ * pct / 100).toFixed(1);

  const flowT = (u * 1.8) % 1;
  const p = pointOnQuad([356, 162], [430, 118], [504, 152], flowT);
  const p2 = pointOnQuad([356, 162], [430, 118], [504, 152], (flowT + 0.5) % 1);
  const pulse = (0.65 + 0.35 * Math.sin(u * Math.PI * 4)).toFixed(2);
  const activeLayer = u > 0.48 ? '#34d399' : '#38bdf8';

  return \`<svg viewBox="0 0 880 326" width="880" height="326" xmlns="http://www.w3.org/2000/svg">
    \${glassCard(40, 28, 316, 268, ringColor, '#0d1526', '#21314c')}
    <text x="198" y="60" text-anchor="middle" fill="#cbd5e1" font-size="13" font-weight="600" letter-spacing="0.4">\${IS_EN ? 'MAIN CHAT CONTEXT' : '主对话上下文窗口'}</text>

    <circle cx="198" cy="162" r="\${r}" fill="none" stroke="#162238" stroke-width="11"/>
    <circle cx="198" cy="162" r="\${r}" fill="none" stroke="\${ringColor}" stroke-width="11"
      stroke-dasharray="\${dash} \${circ.toFixed(1)}" stroke-linecap="round"
      transform="rotate(-90 198 162)"/>
    <text x="198" y="160" text-anchor="middle" fill="#f8fafc" font-size="34" font-weight="700">\${Math.round(pct)}%</text>
    <text x="198" y="186" text-anchor="middle" fill="\${ringColor}" font-size="12" font-weight="600">\${pct > 70 ? (IS_EN ? 'Saving before /compact' : '压缩前抢救存档') : (IS_EN ? 'Clean & Ready' : '已安全瘦身')}</text>

    <rect x="86" y="250" width="224" height="28" rx="14" fill="#10242c" stroke="#1e444f"/>
    <text x="198" y="268" text-anchor="middle" fill="#a7f3d0" font-size="11.5" font-weight="600">\${IS_EN ? 'Verified paths &amp; errors kept' : '关键路径与报错 0 丢失'}</text>

    <path d="M 356 162 Q 430 118 504 152" fill="none" stroke="#2d557a" stroke-width="2.4" stroke-dasharray="6 5"/>
    <circle cx="356" cy="162" r="4" fill="#38bdf8"/>
    <circle cx="504" cy="152" r="4" fill="#34d399"/>
    <circle cx="\${p[0].toFixed(1)}" cy="\${p[1].toFixed(1)}" r="5" fill="#67e8f9"/>
    <circle cx="\${p2[0].toFixed(1)}" cy="\${p2[1].toFixed(1)}" r="4" fill="#34d399" opacity="0.85"/>
    <rect x="383" y="96" width="94" height="24" rx="12" fill="#0d1c2e" stroke="#2b4c6f"/>
    <text x="430" y="112" text-anchor="middle" fill="#bae6fd" font-size="10.5" font-weight="600">/compact</text>

    \${glassCard(504, 28, 336, 268, activeLayer, '#0d1526', '#21314c')}
    <text x="672" y="60" text-anchor="middle" fill="#cbd5e1" font-size="13" font-weight="600" letter-spacing="0.4">\${IS_EN ? '4-TIER COLD ARCHIVE VAULT' : '四层冷存档案柜'}</text>

    <rect x="536" y="84" width="272" height="44" rx="11" fill="#122b2e" stroke="\${activeLayer}" stroke-width="1.6"/>
    <circle cx="560" cy="106" r="5" fill="\${activeLayer}" opacity="\${pulse}"/>
    <text x="578" y="103" fill="#f8fafc" font-size="13" font-weight="700">\${IS_EN ? 'Cognitive Desktop' : '认知桌面 · 按需展开'}</text>
    <text x="578" y="119" fill="#6ee7b7" font-size="10.5">\${IS_EN ? '≤ 6 items · 2,400T cap' : '≤ 6 条 · 2,400T 上限'}</text>

    <rect x="536" y="140" width="272" height="36" rx="10" fill="#111b2e" stroke="#233350"/>
    <text x="556" y="162" fill="#cbd5e1" font-size="12" font-weight="600">\${IS_EN ? 'Dossiers' : '金银铜卷宗'}</text>
    <text x="788" y="162" text-anchor="end" fill="#8b9bb4" font-size="10.5">\${IS_EN ? '0 Bytes Sealed' : '0 字节封存'}</text>

    <rect x="536" y="188" width="272" height="36" rx="10" fill="#0f1829" stroke="#1e2d47"/>
    <text x="556" y="210" fill="#aebdcf" font-size="12">\${IS_EN ? 'Memory Points' : '记忆要点'}</text>
    <text x="788" y="210" text-anchor="end" fill="#8b9bb4" font-size="10.5">\${IS_EN ? '0 Bytes Sealed' : '0 字节封存'}</text>

    <rect x="536" y="236" width="272" height="36" rx="10" fill="#0c1424" stroke="#1d2c47"/>
    <text x="556" y="258" fill="#94a3b8" font-size="12">\${IS_EN ? 'Sub-Details' : '细节档案抽屉'}</text>
    <text x="788" y="258" text-anchor="end" fill="#8b9bb4" font-size="10.5">\${IS_EN ? 'On-Demand' : '按需加载'}</text>
  </svg>\`;
}

// ---------------------------------------------------------------------------
// ACT 2 · v1.4 — Guard: Crystal Shield & src/server/safety/
// ---------------------------------------------------------------------------
function svgAct2(u) {
  const cyc = (u * 1.9) % 1;
  const gX = lerp(248, 636, easeOutCubic(Math.min(1, cyc * 1.1)));
  const gOp = cyc > 0.88 ? (1 - (cyc - 0.88) / 0.12).toFixed(2) : '1';

  let rX, rY, hit = false;
  if (cyc < 0.42) {
    const t = cyc / 0.42;
    rX = lerp(248, 356, t);
    rY = lerp(218, 206, t);
  } else {
    const t = (cyc - 0.42) / 0.58;
    hit = t < 0.28;
    const pos = pointOnQuad([356, 206], [296, 250], [250, 260], Math.min(1, t * 1.25));
    rX = pos[0]; rY = pos[1];
  }
  const rippleR = hit ? lerp(12, 34, (cyc - 0.42) / 0.16) : 0;

  return \`<svg viewBox="0 0 880 326" width="880" height="326" xmlns="http://www.w3.org/2000/svg">
    <!-- Left: 3 role capsules -->
    \${glassCard(40, 44, 208, 66, '#38bdf8', '#0d1629', '#223350', 14)}
    <text x="144" y="73" text-anchor="middle" fill="#e0f2fe" font-size="14" font-weight="700">@lead</text>
    <text x="144" y="94" text-anchor="middle" fill="#94a3b8" font-size="11.5">\${IS_EN ? 'Owns all code edits' : '主对话 · 专注改代码'}</text>

    \${glassCard(40, 128, 208, 66, '#60a5fa', '#0d1629', '#223350', 14)}
    <text x="144" y="157" text-anchor="middle" fill="#bfdbfe" font-size="14" font-weight="700">@sub</text>
    <text x="144" y="178" text-anchor="middle" fill="#94a3b8" font-size="11.5">\${IS_EN ? 'Inherits guard walls' : '子代理 · 继承红线'}</text>

    \${glassCard(40, 212, 208, 66, '#a78bfa', '#11152c', '#2b2852', 14)}
    <text x="144" y="241" text-anchor="middle" fill="#ddd6fe" font-size="14" font-weight="700">Chief</text>
    <text x="144" y="262" text-anchor="middle" fill="#94a3b8" font-size="11.5">\${IS_EN ? 'Plans &amp; reviews only' : '参谋 · 督导不抢活'}</text>

    <!-- Symmetric guide lines -->
    <path d="M 248 77 L 324 98" stroke="#245c50" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="M 248 161 L 324 161" stroke="#284c75" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="M 248 245 L 324 220" stroke="#5b2c3b" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="M 556 98 L 632 98" stroke="#246e5f" stroke-width="2" stroke-dasharray="5 5"/>
    <path d="M 556 226 L 632 226" stroke="#662d3c" stroke-width="2" stroke-dasharray="5 5"/>

    <!-- Center: Crystal Shield Gate -->
    \${glassCard(324, 24, 232, 278, hit ? '#f87171' : '#34d399', '#0c1c1e', hit ? '#7f2d38' : '#21594e', 20)}
    <path d="M 440 48 L 468 58 V 80 C 468 98 456 108 440 114 C 424 108 412 98 412 80 V 58 Z"
      fill="#10322c" stroke="#34d399" stroke-width="2.2"/>
    <path d="M 429 80 L 437 88 L 452 71" fill="none" stroke="#a7f3d0" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>

    <rect x="356" y="130" width="168" height="30" rx="8" fill="#1d1826" stroke="#5f333f"/>
    <text x="440" y="149" text-anchor="middle" fill="#fda4af" font-size="12.5" font-weight="700">tools/pre-execute</text>

    <text x="440" y="186" text-anchor="middle" fill="#f8fafc" font-size="15.5" font-weight="700">\${IS_EN ? 'Physical Guard Wall' : '事前物理拦截墙'}</text>
    <text x="440" y="207" text-anchor="middle" fill="#94a3b8" font-size="11.5">\${IS_EN ? 'Global · Project · Paused' : '全局 · 本工程 · 暂挂'}</text>

    <rect x="344" y="228" width="192" height="52" rx="11" fill="#0b2823" stroke="#2a7463"/>
    <text x="440" y="250" text-anchor="middle" fill="#6ee7b7" font-size="12" font-weight="700">src/server/safety/</text>
    <text x="440" y="268" text-anchor="middle" fill="#a7f3d0" font-size="10.5">9 Modules · MD5 Locked</text>

    <!-- Right: Pass & Block outcomes -->
    \${glassCard(632, 44, 208, 108, '#34d399', '#0b1e20', '#205248', 16)}
    <text x="736" y="84" text-anchor="middle" fill="#6ee7b7" font-size="17" font-weight="700">✓ \${IS_EN ? 'Allowed' : '安全放行'}</text>
    <text x="736" y="110" text-anchor="middle" fill="#cbd5e1" font-size="12">\${IS_EN ? 'Normal repo edits' : '工作区内正常读写'}</text>
    <text x="736" y="130" text-anchor="middle" fill="#64748b" font-size="10.5">\${IS_EN ? 'Audit trail recorded' : '全程透明留痕'}</text>

    \${glassCard(632, 172, 208, 108, '#f87171', hit ? '#28131a' : '#1c1218', hit ? '#b03e4d' : '#4f2430', 16)}
    <text x="736" y="212" text-anchor="middle" fill="#fca5a5" font-size="17" font-weight="700">✕ \${IS_EN ? 'Blocked' : '撞墙拦停'}</text>
    <text x="736" y="238" text-anchor="middle" fill="#fecaca" font-size="12">\${IS_EN ? '.env · Destructive ops' : '越界 · .env 凭据'}</text>
    <text x="736" y="258" text-anchor="middle" fill="#f87171" font-size="10.5" font-weight="600">\${IS_EN ? 'Even L3 cannot bypass' : 'L3 也拆不掉已锁墙'}</text>

    <!-- Animated particles -->
    <circle cx="\${gX.toFixed(1)}" cy="92" r="5.5" fill="#34d399" opacity="\${gOp}"/>
    \${hit ? \`<circle cx="356" cy="206" r="\${rippleR.toFixed(1)}" fill="none" stroke="#f87171" stroke-width="2" opacity="0.8"/>\` : ''}
    <circle cx="\${rX.toFixed(1)}" cy="\${rY.toFixed(1)}" r="5.5" fill="#f87171"/>
  </svg>\`;
}

// ---------------------------------------------------------------------------
// ACT 3 · v2.0 — Voice, 6-Channel Pager & 0-Byte Memory Starfield
// ---------------------------------------------------------------------------
function svgAct3(u) {
  const wave1 = (u * 2.0) % 1;
  const wave2 = (u * 2.0 + 0.5) % 1;
  const litIdx = Math.floor(u * 6) % 6;
  const starPulse = (0.55 + 0.45 * Math.sin(u * Math.PI * 4)).toFixed(2);
  const channels = IS_EN
    ? ['Feishu', 'DingTalk', 'WeCom', 'Telegram', 'Discord', 'Webhook']
    : ['飞书', '钉钉', '企业微信', 'Telegram', 'Discord', 'Webhook'];

  const chanSvg = channels.map((label, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 330 + col * 116;
    const y = 104 + row * 50;
    const on = i === litIdx;
    return \`<rect x="\${x}" y="\${y}" width="104" height="36" rx="10" fill="\${on ? '#143347' : '#0f182a'}" stroke="\${on ? '#38bdf8' : '#233452'}" stroke-width="\${on ? 1.8 : 1.1}"/>
      <text x="\${x + 52}" y="\${y + 22}" text-anchor="middle" fill="\${on ? '#e0f2fe' : '#94a3b8'}" font-size="12" font-weight="\${on ? 700 : 500}">\${label}</text>\`;
  }).join('');

  return \`<svg viewBox="0 0 880 326" width="880" height="326" xmlns="http://www.w3.org/2000/svg">
    <!-- Left: Voice Chief -->
    \${glassCard(36, 30, 252, 266, '#fb7185', '#131120', '#382236')}
    <text x="162" y="64" text-anchor="middle" fill="#fecdd3" font-size="14" font-weight="700">\${IS_EN ? 'Voice Chief' : '语音告警与唤醒'}</text>
    <circle cx="162" cy="158" r="\${(26 + wave1 * 56).toFixed(1)}" fill="none" stroke="#fb7185" stroke-width="2" opacity="\${(1 - wave1).toFixed(2)}"/>
    <circle cx="162" cy="158" r="\${(26 + wave2 * 56).toFixed(1)}" fill="none" stroke="#f472b6" stroke-width="1.6" opacity="\${(1 - wave2).toFixed(2)}"/>
    <circle cx="162" cy="158" r="30" fill="#2a1526" stroke="#fb7185" stroke-width="2"/>
    <rect x="155" y="143" width="14" height="22" rx="7" fill="#ffe4e6"/>
    <path d="M 148 158 A 14 14 0 0 0 176 158" fill="none" stroke="#ffe4e6" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="162" y1="172" x2="162" y2="180" stroke="#ffe4e6" stroke-width="2.6" stroke-linecap="round"/>
    <text x="162" y="252" text-anchor="middle" fill="#cbd5e1" font-size="12">\${IS_EN ? 'Scrubbed TTS · Alt+V Wake' : '脱敏外放播报 · Alt+V 唤醒'}</text>
    <text x="162" y="274" text-anchor="middle" fill="#b0bed1" font-size="10.8">\${IS_EN ? 'L0–L3 Guarded Commands' : '语音发令严守审批防线'}</text>

    <!-- Center: 6-Channel Pager -->
    \${glassCard(308, 30, 264, 266, '#38bdf8', '#0d1526', '#21334f')}
    <text x="440" y="64" text-anchor="middle" fill="#bae6fd" font-size="14" font-weight="700">\${IS_EN ? '6-Channel Pager' : '6 通道手机传呼'}</text>
    \${chanSvg}
    <text x="440" y="274" text-anchor="middle" fill="#b0bed1" font-size="10.8">\${IS_EN ? 'HMAC Signed · Deduplicated' : 'HMAC 加签 · 冷却防刷屏'}</text>

    <!-- Right: Memory Starfield -->
    \${glassCard(592, 30, 252, 266, '#a78bfa', '#111328', '#2a2852')}
    <text x="718" y="64" text-anchor="middle" fill="#ddd6fe" font-size="14" font-weight="700">\${IS_EN ? 'Memory Starfield' : '独立记忆星图'}</text>
    <line x1="652" y1="126" x2="718" y2="156" stroke="#4338ca" stroke-width="1.4"/>
    <line x1="718" y1="156" x2="782" y2="118" stroke="#2563eb" stroke-width="1.4"/>
    <line x1="718" y1="156" x2="768" y2="202" stroke="#0d9488" stroke-width="1.4"/>
    <line x1="718" y1="156" x2="660" y2="198" stroke="#6366f1" stroke-width="1.4"/>
    <line x1="652" y1="126" x2="782" y2="118" stroke="#1e293b" stroke-width="1" stroke-dasharray="3 3"/>
    <circle cx="718" cy="156" r="18" fill="#1e1b4b" stroke="#a78bfa" stroke-width="2"/>
    <circle cx="718" cy="156" r="6" fill="#e9d5ff" opacity="\${starPulse}"/>
    <circle cx="652" cy="126" r="7" fill="#38bdf8"/>
    <circle cx="782" cy="118" r="8" fill="#c084fc"/>
    <circle cx="768" cy="202" r="6.5" fill="#34d399"/>
    <circle cx="660" cy="198" r="6" fill="#fbbf24"/>
    <rect x="640" y="232" width="156" height="28" rx="14" fill="#1b1838" stroke="#4c3f8a"/>
    <text x="718" y="250" text-anchor="middle" fill="#e9d5ff" font-size="11" font-weight="600">\${IS_EN ? '0B @lead Isolated' : '对主对话 0 字节隔离'}</text>
    <text x="718" y="278" text-anchor="middle" fill="#b0bed1" font-size="10.8">\${IS_EN ? '5 Themes · BM25 · WikiLinks' : '五套主题 · 双语 BM25 · 双链'}</text>
  </svg>\`;
}

// ---------------------------------------------------------------------------
// ACT 4 · v3.0 — Relay: Task Lines, Dual-Model Review & 4-Node Waiting Center
// ---------------------------------------------------------------------------
function svgAct4(u) {
  const relayT = (u * 1.6) % 1;
  const arcP = pointOnQuad([234, 82], [440, 2], [646, 82], relayT);
  const railX = lerp(96, 784, (u * 1.25) % 1);
  const nodes = IS_EN
    ? ['1. Job Exit', '2. Delivery', '3. Review End', '4. Accept / Return']
    : ['1. 作业退出', '2. 执行交付', '3. 独立复核', '4. 采纳 / 退回'];
  const nodeColors = ['#38bdf8', '#22d3ee', '#c084fc', '#34d399'];

  const railNodes = nodes.map((label, i) => {
    const cx = 136 + i * 202;
    const x = cx - 78;
    const passed = railX >= cx - 24;
    return \`<rect x="\${x}" y="250" width="156" height="36" rx="18" fill="\${passed ? '#102833' : '#0d1526'}" stroke="\${passed ? nodeColors[i] : '#233350'}" stroke-width="\${passed ? 1.8 : 1.1}"/>
      <text x="\${cx}" y="272" text-anchor="middle" fill="\${passed ? '#f1f5f9' : '#94a3b8'}" font-size="12" font-weight="\${passed ? 700 : 500}">\${label}</text>\`;
  }).join('');

  return \`<svg viewBox="0 0 880 326" width="880" height="326" xmlns="http://www.w3.org/2000/svg">
    <!-- Top Relay Bridge (arc stays strictly above dual-model cards!) -->
    \${glassCard(40, 56, 194, 108, '#64748b', '#101829', '#25334a')}
    <text x="137" y="102" text-anchor="middle" fill="#cbd5e1" font-size="15" font-weight="700">\${IS_EN ? 'Old Chat' : '旧对话'}</text>
    <text x="137" y="128" text-anchor="middle" fill="#8b9bb4" font-size="11.5">\${IS_EN ? 'Read-Only Archive' : '只读归档 · 零改写'}</text>

    <path d="M 234 82 Q 440 2 646 82" fill="none" stroke="#2f607d" stroke-width="2.6" stroke-dasharray="7 5"/>
    <circle cx="234" cy="82" r="4" fill="#64748b"/>
    <circle cx="646" cy="82" r="4" fill="#34d399"/>
    <circle cx="\${arcP[0].toFixed(1)}" cy="\${arcP[1].toFixed(1)}" r="5.5" fill="#34d399"/>
    <rect x="366" y="28" width="148" height="26" rx="13" fill="#0d222c" stroke="#2e7d85"/>
    <text x="440" y="45" text-anchor="middle" fill="#a5f3fc" font-size="10.8" font-weight="600">\${IS_EN ? 'Continue in New Chat' : '在新对话中继续'}</text>

    \${glassCard(646, 56, 194, 108, '#34d399', '#0b2226', '#215e57')}
    <text x="743" y="102" text-anchor="middle" fill="#ecfdf5" font-size="15" font-weight="700">\${IS_EN ? 'Fresh Chat' : '0 历史新对话'}</text>
    <text x="743" y="128" text-anchor="middle" fill="#6ee7b7" font-size="11.5">\${IS_EN ? 'State Carries Over' : '进度档案原地接棒'}</text>

    <!-- Middle: Dual-model independent review (cleanly balanced below arc) -->
    \${glassCard(276, 106, 144, 66, '#60a5fa', '#0f1b33', '#284573', 13)}
    <text x="348" y="135" text-anchor="middle" fill="#bfdbfe" font-size="13" font-weight="700">chief_router</text>
    <text x="348" y="155" text-anchor="middle" fill="#94a3b8" font-size="10.5">\${IS_EN ? 'Daily Routing' : '日常协调'}</text>

    <line x1="420" y1="139" x2="460" y2="139" stroke="#a78bfa" stroke-width="2" stroke-dasharray="4 3"/>

    \${glassCard(460, 106, 144, 66, '#c084fc', '#191430', '#443273', 13)}
    <text x="532" y="135" text-anchor="middle" fill="#e9d5ff" font-size="13" font-weight="700">chief_advisor</text>
    <text x="532" y="155" text-anchor="middle" fill="#cbd5e1" font-size="10.5">\${IS_EN ? 'Read-Only Review' : '独立只读复核'}</text>

    <!-- Bottom: 4-Node Waiting Center Rail -->
    \${glassCard(40, 198, 800, 108, '#38bdf8', '#0c1526', '#1e3250')}
    <text x="64" y="226" fill="#7dd3fc" font-size="13" font-weight="700">\${IS_EN ? 'WAITING CENTER · 4-NODE DELEGATION RECEIPTS' : '等待中心 · 四节点委派独立回执'}</text>
    <text x="816" y="226" text-anchor="end" fill="#8b9bb4" font-size="11">\${IS_EN ? 'Read-only Monitor / Teams · Restart = unknown' : '只读融合 Monitor / 编队 · 重启对账标 unknown'}</text>
    <line x1="136" y1="268" x2="742" y2="268" stroke="#1e2d45" stroke-width="3"/>
    <circle cx="\${Math.min(742, Math.max(136, railX)).toFixed(1)}" cy="268" r="5" fill="#67e8f9"/>
    \${railNodes}
  </svg>\`;
}

// ---------------------------------------------------------------------------
// ACT 5 · v4.0 — Finale: One Entry, Finished Results (Cover-Grade)
// ---------------------------------------------------------------------------
function svgAct5(u) {
  const pulse = (0.55 + 0.45 * Math.sin(u * Math.PI * 3)).toFixed(2);
  const needleRot = Math.round(Math.sin(u * Math.PI * 2) * 9);
  const beamT = (u * 1.4) % 1;
  const bx = lerp(328, 412, beamT);

  // Wave band strictly confined to y=148..178 inside card y=118..198 (top label y=140, bottom label y=189)
  const wavePts = (amp, freq, phase) => {
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      const env = Math.sin(t * Math.PI);
      const x = (442 + t * 372).toFixed(1);
      const y = (160 + Math.sin(t * Math.PI * freq + u * Math.PI * 4 + phase) * amp * env).toFixed(1);
      pts.push(x + ',' + y);
    }
    return pts.join(' ');
  };

  const dots = ['#4285f4', '#38bdf8', '#34d399', '#fbbf24', '#94a3b8']
    .map((c, i) => \`<circle cx="\${452 + i * 20}" cy="236" r="5.5" fill="\${c}"/>\`).join('');

  return \`<svg viewBox="0 0 880 326" width="880" height="326" xmlns="http://www.w3.org/2000/svg">
    <!-- Left: Compass Hero + Single Input Box -->
    \${glassCard(36, 20, 294, 240, '#38bdf8', '#0d1526', '#233859', 20)}
    <g transform="translate(183, 102)">
      <circle cx="0" cy="0" r="52" fill="none" stroke="#1d3557" stroke-width="1.4" stroke-dasharray="4 4"/>
      <circle cx="0" cy="0" r="40" fill="#0e1b30" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="0" cy="0" r="30" fill="none" stroke="#264b75" stroke-width="1.2"/>
      <g transform="rotate(\${needleRot})">
        <polygon points="0,-29 8,0 0,-6 -8,0" fill="#fbbf24"/>
        <polygon points="0,29 8,0 0,6 -8,0" fill="#94a3b8"/>
      </g>
      <circle cx="0" cy="0" r="4" fill="#070a12"/>
    </g>

    <rect x="60" y="170" width="246" height="44" rx="12" fill="#09101f" stroke="#2b4e70" stroke-width="1.4"/>
    <text x="76" y="196" fill="#e2e8f0" font-size="12" font-weight="500">\${IS_EN ? 'Say what you want...' : '说出你想要的成品…'}</text>
    <rect x="271" y="180" width="24" height="24" rx="7" fill="#10b981"/>
    <path d="M 283 197 V 187 M 279 191 L 283 187 L 287 191" fill="none" stroke="#052e16" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="183" y="238" text-anchor="middle" fill="#94a3b8" font-size="11.2">\${IS_EN ? 'Simple Full-Page × Expert Sidebar' : '精简大屏 × 专家侧栏双轨共存'}</text>

    <!-- Prism Bridge Lines -->
    <path d="M 330 140 L 414 66" stroke="#2c6366" stroke-width="2"/>
    <path d="M 330 140 L 414 156" stroke="#2d5285" stroke-width="2"/>
    <path d="M 330 140 L 414 235" stroke="#5e5331" stroke-width="2"/>
    <circle cx="330" cy="140" r="4.5" fill="#38bdf8"/>
    <circle cx="\${bx.toFixed(1)}" cy="\${lerp(140, 66, beamT).toFixed(1)}" r="4" fill="#34d399"/>
    <circle cx="\${bx.toFixed(1)}" cy="\${lerp(140, 156, beamT).toFixed(1)}" r="4" fill="#a78bfa"/>
    <circle cx="\${bx.toFixed(1)}" cy="\${lerp(140, 235, beamT).toFixed(1)}" r="4" fill="#fbbf24"/>

    <!-- Right Card 1: Deliverable Stage -->
    \${glassCard(414, 20, 430, 82, '#34d399', '#0c1f22', '#205248', 15)}
    <text x="440" y="50" fill="#ecfdf5" font-size="14.5" font-weight="700">\${IS_EN ? 'Deliverable Stage &amp; Library' : '成品交付台与作品库'}</text>
    <text x="820" y="50" text-anchor="end" fill="#6ee7b7" font-size="11" font-weight="600">\${IS_EN ? '4/4 Delivered' : '4/4 已交付'}</text>
    <rect x="440" y="64" width="90" height="22" rx="11" fill="#10362d" stroke="#2d7a67"/>
    <text x="485" y="79" text-anchor="middle" fill="#a7f3d0" font-size="10.5">\${IS_EN ? 'Preview' : '在线预览'}</text>
    <rect x="540" y="64" width="90" height="22" rx="11" fill="#103038" stroke="#296275"/>
    <text x="585" y="79" text-anchor="middle" fill="#a5f3fc" font-size="10.5">\${IS_EN ? 'Version Diff' : '版本对比'}</text>
    <rect x="640" y="64" width="90" height="22" rx="11" fill="#142b47" stroke="#2b5582"/>
    <text x="685" y="79" text-anchor="middle" fill="#bfdbfe" font-size="10.5">\${IS_EN ? 'Rollback' : '一键回退'}</text>
    <rect x="740" y="64" width="80" height="22" rx="11" fill="#1d2440" stroke="#47508a"/>
    <text x="780" y="79" text-anchor="middle" fill="#ddd6fe" font-size="10.5">\${IS_EN ? 'Open App' : '直开应用'}</text>

    <!-- Right Card 2: iOS 5-Layer Silk Wave (strictly zero text overlap) -->
    \${glassCard(414, 114, 430, 84, '#a78bfa', '#11152b', '#2d2b57', 15)}
    <text x="440" y="136" fill="#e9d5ff" font-size="12" font-weight="700">\${IS_EN ? 'Classic iOS 5-Layer Wave Voice · Fuzzy Wake Word' : '经典 iOS 5 层丝绸声波 · 全字库模糊音唤醒'}</text>
    <polyline points="\${wavePts(11, 2.2, 0)}" fill="none" stroke="#38bdf8" stroke-width="2.1" opacity="0.95"/>
    <polyline points="\${wavePts(8.5, 2.7, 1.2)}" fill="none" stroke="#a78bfa" stroke-width="1.7" opacity="0.88"/>
    <polyline points="\${wavePts(6.5, 3.3, 2.4)}" fill="none" stroke="#34d399" stroke-width="1.4" opacity="0.85"/>
    <polyline points="\${wavePts(4.5, 4.0, 3.5)}" fill="none" stroke="#fbbf24" stroke-width="1.1" opacity="0.72"/>
    <text x="440" y="188" fill="#94a3b8" font-size="10.2">\${IS_EN ? '394 GB2312 syllable bounds · Alt+V live voice overlay' : '394 条 GB2312 音节边界 · Alt+V 随时切换 TTS/STT'}</text>

    <!-- Right Card 3: Themes & Cold-Archive Hygiene -->
    \${glassCard(414, 210, 430, 50, '#fbbf24', '#0e1726', '#26344a', 14)}
    \${dots}
    <text x="556" y="240" fill="#cbd5e1" font-size="11.2" font-weight="600">\${IS_EN ? '5 Themes · 0fps Idle' : '五主题光感波场 · 闲时 0fps'}</text>
    <text x="822" y="240" text-anchor="end" fill="#6ee7b7" font-size="10.5">state-archive.js</text>

    <!-- Footer Emerald Stats Pill -->
    <rect x="36" y="274" width="808" height="36" rx="18" fill="#09211d" stroke="#2d8a74" stroke-width="1.5"/>
    <circle cx="62" cy="292" r="5" fill="#34d399" opacity="\${pulse}"/>
    <text x="440" y="297" text-anchor="middle" fill="#d1fae5" font-size="12.5" font-weight="600" letter-spacing="0.3">\${IS_EN
      ? '154 Client  ·  121 Server (9 Safety MD5-Locked)  ·  38 Routes  ·  Poteto Gates 1–8  ·  0 Deps'
      : '154 前端模块  ·  121 后端模块 (9 安全核 MD5 锁)  ·  38 路由  ·  Poteto Gates 1–8  ·  0 外部依赖'}</text>
  </svg>\`;
}

const RENDERERS = [svgAct1, svgAct2, svgAct3, svgAct4, svgAct5];

function renderNodes(sIdx) {
  const wrap = document.getElementById('nodes');
  wrap.innerHTML = MILES.map((m, i) => {
    const cls = i < sIdx ? 'done' : i === sIdx ? 'curr' : 'todo';
    return \`<div class="node \${cls}">
      <div class="dotwrap"><span class="ndot">\${i < sIdx ? '✓' : i + 1}</span></div>
      <div class="nver">\${m.ver}</div>
      <div class="nlab">\${m.label}</div>
    </div>\`;
  }).join('');
}

window.__renderFrame = function(frameIdx) {
  const entry = FRAME_MAP[frameIdx];
  const { ac, sIdx, f, n } = entry;
  const u = f / (n - 1);

  const chip = document.getElementById('chip');
  chip.className = 'chip ' + ac.tone;
  chip.textContent = ac.tag;

  const h1 = document.getElementById('h1');
  const h2 = document.getElementById('h2');
  h1.textContent = ac.title;
  h2.textContent = ac.sub;

  const enterT = f < 6 ? easeOutCubic(f / 5) : 1;
  const hero = document.getElementById('hero');
  hero.style.opacity = (0.18 + 0.82 * enterT).toFixed(3);
  hero.style.transform = 'translateY(' + lerp(7, 0, enterT).toFixed(2) + 'px)';

  const stage = document.getElementById('stage');
  stage.style.opacity = (0.28 + 0.72 * enterT).toFixed(3);
  stage.innerHTML = RENDERERS[sIdx](u);

  const denom = Math.max(1, MILES.length - 1);
  const prevPct = sIdx === 0 ? 0 : ((sIdx - 1) / denom) * 100;
  const targetPct = (sIdx / denom) * 100;
  const lineT = f < 10 ? easeOutCubic(f / 9) : 1;
  document.getElementById('fill').style.width = lerp(prevPct, targetPct, lineT).toFixed(2) + '%';
  document.getElementById('fill-dot').style.display = sIdx === 0 && f < 2 ? 'none' : 'block';
  renderNodes(sIdx);
  return frameIdx;
};

window.__renderFrame(0);
</script>
</body></html>`
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.seq = 0
    this.pending = new Map()
    this.waitReady = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true })
      this.ws.addEventListener('error', (err) => reject(err.error ?? new Error('CDP WebSocket error')), { once: true })
    })
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'))
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)))
        else resolve(msg.result)
      }
    })
  }
  async send(method, params = {}) {
    await this.waitReady
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }
  close() {
    try { this.ws.close() } catch {}
  }
}

async function launchChromeCdp(profileDir, stageHtmlPath) {
  fs.mkdirSync(profileDir, { recursive: true })
  const stageUrl = 'file:///' + stageHtmlPath.replace(/\\/g, '/')
  const child = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-sandbox',
      '--disable-background-timer-throttling',
      '--force-device-scale-factor=1',
      `--window-size=${W},${H}`,
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      stageUrl,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  )

  const port = await new Promise((resolve, reject) => {
    let logs = ''
    const timer = setTimeout(() => reject(new Error(`Chrome CDP startup timeout:\n${logs}`)), 15000)
    const onChunk = (chunk) => {
      logs += chunk.toString('utf8')
      const m = logs.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//)
      if (m) { clearTimeout(timer); resolve(Number(m[1])) }
    }
    child.stderr.on('data', onChunk)
    child.stdout.on('data', onChunk)
    child.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`Chrome exited prematurely (${code}):\n${logs}`))
    })
  })

  let targetWs = null
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) { targetWs = page.webSocketDebuggerUrl; break }
    } catch {}
    await new Promise((r) => setTimeout(r, 50))
  }
  if (!targetWs) throw new Error(`No inspectable page target on CDP port ${port}`)

  const cdp = new CdpClient(targetWs)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: H,
    deviceScaleFactor: 1,
    mobile: false,
  })
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = await cdp.send('Runtime.evaluate', {
      expression: 'typeof window.__renderFrame === "function" && window.__TOTAL_FRAMES',
      returnByValue: true,
    })
    if (r?.result?.value) break
    await new Promise((r2) => setTimeout(r2, 50))
  }
  return { child, cdp }
}

async function generateGif(lang, keepSamplesDir) {
  const outGif = path.join(ROOT, 'assets', lang === 'en' ? 'evolution-roadmap-en.gif' : 'evolution-roadmap.gif')
  const tmpDir = path.join(HERE, `.frames-evo-${lang}`)
  const profileDir = path.join(tmpDir, 'chrome-profile')
  fs.rmSync(tmpDir, { recursive: true, force: true })
  fs.mkdirSync(tmpDir, { recursive: true })
  fs.mkdirSync(path.dirname(outGif), { recursive: true })

  const stageHtml = path.join(tmpDir, 'stage.html')
  fs.writeFileSync(stageHtml, buildStageHtml(lang), 'utf8')

  const { child, cdp } = await launchChromeCdp(profileDir, stageHtml)
  const framePaths = []
  let sampleIndices = []
  try {
    const meta = await cdp.send('Runtime.evaluate', {
      expression: '({ total: window.__TOTAL_FRAMES, samples: window.__SAMPLE_INDICES })',
      returnByValue: true,
    })
    const total = meta.result.value.total
    sampleIndices = meta.result.value.samples

    for (let i = 0; i < total; i++) {
      await cdp.send('Runtime.evaluate', {
        expression: `window.__renderFrame(${i})`,
        returnByValue: true,
      })
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' })
      const p = path.join(tmpDir, `f${String(i).padStart(3, '0')}.png`)
      fs.writeFileSync(p, Buffer.from(shot.data, 'base64'))
      framePaths.push(p)
    }
  } finally {
    cdp.close()
    await new Promise((resolve) => {
      child.once('exit', () => resolve())
      try { child.kill('SIGTERM') } catch {}
      setTimeout(() => { try { child.kill('SIGKILL') } catch {} resolve() }, 1500)
    })
  }

  if (keepSamplesDir) {
    fs.mkdirSync(keepSamplesDir, { recursive: true })
    sampleIndices.forEach((fIdx, sIdx) => {
      fs.copyFileSync(framePaths[fIdx], path.join(keepSamplesDir, `${lang}-s${sIdx + 1}.png`))
    })
  }

  const manifestPath = path.join(tmpDir, 'manifest.json')
  const pyPath = path.join(tmpDir, 'encode.py')
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({
      outGif,
      maxBytes: MAX_BYTES,
      delayMs: FPS_DELAY,
      sampleIndices,
      framePaths,
      keepSamplesDir: keepSamplesDir || null,
      lang,
    }),
    'utf8'
  )

  fs.writeFileSync(
    pyPath,
    [
      'import json, os, sys',
      'from PIL import Image, ImageChops',
      '',
      'with open(sys.argv[1], "r", encoding="utf-8") as f:',
      '    m = json.load(f)',
      '',
      'frame_paths = m["framePaths"]',
      'sample_indices = m["sampleIndices"]',
      'delay_ms = int(m["delayMs"])',
      'out_gif = m["outGif"]',
      'max_bytes = int(m["maxBytes"])',
      '',
      'def encode_with_colors(max_colors):',
      '    samples = [Image.open(frame_paths[i]).convert("RGB") for i in sample_indices]',
      '    w, h = samples[0].size',
      '    strip = Image.new("RGB", (w, h * len(samples)))',
      '    for i, im in enumerate(samples):',
      '        strip.paste(im, (0, i * h))',
      '    p_sub = strip.quantize(colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)',
      '    raw_pal = list(p_sub.getpalette() or [])[:max_colors * 3]',
      '    if len(raw_pal) < max_colors * 3:',
      '        raw_pal += [0] * (max_colors * 3 - len(raw_pal))',
      '    fallback_idx = 0',
      '    best_d = 1 << 30',
      '    for ci in range(max_colors):',
      '        dr = raw_pal[ci*3] - 255',
      '        dg = raw_pal[ci*3+1]',
      '        db = raw_pal[ci*3+2] - 255',
      '        d = dr*dr + dg*dg + db*db',
      '        if d < best_d:',
      '            best_d = d',
      '            fallback_idx = ci',
      '    pad_count = 255 - max_colors',
      '    pal_bytes = raw_pal + ([raw_pal[0], raw_pal[1], raw_pal[2]] * pad_count) + [255, 0, 255]',
      '    pal_img = Image.new("P", (1, 1))',
      '    pal_img.putpalette(pal_bytes)',
      '    remap_lut = [fallback_idx if i == 255 else i for i in range(256)]',
      '',
      '    q_refs = []',
      '    delta_frames = []',
      '    prev_L = None',
      '    for idx, p in enumerate(frame_paths):',
      '        rgb = Image.open(p).convert("RGB")',
      '        q = rgb.quantize(palette=pal_img, dither=Image.Dither.NONE).point(remap_lut)',
      '        q.putpalette(pal_bytes)',
      '        q_refs.append(q)',
      '        curr_L = Image.frombytes("L", q.size, q.tobytes())',
      '        if idx == 0:',
      '            delta_frames.append(q.copy())',
      '        else:',
      '            diff = ImageChops.difference(curr_L, prev_L)',
      '            mask_same = diff.point(lambda v: 255 if v == 0 else 0, mode="1")',
      '            delta = q.copy()',
      '            delta.paste(255, mask=mask_same)',
      '            delta.putpalette(pal_bytes)',
      '            delta_frames.append(delta)',
      '        prev_L = curr_L',
      '',
      '    delta_frames[0].save(',
      '        out_gif,',
      '        save_all=True,',
      '        append_images=delta_frames[1:],',
      '        duration=delay_ms,',
      '        loop=0,',
      '        disposal=1,',
      '        transparency=255,',
      '        optimize=True,',
      '    )',
      '    return q_refs',
      '',
      'q_refs = encode_with_colors(255)',
      'size = os.path.getsize(out_gif)',
      'if size > max_bytes:',
      '    q_refs = encode_with_colors(192)',
      '    size = os.path.getsize(out_gif)',
      '',
      'g = Image.open(out_gif)',
      'if g.n_frames > len(frame_paths) or g.n_frames < 1:',
      '    raise RuntimeError(f"Frame count out of range: expected <={len(frame_paths)}, got {g.n_frames}")',
      'total_ms = 0',
      'max_diff = 0',
      'sample_set = set(sample_indices)',
      'for i in range(g.n_frames):',
      '    g.seek(i)',
      '    d_cur = int(g.info.get("duration", 0))',
      '    src_idx = min(len(q_refs) - 1, total_ms // delay_ms)',
      '    total_ms += d_cur',
      '    if src_idx in sample_set or i == g.n_frames - 1:',
      '        dec_rgb = g.convert("RGB")',
      '        ref_rgb = q_refs[src_idx].convert("RGB")',
      '        d_im = ImageChops.difference(dec_rgb, ref_rgb)',
      '        fd = max(hi for (_, hi) in d_im.getextrema())',
      '        if fd > max_diff:',
      '            max_diff = fd',
      '        if m.get("keepSamplesDir") and src_idx in sample_set:',
      '            s_num = sample_indices.index(src_idx) + 1',
      '            dec_rgb.save(os.path.join(m["keepSamplesDir"], f"gif-{m[\'lang\']}-s{s_num}.png"))',
      '',
      'expected_ms = len(frame_paths) * delay_ms',
      'if total_ms != expected_ms:',
      '    raise RuntimeError(f"Duration mismatch: expected {expected_ms}, got {total_ms}")',
      'if max_diff != 0:',
      '    raise RuntimeError(f"Ghosting/quantization mismatch detected: max_diff={max_diff}")',
      'print(json.dumps({"n_frames": g.n_frames, "total_ms": total_ms, "bytes": size, "max_diff": max_diff}))',
    ].join('\n'),
    'utf8'
  )

  const pyOut = execFileSync(PYTHON, [pyPath, manifestPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  const stats = JSON.parse(pyOut.split(/\r?\n/).pop())
  fs.rmSync(tmpDir, { recursive: true, force: true })

  console.log(
    `${path.relative(ROOT, outGif)}  ${W}x${H}  ${stats.n_frames} frames  ${(stats.total_ms / 1000).toFixed(1)}s loop  ${(stats.bytes / 1024).toFixed(1)} KB  decode_verify=OK (max_diff=${stats.max_diff})`
  )
  if (stats.bytes > MAX_BYTES) {
    throw new Error(`GIF ${outGif} exceeds ${(MAX_BYTES / 1024).toFixed(0)} KB budget (${stats.bytes} bytes)`)
  }
}

async function main() {
  const args = process.argv.slice(2)
  let langFilter = null
  let keepSamplesDir = null
  for (const arg of args) {
    if (arg.startsWith('--lang=')) langFilter = arg.slice('--lang='.length)
    else if (arg.startsWith('--keep-samples=')) keepSamplesDir = arg.slice('--keep-samples='.length)
  }
  const langs = langFilter ? [langFilter] : ['zh', 'en']
  for (const l of langs) {
    if (!ACTS[l]) throw new Error(`Unsupported lang: ${l}`)
    await generateGif(l, keepSamplesDir)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
