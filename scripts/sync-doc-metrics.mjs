#!/usr/bin/env node
/**
 * Zero-dependency documentation metrics SSOT synchronizer & CI gate.
 *
 * Modes:
 *   node ./scripts/sync-doc-metrics.mjs --write   Update all `<!-- auto:metrics:<id> -->` blocks in place.
 *   node ./scripts/sync-doc-metrics.mjs --check   Verify anchors, version sync, orphaned tests, links & stale numbers.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const WRITE_MODE = process.argv.includes('--write')
const CHECK_MODE = process.argv.includes('--check') || !WRITE_MODE

function fail(msg) {
  console.error('[sync-doc-metrics] ERROR:', msg)
  process.exit(1)
}

function listJs(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) out.push(...listJs(full))
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(full)
  }
  return out
}

function countByTopSubdir(baseDir) {
  const files = listJs(baseDir)
  const counts = {}
  for (const f of files) {
    const rel = path.relative(baseDir, f).replace(/\\/g, '/')
    const seg = rel.includes('/') ? rel.split('/')[0] : '(root)'
    counts[seg] = (counts[seg] || 0) + 1
  }
  return { total: files.length, counts }
}

function collectMetrics() {
  const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  const version = String(pkgJson.version || '').trim()
  const schemaSrc = fs.readFileSync(path.join(PKG, 'src/server/board/board-schema.js'), 'utf8')
  const constSrc = fs.readFileSync(path.join(PKG, 'src/client/constants.js'), 'utf8')
  const backendBuild = (schemaSrc.match(/export\s+const\s+BACKEND_BUILD\s*=\s*['"]([^'"]+)['"]/) || [])[1] || ''
  const expectedBuild = (constSrc.match(/export\s+const\s+EXPECTED_BACKEND_BUILD\s*=\s*['"]([^'"]+)['"]/) || [])[1] || ''

  if (!version || version !== backendBuild || version !== expectedBuild) {
    fail(`Version mismatch: package.json=${version} BACKEND_BUILD=${backendBuild} EXPECTED_BACKEND_BUILD=${expectedBuild}`)
  }

  const server = countByTopSubdir(path.join(PKG, 'src/server'))
  const client = countByTopSubdir(path.join(PKG, 'src/client'))
  const safetyFiles = listJs(path.join(PKG, 'src/server/safety')).length
  const safetyKernel = safetyFiles + 1 // + src/server/chief-executor.js

  const apiRoutesSrc = fs.readFileSync(path.join(PKG, 'src/server/core/api-routes.js'), 'utf8')
  const apiRoutes = (apiRoutesSrc.match(/path:\s*API\s*\+/g) || []).length

  const modelToolsSrc = fs.readFileSync(path.join(PKG, 'src/server/core/model-tools.js'), 'utf8')
  const toolNames = [...new Set([...modelToolsSrc.matchAll(/name:\s*['"](chief_[a-z_]+)['"]/g)].map(m => m[1]))]
  const modelTools = toolNames.length

  const verifyFiles = fs.readdirSync(path.join(PKG, 'tests'))
    .filter(f => /^verify-.*\.mjs$/.test(f))
    .sort()

  const scriptsBlob = [
    pkgJson.scripts?.['test:ci'] || '',
    pkgJson.scripts?.['test:dispatch'] || '',
    pkgJson.scripts?.['test:xiaoke-fix'] || '',
    pkgJson.scripts?.['check:e2e'] || '',
  ].join('\n')
  const orphaned = verifyFiles.filter(f => !scriptsBlob.includes(f))
  if (orphaned.length > 0) {
    fail(`Orphaned verify-*.mjs test(s) missing from package.json CI/e2e scripts: ${orphaned.join(', ')}`)
  }

  const clientPath = path.join(PKG, 'client.js')
  const clientBytes = fs.existsSync(clientPath) ? fs.statSync(clientPath).size : 0

  return {
    version,
    serverTotal: server.total,
    serverCounts: server.counts,
    clientTotal: client.total,
    clientCounts: client.counts,
    safetyFiles,
    safetyKernel,
    apiRoutes,
    modelTools,
    verifyTotal: verifyFiles.length,
    clientBytes,
  }
}

function buildAnchorValues(m) {
  const sc = m.serverCounts
  const cc = m.clientCounts
  return {
    'readme-zh-ver': `\`v${m.version}\``,
    'readme-zh-release-top': `\n\n[v${m.version} 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v${m.version}) · [更新日志](CHANGELOG.md) · [安全边界 (SECURITY.md)](SECURITY.md)\n\n`,
    'readme-zh-release-bottom': `\n\n[v${m.version} 发布说明](https://github.com/gluztm/dsh-chief/releases/tag/v${m.version}) · [更新日志 (\`CHANGELOG.md\`)](CHANGELOG.md) · [安全边界 (\`SECURITY.md\`)](SECURITY.md)\n\n`,
    'readme-zh-tarball': `\n\n\`\`\`bash\n# 从 GitHub main 最新代码安装\ndsh plugin --profile desktop add github:gluztm/dsh-chief\n\n# 安装 v${m.version} 预构建离线包\ndsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v${m.version}/dsh-chief-${m.version}.tgz\n\`\`\`\n\n`,
    'readme-zh-evo-gif': `<img src="assets/evolution-roadmap.gif?v=${m.version}" alt="dsh-chief v1.0 到 v4.0 五大时代架构演进动图" width="92%" />`,
    'readme-zh-arch-summary': `\n\n\`v${m.version}\` 采用 **0 外部 npm 依赖、无环依赖、无 \`export let\`** 的模块化架构（\`src/server/\` ${m.serverTotal} 模块 + \`index.js\` 与 \`src/client/\` ${m.clientTotal} 模块、${m.apiRoutes} 条同源环回路由、${m.modelTools} 个模型工具），完整结构与演进取舍见 **[架构设计 (\`ARCHITECTURE.md\`)](docs/ARCHITECTURE.md)**、**[演进之路 (\`EVOLUTION.md\`)](docs/EVOLUTION.md)** 与 **[公共扩展契约 (\`docs/contracts/\`)](docs/contracts/README.md)**。\n\n`,
    'readme-zh-client-count': `\`${m.clientTotal}\` 模块`,

    'readme-en-ver': `\`v${m.version}\``,
    'readme-en-release-top': `\n\n[v${m.version} release notes](https://github.com/gluztm/dsh-chief/releases/tag/v${m.version}) · [Changelog](CHANGELOG.md) · [Security Policy (SECURITY.md)](SECURITY.md)\n\n`,
    'readme-en-release-bottom': `\n\n[v${m.version} release notes](https://github.com/gluztm/dsh-chief/releases/tag/v${m.version}) · [Changelog (\`CHANGELOG.md\`)](CHANGELOG.md) · [Security Policy (\`SECURITY.md\`)](SECURITY.md)\n\n`,
    'readme-en-tarball': `\n\n\`\`\`bash\n# Install directly from GitHub main\ndsh plugin --profile desktop add github:gluztm/dsh-chief\n\n# Install v${m.version} prebuilt Release tarball\ndsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v${m.version}/dsh-chief-${m.version}.tgz\n\`\`\`\n\n`,
    'readme-en-evo-gif': `<img src="assets/evolution-roadmap-en.gif?v=${m.version}" alt="dsh-chief v1.0 to v4.0 five-era architecture evolution animation" width="92%" />`,
    'readme-en-arch-summary': `\n\n\`v${m.version}\` ships with **zero external npm dependencies, acyclic modules, and zero \`export let\`** (\`${m.serverTotal}\` server modules + \`index.js\`, \`${m.clientTotal}\` client modules, \`${m.apiRoutes}\` loopback routes, \`${m.modelTools}\` model tools). See **[Architecture (\`ARCHITECTURE.md\`)](docs/ARCHITECTURE.md)**, **[Evolution (\`EVOLUTION.en.md\`)](docs/EVOLUTION.en.md)**, and **[Public Contracts (\`docs/contracts/\`)](docs/contracts/README.md)**.\n\n`,
    'readme-en-client-count': `\`${m.clientTotal}\` modules`,

    'arch-top-metrics': `当前包含 **${m.clientTotal} 个前端 JS 模块** 与 **${m.serverTotal} 个后端 JS 模块**，**${m.apiRoutes} 条** \`/api/dsh-chief/*\` 同源环回路由，**${m.modelTools} 个**模型工具，**0** 外部运行时依赖`,
    'arch-dir-dist': `**目录分布核验（\`${m.version}\`）：\`src/server/\` 共 **${m.serverTotal}** 个 JS 模块（\`board\`: ${sc.board || 0}、\`core\`: ${sc.core || 0}、\`extensions\`: ${sc.extensions || 0}、\`memory\`: ${sc.memory || 0}、\`safety\`: ${sc.safety || 0}、根级 \`chief-executor.js\`: ${sc['(root)'] || 0}）；\`src/client/\` 共 **${m.clientTotal}** 个 JS 模块（\`api\`: ${cc.api || 0}、\`components\`: ${cc.components || 0}、\`simple\`: ${cc.simple || 0}、\`styles\`: ${cc.styles || 0}、\`tabs\`: ${cc.tabs || 0}、\`v3\`: ${cc.v3 || 0}、根级: ${cc['(root)'] || 0}）**`,
    'arch-sec1-heading': `\n\n## 一、宿主装配与后端业务层（${m.serverTotal} 个后端模块，含 ${m.safetyFiles} 个安全模块）\n\n`,
    'arch-sec3-heading': `\n\n## 三、参谋长核心引擎、状态、作品与督导层（\`src/server/core/\` ${sc.core || 0} 模块，含 \`chief.js\` 67 项门面导出）\n\n`,
    'arch-sec4-heading': `\n\n## 四、三层工程档案与记忆演化层（\`src/server/memory/\` ${sc.memory || 0} 模块，含 \`archives.js\` 42 项门面导出）\n\n`,
    'arch-sec5-heading': `\n\n## 五、客户端 ES Module 结构（\`src/client/\` ${m.clientTotal} 模块 → \`client.js\`）\n\n`,
    'arch-sec5-ver': `（\`${m.clientTotal}\` 模块，\`package.json\`、\`board-schema.js\` 与 \`src/client/constants.js\` 统一对齐 \`${m.version}\`）`,

    'evo-zh-lead': `**${m.serverTotal} 个后端模块（含 \`safety/\` ${m.safetyFiles} 个安全模块）+ ${m.clientTotal} 个前端模块 + ${m.apiRoutes} 条同源环回 API**`,
    'evo-zh-span': `12 月 25 日 \`v${m.version}\`，整整 42 天、22 个阶段`,
    'evo-zh-gif': `<img src="../assets/evolution-roadmap.gif?v=${m.version}" alt="dsh-chief 架构演进动态图：从右侧记事本到双轨多智能体控制中心" width="920" />`,
    'evo-zh-compare-mermaid': `\n\n\`\`\`mermaid\nflowchart TB\n  subgraph Before["早期版本 (v1.0)"]\n    B1["位置：仅窄右侧栏"]\n    B2["范围：单个对话内部"]\n    B3["记忆：手动翻查冷档案"]\n    B4["安全：提示词约束 + 事后记账"]\n    B1 --> B2 --> B3 --> B4\n  end\n\n  subgraph Now["现在版本 (v${m.version})"]\n    N1["交互：精简全屏大屏单入口 + 成品舞台 · 专家侧栏保留 3.x · iOS 声波语音与模糊音唤醒"]\n    N2["协同：前台统一对接 · 后台主对话 / 双模型复核 / 子代理 / 等待中心 / 任务线接力"]\n    N3["记忆与作品：作品库多轮转换 + M-1~M-5 可信记忆 + 开放 5+1 STT + 三域脱敏 ZIP 迁移"]\n    N4["安全与工程：${m.clientTotal} 前端 + ${m.serverTotal} 后端 + ${m.apiRoutes} 路由 · Poteto Gates 1–8 · ${m.safetyKernel} 文件 MD5 锁 · 0 外部依赖"]\n    N1 --> N2 --> N3 --> N4\n  end\n\n  Before -.->|"42 天 · 22 阶段持续迭代至 v${m.version}"| Now\n\`\`\`\n\n`,
    'evo-zh-current': `\n\n## 当前版本（\`v${m.version}\`）\n\n\`v${m.version}\` 维持历史数据零迁移与 0 外部运行时依赖：全仓共 \`${m.clientTotal}\` 个前端 JS 模块、\`${m.serverTotal}\` 个后端 JS 模块、\`${m.apiRoutes}\` 条同源环回路由、\`${m.modelTools}\` 个模型工具与 \`${m.verifyTotal}\` 套 \`verify-*.mjs\` 自动化门禁（含自动化文档指标校验门禁）。\n\n`,

    'evo-en-lead': `**${m.serverTotal} backend modules (${m.safetyFiles} in \`safety/\`) + ${m.clientTotal} frontend modules + ${m.apiRoutes} same-origin loopback routes**`,
    'evo-en-span': `\`v${m.version}\` on December 25, 2026 (42 days, 22 stages of iteration)`,
    'evo-en-gif': `<img src="../assets/evolution-roadmap-en.gif?v=${m.version}" alt="dsh-chief architecture evolution animation" width="920" />`,
    'evo-en-compare-mermaid': `\n\n\`\`\`mermaid\nflowchart TB\n  subgraph Early["Early Helper (v1.0)"]\n    E1["Surface: Narrow right sidebar only"]\n    E2["Scope: Inside a single chat window"]\n    E3["Memory: Manual cold archive pulls"]\n    E4["Safety: Prompt rules + passive logs"]\n    E1 --> E2 --> E3 --> E4\n  end\n\n  subgraph Current["Current Hub (v${m.version})"]\n    C1["Interaction: Simple full-page entry + result stage · Expert sidebar keeps 3.x · iOS wave voice & fuzzy wake"]\n    C2["Coordination: Single Chief surface · Background main chat / dual-model review / subagents / Waiting Center / Task Lines"]\n    C3["Memory & Results: Result library & multi-turn transforms + M-1~M-5 memory + Open 5+1 STT + 3-domain bundles"]\n    C4["Safety & Eng: ${m.clientTotal} client + ${m.serverTotal} server + ${m.apiRoutes} routes · Poteto Gates 1–8 · ${m.safetyKernel}-file MD5 kernel · 0 runtime deps"]\n    C1 --> C2 --> C3 --> C4\n  end\n\n  Early -.->|"42 days · 22 stages to v${m.version}"| Current\n\`\`\`\n\n`,
    'evo-en-current': `\n\n## Current Release (\`v${m.version}\`)\n\n\`v${m.version}\` keeps zero data migration and zero external runtime dependencies: \`${m.clientTotal}\` client JS modules, \`${m.serverTotal}\` server JS modules, \`${m.apiRoutes}\` same-origin loopback routes, \`${m.modelTools}\` model tools, and \`${m.verifyTotal}\` \`verify-*.mjs\` automated gates (including automated doc-metrics verification).\n\n`,

    'contrib-ci-block': `\n\n\`\`\`bash\n# 1. 修改 src/client/ 后重新拼装 client.js\nnpm run build:client\n\n# 2. 校验前端拼装产物、全量语法、类型检查与文档指标同步\nnpm run check:client\nnpm run check:syntax\nnpm run check:types\nnpm run check:docs   # 文档版本/模块数漂移时运行 npm run sync:docs 自动回填\n\n# 3. 运行全量 CI 门禁（${m.verifyTotal} 项 verify-*.mjs 版本门禁）\nnpm run test:ci\n\`\`\`\n\n`,

    'vg-title-tag': `<title>DSH 参谋长 v${m.version} · 互动全景图解</title>`,
    'vg-brand-ver': `v${m.version}`,
    'vg-hero-ver': `v${m.version}`,
    'vg-metrics-open': `<div class="metrics-grid" aria-label="v${m.version} 核心工程指标">`,
    'vg-client-count': `${m.clientTotal}`,
    'vg-server-count': `${m.serverTotal}`,
    'vg-route-count': `${m.apiRoutes}`,
    'vg-safety-count': `${m.safetyKernel}`,
    'vg-tool-count': `${m.modelTools}`,
    'vg-footer-ver': `v${m.version}`,
  }
}

const TARGET_FILES = [
  { file: 'README.md', ids: ['readme-zh-ver', 'readme-zh-release-top', 'readme-zh-release-bottom', 'readme-zh-tarball', 'readme-zh-evo-gif', 'readme-zh-arch-summary', 'readme-zh-client-count'] },
  { file: 'README.en.md', ids: ['readme-en-ver', 'readme-en-release-top', 'readme-en-release-bottom', 'readme-en-tarball', 'readme-en-evo-gif', 'readme-en-arch-summary', 'readme-en-client-count'] },
  { file: 'docs/ARCHITECTURE.md', ids: ['arch-top-metrics', 'arch-dir-dist', 'arch-sec1-heading', 'arch-sec3-heading', 'arch-sec4-heading', 'arch-sec5-heading', 'arch-sec5-ver'] },
  { file: 'docs/EVOLUTION.md', ids: ['evo-zh-lead', 'evo-zh-span', 'evo-zh-gif', 'evo-zh-compare-mermaid', 'evo-zh-current'] },
  { file: 'docs/EVOLUTION.en.md', ids: ['evo-en-lead', 'evo-en-span', 'evo-en-gif', 'evo-en-compare-mermaid', 'evo-en-current'] },
  { file: 'CONTRIBUTING.md', ids: ['contrib-ci-block'] },
  { file: 'docs/visual-guide.html', ids: ['vg-title-tag', 'vg-brand-ver', 'vg-hero-ver', 'vg-metrics-open', 'vg-client-count', 'vg-server-count', 'vg-route-count', 'vg-safety-count', 'vg-tool-count', 'vg-footer-ver'] },
]

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function syncOrCheckAnchors(values) {
  const issues = []
  let updatedFiles = 0
  let anchorsChecked = 0
  for (const entry of TARGET_FILES) {
    const full = path.join(PKG, entry.file)
    if (!fs.existsSync(full)) {
      issues.push(`Missing target doc file: ${entry.file}`)
      continue
    }
    const raw = fs.readFileSync(full, 'utf8')
    let next = raw
    for (const id of entry.ids) {
      const expected = values[id]
      const re = new RegExp(`(<!--\\s*auto:metrics:${escapeRegExp(id)}\\s*-->)([\\s\\S]*?)(<!--\\s*/auto:metrics:${escapeRegExp(id)}\\s*-->)`, 'g')
      const matches = [...next.matchAll(re)]
      if (matches.length === 0) {
        issues.push(`${entry.file}: missing anchor <!-- auto:metrics:${id} -->`)
        continue
      }
      anchorsChecked += matches.length
      if (WRITE_MODE) {
        next = next.replace(re, (_, open, _body, close) => `${open}${expected}${close}`)
      } else {
        for (const mt of matches) {
          if (mt[2] !== expected) {
            issues.push(`${entry.file}: drifted anchor "${id}" (got ${JSON.stringify(mt[2].slice(0, 80))}, expected ${JSON.stringify(expected.slice(0, 80))})`)
          }
        }
      }
    }
    if (WRITE_MODE && next !== raw) {
      fs.writeFileSync(full, next, 'utf8')
      updatedFiles += 1
      console.log(`[sync-doc-metrics] updated ${entry.file}`)
    }
  }
  return { issues, updatedFiles, anchorsChecked }
}

function checkRelativeLinks() {
  const mdFiles = [
    'README.md',
    'README.en.md',
    'CONTRIBUTING.md',
    'SECURITY.md',
    'docs/ARCHITECTURE.md',
    'docs/EVOLUTION.md',
    'docs/EVOLUTION.en.md',
    ...fs.readdirSync(path.join(PKG, 'docs/contracts')).filter(f => f.endsWith('.md')).map(f => `docs/contracts/${f}`),
  ]
  const broken = []
  let checked = 0
  for (const rel of mdFiles) {
    const full = path.join(PKG, rel)
    if (!fs.existsSync(full)) continue
    const txt = fs.readFileSync(full, 'utf8')
    const dir = path.dirname(full)
    for (const m of txt.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
      const href = m[1]
      if (/^(?:https?:|mailto:|#)/i.test(href)) continue
      checked += 1
      const target = path.resolve(dir, href.split('?')[0])
      if (!fs.existsSync(target)) broken.push(`${rel} -> ${href}`)
    }
    for (const m of txt.matchAll(/(?:src|href)="([^"?#]+)(?:[?#][^"]*)?"/g)) {
      const href = m[1]
      if (/^(?:https?:|mailto:|#)/i.test(href)) continue
      checked += 1
      const target = path.resolve(dir, href)
      if (!fs.existsSync(target)) broken.push(`${rel} -> ${href}`)
    }
  }
  return { checked, broken }
}

function checkNoStaleLiveCounts(m) {
  const issues = []
  const arch = fs.readFileSync(path.join(PKG, 'docs/ARCHITECTURE.md'), 'utf8')
  if (/83\s*个后端模块/.test(arch)) issues.push('docs/ARCHITECTURE.md still contains stale "83 个后端模块"')
  if (/门面\s*\+\s*24\s*模块/.test(arch)) issues.push('docs/ARCHITECTURE.md still contains stale "门面 + 24 模块"')
  if (/archives\.js`\s*\+\s*6\s*模块/.test(arch)) issues.push('docs/ARCHITECTURE.md still contains stale "archives.js + 6 模块"')
  if (/styles\/skins\/\{cards,components/.test(arch)) issues.push('docs/ARCHITECTURE.md still references nonexistent styles/skins/{cards,components}')
  for (const rel of ['README.md', 'README.en.md', 'docs/ARCHITECTURE.md', 'CONTRIBUTING.md']) {
    const txt = fs.readFileSync(path.join(PKG, rel), 'utf8')
    if (/(?<!\d)120\s*(?:个后端模块|server modules|模块)/i.test(txt) && m.serverTotal !== 120) {
      issues.push(`${rel} still contains stale "120" server module count (live=${m.serverTotal})`)
    }
  }
  for (const rel of ['docs/EVOLUTION.md', 'docs/EVOLUTION.en.md', 'tools/make-evolution-gif.mjs']) {
    const full = path.join(PKG, rel)
    if (!fs.existsSync(full)) continue
    const txt = fs.readFileSync(full, 'utf8')
    if (/pkg\/safety\//.test(txt)) issues.push(`${rel} still contains legacy path "pkg/safety/"`)
    if (/\?v=3\.0\.0\b/.test(txt)) issues.push(`${rel} still contains stale "?v=3.0.0" cache key`)
    if (/41\s*天|21\s*个阶段/.test(txt)) issues.push(`${rel} still contains stale "41 天 / 21 个阶段" span`)
  }
  const shotsPath = path.join(PKG, 'screenshots.json')
  if (fs.existsSync(shotsPath)) {
    const shots = JSON.parse(fs.readFileSync(shotsPath, 'utf8'))
    const legacyShots = new Set(['01-chief-cockpit-overview.png', '07-session-handoff-and-guard.png'])
    for (const rel of shots) {
      if (!fs.existsSync(path.join(PKG, rel))) issues.push(`screenshots.json references missing file: ${rel}`)
      if (legacyShots.has(path.basename(rel))) issues.push(`screenshots.json still references legacy v3 screenshot: ${rel}`)
    }
  }
  for (const dead of ['assets/chief-10s-compare.gif', 'assets/hero-banner.png', 'assets/readme/01-chief-cockpit.webp']) {
    if (fs.existsSync(path.join(PKG, dead))) issues.push(`Retired legacy asset still present: ${dead}`)
  }
  return issues
}

function checkAnchorSyntaxSafety() {
  const issues = []
  const markerRe = /<!--\s*\/?auto:metrics:/
  const htmlAttrRe = /<[A-Za-z][A-Za-z0-9:-]*\b[^>]*<!--\s*\/?auto:metrics:/g
  const titleRe = /<title\b[^>]*>[\s\S]*?<\/title>/gi

  for (const entry of TARGET_FILES) {
    const full = path.join(PKG, entry.file)
    if (!fs.existsSync(full)) continue
    const txt = fs.readFileSync(full, 'utf8')
    const isMd = entry.file.endsWith('.md')

    for (const m of txt.matchAll(htmlAttrRe)) {
      issues.push(`${entry.file}: auto:metrics anchor inside HTML tag attribute: ${JSON.stringify(m[0].slice(0, 80))}`)
    }
    for (const m of txt.matchAll(titleRe)) {
      if (markerRe.test(m[0])) {
        issues.push(`${entry.file}: auto:metrics anchor inside <title> element: ${JSON.stringify(m[0].slice(0, 80))}`)
      }
    }

    if (isMd) {
      if (/\*\*<!--\s*auto:metrics:/.test(txt)) {
        issues.push(`${entry.file}: "**<!-- auto:metrics:" breaks CommonMark emphasis delimiter`)
      }
      let inFence = false
      const lines = txt.split(/\r?\n/)
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        if (/^\s*```/.test(line)) {
          inFence = !inFence
          continue
        }
        if (inFence && markerRe.test(line)) {
          issues.push(`${entry.file}:${i + 1}: auto:metrics anchor inside fenced code block`)
          continue
        }
        const trimmed = line.trimStart()
        const leadMatch = trimmed.match(/^<!--\s*auto:metrics:[^>]+-->(\s*\S.*)$/)
        if (leadMatch && !leadMatch[1].trimStart().startsWith('<')) {
          issues.push(`${entry.file}:${i + 1}: line-leading auto:metrics anchor followed by Markdown text (CommonMark HTML block type 2 trap)`)
        }
      }
    }
  }
  return issues
}

const metrics = collectMetrics()
const values = buildAnchorValues(metrics)
const { issues: anchorIssues, updatedFiles, anchorsChecked } = syncOrCheckAnchors(values)
const { checked: linksChecked, broken: brokenLinks } = checkRelativeLinks()
const staleIssues = checkNoStaleLiveCounts(metrics)
const syntaxIssues = checkAnchorSyntaxSafety()

const allIssues = [
  ...anchorIssues,
  ...brokenLinks.map(b => `Broken local link: ${b}`),
  ...staleIssues,
  ...syntaxIssues,
]

if (allIssues.length > 0) {
  fail(`Found ${allIssues.length} issue(s):\n  - ${allIssues.join('\n  - ')}`)
}

if (WRITE_MODE) {
  console.log(`DOC_METRICS_SYNC OK (version=${metrics.version}, updatedFiles=${updatedFiles}, anchors=${anchorsChecked}, server=${metrics.serverTotal}, client=${metrics.clientTotal}, routes=${metrics.apiRoutes}, tools=${metrics.modelTools}, verifyTests=${metrics.verifyTotal}, linksChecked=${linksChecked}, clientBytes=${metrics.clientBytes})`)
} else {
  console.log(`DOC_METRICS_CHECK OK (version=${metrics.version}, anchors=${anchorsChecked}, server=${metrics.serverTotal}, client=${metrics.clientTotal}, routes=${metrics.apiRoutes}, tools=${metrics.modelTools}, verifyTests=${metrics.verifyTotal}, linksChecked=${linksChecked}, clientBytes=${metrics.clientBytes})`)
}
