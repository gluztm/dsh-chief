<div align="center">

# DSH Chief (`dsh-chief`)

**Safety gate & sidekick for DeepSeek Harness (DSH): ships with one-click ✨ Simple (default) & ⚡ Expert dual-track UI, read-only by default, a dedicated Threads tab for zero-loss chat continuation, hard pre-execute walls, memory/archive split, and voice or 6-channel pager alerts.**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<!-- HERO_BANNER_SLOT: replace this image when the next-gen custom hero artwork is ready -->
<img src="assets/hero-banner.webp?v=3.0.0" alt="dsh-chief v3.0.0 Deep-Sea Translucent Orca and Geometric Safety Shield Hero" width="100%" />

<sub>Untouched in plain chats · Read-only L0 by default · Zero external deps · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">Video Demo (BV1Fksq6iEw8)</a></sub>

[简体中文](README.md) · **English** · [Quick Start](#quick-start-30s) · [Pick a Preset](#pick-a-preset-in-10-seconds) · [Interface](#interface-at-a-glance) · [Deep Dive](#deep-dive) · [Changelog](CHANGELOG.md)

</div>

---

## What is this?

In DeepSeek Harness (DSH), the main chat AI reads code, edits files, and runs commands. **`DSH Chief`** sits in the right sidebar or top tab as a quiet **safety gate and long-task supervisor** without hijacking your main thread.

- **Dual-Track UI: ✨ Simple (default) × ⚡ Expert (`v3.0.0`)**: Starts in a clean, plain-language Simple Mode (Home / Tasks / Threads + one bottom-left posture switcher); click the top-bar pill anytime to unlock Expert Mode with L0–L3 fine-grained tiers, guard walls, live-swap sidebar icon DIY, and full controls.
- **Dedicated Threads Tab & Zero-Loss Continuation (`v3.0.0`)**: Bind persistent boards, 3-tier archives, and Chief chat to logical Task Lines with 3-tier visual cards (goal progress → multi-chat relay timeline → peer topology); swap to a fresh 0-history main chat anytime while locking the old chat read-only without altering native JSONL logs.
- **Open STT (`v3.0.0`)**: Pluggable `dsh-local` / `openai-compatible` / `local-http` / `deepseek` / `extension` / `browser` & `auto` fallback chain, plus a separate low-cost wake-word engine and live probing (see [docs/contracts/](docs/contracts/README.md)).
- **External & DIY Workshop, Live-Swap Sidebar DIY & Memory Isolation (`v3.0.0`)**: Unified 3-column workshop (Extensions & Community / 10 Visual Palettes / Skin DIY) with 1-click desktop companion install and smooth drag-to-reorder sidebar icons across all 5 themes; toggling Memory off also pauses `@lead` digest memory injection, and the built-in notebook physically isolates `MEMORY.md` (Global) from `projects/<projectKey>/MEMORY.md` (Project).
- **Silent in plain chats**: Never injects prompts, touches board files, or blocks casual sessions unless you click Enable.
- **`L0` read-only + hard pre-execute walls**: Blocks destructive commands and relative/symlink reads of `.env` or private keys before execution.
- **Memory vs. archives split**: Personal habits stay 0-byte isolated from `@lead`, while engineering dossiers pull via a `2,400T` Cognitive Desktop; includes Cold-Resume Compact (KV-warmth safe) and non-destructive Subagent auto-precipitation.
- **Companion Extension Bus (`dsh-chief.extension/v1`)**: Exposes Pipe A engineering context providers, Pipe B isolated persona & `vibe` memory lane, 15 redacted lifecycle events, and official Child Slots with instant DnD / Disconnect-All controls (100% standalone when no satellites are installed).
- **Cost-safe & instant halt**: `Off` and `Patrol` make `0` idle background LLM calls; hit red `⏹ Halt` anytime to stop all activity.

> **Workflow**: Your Prompt ──▶ Main AI Works ──▶ Chief Pre-Execute Check ──▶ Allow / Ask Dialog / Hard Block (Auto-Archive)

---

## Quick Start (30s)

1. **Install the plugin** (search **`dsh-chief`** in the [DSH Plugin Market](https://www.dsh.so/artifact/dsh-chief/), or run below; replace `desktop` with `web` for web profile):
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **Open the panel**: Reload or restart DSH, then click `✦ DSH 参谋长` in the top-right corner (new chats start in muted 0-byte standby—click **`Wake Now`** to enter the **Home** workbench, or switch to the full-width top tab).
3. **Pick a preset**: Open top-bar `⋯` → Settings and pick **🤝 Daily Co-Pilot** (or leave defaults at `L0` read-only—the main AI can still invoke read-only advisor second opinions at key checkpoints); click the top-bar helper name for a head-pat cycling **Silent / Key-Points / Chatty** chatter, use the unified status pill for mute, mode & usage, or hit red `⏹ Halt` anytime.

<details>
<summary>More Install Options (GitHub / Release Tarball) & Host Compatibility</summary>

```bash
# Install directly from GitHub main
dsh plugin --profile desktop add github:gluztm/dsh-chief

# Install v3.0.0 prebuilt Release tarball
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v3.0.0/dsh-chief-3.0.0.tgz
```

| DeepSeek Harness (DSH) Version | Panel / Board / Vaults / Safety Gate | Named Subagent Tree (`task.dispatch` / `team.*`) | Notes |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5` (incl. `0.2.3-alpha` / `0.2.3+`)** | Full support | Full support | Adapted for Cordis 4.2 isolated presets, 3-generation fail-closed HTTP guards (`peer` / `requestRejection` / `admit`), reload-safe sidebar tabs, `dsh-tool-fs`, `str_replace_editor`, dynamic `reasoningEffort`, and native `{ kind: 'ask' }` dialogs |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | Full support | Full support | Native `subagents.resolveName`, `rootOf`, `namesOf`, and `tools/pre-execute` |
| `0.2.0 ~ 0.2.2-rc.1` | Panel works | Upgrade notice | Safely restricts unsafe `team.*` calls and prompts host upgrade |

</details>

---

## Pick a Preset in 10 Seconds

Open top-bar `⋯` → Settings (or native DSH Settings) to switch presets (`L0–L3` file permissions stay decoupled from background supervision), and use the header status pill to toggle mute or mode:

| Your situation | Pick this | What it does | Extra background cost? |
| :--- | :--- | :--- | :--- |
| Just watching, touch nothing | `👁 Observer` (`L0 · Off`) | Read-only; answers only when directly asked | 0 background LLM calls |
| **Everyday coding (recommended)** | **`🤝 Daily Co-Pilot` (`L2 · Patrol`)** | Quiet & free at idle; steps in only on errors, disconnects, or safety blocks, asks before edits | 0 calls while idle |
| Stepping away for a long run | `🚀 Away Mode` (`L3 · Managed`) | Watches continuously, archives & `/compact` at 80%, sends voice/mobile alerts (double confirmation) | Yes, stops at `30 calls / 300K` |

---

## Interface at a Glance

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/01-chief-cockpit.webp" width="100%" alt="01 - Chief Cockpit and Inline Voice Stage" /><br />
<b>Chief Cockpit &amp; Inline Voice Stage</b><br />
<sub><code>Alt+V</code> denoised wake commands, plain-text dispatch, and instant red Halt</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/03-archives-desktop.webp" width="100%" alt="03 - Cognitive Desktop and Near-to-Far Archive Vaults" /><br />
<b>Cognitive Desktop &amp; Memory / Archive Split</b><br />
<sub><code>2,400T</code> pin ceiling, CJK+Latin BM25, 5-version rollback, and 0-byte Cold vault</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/06-safety-guards.webp" width="100%" alt="06 - Safety Block and Rules for AI" /><br />
<b>Pre-Execute Safety Block &amp; Rules for AI</b><br />
<sub>Built-in mistake prevention + Preset Packs v3 + unified <code>Global | This Chat | Paused</code> rule cards</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/08-v3-themes.webp" width="100%" alt="08 - V3 Five Themes and Low-Glare Light Mode" /><br />
<b>V3 Five Themes &amp; Low-Glare Light Mode</b><br />
<sub>Classic Clean on top + Blueprint / Warm Paper / Frosted Mist / Starlight with palette-only DIY overlays</sub>
</td>
</tr>
</table>

<details>
<summary>Expand More Screenshots (Beam Task Flow · Memory Starfield · Collab 2.0 · 6-Channel Pager · 10s Compare)</summary>

<table>
<tr>
<td width="50%" align="center">
<img src="assets/readme/02-tasks-flow.webp" width="100%" alt="02 - Bento Objective Ring and Serpentine Beam Flow" /><br />
<b>Bento Objective Ring &amp; Serpentine Flow</b><br />
<sub>Lock Core Objective, inspect subagent arcs, click Explain, or export handoffs</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/04-memory-studio.webp" width="100%" alt="04 - Chief-Only Memory Studio and 3-Protocol Vector" /><br />
<b>Chief Memory Studio &amp; 2D/3D Starfield</b><br />
<sub><code>MEMORY.md</code> &amp; 5-section profile stay 0-byte isolated; 1-click Promote clues to Docs</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="assets/readme/05-collab-2.webp" width="100%" alt="05 - Collaboration 2.0 and Local CLIs" /><br />
<b>Collaboration 2.0 &amp; Local CLI Relays</b><br />
<sub>Direct Codex / Claude Code / Gemini CLI dispatch + cross-window mailbox (HTTP 409 lock)</sub>
</td>
<td width="50%" align="center">
<img src="assets/readme/07-settings-pager.webp" width="100%" alt="07 - Settings, Voice TTS and 6-Channel Mobile Pager" /><br />
<b>Settings · Speaker Alerts · 6-Channel Mobile Pager</b><br />
<sub>Redacted push alerts to Feishu, DingTalk, WeCom, Telegram, Discord, or Webhook</sub>
</td>
</tr>
</table>

<div align="center">
<img src="assets/chief-10s-compare.gif?v=2.0.1" width="90%" alt="Plain long session vs dsh-chief comparison" /><br />
<sub>10-second comparison: silent in plain chats vs. safety blocks, anti-amnesia saves, and multi-window sync</sub>
</div>

</details>

---

## Deep Dive

<details>
<summary>What Changed in v2.6.0 (Overnight Hygiene · Companion Bus · 0.2.3+ Compat · Long-Run UX)</summary>

- **🧊 Smarter Long-Chat Hygiene**: Streamlined the `+` menu to **Smart vs. Quota Compact**; idle overnight chats offer gentle 1-click trimming without hurting warm prompt caches, automatically fold finished subagents into a restorable drawer, add a clean collapsible compaction divider in main chats, and eliminate false red warnings.
- **🔌 Companion Extension Bus & Crisp Glass**: Opens an official plugin bus with per-companion toggles and a 1-click Disconnect-All switch (100% standalone when unused); flattens frosted glass into a single static pass to fix Chromium GPU tile drops.
- **🛡️ DSH `0.2.3+` Compat (Issue #11) & Clearer Long-Run Board**: Supports newer DSH auth and reload-safe sidebar mounting; distinguishes queued **Waiting** steps (amber) from real **Blocked** issues (red), aligns step/task counts, adds a zero-token live tool activity strip, clarifies L0 read-only notices, and unifies rule cards to `Global | This Chat | Paused`.

Read the full `v1.0.0` – `v2.6.0` history in 👉 **[Changelog (`CHANGELOG.md`)](CHANGELOG.md)**.

</details>

<details>
<summary>FAQ & Glossary (Token Cost, Data Privacy, Instant Halt & Terms)</summary>

- **Will it spend tokens silently in the background?** No. `⏸ Off` and `🛡 Patrol` make `0` idle background LLM calls; only `🤖 Managed` runs checks and halts at `30 calls / 300K tokens` by default (per-category ledger in `⚙️ Settings`).
- **Will it block paths in normal chats I never enabled?** Never. New chats start unactivated—no prompt injection, no file writes, and no pre-execute blocks unless you enable a session (or turn on global auto-enable in `⚙️ Settings`).
- **Can AI edit files or disable my Guard Walls?** Defaults to `L0` read-only. Destructive deletes, force pushes, and `.env`/symlink probes are code-blocked whenever Safety Block is on; no `L0–L3` model can delete locked Custom Block Rules.
- **How do I stop it immediately?** Click the red `⏹ Halt` button on the composer bar to abort all background drivers right away, or switch header mode to `⏸ Off`.
- **Where is data stored? Any telemetry?** Everything stays locally under `~/.dsh/chief/` with `0` external dependencies and `0` telemetry. Suspected keys are scrubbed to `[REDACTED]` before storage.
- **Do I need to write regex or code?** No—type plain instructions in the composer, ask Chief to draft rules, or click `Explain` on any task step.

| Term | Plain Explanation |
| :--- | :--- |
| `Main chat (@lead)` / `Chief` | `@lead` codes in the center window; Chief tracks steps, archives, and safety on the side |
| `L0–L3` / `Off·Patrol·Managed` | `L0` read-only default decoupled from supervision intensity; `L2 + Patrol` fits daily work |
| `🛡️ Safety Block` / `📝 Rules for AI` | Code-enforced pre-execute block (unbypassable) vs. per-turn checklist reminders |
| `📌 Cognitive Desktop` / `Vaults` | Only pinned `<= 6 items / 2,400T` enter prompts every turn; all other notes stay at `0` bytes |
| `[[WikiLinks]]` / `5-Version Rollback` | Cross-link dossiers with deprecation alerts and lossless `history[]` snapshots |
| `🌙 Dream Roam 2.0` / `Mobile Pager` | Audits stale dossiers into Topic Wikis and pushes HMAC-signed alerts to 6 mobile channels |

</details>

<details>
<summary>Modular Architecture, 5 Model Tools & Local Security Guarantees (v3.0.0)</summary>

`v3.0.0` ships **77 backend modules + 91 frontend modules** (zero external npm dependencies, acyclic, zero `export let`). See **[Architecture (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** and **[Evolution (`EVOLUTION.en.md`)](docs/EVOLUTION.en.md)** for contracts and tradeoffs.

| Layer | Module Scope | Key Boundaries & Guarantees |
| :--- | :--- | :--- |
| **Frontend (`src/client/`)** | `91` modules (incl. 5-theme `v3/` single-pass glass, `mission-room`, `diy-workshop`, `stt-settings`, `blocker-bar`, zero-dep `markdown`) | Sidebar + full-tab view; 38 same-origin loopback routes (3-tier fail-closed `401/403`) |
| **Safety & Storage Kernel (`src/server/safety/` etc.)** | `9` modules in `src/server/safety/` + `chief-executor.js` (MD5 checksum locked) | `O_EXCL` cross-process atomic locks; compound/inline/symlink/quote-backslash de-obfuscation; `[REDACTED]` scrubbing |
| **Extension Bus & Long-Run Hygiene (`src/server/extensions/` etc.)** | `extension-bus.js`, `hygiene-cold-compact.js`, `hygiene-subagent-retire.js`, `src/server/memory/*` | Pipe A/B isolation, KV-safe Cold-Resume Compact, non-destructive subagent archiving; zero-token in-memory `liveToolActivity` |

| Tool Name | Purpose | Common Actions |
| :--- | :--- | :--- |
| `chief_advisor` | Standalone read-only L0 advisor consult (3 context tiers + optional vision) and positive support requests | `consult`, `request_support` |
| `chief_board` | Task flow, cold archive search/pull, peer/chief requests, wall queries, compaction | `graph.plan`, `task.update`, `archive.search`, `archive.pull`, `wall.list`, `context.compact` |
| `chief_memory` | Session hot items (`decisions`, `progress`, `verify`, `risks`) | `list`, `get`, `add`, `update`, `remove` |
| `chief_boundaries` | Global `📌` redlines, must-do checks (`allowed`), and notes | `get`, `set`, `add`, `pin`, `remove` |
| `chief_handoff` | Preview and emit self-contained cross-session Markdown handoff packets | `preview` / session handoff |

<div align="center">
<img src="assets/evolution-roadmap-en.gif?v=2.0.1" width="90%" alt="dsh-chief evolution from sidebar notepad to 4-layout multi-agent hub" />
</div>

</details>

---

## Contributors

| Contributor | Role |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | Creator, product design, and maintainer |
| [Claude](https://github.com/claude) | Security audit review, plain-language docs & UI copy overhaul, frontend polish, and preset theme style reference |
| [Gemini](https://github.com/gemini-code-assist) | Full-plugin security audit & hardening, core features & `src/server/safety/` kernel, CI gates, frontend craft, and preset theme style reference |
| [Codex](https://github.com/codex) | Modular split, concurrency stress tests, red-team audits, and preset theme style reference |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness host runtime, SuperAgent support, and preset theme style reference |

---

## License

Licensed under **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)**.
