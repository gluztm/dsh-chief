<div align="center">

# DSH Chief (`dsh-chief`)

**Start a fresh chat. Keep working on the same task.**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<img src="assets/hero-banner.webp?v=3.0.0-taskline" alt="DSH Chief · New chat. Same task. A glass orca follows a single task line through three chat windows." width="100%" />

<sub>Zero intrusion in plain chats · Read-only L0 by default · Zero external deps · <a href="https://www.bilibili.com/video/BV1Fksq6iEw8">Video Demo (BV1Fksq6iEw8)</a></sub>

[简体中文](README.md) · **English** · [Quick Start](#quick-start-30s) · [Working Modes](#pick-a-working-mode-in-10-seconds) · [Interface](#interface-at-a-glance) · [Deep Dive](#deep-dive) · [Changelog](CHANGELOG.md)

</div>

---

## 4.0.0 · Dual-Track Simple Stage, iOS Wave Voice Mode & Full Polish

`v4.0.0` establishes the **Simple Mode full-page (wish-to-build) × Expert Mode sidebar (multi-panel control)** dual-track experience:

- **Simple Full-Page Stage & Deliverable Workbench**: Type on the welcome screen to spin up a chat automatically; the right-hand deliverable stage supports checkbox-driven follow-ups, version history, and native app launch; clearing a chat returns immediately to the StartPage (keeping ambient safety reminders visible without trapping the screen); archives & memory are enabled out of the box with unlimited default Away Mode budget (optional hard caps configurable in Expert Mode).
- **Classic iOS Frosted Wave Voice Mode & Full-Unicode Fuzzy Wake Word**: Splits composer voice controls into two direct buttons (**Record Audio / Voice-to-Text** and **Voice Mode**); replaces the enclosed legacy orb room with a 5-layer silk sound-wave frosted overlay that tracks all 5 themes and dark/light modes; adds a zero-dependency full-Unicode Chinese & English fuzzy phonetic wake-word engine (`voice-phonetics.js`: flat/retroflex, front/back nasals, `n/l/r`, `f↔h`, BPE pinyin leads, and ASCII fuzzy match); moves wake-word toggle into Settings and adds a dedicated Simple **Voice** tab plus an in-overlay **Voice Settings** frosted sheet to switch **DeepSeek / Local OS / Cloud or Local OpenAI-compatible TTS** and STT engines anytime.
- **5-Theme Brand Compass, Daylight Optical Waves & Holiday Edition**: Refines brand-matched compass icons across all 5 themes (`prism`, `slate`, `linen`, `glass`, `class`), fixes daylight wave washout and `glass` translucent border bleed-through, keeps 4px auto-hiding rounded scrollbars, and ships a seasonal Christmas snow/snowman/sleigh overlay (auto-retires after Jan 4).
- **Three-Role Model Settings & Portable CI**: Consolidates `Main / Router / Advisor` selection into one modal with Top-Layer theme tooltips; grows to **154 client + 120 server modules**, removes hardcoded local developer paths, and enables portable `check:types` and Blink DOM geometry checks in CI.

## 3.4.0 · Waiting Center

Open Collaboration → Waiting Center in a Chief-enabled session. Expand a delegation to inspect job exit, delivery, review and decision separately. Accept a reviewed version after approval or advice, or return it for changes. New attempts invalidate prior decisions. Jobs are never linked by title. Use Reconcile to check unknown tasks after a restart.

Timeout reminders are off by default. Configure `waitingReminderEnabled` and `waitingTimeoutMin` (1–60 minutes, default 10). Mute individual items if needed. Do Not Disturb and emergency stop silence reminders.

## v3.0.0 puts tasks at the center of collaboration

A single job in DeepSeek Harness (DSH) can span several chats. **A Task Line keeps the goal, board and project notes together across those chats.** Each chat handles one part of the job.

Suppose you fix a shipping calculator. The first chat establishes that every fraction of an extra 500 g counts as a full unit. The code is ready, but the boundary tests are still on your list.

Save the rule in your project notes and put “Test 1000, 1001, 1500 and 1501 g” on the board. Choose **Task Lines → Continue in New Chat**. The next chat can pick up those four tests without a recap. The old chat stays available for read-only review.

Start on **Home** in simple mode to see progress and blockers. Choose **Check Risks** for an independent read-only review, or switch to expert mode to adjust permissions and memory.

[Read the v3.3.0 release notes](https://github.com/gluztm/dsh-chief/releases/tag/v3.3.0) · [v3.2.0](https://github.com/gluztm/dsh-chief/releases/tag/v3.2.0) · [v3.1.0](https://github.com/gluztm/dsh-chief/releases/tag/v3.1.0) · [v3.0.0 archive](https://github.com/gluztm/dsh-chief/releases/tag/v3.0.0) · [Security Policy (SECURITY.md)](SECURITY.md)

> **Permission boundary**: Chief's permissions govern Chief only. Your main chat, subagents, and external CLI tools keep their own permissions. Casual chats where Chief is not enabled remain strictly **0-byte, 0-UI, and 0-block** isolated.

<details>
<summary>Expand all v3.0.0 capabilities</summary>

- **✨ Simple / Expert Dual-Track UI**: Opens in a clean **Simple Mode** by default (Home / Tasks / Task Lines + a single bottom-left posture switcher); click the top-bar pill anytime to unlock **Expert Mode** with L0–L3 tiers, guard walls, drag-to-reorder sidebar icons, and full controls.
- **🧵 Task Lines (Continue in New Chat)**: Decouples persistent boards, 3-tier engineering archives, and helper logs from single chat sessions; swap to a fresh 0-history chat anytime without altering native JSONL logs.
- **🎤 Open Speech-to-Text (Open STT)**: Pluggable `dsh-local` / `openai-compatible` / `local-http` / `deepseek` / `extension` / `browser` & `auto` fallback chain, with a separate low-cost wake-word engine and live probe (see [docs/contracts/](docs/contracts/README.md)).
- **🎨 DIY Workshop, Video Wallpapers & Fixed 5-Theme Order**: Unified 3-tab Workshop (**Community / Skin & Wallpaper / Plugins**) with 1-click desktop satellite install and local image / GIF / MP4 video wallpapers (with optional sound & volume); 5 base themes (**Classic / Slate / Linen / Glass / Prism**) stay in fixed order with single-active highlight.
- **🛡️ Pre-Execute Guard Walls & On-Demand Preset Packs**: Built-in hard protection against destructive commands and `.env`/private-key reads; fresh installs ship clean with zero bundled preset packs—install what you need from **DIY Workshop → Community → Guard Walls** (existing rules from older versions stay intact).
- **🧠 Global & Project Memory Isolation**: Built-in notebook physically isolates `MEMORY.md` (Global) from `projects/<projectKey>/MEMORY.md` (Project); toggling Memory off also stops `@lead` digest memory injection; engineering dossiers pull on demand via a `2,400T` Cognitive Desktop with KV-safe Cold-Resume Compact.
- **🔌 Satellite Extension Bus (`dsh-chief.extension/v1`)**: Exposes Pipe A engineering context slots, Pipe B isolated persona/vibe lane, 15 redacted lifecycle events, and official Child Slots with instant DnD & Disconnect-All controls (100% standalone without satellites).
- **💰 Cost-Safe & Instant Halt**: `Off` and `Patrol` make `0` idle background calls; hit red `⏹ Halt` anytime to stop all background activity.

</details>

<details>
<summary>v3.3.0 Highlights: Dual-Model Review, DSH 0.3.x Native Fusion & UI Clarity</summary>

- **Dual-Model Autonomous Review (`chief_router` × `chief_advisor`)**: Independent daily and read-only review model slots with per-role usage attribution (`llmLedger.byRole`), shared 4-source live snapshots, task-scoped `advisorHolds` blocking both report channels until verified approval (fixing the `before_done` self-referential digest deadlock), and dual-channel silent inquiries.
- **DSH `0.3.x` Integration & `#14` Fix**: New `task.dispatch` subagents resolve the host default model and allowlist (handling DSH `0.3.0-rc.4` `resolveName` single-token passthrough safely); read-only host Monitor jobs and official Agent Teams summary bridging without implicit dual-writes.
- **Wish-Box Tab Completion & Clearer Copy**: Press `Tab` to accept next-sentence prompts (`Esc` to dismiss); Simple Mode home aligned with Expert readability and single-row composer restored across all 5 themes; unambiguous role labels (`参谋 · 日常` / `复核 · 只读` / `主对话` / `行动建议` / `上次复核`), fixed `@助手建议` target labels, and middle-ellipsis model names preserving version suffixes.
- **Tighten-Only Repo Policy & Guardrails**: `.dsh-chief.json` tighten-only policy loading, control-epoch locks, 23/23 direct panel action E2E tests, and full 6-step DSH `0.3.0-rc.4` live acceptance.

</details>

<details>
<summary>v3.2.0 Highlights: Trustworthy Memory, Light SOP Reuse & Hardened Security Boundaries</summary>

- **🧠 Trustworthy Memory & Anti-Hallucination Lifecycle (M-1 / M-2)**: Separates ground-truth evidence from derived search indexes with soft de-indexing, `min-max` multi-signal fusion + MMR deduplication; enforces `user / ai / shared` source authority, "passive injection never reinforces", periodic count decay, and snapshot rollback.
- **🌙 Dream Roam 3.0 & Light SOP Distillation (M-3 / M-4)**: Audits dossiers, global cabinets, and `MEMORY.md` with bounded consolidation and atomic rollback; distills reusable SOP candidate cards at task completion for one-click adoption or rollback.
- **🔗 Cross-Window Advisory Reuse & Lightweight Vector Bridge (M-5)**: Surfaces prior confirmed findings as `advisoryHint` (approval-sensitive requests strictly keep human confirmation) alongside zero-key local Ollama vector support via `dsh-chief.provider/v1`, a composer draft box, zero-dependency LaTeX → MathML rendering & code highlighting, trimmed tool definitions, and DSH `0.3.0-rc.3` compatibility.
- **🛡️ Positive Shell Allowlist, Runtime Hardening & Explicit `SECURITY.md` Boundaries**: Closes redline mis-extraction, full-payload scan gaps, alias/`apply_patch`/PowerShell evasion variants, archive lock-order deadlocks, symlink/junction traversal, cross-shell quote splitting, and Windows NTFS trailing dot/space path aliases, while documenting static-layer vs. host/OS sandbox boundaries in `SECURITY.md`.

</details>

<details>
<summary>v3.1.0 Reliability Hardening: Credible Gate Audits, Isolated Budgets & Compaction Loader</summary>

- **🛡️ Precision Redline Guard (H1)**: Eliminates false positives on normal relative imports while keeping strict credential/destructive-command blocks and full Unicode/CJK filename extension enforcement (e.g. `配置.json`, `项目.db`).
- **📋 Test-Mutation & Shared Command Semantics (H2)**: Detects threshold weakening across compound assertions, scientific notation, underscore literals, commented-out checks, multi-statement failure blocks (including adding `&& cond` to fail-guards), and per-clause `&& → ||` relaxations; shares a quote-aware parser with H3 encoding working directory, script path, and scope-affecting flags (`--full` / `--quick`).
- **📎 Examiner Provenance Ledger (H3)**: Separates locally executed exit-0 checks from failed, unknown-exit, or read-only inspection steps, preserving multi-argument test commands (e.g. `pytest -q test_a.py`) and blocking cross-project/cross-scope pass spoofing.
- **🏦 Three-Pool Isolated Hard Budgets (H4)**: Separates `regular`, `dream` sub-quota, and `finalGate` reserve (`5` calls) into untruncated per-pool reservations with pre-call token reservation, per-provider-attempt budget & emergency-stop re-checks across truncation retries/fallbacks plus cumulative usage settlement, live-process TTL immunity, and uniform `off`-mode rejection.
- **⚡ Delta Board Digest & Generation Lock (H5)**: Pushes incremental section diffs to preserve KV cache and retries across consecutive invalidations so both message delivery and cache commits stay generation-locked.
- **🧩 DSH 0.3.0-rc.2 Lazy Compaction Summary & Hard Timeout (H6)**: Fetches `compaction/summary` records on demand keyed by `(sessionAddress, seq)` with strict sequence verification, Hook-safe component separation, and a hard timeout race.
- **⭐ GitHub Star Global 3-State Persistence (H7)**: Persists lit/unlit status to `~/.dsh/chief/github-star-state.json` (overridable via `DSH_CHIEF_DATA_DIR` / `DSH_HOME`) with 3-state semantics (`unset` / `starred` / `unstarred`), monotonic `syncSeq` ordering to reject stale concurrent writes, and truthful disk-write error reporting. Stored globally per machine (not scoped by GitHub account); public star-count fluctuations no longer clear lit stars outside an explicit unstar flow.

</details>

---

## Quick Start (30s)

1. **Install the plugin** (search **`dsh-chief`** in the [DSH Plugin Market](https://www.dsh.so/artifact/dsh-chief/)). The commands below require the CLI installed by the desktop app. The standalone npm CLI cannot manage the desktop profile. For the web profile, replace `desktop` with `web`.
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **Open & enable**: Reload or restart DSH and open **DSH Chief** in the top-right sidebar. New chats start unenabled—click **Enable Assistant** to begin; disabling it also turns off plugin interception for that chat.
3. **Run a read-only check**: In Simple Mode Home, click **Explore Project** or **Check Risks** (note: these buttons send a live model request and may incur token usage).
4. **Adjust working mode anytime**: Use the bottom-left posture switcher; stay on **Observer** for strict read-only advice. Switching between Simple and Expert only changes the UI—it never elevates permissions.

<details>
<summary>More Install Options (GitHub / Release Tarball), Guard Wall Packs & External Dispatch</summary>

```bash
# Install directly from GitHub main
dsh plugin --profile desktop add github:gluztm/dsh-chief

# Install v4.0.0 prebuilt Release tarball
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v4.0.0/dsh-chief-4.0.0.tgz
```

- **Guard Wall preset packs on demand**: Open **DIY Workshop → Community → Guard Walls** to install packs. Manage scope (`Global / Project / Paused`) or remove local rules anytime without disabling built-in mistake protection.
- **Direct Codex dispatch**: Dispatching to local Codex CLI from the Collab tab defaults to **read-only mode** and refuses sends if an older host does not declare read-only support. Check **Allow file edits** explicitly when writes are needed, and check the run log before retrying if an outcome is unclear.

| DeepSeek Harness (DSH) Version | Panel / Board / Vaults / Safety Gate | Named Subagent Tree (`task.dispatch` / `team.*`) | Notes |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5` (incl. `0.2.3+` / `0.3.x`, tested on `0.3.0-rc.4`)** | Full support | Full support | Adapted for Cordis 4.2, 3-generation fail-closed HTTP guards, reload-safe sidebar tabs, native dialogs, read-only Monitor / Teams integration & lazy compaction summary |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | Full support | Full support | Native subagent name resolution and `tools/pre-execute` hooks |
| `0.2.0 ~ 0.2.2-rc.1` | Panel works | Upgrade notice | Safely restricts unsafe `team.*` calls and prompts host upgrade |

</details>

---

## Pick a Working Mode in 10 Seconds

Pick your posture directly from the bottom-left composer switcher (Expert Mode also lets you tune write tiers and background supervision independently):

| Your situation | Pick this | What it does | Extra background cost? |
| :--- | :--- | :--- | :--- |
| Just watching, touch nothing | `👁 Observer` (`L0 · Off`) | Read-only; answers only when directly asked | 0 background LLM calls |
| **Everyday coding (recommended)** | **`🤝 Daily Co-Pilot` (`L2 · Patrol`)** | Quiet & free at idle; steps in only on errors, disconnects, or safety blocks, asks before edits | 0 calls while idle |
| Stepping away for a long run | `🚀 Away Mode` (`L3 · Managed`) | Watches continuously, archives & compacts at 80%, keeps screen awake + voice/mobile alerts (double confirmation) | Yes; unlimited by default (optional hard caps in Expert Mode) |

---

## Interface at a Glance

Rendered in headless Chrome with **`dsh-chief v4.0.0`** using isolated demo data. Select any screenshot for the full-size image.

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-welcome.png"><img src="assets/readme/v4-simple-welcome.png" width="100%" alt="v4.0.0 Simple Mode welcome page (Dark Prism, draggable compass, 2 direct voice buttons, seasonal snow)" /></a><br />
<b>Simple Full-Page Welcome (Dark Prism)</b><br />
<sub>Draggable compass · Direct dictate & voice buttons · Seasonal snow (auto-retires Jan 4)</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-stage.png"><img src="assets/readme/v4-simple-stage.png" width="100%" alt="v4.0.0 Simple Mode active stage & deliverables (Dark Glass)" /></a><br />
<b>Active Stage & Deliverables (Dark Glass)</b><br />
<sub>4-stage pipeline · Live 4-node topology · One-click native open</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-ios-voice-mode.png"><img src="assets/readme/v4-ios-voice-mode.png" width="100%" alt="v4.0.0 Classic iOS frosted wave voice overlay & anytime voice settings" /></a><br />
<b>Classic iOS Frosted Wave Voice & Settings</b><br />
<sub>5-layer silk wave overlay · Switch DeepSeek / Local OS / Cloud TTS & STT anytime</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-five-themes-daylight.png"><img src="assets/readme/v4-five-themes-daylight.png" width="100%" alt="v4.0.0 Five themes daylight optical wave comparison" /></a><br />
<b>Five Themes · Daylight Optical Waves</b><br />
<sub>Prism / Slate / Glass / Linen / Class</sub>
</td>
</tr>
</table>

<details>
<summary>Expand v3.0.0 archive screenshots (Task lines, project notes, memory map, linked chats, DIY)</summary>

<div align="center">
<a href="assets/readme/09-v3-task-lines.webp"><img src="assets/readme/09-v3-task-lines.webp" width="100%" alt="Linen · Task line handoff · The first chat is read-only. The second opens with the same three of seven steps complete." /></a><br />
<b>Linen · Task line handoff</b><br />
<sub>The first chat is read-only. The second opens with the same three of seven steps complete.</sub>
</div>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/01-chief-cockpit.webp"><img src="assets/readme/01-chief-cockpit.webp" width="100%" alt="Classic · Simple mode · Three of seven steps are done. Eight boundary tests come next." /></a><br />
<b>Classic · Simple mode</b><br />
<sub>Three of seven steps are done. Eight boundary tests come next.</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/02-tasks-flow.webp"><img src="assets/readme/02-tasks-flow.webp" width="100%" alt="Prism · Task flow · Follow the path from completed work to the current step and the queue." /></a><br />
<b>Prism · Task flow</b><br />
<sub>Follow the path from completed work to the current step and the queue.</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/03-archives-desktop.webp"><img src="assets/readme/03-archives-desktop.webp" width="100%" alt="Slate · Project notes · Keep the regression checklist on the desk and the pricing rules in the archive." /></a><br />
<b>Slate · Project notes</b><br />
<sub>Keep the regression checklist on the desk and the pricing rules in the archive.</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/08-v3-themes.webp"><img src="assets/readme/08-v3-themes.webp" width="100%" alt="Glass · Theme preview · A floating sidebar and separate composer, with five layouts to choose from." /></a><br />
<b>Glass · Theme preview</b><br />
<sub>A floating sidebar and separate composer, with five layouts to choose from.</sub>
</td>
</tr>
</table>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/04-memory-studio.webp"><img src="assets/readme/04-memory-studio.webp" width="100%" alt="Linen · Project memory · Separate general preferences from the bookstore’s pricing rules." /></a><br />
<b>Linen · Project memory</b><br />
<sub>Separate general preferences from the bookstore’s pricing rules.</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/10-memory-map.webp"><img src="assets/readme/10-memory-map.webp" width="100%" alt="Slate · Memory map · Explore two preferences and three project lessons on the map." /></a><br />
<b>Slate · Memory map</b><br />
<sub>Explore two preferences and three project lessons on the map.</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/05-collab-2.webp"><img src="assets/readme/05-collab-2.webp" width="100%" alt="Slate · Linked chats · The lead chat links two more chats for regression testing and copy review." /></a><br />
<b>Slate · Linked chats</b><br />
<sub>The lead chat links two more chats for regression testing and copy review.</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/06-safety-guards.webp"><img src="assets/readme/06-safety-guards.webp" width="100%" alt="Classic · Safety rules · Review separate rules for production settings, signing files and order history." /></a><br />
<b>Classic · Safety rules</b><br />
<sub>Review separate rules for production settings, signing files and order history.</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/07-settings-pager.webp"><img src="assets/readme/07-settings-pager.webp" width="100%" alt="Slate · Notifications · Explore desktop alerts and six mobile channels. No accounts are connected." /></a><br />
<b>Slate · Notifications</b><br />
<sub>Explore desktop alerts and six mobile channels. No accounts are connected.</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/11-workshop.webp"><img src="assets/readme/11-workshop.webp" width="100%" alt="Slate · DIY workshop · Choose a layout, set a wallpaper and adjust colors in one place." /></a><br />
<b>Slate · DIY workshop</b><br />
<sub>Choose a layout, set a wallpaper and adjust colors in one place.</sub>
</td>
</tr>
</table>

[Earlier demo · v2.0 comparison animation](assets/chief-10s-compare.gif)

</details>

---

### Collaboration preview in the development build

On DSH 0.3.0, expand the activity summary to see background jobs, dependencies and write conflicts. Open Official Teams for the full timeline. Delegations and shared tasks are counted separately. Chief reads the host task board without copying local edits into it.

Restoring a host session makes its mission visible again. Execution stays disabled until you enable it. Similar questions need separate answers. Sharing an answer requires matching decision keys, wording, write scopes and permissions.

## Deep Dive

<details>
<summary>What's New in v3.0.0 (Dual-Track UI · Task Lines · Open STT · DIY Workshop · Guard Wall Polish)</summary>

- **✨ Simple / Expert Dual-Track UI**: Starts clean in Simple Mode with 3 core tabs and a bottom-left posture switcher; 1-click switch to Expert Mode, live drag-to-reorder sidebar icons across all 5 themes, and Escape/click-outside command palette.
- **🧵 Task Lines (Continue in New Chat)**: Decouples boards, archives, and helper logs from single chats; start a fresh 0-history chat anytime while locking the old chat read-only, with clear warnings if subagents are still running.
- **🎤 Open Speech-to-Text (Open STT)**: Pluggable 5+1 engine chain with separate low-cost wake-word detection, live probe testing, and secret redaction.
- **🎨 DIY Workshop & Fixed 5-Theme Order**: Unified Community / Skin & Wallpaper / Plugins tabs with 1-click desktop satellite install and video wallpapers (with sound/volume); 5 themes stay in fixed order without jumping; Global & Project memory physically isolated.
- **🛡️ Safety & Guard Wall Overhaul**: Direct Codex dispatch defaults to read-only and refuses unsupported hosts; Guard Wall presets move to on-demand Workshop installs; equal-height cards with flat merged titles.

Read the full `v1.0.0` – `v3.3.0` history in 👉 **[Changelog (`CHANGELOG.md`)](CHANGELOG.md)**.

</details>

<details>
<summary>FAQ & Glossary (Token Cost, Data Privacy, Instant Halt & Terms)</summary>

- **Will it spend tokens silently in the background?** No. `⏸ Off` and `🛡 Patrol` make `0` idle background LLM calls; only `🤖 Managed` runs checks continuously (unlimited by default, with optional hard caps in Expert Mode `⚙️ Settings` and a per-category ledger).
- **Will it block paths in normal chats I never enabled?** Never. New chats start unenabled—no prompt injection, no file writes, and no pre-execute blocks unless you enable a session (or turn on global auto-enable in `⚙️ Settings`).
- **Can AI edit files or disable my Guard Walls?** Defaults to `L0` read-only. Destructive deletes, force pushes, and `.env`/symlink probes are code-blocked whenever Safety Block is on; no model can delete locked Custom Block Rules.
- **How do I stop it immediately?** Click the red `⏹ Halt` button on the composer bar to abort all background drivers right away, or switch to `⏸ Off`.
- **Where is data stored? Any telemetry?** Everything stays locally under `~/.dsh/chief/` with `0` external dependencies and `0` telemetry. Suspected keys are scrubbed to `[REDACTED]` before storage.
- **Do I need to write regex or code?** No—type plain instructions in the composer, ask the helper to draft rules, or click `Explain` on any task step.

| Term | Plain Explanation |
| :--- | :--- |
| `Main chat (@lead)` / `Helper` | `@lead` codes in the center window; the helper sits outside to track progress, archives, and safety |
| `Task Lines` / `Continue in New Chat` | Links multiple chat sessions to one long project so you can start a fresh chat without losing state |
| `L0–L3` / `Off·Patrol·Managed` | `L0` read-only default decoupled from supervision intensity; `L2 + Patrol` fits daily work |
| `🛡️ Safety Block` / `📝 Rules for AI` | Code-enforced pre-execute block (unbypassable) vs. per-turn checklist reminders |
| `📌 Cognitive Desktop` / `Vaults` | Only pinned `<= 6 items / 2,400T` enter prompts every turn; all other notes stay at `0` bytes |
| `🌙 Dream Roam 2.0` / `Mobile Pager` | Audits stale dossiers into Topic Wikis and pushes HMAC-signed alerts to 6 mobile channels |

</details>

<details>
<summary>Modular Architecture, 6 Model Tools & Local Security Guarantees (v4.0.0)</summary>

`v4.0.0` ships with **zero external npm dependencies, acyclic modules, and zero `export let`** (`120` server modules + `index.js`, `154` client modules). See **[Architecture (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**, **[Evolution (`EVOLUTION.en.md`)](docs/EVOLUTION.en.md)**, and **[Public Contracts (`docs/contracts/`)](docs/contracts/README.md)**.

| Layer | Module Scope | Key Boundaries & Guarantees |
| :--- | :--- | :--- |
| **Frontend (`src/client/`)** | `154` modules (incl. `simple/` dual-track workbench, 5-theme `v3/` with optical `wave-field`/`wave-holiday`, `voice-phonetics` fuzzy wake word, `voice-quick-settings`, `compass` system, classic iOS wave voice overlay, zero-dep `markdown`) | Full-page Simple & sidebar Expert modes; 38 same-origin loopback routes (3-tier fail-closed `401/403`) |
| **Safety & Storage Kernel (`src/server/safety/` etc.)** | `9` modules in `src/server/safety/` + `chief-executor.js` (MD5 checksum locked) | `O_EXCL` cross-process atomic locks; compound/inline/symlink/quote-backslash de-obfuscation; `[REDACTED]` scrubbing |
| **Extension Bus & Long-Run Hygiene (`src/server/extensions/` etc.)** | `extension-bus.js`, `mission-store.js`, `chief-stt.js`, `hygiene-cold-compact.js`, `hygiene-subagent-retire.js` | Pipe A/B isolation, decoupled Task Lines, Open STT routing, KV-safe Cold-Resume Compact, and non-destructive subagent archiving |

Chief and Router can ask Advisor for an independent review and return a single recommendation to the lead. Use the `before_plan`, `stuck` or `before_done` intent on `chief_router`. Both models see the same summary of board tasks, native team dependencies, subagents and Monitor jobs. Unavailable services are marked explicitly. Detail lists prioritize blocked and active work.

Include the delegated `taskId` when requesting a review. A blocking verdict prevents `report_task` from completing that task. After a fix, submit the same `taskId` with `intent="before_done"` and verification `evidence`. Only explicit Advisor approval clears the hold. Chief weighs ordinary suggestions. An unscoped final review does not freeze unrelated tasks.

The composer starts on one line in all five themes. Buttons move closer together in narrow panels. Use Router for coordination and Advisor for a second opinion. Advisor can ask one factual question with its advice. The lead receives it on the next active step, with at most one reminder before expiry. It never wakes an idle lead. Reply through the original channel with the inquiry ID. Legacy board replies and Advisor support and task reports remain available.

| Tool Name | Purpose | Common actions or modes |
| :--- | :--- | :--- |
| `chief_router` | Route work, coordinate, request support, report completion and answer inquiries | `route`, `request`, `support`, `report_task`, `reply_inquiry` |
| `chief_advisor` | Get a read-only review with optional images and three context tiers, or answer a fact check | `consult`, `reply_inquiry` |
| `chief_board` | Task flow, cold archive search/pull, peer/chief requests, wall queries, compaction | `graph.plan`, `task.update`, `archive.search`, `archive.pull`, `wall.list`, `context.compact` |
| `chief_memory` | Session hot items (`decisions`, `progress`, `verify`, `risks`) | `list`, `get`, `add`, `update`, `remove` |
| `chief_boundaries` | Global `📌` redlines, must-do checks (`allowed`), and notes | `get`, `set`, `add`, `pin`, `remove` |
| `chief_handoff` | Preview and emit self-contained cross-session Markdown handoff packets | `preview` / session handoff |

<div align="center">
<img src="assets/evolution-roadmap-en.gif?v=3.0.0" width="90%" alt="dsh-chief 30-day evolution from sidebar notepad to v3.0.0 dual-track multi-agent hub" />
</div>

</details>

---

## Contributors

| Contributor | Role |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | Creator, product design, and maintainer |
| [Gemini](https://github.com/gemini-code-assist) | Multi-round relay core engineering, full-plugin security audit & `src/server/safety/` kernel, CI gates, live desktop verification, and theme style reference |
| [Codex](https://github.com/codex) | Multi-round relay modular split, R9 UX polish, concurrency stress tests, red-team audits, and theme style reference |
| [Claude](https://github.com/claude) | Multi-round relay security review, plain-language docs & UI copy overhaul, sandbox E2E polish, and theme style reference |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness host runtime, SuperAgent support, and preset theme style reference |

---

## License

Licensed under **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)**.
