<div align="center">

# DSH Chief (`dsh-chief`)

**Task coordination and delivery for DeepSeek Harness** · <!-- auto:metrics:readme-en-ver -->`v4.1.0`<!-- /auto:metrics:readme-en-ver -->

[![dsh.so Verified](https://cdn.dsh.so/badge/dsh-chief.svg)](https://www.dsh.so/artifact/dsh-chief/) [![npm version](https://img.shields.io/npm/v/dsh-chief?color=cb3837&style=flat-square)](https://www.npmjs.com/package/dsh-chief) [![GitHub Release](https://img.shields.io/github/v/release/gluztm/dsh-chief?color=2563eb&style=flat-square)](https://github.com/gluztm/dsh-chief/releases) [![CI](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml/badge.svg)](https://github.com/gluztm/dsh-chief/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-f87171?style=flat-square)](LICENSE)

[Install](#installation) · [Architecture and tests](docs/ARCHITECTURE.md) · [Security](SECURITY.md) · [简体中文](README.md)

<a href="https://www.bilibili.com/video/BV1q3Suz8EGg/" title="▶ Watch the 4K60 demo · Bilibili"><img src="assets/hero-banner.webp?v=4.0.0-xmas" alt="DSH Chief 4.0 · Say what you want. Get something you can use. A glass orca in a Santa hat and red scarf leaps out of an input bar, bringing a web page, a chart and a checklist." width="76%" /></a>

**[▶ Watch the 4K60 demo · Bilibili](https://www.bilibili.com/video/BV1q3Suz8EGg/)**　·　[Interactive guide](https://gluztm.github.io/dsh-chief/visual-guide.html)

</div>

<a id="interface-at-a-glance"></a>

## Interfaces

<table>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/02-v4-simple-stage-deliverables.png"><img src="assets/readme/v4-simple-stage.webp?v=4.0.3" width="100%" alt="v4.0 Simple Mode active stage & deliverables (Dark Glass)" /></a><br />
<b>Simple · Open delivered files</b>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/05-expert-tasks-and-collab.png"><img src="assets/screenshots/05-expert-tasks-and-collab.png?v=4.0.3" width="100%" alt="v4.0 Expert Mode task flow, board and collaboration tab" /></a><br />
<b>Expert · Trace delegated tasks</b>
</td>
</tr>
</table>

<sub>Click either screenshot to enlarge. Examples use demo data and include development builds.</sub>

<details>
<summary>Welcome screen, voice, themes and expert tools</summary>

<table>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-simple-welcome.webp"><img src="assets/readme/v4-simple-welcome.webp?v=4.0.3" width="100%" alt="v4.0 Simple Mode welcome page (Dark Prism, draggable compass, Collab/Away cards, 2 direct voice buttons)" /></a><br />
<b>Simple Full-Page Welcome (Dark Prism)</b><br />
<sub>Draggable compass · Collab/Away cards · Direct dictate & voice buttons · 3-role models</sub>
</td>
<td width="50%" align="center">
<a href="assets/readme/v4-ios-voice-mode.webp"><img src="assets/readme/v4-ios-voice-mode.webp" width="100%" alt="v4.0 Classic iOS frosted wave voice overlay & anytime voice settings" /></a><br />
<b>Classic iOS Frosted Wave Voice & Settings</b><br />
<sub>5-layer silk wave overlay · Switch DeepSeek / Local OS / Cloud TTS & STT anytime</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/readme/v4-five-themes-daylight.webp"><img src="assets/readme/v4-five-themes-daylight.webp?v=4.0.3" width="100%" alt="v4.0 Five themes daylight optical wave comparison" /></a><br />
<b>Five Themes · Daylight Optical Waves</b><br />
<sub>Prism / Slate / Glass / Linen / Class</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/06-expert-archives-and-desktop.png"><img src="assets/screenshots/06-expert-archives-and-desktop.png?v=4.0.3" width="100%" alt="v4.0 Expert Mode project archives and Cognitive Desktop" /></a><br />
<b>Project Vaults & 2,400T Cognitive Desktop</b><br />
<sub>Pinned essentials in context · Zero-byte drawer pull on demand</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<a href="assets/screenshots/07-expert-memory-and-profile.png"><img src="assets/screenshots/07-expert-memory-and-profile.png?v=4.0.3" width="100%" alt="v4.0 Expert Mode memory store and user profile" /></a><br />
<b>Memory & Profile (Expert Mode)</b><br />
<sub>Global and project memory · Snapshots & map curation</sub>
</td>
<td width="50%" align="center">
<a href="assets/screenshots/08-expert-safety-walls-and-tiers.png"><img src="assets/screenshots/08-expert-safety-walls-and-tiers.png?v=4.0.3" width="100%" alt="v4.0 Expert Mode guard walls and permission tiers" /></a><br />
<b>Guard Walls & Permission Tiers</b><br />
<sub>Pre-execute hard blocks · Locked rules & tiered approval</sub>
</td>
</tr>
</table>

- **Classic iOS wave voice**: The composer has two buttons. **Record Audio** turns speech into text in the input box, and **Voice Mode** (`Alt+V`) lets you talk to Chief directly. A 5-layer glowing wave overlay follows your theme and light or dark mode, and a corner sheet switches between DeepSeek, local OS and OpenAI-compatible speech engines at any time.
- **Fuzzy wake word for any Chinese character**: A zero-dependency pinyin engine with **394** verified GB2312 syllable boundaries covers flat and retroflex initials, front and back nasals, `n/l/r`, `f↔h` and English near-matches, so the wake word still works when speech recognition picks a homophone. Guardrails against false triggers remain.
- **Five themes with brand compasses**: Prism, Slate, Glass, Linen and Class, each in light and dark. Moving the mouse sends optical ripples across the background. A Christmas snow scene retires automatically after January 4, 2027.
- **Friendly to modest hardware**: The background canvas is capped at 1.25x resolution, idle animation drops to 20 fps, quiet themes sleep at 0 fps, and frosted-glass blur radii are tighter.
- **Three-role model settings**: Set the Main, Router and Advisor models and thinking depth in one dialog at the bottom of the composer.

</details>

From sidebar to dual interfaces · [Five generations of Chief](docs/EVOLUTION.en.md)

<div align="center">
  <!-- auto:metrics:readme-en-evo-gif --><img src="assets/evolution-roadmap-en.gif?v=4.1.0" alt="dsh-chief v1.0 to v4.0 five-era architecture evolution animation" width="92%" /><!-- /auto:metrics:readme-en-evo-gif -->
</div>

## Why Chief

Continue a task across DeepSeek Harness (DSH) chats. The main chat executes the work, subagents take delegated tasks, and an advisor reviews the result. Simple Mode shows deliverables. Expert Mode exposes the steps behind them.

| Question | How Chief handles it |
| --- | --- |
| Can I start a fresh chat? | A [task line](src/server/board/mission-store.js) keeps the goal and progress across chats. |
| Did a finished job deliver anything? | The [Waiting Center](src/server/board/waiting-center.js) tracks job exit, worker delivery, review and acceptance separately. |
| What happens after a blocked review? | The [advisor](src/server/core/advisor-consult.js) records the reason against the task. Submit evidence with the same task ID after the fix. |
| Can I revise an earlier result? | The [library](src/server/core/result-library.js) keeps snapshots of structured results for rollback and branching. |

<!-- auto:metrics:readme-en-release-top -->

[v4.1.0 release notes](https://github.com/gluztm/dsh-chief/releases/tag/v4.1.0) · [Changelog](CHANGELOG.md) · [Security Policy (SECURITY.md)](SECURITY.md)

<!-- /auto:metrics:readme-en-release-top -->

<a id="quick-start-30s"></a>

## Installation

1. **Install the plugin** (search **`dsh-chief`** in the [DSH Plugin Market](https://www.dsh.so/artifact/dsh-chief/)). The commands below require the CLI installed by the desktop app. The standalone npm CLI cannot manage the desktop profile. For the web profile, replace `desktop` with `web`.
   ```bash
   dsh plugin --profile desktop add dsh-chief
   ```
2. **Open Chief**: Reload or restart DSH and select **DSH Chief** in the top-right corner. It opens in the full-page Simple Mode. Chief only works in chats where you enable it; your other chats are unaffected.
3. **Make your first request**: Describe the result you want on the welcome screen and send it. A new chat starts automatically. Sending makes a model request and uses tokens.
4. **Switch when you need to**: Choose **Collab Mode** or **Away Mode** on the welcome screen. For the full engineering workbench (task lines, boards, notes, memory, guard walls and more), open **More options → Switch to Expert** in the top-right corner. Switching modes changes only the interface, never your permissions.

| DeepSeek Harness (DSH) Version | Panel / Board / Vaults / Safety Gate | Named Subagent Tree (`task.dispatch` / `team.*`) | Notes |
| :--- | :---: | :---: | :--- |
| **`>= 0.2.2-rc.5` (incl. `0.2.3+` / `0.3.x` / `0.4.0-rc.1` / `0.4.0-rc.2`)** | Full support | Full support | Adapted for Cordis 4.2/4.3 (`:` service keys), Workspace v3 environments, session title sync, `job/detached` & attached foreground filtering, 3-generation fail-closed HTTP guards, reload-safe sidebar tabs, native dialogs |
| `0.2.2-rc.2 ~ 0.2.2-rc.4` | Full support | Full support | Native subagent name resolution and `tools/pre-execute` hooks |
| `0.2.0 ~ 0.2.2-rc.1` | Panel works | Upgrade notice | Safely restricts unsafe `team.*` calls and prompts host upgrade |

<details>
<summary>More Install Options (GitHub / Release Tarball), Guard Wall Packs & External Dispatch</summary>

<!-- auto:metrics:readme-en-tarball -->

```bash
# Install directly from GitHub main
dsh plugin --profile desktop add github:gluztm/dsh-chief

# Install v4.1.0 prebuilt Release tarball
dsh plugin --profile desktop add https://github.com/gluztm/dsh-chief/releases/download/v4.1.0/dsh-chief-4.1.0.tgz
```

<!-- /auto:metrics:readme-en-tarball -->

- **Guard Wall preset packs on demand**: Open **DIY Workshop → Community → Guard Walls** to install packs. Manage scope (`Global / Project / Paused`) or remove local rules anytime without disabling built-in mistake protection.
- **Direct Codex dispatch**: Dispatching to local Codex CLI from the Collab tab defaults to **read-only mode** and refuses sends if an older host does not declare read-only support. Check **Allow file edits** explicitly when writes are needed, and check the run log before retrying if an outcome is unclear.

</details>

## Permissions, cost and data

- **Permissions** · Chief is enabled per chat by default. Collab Mode asks before key writes and dispatches. Use Halt in the composer to interrupt background work.
- **Cost** · Both execution and advisor review use model quota. Away Mode has no default call or token cap. Set limits in Expert Mode.
- **Data** · Chief stores state under `~/.dsh/chief/` by default. Remote models receive context included in requests. Voice processing depends on the selected provider. A fail-closed `dsh.dataDirs` v2 allowlist exposes only pure knowledge and project archives to tools like `dsh-config-manager`, strictly excluding credentials, guard walls, and read-only audit logs (use the built-in `.chief-bundle.zip` flow for redacted config migration). See [security boundaries](SECURITY.md).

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

<details>
<summary>Example workflow · fixing pagination</summary>


Take a pagination bug. All you say is "The last page is missing. Fix it and add a test."

| Stage | What you see | What happens behind the scenes |
| :--- | :--- | :--- |
| Received | Confirming the problem | Binds the chat, project and request |
| Build | Reproduced the missing last page, fixing it | Moves on real test results; parallel subtasks are counted separately |
| Decision | Needs to edit one file and run tests | Lists the file and command; you can approve, decline or add context |
| Review | Verifying the fix | The advisor checks the actual diff, exit codes and regressions, and redoes only what failed |
| Delivered | Fix notes and test results | Diff and verification evidence expand on demand; diagnosis-only work is marked "awaiting approval" |

</details>

## Architecture and verification

Trace task lines, delegation receipts, reviews and version history in the [implementation and test index](docs/ARCHITECTURE.md). See the [contribution guide](CONTRIBUTING.md) for test commands and [public contracts](docs/contracts/README.md) for extension interfaces.

## Chief 4.x · From request to revision

### One task, two views

Start in Simple Mode and follow the request through review and delivery. Switch to Expert Mode to inspect a blocked step or check the review record. Both views share task state. Switching views leaves permissions unchanged.

### Delivery and version history

For a report delivered as an HTML page and a Markdown summary, open either file from the delivery card. To change the layout, ask Chief to move the revenue chart above the fold and keep the summary intact.

Open the library at the top right to see this session’s collection. Add a delivered file from its menu. The library stores its path and metadata. Removing the entry leaves the original file intact. For structured results saved in the [library](src/server/core/result-library.js), compare revisions, roll back or branch from an earlier snapshot. You can keep the original report and develop a presentation version alongside it.

Choose **Main chat** to see recent replies and actions. After delivery, expand **Activity and timing** to review the steps.

Open **Usage & settings** or **Cost & settings** on the progress card to check context usage, generation speed and the token mix, or change the model and reasoning effort. With advisor review enabled, choose **Review now** in the advisor tab for a manual check.

Open **Rates and details** to refresh prices or disable automatic updates. Viewing progress for official Flash or V4 Pro API models checks [DeepSeek pricing](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) in the background when rates are over six hours old. Offline estimates use cached or bundled rates, with Beijing time bands and 2026–27 holiday calendars. Custom CNY rates per million tokens apply locally across sessions for the same provider and model. Changes apply from sync or save time.

Reported charges take priority. Plan equivalents appear separately. Estimates (≈) use uncached input, cache hits and output. Requests without reliable usage or applicable rates are excluded. Check your provider’s invoice for actual charges.

<details>
<summary>Sessions, safety checks, emergency stop and glossary</summary>

- **Will it block paths in normal chats I never enabled?** Never. New chats start unenabled—no prompt injection, no file writes, and no pre-execute blocks unless you enable a session (or turn on global auto-enable in `⚙️ Settings`).
- **What do the guards cover?** When enabled, guard checks inspect known destructive commands and sensitive paths. Process isolation and file permissions depend on the host and OS. See [security policy](SECURITY.md).
- **How do I stop it immediately?** Click the red `⏹ Halt` button on the composer bar to abort all background drivers right away, or switch to `⏸ Off`.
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
<summary>Modular Architecture, 6 Model Tools & Local Security Controls (v4.0)</summary>

<!-- auto:metrics:readme-en-arch-summary -->

`v4.1.0` ships with **zero external npm dependencies, acyclic modules, and zero `export let`** (`124` server modules + `index.js`, `157` client modules, `38` loopback routes, `6` model tools). See **[Architecture (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md)**, **[Evolution (`EVOLUTION.en.md`)](docs/EVOLUTION.en.md)**, and **[Public Contracts (`docs/contracts/`)](docs/contracts/README.md)**.

<!-- /auto:metrics:readme-en-arch-summary -->

| Layer | Module Scope | Key Boundaries & Guarantees |
| :--- | :--- | :--- |
| **Frontend (`src/client/`)** | <!-- auto:metrics:readme-en-client-count -->`157` modules<!-- /auto:metrics:readme-en-client-count --> (incl. `simple/` dual-track workbench, 5-theme `v3/` with optical `wave-field`/`wave-holiday`, `voice-phonetics` fuzzy wake word, `voice-quick-settings`, `compass` system, classic iOS wave voice overlay, zero-dep `markdown`) | Full-page Simple & sidebar Expert modes; 38 same-origin loopback routes (3-tier fail-closed `401/403`) |
| **Safety & Storage Kernel (`src/server/safety/` etc.)** | `9` modules in `src/server/safety/` + `chief-executor.js` (MD5 checksum locked) | `O_EXCL` cross-process atomic locks; compound/inline/symlink/quote-backslash de-obfuscation; `[REDACTED]` scrubbing |
| **Extension Bus & Long-Run Hygiene (`src/server/extensions/` etc.)** | `extension-bus.js`, `mission-store.js`, `chief-stt.js`, `hygiene-cold-compact.js`, `hygiene-subagent-retire.js` | Pipe A/B isolation, decoupled Task Lines, Open STT routing, KV-safe Cold-Resume Compact, and non-destructive subagent archiving |

Chief and Router can ask Advisor for an independent review and return a single recommendation to the lead. Use the `before_plan`, `stuck` or `before_done` intent on `chief_router`.

Include the delegated `taskId` when requesting a review. A blocking verdict prevents `report_task` from completing that task. After a fix, submit the same `taskId` with `intent="before_done"` and verification `evidence`. Only explicit Advisor approval clears the hold. Chief weighs ordinary suggestions. An unscoped final review does not freeze unrelated tasks.

Use Router for coordination and Advisor for a second opinion. Advisor can ask one factual question with its advice. The lead receives it on the next active step, with at most one reminder before expiry. It never wakes an idle lead. Reply through the original channel with the inquiry ID. `chief_board` replies, support requests and task reports are also available.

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

[v4.1.0 release notes](https://github.com/gluztm/dsh-chief/releases/tag/v4.1.0) · [Changelog (`CHANGELOG.md`)](CHANGELOG.md) · [Security Policy (`SECURITY.md`)](SECURITY.md)

<!-- /auto:metrics:readme-en-release-bottom -->

---

## Contributors

| Contributor | Role |
| :--- | :--- |
| [gluztm](https://github.com/gluztm) | Project creator and maintainer, product design, 4.x direction and README editorial lead |
| [Gemini](https://github.com/gemini-code-assist) | Multi-round relay core engineering, full-plugin security audit & `src/server/safety/` kernel, CI gates, live desktop verification, and theme style reference |
| [Codex](https://github.com/codex) | Multi-round relay modular split, R9 UX polish, concurrency stress tests, red-team audits, and theme style reference |
| [Claude](https://github.com/claude) | Multi-round relay security review, plain-language docs & UI copy overhaul, sandbox E2E polish, and theme style reference |
| [deepseek-ai](https://github.com/deepseek-ai) | DeepSeek Harness host runtime, SuperAgent support, and preset theme style reference |

---

## License

Licensed under **[GNU Affero General Public License v3.0 (`AGPL-3.0-only`)](LICENSE)**.
