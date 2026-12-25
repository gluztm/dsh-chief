<div align="center">

# DSH Chief (`dsh-chief`)

**Say what you want. Get something you can use.**

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

<img src="assets/hero-banner.webp?v=4.0.0-xmas" alt="DSH Chief 4.0 · Say what you want. Get something you can use. A glass orca in a Santa hat and red scarf leaps out of an input bar, bringing a web page, a chart and a checklist." width="100%" />

<sub>Zero intrusion in plain chats · Asks before key writes · Zero external deps · <a href="https://www.bilibili.com/video/BV1q3Suz8EGg/">4K60 Video Demo (BV1q3Suz8EGg)</a></sub>

[简体中文](README.md) · **English** · [Visual Guide](https://gluztm.github.io/dsh-chief/visual-guide.html) · [One Entry](#one-entry-finished-results) · [Core Highlights](#core-highlights) · [Quick Start](#quick-start-30s) · [Working Modes](#working-modes) · [Interface](#interface-at-a-glance) · [Deep Dive](#deep-dive) · [Changelog](CHANGELOG.md)

</div>

---

## One Entry, Finished Results

DSH Chief (<!-- auto:metrics:readme-en-ver -->`v4.0.2`<!-- /auto:metrics:readme-en-ver -->) brings everything into one focused entry: **open Chief and you see one input box.** Say what you want, and Chief coordinates the main chat, an advisor and subagents behind the scenes, then hands you a result you can preview, revise and export.

### You only do three things

1. **Say what you want.** Type on the welcome screen, for example "Turn the H1 sales sheet into a one-page report site." There is no model picker, task line or permission tier to learn first. Sending starts a new chat automatically.
2. **Make only the decisions that matter.** Routine steps run quietly. Chief stops to ask only for style choices, file writes or commands, and changes in cost or permissions, with clickable options that say what will be affected.
3. **Watch progress, collect the result.** One status card shows the current stage (Plan, Build, Check, Review, Save). When the work is done, the same card becomes the result: preview it, compare versions, download it, open it in a local app, or revise it with one more sentence.

Take a pagination bug. All you say is "The last page is missing. Fix it and add a test."

| Stage | What you see | What happens behind the scenes |
| :--- | :--- | :--- |
| Received | Confirming the problem | Binds the chat, project and request |
| Build | Reproduced the missing last page, fixing it | Moves on real test results; parallel subtasks are counted separately |
| Decision | Needs to edit one file and run tests | Lists the file and command; you can approve, decline or add context |
| Review | Verifying the fix | The advisor checks the actual diff, exit codes and regressions, and redoes only what failed |
| Delivered | Fix notes and test results | Diff and verification evidence expand on demand; diagnosis-only work is marked "awaiting approval" |

**Only Chief talks to you.** The main chat executes, the advisor reviews independently, and subagents handle split-off parts in parallel. Their back-and-forth, reasoning and model switches stay out of your way; you see what actually changed in the project. Switch to Expert Mode for the full detail.

> **Zero intrusion, stored locally.** Task lines, project notes, global and project memory, and custom guard rules stay strictly on your machine, and host chat logs are never rewritten. Chats without Chief enabled stay strictly **0-byte, 0-UI and 0-block** isolated.

## Core Highlights

- **Result stage & library**: When work finishes, the status card turns into an interactive result you can preview, compare across versions, download, open in a local app (`.html` / images / docs), or revise with one more sentence. The built-in library tracks versions and multi-turn format conversions.
- **Classic iOS wave voice**: The composer has two buttons. **Record Audio** turns speech into text in the input box, and **Voice Mode** (`Alt+V`) lets you talk to Chief directly. A 5-layer glowing wave overlay follows your theme and light or dark mode, and a corner sheet switches between DeepSeek, local OS and OpenAI-compatible speech engines at any time.
- **Fuzzy wake word for any Chinese character**: A zero-dependency pinyin engine with **394** verified GB2312 syllable boundaries covers flat and retroflex initials, front and back nasals, `n/l/r`, `f↔h` and English near-matches, so the wake word still works when speech recognition picks a homophone. Guardrails against false triggers remain.
- **Five themes with brand compasses**: Prism, Slate, Glass, Linen and Class, each in light and dark. Moving the mouse sends optical ripples across the background. A Christmas snow scene retires automatically after January 4, 2027.
- **Friendly to modest hardware**: The background canvas is capped at 1.25x resolution, idle animation drops to 20 fps, quiet themes sleep at 0 fps, and frosted-glass blur radii are tighter.
- **Three-role model settings**: Set the Main, Router and Advisor models and thinking depth in one dialog at the bottom of the composer.
- **Sensible defaults**: Notes and memory are on out of the box. Away Mode has no call or budget limit by default; set hard caps in Expert Mode.

<!-- auto:metrics:readme-en-release-top -->

[v4.0.2 release notes](https://github.com/gluztm/dsh-chief/releases/tag/v4.0.2) · [Changelog](CHANGELOG.md) · [Security Policy (SECURITY.md)](SECURITY.md)

<!-- /auto:metrics:readme-en-release-top -->

---

## Quick Start (30s)

1. **Install the plugin** (search **`dsh-chief`** in the [DSH Plugin Market](https://www.dsh.so/artifact/dsh-chief/)). The commands below require the CLI installed by the desktop app. The standalone npm CLI cannot manage the desktop profile. For the web profile, replace `desktop` with `web`.
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **Open Chief**: Reload or restart DSH and select **DSH Chief** in the top-right corner. It opens in the full-page Simple Mode. Chief only works in chats where you enable it; your other chats are unaffected.
3. **Make your first request**: Describe the result you want on the welcome screen and send it. A new chat starts automatically. Sending makes a model request and uses tokens.
4. **Switch when you need to**: Choose **Collab Mode** or **Away Mode** on the welcome screen. For the full engineering workbench (task lines, boards, notes, memory, guard walls and more), open **More options → Switch to Expert** in the top-right corner. Switching modes changes only the interface, never your permissions.

<details>
<summary>More Install Options (GitHub / Release Tarball), Guard Wall Packs & External Dispatch</summary>

<!-- auto:metrics:readme-en-tarball -->

```bash
# Install directly from GitHub main
dsh plugin --profile desktop add github:gluztm/dsh-chief

# Install v4.0.2 prebuilt Release tarball
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v4.0.2/dsh-chief-4.0.2.tgz
```

<!-- /auto:metrics:readme-en-tarball -->

- **Guard Wall preset packs on demand**: Open **DIY Workshop → Community → Guard Walls** to install packs. Manage scope (`Global / Project / Paused`) or remove local rules anytime without disabling built-in mistake protection.
- **Direct Codex dispatch**: Dispatching to local Codex CLI from the Collab tab defaults to **read-only mode** and refuses sends if an older host does not declare read-only support. Check **Allow file edits** explicitly when writes are needed, and check the run log before retrying if an outcome is unclear.

| DeepSeek Harness (DSH) Version | Panel / Board / Vaults / Safety Gate | Named Subagent Tree (`task.dispatch` / `team.*`) | Notes |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5` (incl. `0.2.3+` / `0.3.x`, tested on `0.3.0-rc.4`)** | Full support | Full support | Adapted for Cordis 4.2, 3-generation fail-closed HTTP guards, reload-safe sidebar tabs, native dialogs, read-only Monitor / Teams integration & lazy compaction summary |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | Full support | Full support | Native subagent name resolution and `tools/pre-execute` hooks |
| `0.2.0 ~ 0.2.2-rc.1` | Panel works | Upgrade notice | Safely restricts unsafe `team.*` calls and prompts host upgrade |

</details>

---

## Working Modes

The welcome screen and composer offer two ways to work. Switch between them at any time:

| Mode | What Chief does |
| :--- | :--- |
| **Collab Mode** (default) | Asks before key writes and dispatches |
| **Away Mode** | Moves ahead without step-by-step confirmation, keeps safety guardrails, and pauses on loops or hard blockers. No call or budget limit by default; set hard caps in Expert Mode |

Choose models in the **Main · Router · Advisor** dialog at the bottom of the composer. The advisor reviews the main chat's work independently, and each review uses model tokens.

<details>
<summary>Finer permissions and background presets in Expert Mode</summary>

Pick your posture from the bottom-left composer switcher. Expert Mode also lets you tune write tiers and background supervision independently. These settings govern Chief only; DSH manages the main chat's permissions separately.

| Your situation | Pick this | What it does | Extra background cost? |
| :--- | :--- | :--- | :--- |
| Just watching, touch nothing | `👁 Observer` (`L0 · Off`) | Read-only; answers only when directly asked | 0 background LLM calls |
| **Everyday coding (recommended)** | **`🤝 Daily Co-Pilot` (`L2 · Patrol`)** | Quiet & free at idle; steps in only on errors, disconnects, or safety blocks, asks before edits | 0 calls while idle |
| Stepping away for a long run | `🚀 Away Mode` (`L3 · Managed`) | Watches continuously, archives & compacts at 80%, keeps screen awake + voice/mobile alerts (double confirmation) | Yes; unlimited by default (optional hard caps) |

</details>

---

## Interface at a Glance

Rendered in headless Chrome with **`dsh-chief v4.0`** using isolated demo data. Select any screenshot for the full-size image.

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-welcome.webp"><img src="assets/readme/v4-simple-welcome.webp?v=4.0.2-gallery" width="100%" alt="v4.0 Simple Mode welcome page (Dark Prism, draggable compass, Collab/Away cards, 2 direct voice buttons)" /></a><br />
<b>Simple Full-Page Welcome (Dark Prism)</b><br />
<sub>Draggable compass · Collab/Away cards · Direct dictate & voice buttons · 3-role models</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-stage.webp"><img src="assets/readme/v4-simple-stage.webp?v=4.0.2-gallery" width="100%" alt="v4.0 Simple Mode active stage & deliverables (Dark Glass)" /></a><br />
<b>Active Stage & Deliverables (Dark Glass)</b><br />
<sub>4-stage pipeline · Live 4-node topology · One-click native open</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-ios-voice-mode.webp"><img src="assets/readme/v4-ios-voice-mode.webp" width="100%" alt="v4.0 Classic iOS frosted wave voice overlay & anytime voice settings" /></a><br />
<b>Classic iOS Frosted Wave Voice & Settings</b><br />
<sub>5-layer silk wave overlay · Switch DeepSeek / Local OS / Cloud TTS & STT anytime</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-five-themes-daylight.webp"><img src="assets/readme/v4-five-themes-daylight.webp?v=4.0.2-gallery" width="100%" alt="v4.0 Five themes daylight optical wave comparison" /></a><br />
<b>Five Themes · Daylight Optical Waves</b><br />
<sub>Prism / Slate / Glass / Linen / Class</sub>
</td>
</tr>
</table>

<details>
<summary>View Expert Mode full workbench (tasks, archives, memory, guard walls)</summary>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/05-expert-tasks-and-collab.png"><img src="assets/screenshots/05-expert-tasks-and-collab.png?v=4.0.2-gallery" width="100%" alt="v4.0 Expert Mode task flow, board and collaboration tab" /></a><br />
<b>Task Flow & Collaboration (Expert Mode)</b><br />
<sub>Board · Official Teams link · Waiting center & jobs</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/06-expert-archives-and-desktop.png"><img src="assets/screenshots/06-expert-archives-and-desktop.png?v=4.0.2-gallery" width="100%" alt="v4.0 Expert Mode project archives and Cognitive Desktop" /></a><br />
<b>Project Vaults & 2,400T Cognitive Desktop</b><br />
<sub>Pinned essentials in context · Zero-byte drawer pull on demand</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/07-expert-memory-and-profile.png"><img src="assets/screenshots/07-expert-memory-and-profile.png?v=4.0.2-gallery" width="100%" alt="v4.0 Expert Mode memory store and user profile" /></a><br />
<b>Memory & Profile (Expert Mode)</b><br />
<sub>Global and project memory · Snapshots & map curation</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/08-expert-safety-walls-and-tiers.png"><img src="assets/screenshots/08-expert-safety-walls-and-tiers.png?v=4.0.2-gallery" width="100%" alt="v4.0 Expert Mode guard walls and permission tiers" /></a><br />
<b>Guard Walls & Permission Tiers</b><br />
<sub>Pre-execute hard blocks · Locked rules & tiered approval</sub>
</td>
</tr>
</table>

</details>

---

## Deep Dive

### Simple and Expert Modes

Simple Mode opens full page and is built for asking and receiving results. Expert Mode opens in the sidebar and includes the full engineering workbench: task line handoff, boards and task flow, project notes with a `2,400T` Cognitive Desktop, global and project memory (map & Dream Roam), collaboration and the waiting center, guard walls, the DIY workshop and 6-channel mobile alerts. Both modes read and write the same data, so you can switch back and forth freely.

### Evolution at a Glance (`v1.0` → `v4.0`)

<div align="center">
  <!-- auto:metrics:readme-en-evo-gif --><img src="assets/evolution-roadmap-en.gif?v=4.0.2" alt="dsh-chief v1.0 to v4.0 five-era architecture evolution animation" width="92%" /><!-- /auto:metrics:readme-en-evo-gif -->
</div>

See [Evolution (`EVOLUTION.en.md`)](docs/EVOLUTION.en.md) and the [Interactive Visual Guide (Live)](https://gluztm.github.io/dsh-chief/visual-guide.html) for the full timeline and engineering trade-offs.

### Collaboration · Official Agent Teams (DSH 0.3.x)

On DSH 0.3.0, expand the activity summary to see background jobs, dependencies and write conflicts. Open Official Teams for the full timeline. Delegations and shared tasks are counted separately. Chief reads the host task board without copying local edits into it.

Restoring a host session makes its mission visible again. Execution stays disabled until you enable it. Similar questions need separate answers. Sharing an answer requires matching decision keys, wording, write scopes and permissions.

<details>
<summary>FAQ & Glossary (Token Cost, Data Privacy, Instant Halt & Terms)</summary>

- **Will it spend tokens silently in the background?** No. `⏸ Off` and `🛡 Patrol` make `0` idle background LLM calls; only `🤖 Managed` runs checks continuously (unlimited by default, with optional hard caps in Expert Mode `⚙️ Settings` and a per-category ledger).
- **Will it block paths in normal chats I never enabled?** Never. New chats start unenabled—no prompt injection, no file writes, and no pre-execute blocks unless you enable a session (or turn on global auto-enable in `⚙️ Settings`).
- **Can AI edit files or disable my Guard Walls?** Collab Mode is the default, so key writes wait for your approval. Destructive deletes, force pushes, and `.env`/symlink probes are code-blocked whenever Safety Block is on; no model can delete locked Custom Block Rules.
- **How do I stop it immediately?** Click the red `⏹ Halt` button on the composer bar to abort all background drivers right away, or switch to `⏸ Off`.
- **Where is data stored? Any telemetry?** Everything stays locally under `~/.dsh/chief/` with `0` external dependencies and `0` telemetry. Suspected keys are scrubbed to `[REDACTED]` before storage.
- **Do I need to write regex or code?** No. Simple Mode is built for this: describe what you want in plain words, then preview, point-and-revise and download on the result card.

| Term | Plain Explanation |
| :--- | :--- |
| `Main chat (@lead)` / `Helper` | `@lead` codes in the center window; the helper sits outside to track progress, archives, and safety |
| `Task Lines` / `Continue in New Chat` | Links multiple chat sessions to one long project so you can start a fresh chat without losing state |
| `L0–L3` / `Off·Patrol·Managed` | `L0` read-only default decoupled from supervision intensity; `L2 + Patrol` fits daily work |
| `🛡️ Safety Block` / `📝 Rules for AI` | Code-enforced pre-execute block (unbypassable) vs. per-turn checklist reminders |
| `📌 Cognitive Desktop` / `Vaults` | Only pinned `<= 6 items / 2,400T` enter prompts every turn; all other notes stay at `0` bytes |
| `Dream Roam` / `Mobile Pager` | Audits stale dossiers into Topic Wikis and pushes HMAC-signed alerts to 6 mobile channels |

</details>

<details>
<summary>Modular Architecture, 6 Model Tools & Local Security Guarantees (v4.0)</summary>

<!-- auto:metrics:readme-en-arch-summary -->

`v4.0.2` ships with **zero external npm dependencies, acyclic modules, and zero `export let`** (`121` server modules + `index.js`, `154` client modules, `38` loopback routes, `6` model tools). See **[Architecture (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**, **[Evolution (`EVOLUTION.en.md`)](docs/EVOLUTION.en.md)**, and **[Public Contracts (`docs/contracts/`)](docs/contracts/README.md)**.

<!-- /auto:metrics:readme-en-arch-summary -->

| Layer | Module Scope | Key Boundaries & Guarantees |
| :--- | :--- | :--- |
| **Frontend (`src/client/`)** | <!-- auto:metrics:readme-en-client-count -->`154` modules<!-- /auto:metrics:readme-en-client-count --> (incl. `simple/` dual-track workbench, 5-theme `v3/` with optical `wave-field`/`wave-holiday`, `voice-phonetics` fuzzy wake word, `voice-quick-settings`, `compass` system, classic iOS wave voice overlay, zero-dep `markdown`) | Full-page Simple & sidebar Expert modes; 38 same-origin loopback routes (3-tier fail-closed `401/403`) |
| **Safety & Storage Kernel (`src/server/safety/` etc.)** | `9` modules in `src/server/safety/` + `chief-executor.js` (MD5 checksum locked) | `O_EXCL` cross-process atomic locks; compound/inline/symlink/quote-backslash de-obfuscation; `[REDACTED]` scrubbing |
| **Extension Bus & Long-Run Hygiene (`src/server/extensions/` etc.)** | `extension-bus.js`, `mission-store.js`, `chief-stt.js`, `hygiene-cold-compact.js`, `hygiene-subagent-retire.js` | Pipe A/B isolation, decoupled Task Lines, Open STT routing, KV-safe Cold-Resume Compact, and non-destructive subagent archiving |

Chief and Router can ask Advisor for an independent review and return a single recommendation to the lead. Use the `before_plan`, `stuck` or `before_done` intent on `chief_router`. Both models see the same summary of board tasks, native team dependencies, subagents and Monitor jobs. Unavailable services are marked explicitly. Detail lists prioritize blocked and active work.

Include the delegated `taskId` when requesting a review. A blocking verdict prevents `report_task` from completing that task. After a fix, submit the same `taskId` with `intent="before_done"` and verification `evidence`. Only explicit Advisor approval clears the hold. Chief weighs ordinary suggestions. An unscoped final review does not freeze unrelated tasks.

The composer starts on one line in all five themes. Buttons move closer together in narrow panels. Use Router for coordination and Advisor for a second opinion. Advisor can ask one factual question with its advice. The lead receives it on the next active step, with at most one reminder before expiry. It never wakes an idle lead. Reply through the original channel with the inquiry ID. `chief_board` replies, support requests and task reports are also available.

| Tool Name | Purpose | Common actions or modes |
| :--- | :--- | :--- |
| `chief_router` | Route work, coordinate, request support, report completion and answer inquiries | `route`, `request`, `support`, `report_task`, `reply_inquiry` |
| `chief_advisor` | Get a read-only review with optional images and three context tiers, or answer a fact check | `consult`, `reply_inquiry` |
| `chief_board` | Task flow, cold archive search/pull, peer/chief requests, wall queries, compaction | `graph.plan`, `task.update`, `archive.search`, `archive.pull`, `wall.list`, `context.compact` |
| `chief_memory` | Session hot items (`decisions`, `progress`, `verify`, `risks`) | `list`, `get`, `add`, `update`, `remove` |
| `chief_boundaries` | Global `📌` redlines, must-do checks (`allowed`), and notes | `get`, `set`, `add`, `pin`, `remove` |
| `chief_handoff` | Preview and emit self-contained cross-session Markdown handoff packets | `preview` / session handoff |

</details>

---

<!-- auto:metrics:readme-en-release-bottom -->

[v4.0.2 release notes](https://github.com/gluztm/dsh-chief/releases/tag/v4.0.2) · [Changelog (`CHANGELOG.md`)](CHANGELOG.md) · [Security Policy (`SECURITY.md`)](SECURITY.md)

<!-- /auto:metrics:readme-en-release-bottom -->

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
