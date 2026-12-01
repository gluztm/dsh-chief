<div align="center">

# DSH Chief (`dsh-chief`)
**DeepSeek Harness (DSH) supervisor & voice chief plugin: speaks alerts through desktop speakers, answers wake-word commands, dispatches mobile pager alerts, syncs themes across origins, and enforces pre-execute guardrails—while staying untouched in plain chats.**

[![DSH Compatibility](https://img.shields.io/badge/DSH-%3E%3D%200.2.2--rc.2-38bdf8?style=flat-square)](https://dsh.deepseek.com)
[![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases)
[![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief)
[![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml)
[![DSH Market](https://img.shields.io/badge/DSH%20Market-Listed-f59e0b?style=flat-square)](https://awesome-dsh-plugin.com/p/gluztm/dsh-chief/)
[![Bilibili Demo](https://img.shields.io/badge/Bilibili-Video%20Demo-fb7299?style=flat-square)](https://www.bilibili.com/video/BV1Fksq6iEw8)
[![SuperAgent Ready](https://img.shields.io/badge/SuperAgent-Router--Worker%20Synergy-a855f7?style=flat-square)](https://github.com/deepseek-ai/dsh-superagent-prototype)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2022.13-30d158?style=flat-square)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20External-ffe033?style=flat-square)](#)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-f87171?style=flat-square)](LICENSE)

<img src="assets/chief-10s-compare.gif?v=2.0.1" alt="Comparison of plain long sessions vs dsh-chief v2.0.0: stays off in plain chats by default, adding Voice Chief alerts, 6-channel mobile pager, Theme Studio server sync, local CLI orchestration, and pre-execute guardrails" width="840" />

<sub>Read-only by default · Asks before editing workspace · One-command install</sub>

[简体中文 (`README.md`)](README.md) · **English** · [Evolution (`EVOLUTION.en.md`)](EVOLUTION.en.md) · [Changelog (`CHANGELOG.md`)](CHANGELOG.md) · [Architecture (`ARCHITECTURE.md`)](ARCHITECTURE.md)

[What is this?](#what-is-this) · [Quick Start](#quick-start-3-minutes) · [Pick a Preset](#which-preset-should-i-pick) · [Interface](#what-the-panel-looks-like) · [Glossary](#glossary) · [FAQ](#faq) · [Going Deeper](#going-deeper)

</div>

---

## What is this?

In DeepSeek Harness (DSH), the main chat AI reads code, edits files, and runs commands for you. `DSH Chief` sits in the right sidebar as an assistant and safety gate: it does not take over your main chat, and instead saves path notes, tracks multi-step plans, and checks file edits or shell commands before they execute.

New chats start read-only by default, so nothing in your project changes until you allow it.

**Who is it for:** People running multi-step tasks in DSH who want to stop accidental edits or deletions and avoid losing earlier findings when a long chat compacts.

```mermaid
flowchart LR
  U["You (give a task)"] --> L["Main AI works"]
  L --> C{"File edit or command"}
  C --> G["Chief checks first"]
  G --> A["Safe: run normally"]
  G --> B["Risky: ask you first"]
  G --> D["Hits safety block: stop"]
  G -.-> M["Also saves notes and tracks steps"]
```

---

## In One Sentence

- **Plain chats stay untouched by default**: New chats and their subagents skip prompt injection, pre-execute blocks, and stray board files until you click **Enable for This Session** (or turn global auto-enable back on in Settings).
- **Save before compacting**: When context fills up, Chief writes paths, commands, and errors to local archives before running `/compact`.
- **Keep tasks from stopping halfway**: Once you lock an objective, stalled steps get nudged forward, and 3 identical errors stop the loop.
- **Check edits and commands first**: Active sessions use only **Safety Block** (built-in Auto Mistake Prevention + your Custom Block Rules) to block risky edits or shell commands before they run; you can toggle Safety Block in one click from Control Panel or Settings (with confirmation and an option to pause all custom rules).
- **Two plain concepts instead of overlapping switches**: **🛡️ Safety Block** (enforced by code before tools run) and **📝 Rules for AI** (reminded to AI every turn: Must Do / Don't Do / Notes).
- **Read-only by default**: Even after enabling a session, Chief observes without touching workspace files until you raise the permission tier (`L0`–`L3`).
- **Keep prompt tokens low**: Only items pinned to the Cognitive Desktop (up to `2,400 tokens / 6 items`) go into each turn; everything else stays on disk until pulled.
- **Main tab + right sidebar + Collaboration 2.0**: Switch to the top `Chief` tab (hiding the duplicate host input bar); the top-left identity row immediately shows `status dot → Chief nickname → v2.2.0 → icon-only GitHub Star` (one-click starring via local `gh` CLI or browser fallback without cluttering the header); dispatch local `Codex` / `Claude Code` / `Gemini CLI` with live output streams, 2-hop handoff chaining, and verified subagent/peer routing guards.
- **Chief-Only Memory Studio, Bilingual BM25 & Clear Memory-vs-Archive Split (`v2.0.0` – `v2.1.0`)**: Name your Chief in Settings with an out-of-the-box `MEMORY.md` (`sup=<id>` evolution + 200-line cap), 2D/3D Starfield, and locked 5-section `USER_PROFILE.md`; **Chief Memory** handles daily habits and quick fragments (with 1-click `⤒ Precipitate to Archives`), while **Project Archives** store reproducible lessons and pitfalls with near-to-far scope sorting, non-clipping tooltips, CJK+Latin BM25 search, 5-version `history[]` rollback, and `[[WikiLinks]]` (0-byte `@lead` isolated).
- **V3 Four-Architecture Themes, Community Palettes/DIY Decoupling, Dream Roam 2.0 & Denoised Voice Wake (`v2.1.0` New)**: Ships 4 distinct theme layouts (**Classic Clean / Warm Paper / Frosted Mist / Starlight**) with non-white low-glare light surfaces, keeps active layout intact when applying **Community Palettes / DIY** overlays or wallpapers, adds **Dream Roam 2.0** transcript auditing & topic Wiki compilation (5-per-cabinet cap, lossless rollback), and enhances voice wake matching with DC removal, gain normalization, and 600ms pre-roll segmentation alongside the 6-channel Mobile Pager and `~/.dsh/chief/` theme sync.

---

## Quick Start (3 minutes)

1. **Install the plugin** (replace `desktop` with `web` for the web profile, or search `dsh-chief` in DSH Plugin Market):
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **Open the panel**: Restart or reload DSH, then click `✦ DSH 参谋长` in the top-right workspace corner.
3. **Pick a preset**: Click the `⚙️` gear in the top bar. New users can start with **🤝 Daily Co-Pilot** (or leave defaults alone to stay read-only).
4. **Work normally**: Talk to your main agent as usual; whenever you want Chief to look something up, draft a rule, or organize notes, type plain English or Chinese in the sidebar input box.
5. **Stop anytime**: Click the red `⏹ 急停` button at the bottom right of the input bar to halt background activity immediately.

---

## Which preset should I pick?

Open the `⚙️` gear in the top bar to switch between these three built-in presets:

| Your situation | Pick this | What it does | Extra background calls? |
| :--- | :--- | :--- | :--- |
| Just want to watch without touching files | `👁 Observer` (`L0 · ⏸ Off`) | Read-only; answers only when you ask | No background model calls |
| Everyday coding (recommended) | `🤝 Daily Co-Pilot` (`L2 · 🛡 Patrol`) | Quiet & zero cost at idle; steps in only on errors, disconnects, or safety blocks, asks before edits | None while idle |
| Leaving your desk while a task runs | `🚀 Away Mode` (`L3 · 🤖 Managed`) | Supervises continuously, auto-compacts at 80%, alerts at milestones (requires double confirmation) | Yes, stops at `30 calls / 300K tokens` by default |

---

## What the panel looks like

<img src="assets/hero-banner.png?v=2.1.0" alt="dsh-chief v2.1.0 four-architecture V3 panel showcase" width="100%" />

Ships 4 distinct layout architectures (**Classic Clean / Warm Paper / Frosted Mist / Starlight**) with top-bar `nickname + v2.2.0 + icon-only star`, non-clipping global hover tooltips, and low-glare non-white light themes:

| Location | What you do here |
| :--- | :--- |
| `Chief` tab | Send plain instructions or open the inline Voice Stage (`Alt+V` with denoised 3-tier wake matching), switch permissions/run modes, export reports, or hit `⏹ Halt`. |
| `Tasks` tab | Lock your Core Objective, inspect unified Beam Flow steps with Subagent dispatch/return curves, click `Explain`, and export handoffs. |
| `Peers` tab | Coordinate `@lead`, subagents, linked windows, and local `Codex` / `Claude Code` / `Gemini CLI` with dormant scan & cross-window mailbox. |
| `Docs / Archives` tab | Store reproducible lessons and pitfalls: near-to-far scope menu over `📌 Cognitive Desktop`, Session/Global/Wiki/Cold drawers, BM25 search, 5-version rollback, `[[WikiLinks]]`, and `🎙️ Notes`. |
| `Memory` tab | Capture daily preferences and details (1-click `⤒ Precipitate to Archives`), `MEMORY.md` (`sup=` markers), 2D/3D Starfield, 5-section Profile, and external bridges (0-byte `@lead` isolated). |
| `Guards` tab | Top: **🛡️ Safety Block** (3 out-of-the-box Preset Packs v2 + `🚧 Custom Block Rules` with 1-click `⏸` pause). Bottom: **📝 Rules for AI** (`✅ Must Do` / `🚫 Don't Do` / `💡 Notes`). |
| `🎨 Appearance` & `⚙️ Settings` | 4 distinct layout themes with palette-only **Community Palettes / DIY** overlays, non-white light palettes, Voice TTS/ASR, 6-channel Mobile Pager, and budget cap controls. |

### 01 · Chief Cockpit & Inline Voice Stage (`Chief` Tab)
**In one sentence:** Keep `@lead` untouched on the left while Chief shows its custom nickname, `v2.1.0`, and minimal Star icon up front—handling speaker alerts, denoised voice dispatch, and session reports on the right.

- Use the bottom composer for plain instructions, lean `+` control toggles, `L0–L3` tiers, and red `⏹ Halt`; press `Alt+V` or enable hands-free VAD to launch the inline Voice Stage with DC-removed, gain-normalized 600ms pre-roll wake detection and strict L0–L3 permission gates.
- When Dream Roam dims the panel, **click anywhere on the overlay to dismiss it while the outer glow keeps indicating background progress**.

<div align="center">
  <img src="assets/screenshots/01-chief-cockpit-overview.png?v=2.1.0" alt="01 - V3 Chief Cockpit with Topbar Nickname, v2.1.0 and Icon-Only Star" width="92%" />
</div>

### 02 · Bento Objective Ring, Serpentine Beam Flow & Step Explain (`Tasks` Tab)
**In one sentence:** Lock your goal in the top **Bento Objective Ring**, follow serpentine workflow beams plus subagent dispatch/return arcs, and click `Explain` on any node.

- Lock your Core Objective before enabling Strong Intervention; click any step on the unified flow canvas to open its plain-language `Explain` drawer or pin a `📌 Pin Lock` cross-session Handoff Packet below.

<div align="center">
  <img src="assets/screenshots/02-full-spread-pyramid-dag.png?v=2.0.0" alt="02 - Bento Objective Ring and Serpentine Beam Flow" width="92%" />
</div>

### 03 · Cognitive Desktop, Near-to-Far Scope Menu & Topic Wiki Archives (`Docs / Archives` Tab)
**In one sentence:** Store verified engineering lessons and pitfall prevention here; scope options and drawers stay ordered near-to-far / small-to-large with zero unused prompt bloat.

- The top **📌 Cognitive Desktop** bar tracks the `2,400 Tokens / 6 items` cap; a themed 7-item scope menu spans Session, Global, Wiki Summary, Pinned Desktop, Voice Notes, and Cold/Legacy; search combines **CJK+Latin BM25** (gold priority `×1.12`, copper `×0.65`, superseded `×0.35`), bidirectional `[[WikiLinks]]`, and 5-snapshot `history[]` rollback.
- Dream Roam 2.0 audits stale dossiers against recent transcripts and compiles Topic Wikis (capped at 5 per cabinet with lossless rollback); `🎙️ Notes` continues digesting `~/.dsh/chief/voice-inbox/` transcripts.

<div align="center">
  <img src="assets/screenshots/03-cold-archive-cabinet.png?v=2.1.0" alt="03 - Cognitive Desktop, Near-to-Far Scope Menu and Topic Wiki Archives" width="92%" />
</div>

### 04 · Chief-Only Memory Studio, One-Click Precipitation & 3-Protocol Embedding (`Memory` Tab)
**In one sentence:** Track conversational details and personal preferences separately from Project Archives, promote valuable items with one click (`⤒ Precipitate to Archives`), and keep `@lead` strictly **0-byte isolated**.

- Out-of-the-box `MEMORY.md` adds `sup=<id>` evolution markers and a 200-line index ceiling alongside near-to-far category ordering, global hover tooltips, Ebbinghaus vitality, **2D/3D Starfield**, and lockable `USER_PROFILE.md`.
- Includes native **OpenAI / Ollama / Google Gemini** embedding support and external bridges (`mcp-http`, dual-slot `chief-http`, read-only Obsidian, and `cordis-provider`).

<div align="center">
  <img src="assets/screenshots/04-dual-tier-goal-and-step-qa.png?v=2.1.0" alt="04 - Chief-Only Memory Studio, Precipitation and 3-Protocol Vector" width="92%" />
</div>

### 05 · Collaboration 2.0 & Direct Local CLIs (`Peers` Tab)
**In one sentence:** Coordinate `@lead`, subagents, dormant windows, and local `Codex` / `Claude Code` / `Gemini CLI` on one canvas—still when idle, locked when busy.

- **Direct Local CLI Dispatch & 2-Hop Chaining**: Auto-detects local CLIs without `ccSwitch`, streams redacted live logs, supports `Codex → Claude Code / Gemini CLI` 2-hop relays, and locks squads (`HTTP 409`) with one-click `⏹ Halt`.
- **Standby Scan & Anti-Self-Steer Guards**: One-click **Refresh Scan** discovers dormant DSH sessions (filtering maintenance tasks and empty shells) with unified cross-window mail routing.

<div align="center">
  <img src="assets/screenshots/05-cross-session-collab-bus.png?v=2.0.0" alt="05 - Collaboration 2.0 idle vs active-locked views" width="92%" />
</div>

### 06 · Safety Block & Rules for AI (`Guards` Tab)
**In one sentence:** Top section enforces **🛡️ Safety Block** before tools run (Preset Packs v2 + 1-click `⏸` rule pause); bottom section manages **📝 Rules for AI**.

- **🛡️ Safety Block**: Displays built-in Mistake Prevention with 3 streamlined **Preset Packs v2** (Secrets & Destructive Git on by default); toggle individual Custom Block Rules with a `⏸` pause checkbox or draft rules with `✨ Ask Chief`.
- **📝 Rules for AI**: Split into `✅ Must Do`, `🚫 Don't Do` (also blocks matching commands when Safety Block is on), and `💡 Notes`.

<div align="center">
  <img src="assets/screenshots/06-pinned-bounds-and-handoff.png?v=2.0.0" alt="06 - Guard Wall Presets v2, Pause Checkbox and Rules for AI" width="92%" />
</div>

### 07 · Settings, Voice TTS/VAD & 6-Channel Mobile Pager (`⚙️ Settings`)
**In one sentence:** Configure presets, per-session opt-in, spend caps, speaker voice alerts, and 6-channel mobile pagers from `⚙️ Settings`.

- **Presets, Opt-In & Spend Caps**: Switch **Observer / Co-Pilot / Away Mode**, toggle per-session or default auto-enable, flip the human-only Safety Guard switch, and monitor the `chat / review / dream` `30 calls / 300K tokens` breaker.
- **Voice Chief & Mobile Pager**: Pair DeepSeek/OpenAI/offline speaker TTS + SenseVoice/DS ASR with **Feishu / DingTalk / WeCom / Telegram / Discord / Webhook** scrubbed push alerts.

<div align="center">
  <img src="assets/screenshots/07-session-handoff-and-guard.png?v=2.0.0" alt="07 - Settings, Voice Chief TTS and 6-Channel Mobile Pager" width="92%" />
</div>

### 08 · V3 Four-Architecture Themes, Community Palettes / DIY Overlays & Non-White Light Mode (`🎨 Appearance` · `v2.1.0`)
**In one sentence:** Four truly distinct layout architectures with non-white low-glare light surfaces; picking Community Palettes or DIY palettes/wallpapers swaps only colors while preserving your active layout.

- **Four Layout Architectures**: Choose **Classic Clean**, **Warm Paper** (top bookmark navigation + serif editorial stream), **Frosted Mist** (floating mica islands + high-contrast actions), or **Starlight** (left 52px prism rail + bottom status bar)—with soft tinted blue, warm terracotta, sage green, and lavender light palettes instead of harsh pure `#FFFFFF`.
- **Decoupled Palette Overlays & Multi-Origin Sync**: Applies adaptive Community Palettes or custom 4-swatch / `<canvas>` / 25MB `IndexedDB` wallpaper / AI DIY skins cleanly on top of any of the 4 layouts, complete with one-click **Restore Base** and `~/.dsh/chief/` server persistence + **JSON import/export**.

<div align="center">
  <img src="assets/screenshots/08-theme-studio-and-voice.png?v=2.1.0" alt="08 - V3 Four Layout Architectures, Community Palette Overlay and Non-White Light Mode" width="92%" />
</div>

---

## Glossary

| Term | Plain explanation |
| :--- | :--- |
| `Main chat (@lead)` | The main AI in the center DSH window that reads code, edits files, and runs commands. |
| `Chief` | The sidebar supervisor AI in this plugin that tracks progress, saves notes, and checks risky calls. |
| `Subagents` | Worker agents launched by `@lead` to run tasks in parallel (such as `@arch`, `@dev`, `@bench`). |
| `L0–L3 tiers` | Permission levels: L0 read-only default, L1 assistant, L2 asks before writes, L3 full delegation. |
| `Off / Patrol / Managed` | Header run modes: Off = hands-off; Patrol = quiet & zero cost until an error, disconnect, or safety block happens; Managed = stays on watch until done. |
| `🛡️ Safety Block` | Code-enforced protection before tools run (cannot be bypassed by AI): includes built-in Auto Mistake Prevention and your Custom Block Rules. |
| `🚧 Custom Block Rules` | Pre-execute rules you add in the Guards tab (with one-click Pause/Enable All or per-rule pause). |
| `📝 Rules for AI` | Three reminder lists in the Guards tab (`✅ Must Do / 🚫 Don't Do / 💡 Notes`) sent to AI every turn; "Don't Do" also blocks matching commands while Safety Block is on. |
| `Cognitive Desktop` | The top pinned archive area (max `2,400 tokens / 6 items`)—the only notes injected every turn. |
| `Archive Vaults` | Three drawers (Session, Global, Precipitated) that keep unpinned notes at 0 prompt tokens. |
| `🪝 Hooks` | Keyword tags on folded notes so the model can pull exact items when needed. |
| `/compact` | DSH's built-in context summarizer; Chief saves details to archives first before triggering it. |
| `✦ Smart Compact` | Automatically saves key notes and triggers `/compact` at idle boundaries or thresholds. |
| `⚡ Strong Intervention` | Keeps pushing a locked objective forward if the model stalls, stopping after 3 identical errors. |
| `⏹ Halt (急停)` | The red button on the input bar that stops all background triggers immediately. |
| `Handoff Packet` | A pinned summary card used to start a clean new DSH window without re-explaining background. |
| `Dream Roam` | Background archive organizing, hook tagging, and voice-inbox digestion during Managed mode (`dream` ledger). |
| `Voice Chief & Stage` | Redacted speaker alerts plus the inline hands-free Voice Stage (`Alt+V`, name wake, and real `@lead` dispatch). |
| `Mobile Pager` | Dispatches scrubbed milestone and safety alerts to Feishu, DingTalk, WeCom, Telegram, Discord, or Webhook. |
| `[[WikiLinks]] & Rollback` | Cross-link project dossiers with `[[Target]]` syntax and restore any of the last 5 automatic `history[]` snapshots. |
| `Token` | The text unit used for context limits and model billing, roughly one word or 1–2 CJK characters. |

---

## FAQ

**Will it spend tokens in the background without me knowing?**
No. Under `⏸ Off` and `🛡 Patrol`, idle sessions make zero background LLM calls. Only `🤖 Managed` runs background checks, and it stops at a default cap of `30 calls / 300K tokens`; you can check exact counts by category (`chat / review / dream`) inside `⚙️ Settings`.

**Will it run hooks or block paths in ordinary chats where I never opened Chief?**
No. New chats start **unactivated by default**—Chief skips prompt injection, pre-execute workspace checks, idle guards, and disk writes until you click **Enable for This Session** or invoke a Chief feature. If you prefer every new session protected automatically, turn on **Auto-enable Chief in new sessions** under `⚙️ Settings -> Panel Placement`.

**Can it edit or delete my files by mistake?**
New sessions default to `L0` read-only. In `L2`, important edits and commands pop up for per-action approval. Hard rules (disk formatting, force pushes, `git reset --hard`) stay blocked whenever **Safety Block** is on, and no L0–L3 model can remove locked Custom Block Rules or flip Safety Block switches (only humans can confirm turning it off in Control Panel or Settings).

**How do I stop it right now?**
Click the red `⏹ 急停` button at the right end of the input strip to stop background activity immediately, or switch the header mode to `⏸ Off`.

**Where is my data stored? Does it upload anything?**
All boards, archives, Guard Walls, and audit logs live locally under `~/.dsh/chief/` with zero external dependencies and no telemetry. Detected API keys or private key snippets are redacted to `[REDACTED]` before storage.

**Which DSH and Node.js versions do I need?**
DSH `>= 0.2.2-rc.2` (`>= 0.2.2-rc.5` recommended for full file-tool and dialog support) and Node.js `>= 22.13.0`. On `0.2.0 ~ 0.2.2-rc.1`, the panel mounts but disables subagent dispatch and prompts you to upgrade. See the full compatibility table under Going Deeper below.

**What if planning or bug finding feels weak?**
Check two things: first, `dsh-chief` enforces guardrails and isolation, while code judgment depends on the model assigned to Chief—pick a strong reasoning model for complex work. Second, avoid stacking hundreds of conflicting global rule lines or another always-on memory plugin alongside `dsh-chief`.

**Can I use it if I don't write code?**
Yes. You can type plain instructions in the composer, switch presets with one click, and click `Explain` on any step in **Tasks** to read what it does and what skipping it affects.

---

## Going deeper

<details>
<summary>Architecture Evolution: From a Sidebar Notepad to Four-Layout Visuals & Multi-Agent Voice Hub (v1.0 -> v2.1)</summary>

What began as a shared-JSON sidebar scratchpad (`dnb-`) grew through practical daily issues into a zero-dependency control hub with **53 backend modules + 57 frontend modules**:

<div align="center">
  <img src="assets/evolution-roadmap-en.gif?v=2.0.1" alt="dsh-chief architecture evolution animation" width="840" />
</div>

```mermaid
flowchart LR
  A["v1.0–v1.1\nSidebar Co-Pilot\nCold vaults · Pre-compact save"] --> B["v1.2–v1.2.1\nExecutor + Tiers\nShell/file tools · 4 permission tiers"]
  B --> C["v1.3\nSplit & Locks\nModule split · O_EXCL locks"]
  C --> D["v1.4\nPre-Execute Gate\n9 safety modules · Guard Walls"]
  D --> E["v1.5–v1.6\nContext & Spend\nCognitive Desktop · Flow Canvas · Cap"]
  E --> F["v1.7\nMain Tab + Opt-In\nMain view · Local CLIs · Safety toggles"]
  F --> G["v1.8–v1.9\nThemes + Collab 2.0 + Memory\nDIY Studio · Starfield · External Bridge"]
  G --> H["v2.0\nVoice Chief + Mobile Pager\nSpeaker Alerts · 6-Channel Pager · 3-Protocol Vector"]
  H --> I["v2.1\nV3 Four Layouts + Dream Wiki 2.0\nCommunity/DIY Overlay · Wake · Precipitate"]
```

Read the full story and tradeoffs in **[Architecture Evolution (`EVOLUTION.en.md`)](EVOLUTION.en.md)**.

</details>

<details>
<summary>What Changed in v2.2.0</summary>

- **🧠 Clean Split Between Chief Memory & Project Archives**: Chief Memory converges into three clear buckets (Preferences / Rapport / Clues) with strict 0-byte isolation from main chat and Promote to Docs reserved for clues; background reviews automatically route personal habits to Memory and verified engineering findings to Session Archives without cross-pollution, while keeping Session, Global, Topic Wiki, Cognitive Desktop, Voice Notes, and Cold filters strictly separate.
- **🛡️ 30-Item Full-Plugin Security Audit Hardening (Gemini Lead Audit & Fixes, Claude Co-Audit)**: Blocks relative and symlink reads targeting `.env` or private keys, enforces fail-closed local API guards and SSRF/cloud-metadata protections, isolates cross-origin credentials and per-session settings, and hardens suggestions, approvals, and elevations against replay, tampering, or downgrades.
- **🎙️ 4-Theme V3 Voice Stage, Serpentine Flow & Native Host Integration**: Ships a 4-theme V3 Voice Stage with an embedded Voice Inbox drawer, integrates native DSH Settings and persisted host frosted-glass styling, upgrades the widescreen workbench and horizontal serpentine task flow canvas, and declutters the composer and cards.
- **🔄 Live Model Auto-Follow & Long-Task Stability**: Follow-mode tracks each session's live selected model without cross-session bleed; preserves Chinese commas and completion badges in plan steps; supports lightweight summary-and-points archiving while curbing duplicate prompts and rate-limit retry churn.

</details>

<details>
<summary>What Changed in v2.1.0</summary>

- **🎨 V3 Four-Architecture Visuals, Non-White Light Mode & Community/DIY Decoupling (`src/client/v3/*.js` / `Panel.js` / `custom-theme.js` / `theme-diy.js`)**: Delivers 4 structurally distinct shells (`Classic Clean`, `Warm Paper` top bookmark editorial flow, `Frosted Mist` floating mica islands, and `Starlight` 52px prism rail + bottom status bar) with tinted non-white light palettes; decouples **Community Palettes** and **DIY skins** into cross-layout color overlays (with one-click **Restore Base**).
- **✨ Top-Bar Identity, Icon-Only Star & Non-Clipping Tooltips (`Panel.js` / `shell.js` / `pages-styles.js`)**: Aligns the top-left header as `status dot → Chief nickname → v2.1.0 → icon-only GitHub Star` (removing text/count clutter and duplicate `...` popover entry); adds `CuiTooltipLayer` global hover tooltips and a themed 7-item `.cui-scope-menu`.
- **🧠 Memory-vs-Archive Split, Near-to-Far Ordering & Dream Roam 2.0 Wiki (`archive-*.js` / `chief-archives.js` / `external-memory-*.js` · `T1–T7`)**: Clarifies daily Memory vs verified Archives with `⤒ Precipitate to Archives`, near-to-far ordering, `dossierKind/supersededBy/compiledFrom` metadata (`0.35×` superseded demotion, Wiki boost, lossless rollback), per-cabinet `5`-Wiki cap & transcript auditing, soft bloat pruning, `MEMORY.md` `sup=<id>` markers, and 200-line cap.
- **🎙️ 3-Tier Wake Matching & Denoised Pre-Roll Recording (`voice-recorder.js` / `chief-tts.js` / `api-routes.js` · `T8–T10`)**: Adds DC removal, gain normalization, and 600ms adaptive pre-roll segmentation; handles wake-mode `EMPTY_TRANSCRIPT` smoothly via HTTP `200`; defaults local STT hint to `zh` for CJK Chief names.

</details>

<details>
<summary>What Changed in v2.0.0</summary>

- **🎙️ Dual-Mode Voice Chief, Inline Stage & Real Relay Execution (`chief-tts.js` / `src/client/tts.js` / `voice-recorder.js`)**: Adds DeepSeek native `/v1/tools/tts`, OpenAI-compatible `/v1/audio/speech`, and offline browser speech with secret/path/code scrubbing plus SenseVoice + DeepSeek `/v1/tools/asr` STT; replaces the full-screen blur overlay with an inline Voice Stage (`Alt+V` hotkey, hands-free VAD, name-call wake word with homophone & typed wake tolerance) and enforces real L0–L3 relay/elevation execution on push commands instead of empty verbal promises.
- **📲 Mobile Remote Pager (`remote-pager.js`)**: Dispatches milestone & approval alerts across **Feishu / DingTalk / WeCom / Telegram / Discord / Webhook** with payload redaction, HMAC signing, and cooldown deduplication.
- **🎙️ Voice Inbox & Dedicated `Archives → Voice Notes` Subtab (`voice-inbox.js` / `src/client/tabs/archives.js`)**: Queues dictation and Voice Mode transcripts into `~/.dsh/chief/voice-inbox/` with 0-byte `@lead` isolation, digests them via Dream Roam into Memory/Profile/Diary/Manuscripts, and moves voice manuscripts into their own dedicated 5th Archives subtab (`🎙️ Notes`).
- **🎨 Dedicated Theme Studio Page & Multi-Origin Server Sync ([Issue #7](https://github.com/gluztm/dsh-chief/issues/7))**: Pairs curated presets with the full DIY Workshop (adaptive Community Palettes, canvas image palette extraction, Chief AI DIY, and JSON import/export) alongside server-side persistence in `~/.dsh/chief/` for consistent skins across localhost, LAN, Tailnet, and browsers.
- **📚 Bilingual BM25 Dossier Search, Version Rollback, `[[WikiLinks]]` & 3-Protocol Embedding (`archive-core.js` / `archive-dossiers.js` / `external-memory-studio.js` · `X1–X4`)**: Adds CJK+Latin BM25 full-body search with gold-clip priority, automatic 5-version `history[]` snapshots with 1-click UI rollback, clickable `[[Target]]` cross-links with copper deprecation warnings (zero ghost links), and native `OpenAI / Local Ollama / Google Gemini` protocol support in Memory Studio.
- **⏸ Pause Rules, Default Memory Writing & End-to-End UX Streamlining**: Adds a 1-click pause checkbox on individual boundary rules, enables `builtin-md` Chief memory writing out of the box, and streamlines high-frequency controls across the `+` popover, Tasks handoff bar, empty Memory tab, Guards bar, and narrow-sidebar Settings layout.

</details>

<details>
<summary>What Changed in v1.9.0</summary>

- **🧠 Chief-Only Memory Studio & External Memory Bridge (`dsh-chief.provider/v1`, 0-byte `@lead` isolation)**: Adds an out-of-the-box `MEMORY.md` notebook, 2D SVG / 3D Canvas Constellation Starfield (with bounding-box overlap prevention and timeline replay), Ebbinghaus decay/reinforcement, locked 5-section `USER_PROFILE.md`, Prompt Studio (`PROMPTS.json`), X-Ray probe, and optional OpenAI-compatible Embedding API semantic rerank; also bridges `mcp-http`, dual-slot `chief-http` (optional muted `moodSlot`), read-only `markdown-vault` (BM25), and `cordis-provider`, with KV-Cache static-first prompts, trivial-query gating, 3-strike circuit breaker, and oral-prefix stripping.
- **🎨 6th Skin "Custom DIY Theme Studio" & Default Minimalist Left Rail**: Pure-client 4-color WCAG theme derivation, zero-token `<canvas>` 6-swatch image extractor, up to 25MB HD wallpapers persisted in `IndexedDB`, and Chief AI DIY (`op: 'theme.diy'`); promotes the clean Left Rail (`sidebar`) workspace navigation as the default layout with low-glare light theme refinements.
- **🛡️ Out-of-the-Box Guard Wall Preset Pack v2 & 21 Live-QA Fixes**: Ships 3 streamlined pre-execute physical block presets (with Secrets & Destructive Git ON by default on fresh installs), expands Cognitive Desktop capacity, adds cross-scope Dream-Roam routing & brand Easter eggs, and resolves all 21 issues surfaced across 3 live sandbox dogfood waves (main-tab maximize fix, raw `<|open|>tools...` control-tag sanitization, keyword false-trigger fixes, Managed red Halt button, 2D starfield layout, and keyboard-accessible flow nodes).

</details>

<details>
<summary>What Changed in v1.8.0</summary>

- **Built-In 5-Skin Theme System & Whole-Plugin Visual Overhaul**: Defaults to **Frosted Mist** (`glass`) with 1-click switching across **Warm Paper / Botanical / Starlight / Classic Clean** in both the header palette popover and Settings (dark & light host adaptive); replaces harsh red/green boxes, raw emojis, and the rainbow gauge with fine hairline threads, crisp vector icons, and a skin-morphing thinking effort dial (`EffortFanGauge`).
- **Global Custom Chief Naming (0-byte `@lead` isolation) & Private Brain Stripped**: Name your Chief in Settings with secret hard-blocking and Chief-only prompt injection (strictly 0-byte isolated from `@lead`); the experimental built-in Private Brain module and views have been cleanly removed ahead of a dedicated Chief-only external memory plugin bridge.
- **Live GitHub Star Sync & Guard-Wall Preset Packs**: Displays public star counts in the top-left header, supports 1-click direct starring/sync inside the panel via local `gh` CLI (or graceful web fallback when `gh` is absent/unauthenticated) with zero intrusion on plain chats, and adds 4 one-click Guard-Wall preset packs.
- **Collaboration 2.0 & Anti-Self-Steer Routing Fixes**: Adds local `Gemini CLI` auto-discovery + badge, redacted real-time stream output logs, and 2-hop handoff chaining (`depth <= 1`); also fixes phantom subagent `id` inheritance from `t.session`, Path B self-steer boomerangs into `@lead`, premature `readBy` marking, and same-name `peer-session` collisions.

</details>

<details>
<summary>What Changed in v1.7.0</summary>

- **Collaboration System & Direct Local `Codex` / `Claude Code` Dispatch**:
  - Redesigned the `Peers` squad canvas for `@lead`, subagents, linked windows, and local external CLIs—staying still when idle, lighting up only active workers and connectors, auto-locking busy squads (`HTTP 409`), and offering `⏹ Halt`.
  - Discovers and dispatches local `Codex` and `Claude Code` without `ccSwitch` (including Windows `.cmd` shims) with active redlines and Guard Walls attached; adds Standby **Refresh Scan** to find dormant windows while filtering `Mnemon` tasks and empty `DS Bot` shells, routes external replies into cross-window pairs, and gives `@lead` full squad visibility plus L2/L3 archive pull.
- **Main Page Tab (`conversation.view`) & Subagent Tabs (`#5`)**: Adds a top `Chief` / `参谋长` conversation tab that hides the duplicate host composer, fits `0.2.2-rc.3` viewport height, offers independent shortcut toggles, and opens subagent views as tabs in the existing sidebar by default.
- **Opt-In Per Session (`#6`)**: Unactivated plain chats and their subagents pass all 8 backend hooks untouched (zero prompt injection, zero pre-execute blocking, zero stray board files), with an in-panel opt-in banner, Settings toggles, and legacy compatibility.
- **Safety Guard Toggles & False-Positive Fixes (`#6`)**: Adds human-only per-session and global Safety Guard switches in Settings (confirm-gated and audited, independent of Redline Sentinel and manual Guard Walls), fixes `destructive_command` false positives on non-executable heredocs and read-only queries (`grep`/`rg`/`git log --format=`/`git commit`), and clears benign `cursor.blocked` notes so approved/resolved status does not show false red alarms.
- **Light Theme Alignment, Module Split & Evolution Doc**: Unified card styling and light-theme surfaces across all 5 tabs, split remaining large files into **44 backend modules and 39 frontend modules**, and added bilingual [Architecture Evolution (`EVOLUTION.en.md`)](EVOLUTION.en.md).

</details>

<details>
<summary>What Changed in v1.6.0</summary>

<img src="assets/v160-highlights.png" alt="dsh-chief v1.6.0 overview: SVG Flow Canvas with cross-step return arcs, click-to-expand Org Tree, top-bar Settings gear with Presets/Alerts/Budget Cap, live zh/en switching, and redacted .md report export" width="100%" />

- **Flow Canvas & 5-Tab Layout**: Merged Plan into **Tasks** so the header holds five tabs (`Chief / Tasks / Peers / Archives / Guards`). **Flow Canvas** draws sequential stages, nested subagent lanes, and cross-step return arcs in SVG; **Org Tree** stays collapsed to one line until you click the Lead card.
- **Alerts, Usage Ledger & Budget Cap**: Fires desktop `Notification` alerts (and an optional two-note chime) on 7 milestones such as approvals, elevations, wall blocks, rescue wakes, auto-sleep, budget stops, and hazard halts, suppressing old events on first load. Tracks calls and tokens across `chat / review / dream` with a default `30 calls / 300K tokens` Managed limit (your direct `ask_chief` questions stay unblocked) and exports redacted `.md` reports.
- **Top-Bar Settings, 3 Presets & Bilingual UI**: Moved configuration to the `⚙️` gear between the title and `v1.6.0`, with **Observer / Co-Pilot / Away Mode** presets (entering L3/Managed requires two confirmation steps) and instant `Auto / 简体中文 / English` switching via `locale/zh.json` & `locale/en.json`.
- **Command Check & Mid-Turn Loop Guards**: Tells `--format` CLI flags apart from disk-format commands (`format C:` still stays blocked); adds mid-turn duplicate/error spin detection (`detectMidTurnSpin`) with `planWrite` exemption and blocks late background calls after a budget stop.

> Uses a Router + Workers split modeled after DeepSeek's **[SuperAgent (`dsh-superagent-prototype`)](https://github.com/deepseek-ai/dsh-superagent-prototype)**, keeping Chief state and prompts separate from the main chat.

</details>

<details>
<summary>Eight Daily Problems It Fixes</summary>

### 1. Context compaction (`/compact`) wipes paths, commands, and errors
**In one sentence:** Chief saves verified file paths, ports, and errors into your session archive before asking DSH to compact.

- **What goes wrong**: When a long session compacts, the summary drops exact file paths, port numbers, and shell fixes you already found, so the model re-reads files again.
- **How `dsh-chief` handles it**: Supports `✦ 智选压缩` at idle boundaries, custom `10%–95%` or `>= 8,000` token thresholds, or typing `"压缩吧"`. It extracts details to your local session archive and checks the write before calling `/compact`. Compaction counters do not move if history is empty or compaction errors out.

### 2. Agents stop halfway ("I edited the file, please test it")
**In one sentence:** After you lock an objective, stalled steps keep getting pushed forward, three identical errors stop the run, and the red halt button stops background work right away.

- **What goes wrong**: Left unattended, an agent edits a single file and reports done without running tests or builds.
- **How `dsh-chief` handles it**: Requires locking a Core Objective before turning on Strong Intervention (`0 = ∞` turns with a 3-strike identical-error stop). In `🛡 Patrol` and `🤖 Managed`, stream drops automatically resume; L3 with Strong Intervention batches safe steps into a `🏁 One-Stop Report`, and final completion waits until `allowed` checks pass and you approve. Click the red `⏹ 急停` button at any time to stop background triggers.

### 3. Always-on memory plugins fill prompts and waste tokens
**In one sentence:** Only the few files on your Cognitive Desktop enter each turn; the rest stay out of the prompt until pulled by keyword.

- **What goes wrong**: Injecting kilobytes of old notes into every turn wastes context space and distracts the model from the files you are editing now.
- **How `dsh-chief` handles it**: Archives sit in three vaults (Session, System Global, Precipitated) shown as folded stack-of-papers cards. **Only items pinned to the Cognitive Desktop (`2,400 Tokens / 6 items`) enter the prompt automatically**. Other entries stay at 0 prompt tokens, exposing `🪝` keyword hooks so the model pulls them on demand with `archive.pull`, while Precipitated secrets stay hidden from both sides unless pulled.

### 4. Full autonomy feels unsafe, but chat-only mode leaves Chief idle (or bossy)
**In one sentence:** New chats start read-only, permissions stay separate from run modes, and AI tiers cannot remove Guard Walls you locked.

- **What goes wrong**: Granting full permission risks `git push --force`, recursive deletes, or reading `.env`, while strong supervisors often edit files themselves instead of directing the main agent.
- **How `dsh-chief` handles it**: Keeps permission tiers (`L0 advisor` read-only default / `L1 assistant` / `L2 strategist` per-action approval / `L3 chief`) separate from header run modes (`⏸ Off / 🛡 Patrol / 🤖 Managed`), paired with a pre-execute check:
  - **Every new session starts read-only**: Reads code, answers questions, and updates the board without editing files or interrupting the main thread.
  - **Pre-execute Guard Walls (`tools/pre-execute`)**: Before `@lead`, any subagent, or Chief writes a file or runs a command, calls check `~/.dsh/chief/guard-walls.json`. Walls toggle between `🌐 Global`, `📁 Workspace`, and `⏸ Paused`, merge same-type rules, or get drafted from plain text for your approval. Models in L0–L3 cannot remove or disable locked walls—if blocked, they can only submit a removal request for you to approve.
  - **Main agent does the editing**: Unless you ask Chief to edit files directly, it sends structured `[EXECUTION_REQUEST]` items to `@lead` instead of speaking as you. In a blank chat, it guides `@lead` to read the repo and draft a plan first, and asks clarifying `[INQUIRY]` questions quietly without pausing `@lead`.
  - **Resumes after approval & hard redlines**: `TaskLedger` picks up stalled steps once you click Allow. Hard blocks (compound shells, `node -e`/`python -c`, quote-backslash `.env` tricks, symlinks, NTFS ADS) apply in every tier and log to `~/.dsh/chief/chief-audit.jsonl`, alongside optional restrict-only JSON `policyPlugins`.

### 5. Dozens of subagents run out of sight and ignore verbal rules
**In one sentence:** Track `@lead` and subagents in one tree, message individual agents with `@` pills, and pin rules with `📌` so new tasks keep them.

- **What goes wrong**: Workers run in separate tabs, and rules mentioned in chat scroll out of context after ten turns.
- **How `dsh-chief` handles it**: Shows the coordinator and subagents in one tree with status controls, `@agent` steering pills on the bottom bar, plain-language step explanations, and one-click `分屏` live streams. Pin rules with `📌` in Guards so future tasks inherit them.

### 6. Long threads slow down, but opening a new window resets everything
**In one sentence:** `Off` and `Patrol` make zero idle background LLM calls, and pinned handoff cards carry your chosen archive scope into a new window.

- **What goes wrong**: After 100 turns you want a fresh window without re-explaining paths and status, and you do not want a background plugin making extra API calls while idle.
- **How `dsh-chief` handles it**: Defaults to `⏸ Off` / `🛡 Patrol` (0 idle LLM calls), follows your active session's model, and includes a `180°` fan thinking effort gauge with `🪄 Auto` depth. Click `解释` on any step for a plain-language breakdown, freeze handoff notes with `📌 定住防改`, and open a new linked window with only the archive scope you choose.

### 7. You step away from your desk and miss urgent blocks or completion
**In one sentence:** Desktop speakers call out critical intercepts immediately, and the 6-channel Mobile Pager forwards scrubbed alerts straight to your phone.

- **What goes wrong**: When a subagent hits an approval gate or destructive-command block while you are away, the session sits idle until you walk back.
- **How `dsh-chief` handles it**: Voice Chief plays redacted alerts over your speakers and lets you reply hands-free (`Alt+V` / name wake), while `remote-pager.js` pushes HMAC-signed, cooldown-deduped milestone alerts over **Feishu, DingTalk, WeCom, Telegram, Discord, or Webhook**.

### 8. Skins reset across ports or Chief notes leak into main-chat context
**In one sentence:** Theme presets & DIY skins persist in `~/.dsh/chief/` across origins, while Memory Studio and Voice Notes stay 0-byte isolated from `@lead`.

- **What goes wrong**: Switching between localhost, LAN, or Tailnet resets browser skins, or mixing assistant notes into system prompts pollutes coding focus.
- **How `dsh-chief` handles it**: Selected skins (including community skins) and DIY palettes sync server-side under `~/.dsh/chief/` with JSON export/import, while `MEMORY.md`, 2D/3D Starfield, locked `USER_PROFILE.md`, and `🎙️ Notes` never inject a single byte into `@lead`.

</details>

<details>
<summary>All Install Options & Host Compatibility</summary>

Search **`dsh-chief`** inside [dshmarket](https://github.com/dsh-market/dsh-market) / DSH Plugin Market, or install via CLI (replace `desktop` with `web` for the web profile):

```bash
# Option 1: Install latest release (v2.2.0) from npm
dsh plugin --profile desktop add dsh-chief

# Option 2: Install directly from GitHub main branch
dsh plugin --profile desktop add github:gluztm/dsh-chief

# Option 3: Install prebuilt GitHub Release tarball (v2.2.0)
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v2.2.0/dsh-chief-2.2.0.tgz
```

| DeepSeek Harness (DSH) Version | Panel / Board / Vaults / Pre-Execute Walls | Named Subagent Tree (`task.dispatch` / `team.*`) | Notes |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5` (incl. `0.2.3-alpha.2`)** | Full support | Full support | Adapted for `0.2.3-alpha.2` (Cordis 4.2 & isolated presets), `dsh-tool-fs`, `str_replace_editor`, dynamic `reasoningEffort` switching, and native `{ kind: 'ask' }` dialogs |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | Full support | Full support | Provides native `subagents.resolveName`, `rootOf`, `namesOf`, and `tools/pre-execute` |
| `0.2.0 ~ 0.2.2-rc.1` | Panel works | Upgrade notice | Blocks unsafe `team.*` dispatch and prompts host upgrade |

</details>

<details>
<summary>Modular Architecture (v2.2.0)</summary>

**In one sentence:** `53` backend modules and `59` frontend modules run locally under `~/.dsh/chief/`, staying completely inactive in unactivated chats, injecting only the Cognitive Desktop into main chat, and keeping custom Chief naming, Memory Studio, Voice Notes, Theme Studio, and GitHub Star sync strictly 0-byte isolated from `@lead`.

`v2.2.0` spans **53 backend modules (including 9 isolated modules under `pkg/safety/`, `chief-tts.js`, `voice-inbox.js`, `remote-pager.js`, `external-memory*.js`, `guard-wall-presets.js`, `chief-theme-diy.js`, and `github-star.js`) and 59 frontend modules** (including 11 V3 architecture modules under `src/client/v3/`, adding `settings-section.js` & `voice-stage.js`, zero `export let`, acyclic) for easy audit and maintenance. See [ARCHITECTURE.md](ARCHITECTURE.md) for boundaries and contracts.

```mermaid
flowchart TB
  subgraph UI["DSH Right Sidebar & Main Tab (client.js <- 59 modules · 4 V3 Layout Architectures)"]
    T1["Chief Tab (V3 Voice Stage · Denoised Wake · Lean Controls · Report Export)"]
    T2["Tasks Tab (Bento Objective · Unified Beam Flow · Compact Handoff Bar)"]
    T3["Peers Tab (Collab 2.0 · Codex/Claude/Gemini CLI · Live Stream · Verified Routing)"]
    T5["Docs/Archives (Cognitive Desktop · Near-to-Far Scope · Topic Wiki · Voice Notes · 0B Cold)"]
    T6["Memory Tab (MEMORY.md sup= · 2D/3D Starfield · 1-Click Precipitate · External Bridge)"]
    T7["Guards Tab (Guard Walls · 1-Click Pause Rules · 3 Preset Packs v2)"]
    T8["Header & Appearance (Nickname+v2.2.0+Star · Native settings.section · Host Glass · Pager)"]
  end

  subgraph Core["Local Backend & Safety Kernel (Zero External Deps · 53 modules)"]
    Hot["Hot Boards: ~/.dsh/chief/board.json & boards/<sid>.json\nCross-process / worker_threads O_EXCL locks"]
    Walls["Guard Walls: ~/.dsh/chief/guard-walls.json\nGlobal / Workspace / Paused"]
    Cold["3-Tier Vaults: 2400T Cognitive Desktop + Hooked Drawers + 0-byte Cold Vault"]
    Bus["Runtime & Safety: safety/*.js + github-star.js + Off/Patrol/Managed + Audit"]
  end

  subgraph Agents["Host Execution Agents (tools/pre-execute gate)"]
    Lead["Main Coordinator (@lead)"]
    Subs["Subagents (@arch / @dev / @bench)"]
    Peers["Linked DSH Windows"]
  end

  UI <-->|"27 Same-Origin Routes (/api/dsh-chief/*, fail-closed 403)"| Core
  Hot -->|"Board Digest"| Lead
  Hot -->|"Board Digest"| Subs
  Walls -->|"Pre-Execution Block or Ask Prompt"| Lead
  Walls -->|"Pre-Execution Block or Ask Prompt"| Subs
  Cold -.->|"Cognitive Desktop Full Text · Hooked Pull on Demand"| Lead
  Bus <-->|"chief_board / chief_memory\nchief_boundaries / chief_handoff"| Agents
```

</details>

<details>
<summary>Tools Registered With the Model</summary>

| Tool Name | Purpose | Common Actions |
| :--- | :--- | :--- |
| **`chief_board`** | Task DAG updates, cold archive queries/pulls, peer & chief requests, inquiry replies, wall listing, effort tuning, compaction | `graph.plan`, `task.add`, `task.update`, `plan.set`, `cursor.set`, `mail.send`, `chief.request`, `inquiry.reply`, `wall.list`, `archive.save`, `archive.search`, `archive.pull`, `model.effort`, `bounds.propose`, `permission.request`, `context.compact` |
| **`chief_memory`** | Session-scoped hot items (`decisions`, `progress`, `verify`, `risks`) | `list`, `get`, `add`, `update`, `remove` |
| **`chief_boundaries`** | Global `📌` redlines, must-do checks (`allowed`), and notes | `get`, `set`, `add`, `pin`, `remove` |
| **`chief_handoff`** | Preview and render self-contained Markdown handoff packets | `preview` / session handoff |

</details>

<details>
<summary>Local Storage & Security Guarantees</summary>

**In one sentence:** All data writes use file locks inside `~/.dsh/chief/`, HTTP routes restrict access to localhost, and detected secrets are masked to `[REDACTED]` before storage.

- **Process & Worker-Thread Lock Safety**: `board-store.js`, `chief-state.js`, `archive-core.js`, and `safety/guard-walls.js` serialize writes with `O_EXCL` spin locks (handling transient Windows NTFS `EPERM`/`EACCES`/`EBUSY` retries) and `threadId`-scoped temporary files before atomic rename.
- **Isolated Safety Kernel & De-obfuscation**: `pkg/safety/` (9 modules) and `chief-executor.js` are checksum-locked and catch compound shells, inline scripts (`node -e` / `python -c` / `pwsh` / `iex` + Base64), quote-backslash credential obfuscation (without flagging `process.env.NODE_ENV` or `node .\env\setup.js`), `bounds.*` / wall human confirmation tokens, and single-use `capabilityScope` checks.
- **27 Loopback-Guarded HTTP Routes**: All `/api/dsh-chief/*` endpoints validate local origin/host headers and fail closed (`403`) if connection checks throw.
- **Secret Protection & Local-Only Data**: Refuses to store `sk-*`, `ghp_*`, Bearer tokens, `AIza*`, `AKIA*`, or private keys (redacting temporary notes to `[REDACTED]`). Boards, archives, guard walls, and `chief-audit.jsonl` stay locally under `~/.dsh/chief/` with no external dependencies or outbound telemetry.

</details>

---

## Contributors

| Contributor | Role |
| --- | --- |
| [gluztm](https://github.com/gluztm) | Creator, product design, and maintainer |
| [Claude](https://github.com/claude) | `v2.2.0` co-audit, plain-language docs & UI copy overhaul, frontend polish, and V3 "Warm Paper (`linen`)" editorial aesthetic inspiration |
| [Gemini](https://github.com/gemini-code-assist) | Full-plugin security audit & hardening, feature development, `pkg/safety/` kernel, Cognitive Desktop, runtime controls, fan gauge, CI gates, V3 frontend craft & "Starlight (`prism`)" visual style |
| [Codex](https://github.com/codex) | Modular architecture split, concurrency stress tests, red-team audits, and V3 "Frosted Mist (`glass`)" mica-island aesthetic inspiration |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness host runtime, SuperAgent workflow alignment, and "Classic Clean (`slate`)" visual baseline |

---

## License

Licensed under **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)**.
