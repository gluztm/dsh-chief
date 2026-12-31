# How `dsh-chief` Evolved: From a Right-Sidebar Notepad to a Multi-Agent Voice Hub

[简体中文 (`EVOLUTION.md`)](EVOLUTION.md) · [Back to README (`README.en.md`)](../README.en.md) · [Changelog (`CHANGELOG.md`)](../CHANGELOG.md) · [Architecture (`ARCHITECTURE.md`)](ARCHITECTURE.md)

---

If you check `dsh-chief`'s CSS classes, almost all of them start with `dnb-`. On line 119 of `runtime-hooks.js`, there is still a migration helper that moves legacy shared boards into per-session boards.

`dnb` stands for **DSH Notebook**.

What now runs as <!-- auto:metrics:evo-en-lead -->**124 backend modules (9 in `safety/`) + 157 frontend modules + 38 same-origin loopback routes**<!-- /auto:metrics:evo-en-lead -->—handling full-page Simple / sidebar Expert dual-track UI, auto-chat creation and deliverable workbench, compass visual identity, Obsidian Prism-grade restrained optical wave field, cross-chat Task Lines (`Continue in New Chat`), Waiting Center and 4-node delegation receipts, Open STT 5+1 routing & separate wake lane, DIY Workshop with video wallpapers, 6-channel mobile pager, five fixed-order themes with unified light/dark tactility, 3-domain safe migration, zero-dep native Markdown rendering, KV-safe Cold-Resume Compact, non-destructive subagent archiving, the 15-event satellite extension bus with frozen public contracts, L0 standalone advisor consultations, trustworthy memory evolution (`M-1`–`M-5`) with light SOP distillation, and a positive-allowlist pre-execute safety gate—started from a much simpler goal: hang a notepad in the right sidebar of DeepSeek Harness (DSH), backed by one shared JSON file, so the AI stops forgetting context mid-task.

From `v1.0.0` on November 14, 2026 through <!-- auto:metrics:evo-en-span -->`v4.1.0`<!-- /auto:metrics:evo-en-span -->, `CHANGELOG.md` tracks changes release by release. This page steps back to explain what broke at each stage and why the code looks the way it does today.

---

## Architecture Evolution (`v1.0` → `v4.0`)

<div align="center">
  <!-- auto:metrics:evo-en-gif --><img src="../assets/evolution-roadmap-en.gif?v=4.1.0" alt="dsh-chief architecture evolution animation" width="920" /><!-- /auto:metrics:evo-en-gif -->
</div>

```mermaid
flowchart TD
  S0["Early Idea (dnb- / notebook)\nRight-sidebar scratchpad backed by one JSON file"]
  S1["Stage 1 · v1.0.0 ~ v1.1.0\nRead-Only Sidekick: Cold Vaults + Pre-Compaction Save\n8 source files · Does not touch workspace files"]
  S2["Stage 2 · v1.2.0 ~ v1.2.1\nExecutor Tools, 4 Permission Tiers & 6-Stage Security Gate\n10 source files · client.js grows to 16,749 lines"]
  S3["Stage 3 · v1.3.0\nSplit Oversized Files, Add O_EXCL Locks & CI Guardrails\n29 backend + 16 frontend modules · Zero external deps"]
  S4["Stage 4 · v1.4.0\n9-Module Safety Kernel at tools/pre-execute\nMain chat edits code; Chief plans, reviews, and guards"]
  S5["Stage 5 · v1.5.0 ~ v1.6.0\nToken & Spend Limits: 2,400-Token Desktop + 5 Tabs\nSVG Flow Canvas · Hard Budget Breaker · Away Alerts"]
  S6["Stage 6 · v1.7.0 ~ v1.7.1\nMain Tab + Local Codex/Claude + Opt-In Sessions\nSafety Guard Toggles & False-Positive Fixes · Unified 2-Concept Guards"]
  S7["Stage 7 · v1.8.0\nBuilt-in 5-Skin Themes + Bento Beam Flow + Collab 2.0 (Gemini CLI)\nGlobal Chief Naming · Live GitHub Star Sync"]
  S8["Stage 8 · v1.9.0\nChief-Only Memory Studio (2D/3D Starfield + External Bridge) + DIY Themes\nDefault Left Rail · Guard Wall Presets v2 · 21 Live-QA Fixes"]
  S9["Stage 9 · v2.0.0\nVoice Chief Alerts & Wake + 6-Channel Mobile Pager + Multi-Origin Theme Sync\nBilingual BM25 / Rollback / WikiLinks · 3-Protocol Embedding · 53 + 48 modules"]
  S10["Stage 10 · v2.1.0\nV3 Four Distinct Layouts + Non-White Light + Community/DIY Palette Decoupling\nDream Roam 2.0 Topic Wikis · Memory Precipitation · Denoised Pre-Roll Wake · 53 + 57"]
  S11["Stage 11 · v2.2.0\n30-Item Audit Hardening · Live Model Follow · Orthogonal V3 Voice Stage\nHost Frosted Glass · Native settings.section · Widescreen Workbench · 53 + 59"]
  S12["Stage 12 · v2.3.0\nQuiet Defaults & Slim Topbar · 3-Tier Pat Chatter · Persistent Cognitive Desktop\nConstructive Advice & Anti-Overblocking · L0 chief.consult · 12 Splits -> 64 + 80"]
  S13["Stage 13 · v2.4.0\nStandalone L0 Advisor chief_advisor · Support Requests · Interruptible 2-Surface Progress\nZero-Cache GitHub Star Sync · Prefix-Cache Pinning (PR #10 / ADR-02) · 66 + 80"]
  S14["Stage 14 · v2.5.0\n3-Domain Safe Migration · Blocker Dock & Quote-to-Steer · Alt+K Command Palette\nZero-Dep Native Markdown · 5-Theme Dark/Light Tactile Parity · 70 + 85"]
  S15["Stage 15 · v2.6.0\nLong-Run Hygiene (2-Way Controls / Cold Compact / Subagent Retire / Divider) · Ext Bus v1\nSingle-Pass Glass GPU Fix · DSH 0.2.3+ Auth · Non-Intrusive Long-Run Polish · 74 + 87"]
  S16["Stage 16 · v3.0.0\nSimple/Expert Dual UI · Task Line Handoff (ADR-08) · Open STT 5+1 (ADR-09)\nFrozen Public DIY Contracts (docs/contracts) · Guard-Wall Card Overhaul · 76 + 92 + 38 API"]
  S17["Stage 17 · v3.1.0\nCross-Window Single-Reply & Receipts · H1-H7 Hardening (Mutation Audit/Provenance/3-Pool Budget)\nDSH 0.3.0-rc.2 Lazy Compaction Loader · Global 3-State Star · 79 + 93"]
  S18["Stage 18 · v3.2.0\nTrustworthy Memory M-1~M-5 (Truth/Index Split/Soft Archive/Dream 3.0/Light SOP/Fix 60-Cap)\n7-Round Red-Team Positive Shell Allowlist · Explicit SECURITY.md Boundaries · 83 + 93 + 38 API"]
  S19["Stage 19 · v3.3.0\nRead-Only Host Monitor ctx.jobs / agentTeams · Tighter-Only .dsh-chief.json Policy\nCollab Guardrails · Dual-Model Routing & Receipt Ledger"]
  S20["Stage 20 · v3.4.0\nWaiting Center & 4-Node Delegation Receipt State Machine\n6 Hard Invariants · Explicit Restart Reconciliation (unknown)"]
  S21["Stage 21 · v4.0.0\nSimple Full-Page / Expert Sidebar Dual Track · Compass Identity · iOS Wave Voice & Fuzzy Wake\nAuto-Create Chat & Deliverable Workbench · 120 Server + 154 Client · Full Gates Green"]
  S22["Stage 22 · v4.0.1 ~ v4.0.3\nField Hotfixes, State Cold-Archiving & Automated Doc-Metrics Gate\n121 Server + 154 Client + 38 API · Zero-Dep client.js Trim"]
  S23["Stage 23 · v4.0.4 ~ v4.1.0\nUsage, deliverables and Wiki retrieval"]

  S0 --> S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10 --> S11 --> S12 --> S13 --> S14 --> S15 --> S16 --> S17 --> S18 --> S19 --> S20 --> S21 --> S22 --> S23
```

### Size and Focus by Stage

| Stage | Versions & Dates | Code Structure | Primary Role | Core Problem Solved |
| :--- | :--- | :--- | :--- | :--- |
| Stage 1 | `v1.0.0` – `v1.1.0`<br>Nov 14 – 15 | 8 source files<br>(`client.js` 10,607 lines) | Sidebar scratchpad & co-pilot | `/compact` wiped verified paths and errors; always-on memory plugins wasted tokens |
| Stage 2 | `v1.2.0` – `v1.2.1`<br>Nov 16 – 17 | 10 source files<br>(`client.js` 16,749 lines, `chief.js` 8,008 lines) | Permission-gated assistant | Once Chief had shell/file tools, unrestricted access was risky while full lockdown was useless |
| Stage 3 | `v1.3.0`<br>Nov 18 | 29 backend + 16 frontend modules<br>(0 external npm deps) | Modular & concurrency base | 16K-line files were fragile; concurrent writes hit Windows locks; obfuscated commands slipped checks |
| Stage 4 | `v1.4.0`<br>Nov 19 | 38 backend (9 safety) + 16 frontend | Pre-execute gate across agents | Old checks only watched Chief itself, missing `@lead` & subagents; high-tier Chief hijacked edits |
| Stage 5 | `v1.5.0` – `v1.6.0`<br>Nov 20 – 21 | 38 backend + 20 frontend<br>(5 tabs + top gear) | Token & away-run control | Scattered switches hid token spend; archive growth risked bloating prompts; overnight runs needed hard caps |
| Stage 6 | `v1.7.0` – `v1.7.1`<br>Nov 22 – 23 | 44 backend (9 safety) + 39 frontend | Opt-in multi-agent hub | Narrow sidebar cramped team graphs; local `Codex` / `Claude Code` worked in silos; plain chats hit global hooks |
| Stage 7 | `v1.8.0`<br>Nov 24 – 25 | 45 backend (9 safety) + 39 frontend | Collab 2.0 & Theme System | View clutter around Org Tree; external CLIs lacked live streams & chaining; UI needed adaptive skins |
| Stage 8 | `v1.9.0`<br>Nov 26 | 50 backend (9 safety) + 45 frontend | Chief Memory Studio & DIY | Chief lacked persistent isolated memory/profile; external memory connectors needed one clean bridge |
| Stage 9 | `v2.0.0` – `v2.0.1`<br>Nov 27 – 28 | 53 backend (9 safety) + 48 frontend | Voice Pager & Anti-Spin Hotfix | Unattended blocks went unseen; archives lacked BM25/links/rollback; strong-intervention blocker halts hardened |
| Stage 10 | `v2.1.0`<br>Nov 30 | 53 backend (9 safety) + 57 frontend | V3 Four-Layout UI & Dream Wiki 2.0 | Themes only swapped colors, Community Palettes/DIY reset layouts, white light glared, Memory vs Archives blurred, and STT needed noise gating |
| Stage 11 | `v2.2.0`<br>Dec 1 | 53 backend (9 safety) + 59 frontend | Audit Hardening, Live Follow & Native UI | Hardened 30 audit findings (symlink/relative `.env`, SSRF, replay/tamper/session-isolation, live model follow, Chinese-comma steps, `summary+points` archive); added V3 Voice Stage, frosted glass, and `settings.section` |
| Stage 12 | `v2.3.0`<br>Dec 4 | 64 backend (9 safety) + 80 frontend | Anti-Overblocking, Advisor Consult & Modularity | Slimmed noisy header, eliminated TTS overlap & DSH `0.2.2-rc.5` compact-stream stalls, fixed overly restrictive AI bounds & false bare `credentials` blocks, shipped L0 `chief.consult` with 4-checkpoint self-check & rate limits, persistent Cognitive Desktop tuning, and 12 giant-file splits |
| Stage 13 | `v2.4.0`<br>Dec 7 | 66 backend (9 safety) + 80 frontend | Standalone Advisor & Prefix-Cache Guard | Needed `chief_advisor` outside board mutations (3 context tiers, vision passthrough, support requests); dynamic system prompts and host `runtime-context` broke KV prefix cache (absorbed PR #10 / ADR-02); Star needed zero-cache verification |
| Stage 14 | `v2.5.0`<br>Dec 9 | 70 backend (9 safety) + 85 frontend | 3-Domain Migration, Productivity & Native Markdown | Machine migration & diagnostics lacked redacted 3-domain bundles (`.chief-bundle.zip` / 3 rollback slots); steering, keyboard flow & rich card typography lagged; 5 themes had unharmonized raw surfaces across light/dark modes |
| Stage 15 | `v2.6.0`<br>Dec 10 | **74 backend (9 safety) + 87 frontend** | **Long-Run Hygiene, Extension Bus & Polish** | Multi-hour runs bloated context or hurt warm caches (2-way controls, KV-safe Cold Compact + `noop` cooldown, subagent retirement); satellite plugins needed a <=40KB dual-pipe bus; Chromium ANGLE dropped multi-layer blurs; DSH `0.2.3+` auth changes (Issue #11) & 2h live UX gaps |
| Stage 16 | `v3.0.0`<br>Dec 13 | 76 backend (9 safety) + 92 frontend | Simple/Expert Dual UI, Task Lines, Open STT & Open Contracts | Continuing long work in a new chat previously dropped boards, vaults & Chief logs, and STT was bound to built-in engines; decoupled Task Lines (`Continue in New Chat` with read-only archival and zero native JSONL mutation), opened 5+1 STT & separate wake engine, added Simple/Expert dual UI, DIY Workshop & per-project `MEMORY.md` isolation, flattened merged guard-wall titles & redesigned wall cards, and froze `docs/contracts/` |
| Stage 17 | `v3.1.0`<br>Dec 16 | 79 backend (9 safety) + 93 frontend | Cross-Window Receipts & H1–H7 Reliability Hardening | Cross-window duplicate prompts & missing rework action; test-mutation tampering & cross-project pass spoofing; pool contention starving final gate & delayed halt; DSH `0.3.0-rc.2` compaction summary loader & persistent GitHub Star (merged `3.0.1-rc1` + H1–H7) |
| Stage 18 | `v3.2.0`<br>Dec 17 | 83 backend (9 safety) + 93 frontend | Trustworthy Memory, Light SOP & Hardened Security Boundaries | Landed `M-1`–`M-5` memory evolution (truth/index separation, soft archive, `min-max`+MMR fusion, anti-hallucination lifecycle decay, Dream 3.0 atomic rollback, light `slot: sop:*` SOP cards, cross-window `advisoryHint` reuse & zero-key Ollama vector bridge), fixed the 60-item list truncation bug, tightened shell safety to a positive allowlist over 7 cross-audit rounds, and clarified OS/host boundaries in `SECURITY.md` |
| Stage 19 | `v3.3.0`<br>Dec 19 | Dual-model lanes + read-only Monitor / Teams | Dual-Model Review & Host Read-Only Integration | Established daily Router (`chief_router`) × read-only Advisor (`chief_advisor`) slots with 4-source snapshot holds; added read-only host Monitor (`ctx.jobs`) and `agentTeams` integration, tighter-only `.dsh-chief.json` policy, collab guardrails, and control-epoch halts |
| Stage 20 | `v3.4.0`<br>Dec 20 | Waiting Center + 4-node receipts | Delegation State Machine & Reconciliation | Separated job end, delivery, review end, and accept/reject into four nodes with six hard invariants, version-bound late receipts (ledger-only), explicit `unknown` restart reconciliation, and automatic event log compaction |
| Stage 21 | `v4.0.0`<br>Dec 24 | 120 backend (9 safety) + 154 frontend + 38 API | **One Entry, Finished Results (Dual-Track Rebuild)** | Rebuilt the front end from task-management panels into a full-page Simple input box and result stage while keeping the full 3.x workbench in Expert Mode (sidebar); enforced Poteto Gates 1–8; shipped classic iOS 5-layer wave voice, full-Unicode fuzzy wake word, five themed compasses with optical waves, and lower GPU/CPU footprint |
| Stage 22 | `v4.0.1` – `v4.0.3`<br>Dec 24 – 25 | **121 backend (9 safety) + 154 frontend + 38 API** | **Field Hotfixes, Cold-Archiving & Gate Hygiene** | Fixed elapsed timers & anchored deliverable menus, prioritized advisor vision frames, added `state-archive.js` cold-archiving & circular topology focus rings; introduced `sync-doc-metrics.mjs` CI gate, wired orphaned tests, and compacted `client.js` without external deps |
| Stage 23 | `v4.0.4` – `v4.1.0` | 124 backend (9 safety) + 157 frontend + 38 API | **Session usage, results and memory** | Restored automatic Wiki updates, protected manually edited notes, and improved topic ranking. The home page shows usage, reported and estimated costs and files. The migration manifest lists eight data areas. |

---

## 1. From a Sidebar Notepad to a Co-Pilot (`v1.0.0` → `v1.1.0`)

Anyone running long coding tasks with an AI runs into the same three headaches:

- Around turn 80, context fills up and `/compact` runs. Verified paths, port numbers, and stack traces disappear into a short summary, so the model reads the repo again from scratch.
- Several subagents work in parallel across separate tabs, and checking who stalled means clicking into each one.
- Typical memory plugins inject dozens of stale notes into the system prompt every turn, burning tokens and distracting the model.

`v1.0.0` targeted those three points from the right sidebar without modifying the main chat flow:

1. **Cold-Stored Archive Cabinets**: Notes lived in a four-layer archive (`Drawers -> Dossiers -> Points -> Details`). Sealed notes injected **0 bytes** into prompts and loaded only when explicitly pulled or searched.
2. **Human-Controlled Cadence & Billing Channels**: Default mode was `⏸ On-Demand` with zero background LLM calls. Manual Chief requests matched the session's exact `provider/model` channel so subscription routes did not accidentally fall back to pay-per-token billing.
3. **Save Before Compacting (`v1.1.0`)**: Right before `/compact` ran, Chief wrote active paths, commands, and findings to disk, verified the write, and then triggered compaction.

`v1.1.0` also resolved the first real compatibility bug (`Issue #1`): older DSH builds lacked the refactored subagent APIs and threw at runtime. Adding `probeSubagentSupport` let older hosts mount the panel cleanly while blocking unsupported dispatches with clear upgrade guidance.

At that stage, the notepad could watch and record, but still **could not run actions**. Even checking a quick file or triggering compaction required copy-pasting back and forth.

---

## 2. Adding File and Shell Tools, Then Adding Permission Limits (`v1.2.0` → `v1.2.1`)

`v1.2.0` added a built-in executor (`chief-executor.js`).

Typing plain instructions into the sidebar composer allowed Chief to read workspace files, search directories, organize archives, and trigger **Smart Compact** (even waking dormant sessions when host services isolated direct compaction). Storage expanded into three isolated vaults (**Session / Global / Precipitated**) with two-way diffing.

Giving an AI shell and file access immediately raised a sharper problem: leave permissions open and one bad turn can run `git reset --hard` or leak `.env` keys into notes; lock everything down and you are back to read-only.

One day later, `v1.2.1` put clear limits around execution:

- **Four Tiers, Read-Only Start**: `advisor` (read-only default), `assistant`, `strategist` (per-action approval), and `chief` (high autonomy). New and handed-off sessions always start at `advisor`.
- **Six-Stage Pipeline**: Every action goes through `User tier -> Request -> Hard guards -> Policy decision -> Executor -> Audit log`.
- **Single-Use Approvals & Instant Halt**: Under `strategist`, edits and commands pop a clear confirmation card stating what changes and why. Clicking **Allow** authorizes one run, not permanent access; upgrading to `chief` requires reading and checking a risk prompt verified by the backend; clicking the red `⏹ Halt` button stops background loops immediately.

The permission model worked, while the source tree grew unwieldy.

In four days, everything landed in **10 source files**: `archives.js` hit 2,796 lines, `index.js` hit 6,075 lines, `chief.js` hit 8,008 lines, and `client.js` reached **16,749 lines**. Tweaking one button meant scrolling past unrelated code, concurrent windows collided on Windows file locks, and long files made it easy to miss safety invariants.

---

## 3. Splitting Large Files, Adding File Locks, and Enforcing CI Checks (`v1.3.0`)

Piling more changes onto a 16,749-line file would not hold up. `v1.3.0` paused new features for structural cleanup:

- **Compatible Split**: Public exports, HTTP routes, and UI behavior stayed 100% compatible while four giant files split into **29 backend modules + 16 frontend modules**. To keep zero external runtime dependencies, a small topological bundler (`build-client.mjs`) builds `src/client/` into `client.js`.
- **CI Structural Rules**: Automated checks across Node 22 and Node 24 enforce **zero circular imports, zero mutable `export let` bindings**, and fixed export surfaces on every change.
- **Concurrency & De-Obfuscation**:
  - Board, state, and archive saves switched to `O_EXCL` spin locks with `threadId`-tagged temp files and retry jitter for Windows NTFS `EPERM / EACCES / EBUSY` errors;
  - Security verdicts moved out of mutable state JSON into an append-only `chief-audit.jsonl`;
  - Paused multi-step actions gained durable auto-resume (`resumeTasks`) after human approval;
  - Command checks learned to unwrap NFKC homoglyphs, PowerShell `-EncodedCommand` payloads, quote splits, `^` carets, and Windows NTFS ADS paths (`safe.txt:.env`).

Without stopping at `v1.3.0` to split the codebase, the standalone safety kernel and later features would have been much harder to keep bug-free.

---

## 4. Checking Actions Before Execution Without Taking Over the Main Chat (`v1.4.0`)

With the structure cleaner, two practical gaps showed up in daily runs:

1. Earlier checks guarded Chief's own executor, yet **the main chat (`@lead`) and its subagents** made most of the actual file edits and shell calls. Spotting a bad command in logs afterward was too late.
2. At higher tiers (`L2` / `L3`), Chief sometimes edited code itself when asked a quick sidebar question, stepping on `@lead`'s uncommitted work.

`v1.4.0` addressed both:

- **Standalone Safety Kernel at `tools/pre-execute`**: Security checks moved out of business modules into **9 standalone files under `safety/`**, checksum-locked alongside `chief-executor.js`. Hooking into DSH's `tools/pre-execute` meant reads, writes, and commands from `@lead`, subagents, and Chief all pass **Guard Walls** (`global` / `workspace` / `paused`) before touching disk. Users can draft rules in plain text for manual approval, and even `L3` models cannot delete or disable locked walls.
- **Lazy Delegation**: Chief focuses on planning, reviews, and guardrails. Unless you explicitly ask Chief to edit directly, workspace changes dispatch to `@lead` as `[EXECUTION_REQUEST]` items. Blank new chats start with read-only inspection and `graph.plan`, and mid-run questions slip into `@lead`'s queue as non-blocking `[INQUIRY]` cards.

That turned the plugin from a passive observer into a shared pre-execute gate across the whole agent team.

---

## 5. Controlling Prompt Tokens and Spend for Unattended Runs (`v1.5.0` → `v1.6.0`)

As features piled up, new users ran into two practical worries: too many switches made it hard to tell what spent background tokens, growing archives threatened to bloat prompts, and leaving Away Mode on overnight felt risky without hard limits.

`v1.5.0` and `v1.6.0` focused on trimming noise and adding spend limits:

- **Cognitive Desktop (`v1.5.0`)**: Like keeping only current papers on your desk and filing the rest in drawers, **only items pinned to the Cognitive Desktop (up to `2,400 Tokens / 6 items`) go into each main prompt turn**. Overflow moves back into a watch queue with `🪝` keyword hooks so agents pull older notes on demand via `archive.pull`.
- **Two Separate Control Axes & Auto-Sleep (`v1.5.0`)**: Scattered switches merged into bottom **permission tiers (`L0–L3`)** and top **run cadence (`off / patrol / managed`)**. `off` and idle `patrol` spend zero background tokens; `managed` organizes unhooked drafts quietly via **Dream Roam** (`🌙 梦境漫游`) and drops back to `off` after 15 idle minutes with zero open tasks. A 180° effort gauge (`🪄 Auto` by default) saves high reasoning effort for blocked debugging and wall drafting. Issues `#3` and `#4` also drove full light-theme popover fixes and hiding Chief buttons inside subagent panes.
- **5-Tab Layout & Away-Mode Safety Nets (`v1.6.0`)**: Merged **Plan** into **Tasks** (5 tabs: `Chief / Tasks / Peers / Archives / Guards`), moved configuration into the top-bar `⚙️` gear, and added the **SVG Flow Canvas** + click-to-expand **Org Tree**. Unattended runs gained **7 milestone alerts**, a **categorized LLM ledger + default `30 calls / 300K tokens` circuit breaker**, redacted `.md` battle report exports, three starter presets (**Observer / Co-Pilot / Away Mode**), live `zh / en` switching, and plain-language docs.

---

## 6. Direct Local CLI Collaboration, Main Tab, and Per-Session Opt-In (`v1.7.0`)

Once single-window tracking and budget caps worked reliably, daily workflows (`Issues #5` and `#6`) exposed three remaining gaps:

1. **One Machine Runs Multiple AI CLIs**: Developers often run local **`Codex`** and **`Claude Code`** alongside DSH windows, without a shared place to form squads, dispatch tasks, or enforce the same redlines.
2. **A Narrow Sidebar Runs Out of Room**: Inspecting flow graphs, peer links, and subagent rows in a thin side column feels tight, and clicking subagent buttons stacked extra split panes.
3. **Global Hooks Should Stay Out of Plain Chats (`Issue #6`)**: Once a plugin attaches to process-wide `tools/pre-execute`, intercepting plain chat windows where the user never opened Chief creates friction—especially without a UI toggle or when benign heredocs, read-only `git`/`grep` commands, or cleared `cursor.blocked` remarks trigger false alarms.

`v1.7.0` fixed all three:

- **Collaboration System & Local CLI Dispatch (`Peers` Tab)**: Redesigned the `Peers` squad canvas for `@lead`, subagents, linked windows, and local external CLIs. It discovers and dispatches local `Codex` and `Claude Code` without `ccSwitch` (including Windows `.cmd` shims and dormant workspace scans) with active redlines and Guard Walls attached, locks active squads (`HTTP 409`) with one-click `⏹ Halt`, routes external replies under cross-window pairs, filters out `Mnemon` tasks and empty `DS Bot` shells from Standby, keeps the canvas still until agents work, and gives `@lead` full squad visibility plus L2/L3 archive pull.
- **Main Tab Layout & Subagent Routing (`#5`)**: Registers a clean `Chief` / `参谋长` tab in `conversation.view`, hides the duplicate host composer while active, fits `0.2.2-rc.3` viewport height cleanly, provides independent placement/button toggles, and routes subagent clicks into **existing sidebar tabs** (`revealIfOpened: true`) with an optional split-pane toggle.
- **Opt-In Sessions, Safety Guard Switches & False-Positive Fixes (`#6`)**:
  - Switched from process-wide interception to **per-session opt-in (`sessionEnabled`)**: unactivated plain chats and their subagents pass all 8 backend hooks untouched;
  - Added human-only **per-session and global Safety Guard switches** in Settings (default on, independent of Redline Sentinel and manual Guard Walls, confirm-gated & audited, persisted across reloads);
  - Updated `isDestructiveShellCommand` to stop flagging non-executable document heredocs, `export` prefixes, `grep`/`rg`, `git log --format=`, `git commit`, and unpiped `echo`, while adding `normalizeCursorBlocked` across backend and frontend so cleared/approved remarks no longer light up red `Blocked` pills.
- **Final File Split**: Split remaining 2,000+ line files so the package runs cleanly across **44 backend modules (9 in `safety/`) + 39 frontend modules**, still with zero external npm dependencies.

---

## 7. Theme System, Unified Beam Flow & Collaboration 2.0 (`v1.7.1` → `v1.8.0`)

`v1.7.1` brought DSH `0.2.3-alpha.2` compatibility and consolidated overlapping controls into two clear concepts (`🛡️ Safety Block` and `📝 Rules for AI`). Then `v1.8.0` overhauled the ergonomics and multi-agent pipeline:

- **Built-in 5-Skin Themes & Adaptive Dials**: Introduced **Frosted Mist** alongside **Warm Paper / Botanical / Starlight / Classic Clean**, replaced boxy borders with hairline dividers, and added the theme-adaptive `EffortFanGauge`.
- **Bento Objective Ring + Unified Beam Flow**: Replaced separate Org Tree views with a single serpentine Bezier beam canvas showing subagent dispatch and return curves directly beneath steps.
- **Collaboration 2.0 & Live GitHub Star Sync**: Added `Gemini CLI` discovery, redacted live output streams, 2-hop handoff chaining (`Codex → Claude Code / Gemini CLI`), anti-self-steer routing guards, live GitHub Star sync via `gh` CLI, and 0-byte isolated custom Chief naming.

---

## 8. Chief-Only Memory Studio, External Bridges & DIY Workshop (`v1.9.0`)

With squad orchestration stable, `v1.9.0` added long-term memory and visual customization strictly scoped away from `@lead`:

- **Chief-Only Memory Studio (0-byte `@lead` isolation)**: Ships an out-of-the-box `MEMORY.md` notebook, Ebbinghaus decay/reinforcement bars, a 2D SVG / 3D Canvas Constellation Starfield, locked 5-section `USER_PROFILE.md`, and X-Ray recall testing—while opening `mcp-http`, dual-slot `chief-http`, read-only `markdown-vault` (Obsidian BM25), and `cordis-provider`.
- **DIY Theme Studio & Default Left Rail**: Derives full dark/light tokens from 4 base swatches, extracts 6-color palettes from images on `<canvas>`, stores up to 25MB wallpapers in `IndexedDB`, and ships Chief AI DIY alongside Guard Wall Presets v2 and 21 live-QA fixes.

---

## 9. Voice Chief Alerts, 6-Channel Mobile Pager & 3-Protocol Vector Archives (`v2.0.0`)

`v2.0.0` closes the loop when you step away from your desk or prefer hands-free voice supervision without giving up hard safety gates:

- **Voice Chief & Inline Voice Stage (`chief-tts.js` / `src/client/tts.js` / `voice-recorder.js`)**: Combines DeepSeek `/v1/tools/tts`, OpenAI `/v1/audio/speech`, and offline speech (scrubbing secrets and code paths) with SenseVoice + DeepSeek ASR recognition. Replaces full-screen blur with an inline Voice Stage (`Alt+V`, hands-free VAD, name-call wake) where push commands still strictly traverse L0–L3 permission approvals before touching `@lead`.
- **6-Channel Mobile Pager (`remote-pager.js`)**: Dispatches scrubbed milestone alerts to **Feishu, DingTalk, WeCom, Telegram, Discord, and HMAC-signed Webhooks** with cooldown deduplication.
- **Voice Inbox & `Archives → 🎙️ Notes` (`voice-inbox.js`)**: Queues voice notes under `~/.dsh/chief/voice-inbox/` for Dream Roam digestion into memory, profile, diary, and voice manuscripts.
- **Bilingual BM25 + Rollback + `[[WikiLinks]]` + 3-Protocol Embedding**: Upgrades Project Archives with CJK+Latin BM25 full-body ranking, 5-version `history[]` one-click rollback, bidirectional `[[Target]]` links with copper deprecation warnings, and `OpenAI / Ollama / Gemini` embedding support—plus adaptive **Community Palettes**, JSON palette export/import, and server-side multi-origin sync across `~/.dsh/chief/` (Issue `#7`).

---

## 10. V3 Four-Architecture Themes, Community/DIY Palette Decoupling, Dream Wiki 2.0 & Denoised Wake (`v2.1.0`)

Following the `v2.0.1` anti-spin stability fix, `v2.1.0` upgrades visual hierarchy, knowledge curation, and audio wake reliability:

- **Four Distinct V3 Layouts & Palette Decoupling (`src/client/v3/*.js`)**: Replaces color-only skins with four genuine layout architectures (`Classic Clean`, `Warm Paper` top-bookmark serif editorial flow, `Frosted Mist` floating mica islands, and `Starlight` 52px prism rail + bottom statusbar), removes pure white light backgrounds, decouples **Community Palettes** and DIY skins into palette-only overlays, restores `nickname → v2.1.0 → icon-only Star` up front, and adds global non-clipping hover tooltips.
- **Memory-vs-Archive Split & Dream Roam 2.0 Topic Wikis (`archive-*.js` / `chief-archives.js` / `external-memory-*.js` · `T1–T7`)**: Separates daily preference notes (`⤒ Precipitate to Archives`) from verified engineering lessons with near-to-far ordering; adds `dossierKind/supersededBy/compiledFrom` (`0.35×` superseded demotion, Wiki boost, lossless rollback), transcript auditing, `5`-Wiki cabinet cap, bloat pruning, and `MEMORY.md` `sup=<id>` / 200-line ceiling.
- **3-Tier Wake Matching & Denoised Pre-Roll Recording (`voice-recorder.js` / `api-routes.js` · `T8–T10`)**: Combines DC removal, gain normalization, and 600ms pre-roll segmentation with HTTP `200` empty-transcript handling and `zh` local STT language hints.

---

## 11. 30-Item Security Hardening, Live Model Follow, V3 Voice Stage & Native Settings (`v2.2.0`)

After building the V3 theme architectures and Dream Wiki 2.0 in `v2.1.0`, a full-plugin security audit (led & fixed by Gemini, co-audited by Claude) and live DSH Desktop testing drove `v2.2.0` across security, model synchronization, and native UI polish:

- **30-Item External Audit Hardening (`verify-v214` / Locked 10-File Safety Kernel)**: Hardens `tools/pre-execute` against relative/symlink `.env` and private-key reads (with fail-closed catches and session-scoped `chief-audit.jsonl`), enforces fail-closed HTTP `guard()` `403`/`405`, blocks SSRF metadata/private IPs and cross-origin key leakage, protects suggestions/approvals/elevations against replay, expiry, hash drift, or downgrades, and isolates session config mutations from global state.
- **Live Model Auto-Follow & Plan/Archive Contract Fixes (`verify-v213`)**: Follow-mode prioritizes live `model/selection` per session (verified live on DSH Desktop switching `DeepSeek-V4.1-Flash` → `Hy3`); `archive.save` accepts minimal `summary + points`; `parsePlanStepInput` preserves Chinese full-width commas and `[✓]`/`[x]`/`✅` status parsing; L2 suggestions and approvals deduplicate via `linkedApprovalId`; explicit >=30s rate-limit cooldowns skip 1.5s retry loops.
- **Orthogonal 3-Bucket Memory, V3 Voice Stage & Native Settings (`src/client/v3/{voice-stage,settings-section}.js` · `verify-v211`–`verify-v212`)**: Converges memory into 3 buckets (`clue`-only Promote to Docs), ships a 4-theme V3 Voice Stage with an embedded Voice Inbox drawer, and integrates persisted host frosted-glass variables, native DSH `settings.section`, and a `1120px` widescreen KPI workbench.

---

## 12. Anti-Overblocking, Lightweight Advisor Consult, Cognitive Desktop & 12-File Split (`v2.3.0`)

With the 10-file safety kernel locked in `v2.2.0`, `v2.3.0` focuses on day-to-day feel, genuinely constructive review advice, and maintainable modular boundaries (**64 backend + 80 frontend modules**):

- **Quiet Defaults, Unified Header Pill & **Home** Primary Tab (`verify-v230` `D2–D5`)**: New chats open muted at zero bytes; the top bar merges mode, mute, and usage into one pill while preserving `v2.3.0` and `★`; renames the first tab to **Home**; clicking the assistant name plays a borderless pat wave cycling **Silent / Key-Points / Chatty**.
- **Anti-Overblocking & Constructive Review Overhaul**: Prompts now prioritize constructive project-specific engineering improvements over restriction lists; Auto-Pilot stops silently appending `forbidden`/`allowed` bounds; `off` (Manual) and Safety-Off sessions bypass `idle-guard` interruptions; `preset-secret-files` narrows bare `credentials` while preserving paused user choices; literal `forbidden_bound` matches prompt native `ask` dialogs; and disabling Safety Block pre-checks active wall pausing.
- **L0 Advisor Consult (`chief.consult`) & Persistent Cognitive Desktop (`D6–D7`)**: Adds synchronous read-only second opinions with 4 awakened checkpoint rules, 25s cooldown / 5-min cap throttling, initial-goal anchoring, fail-open protection, and `advisor.consult*` JSONL audit logs; upgrades Docs & Home with always-visible desktop slots and 4 sizing presets.
- **Reliability & Modular Clean-Up**: Hardens Issue #8 DSH `0.2.2-rc.5` compact streams and cross-reload TTS overlap; polishes all 5 themes (`class` first, redesigned `glass`, single-paragraph profiles); and splits 12 2,000+ line files into compact acyclic modules.

---

## 13. Standalone Advisor Evolution, Zero-Cache Star Sync & KV Cache Protection (`v2.4.0`)

Right after `v2.3.0`, two deeper issues emerged: read-only second opinions were coupled too tightly to board controls without a positive "request support" lane, and community PR `#10` showed how dynamic `systemPrompt` edits break prefix cache while host-reserved `runtime-context` swallowed injected messages. `v2.4.0` (`66 backend + 80 frontend`) resolved both:

- **Standalone `chief_advisor` & Dual-Surface Live Progress**: Split advisor consultations into a standalone tool with **Compact / Standard / Wide** context tiers and automatic text fallback when a model lacks vision; capped runs at 5 minutes with instant cancellation via UI or new user turns, and added a positive support-request banner so blocked models ask cleanly instead of working around rules.
- **Prefix-Cache Contract & `ADR-02` Dual Fallback**: Locked `systemPrompt` to a byte-identical static anchor (0 bytes on unactivated chats), moved all engineering board injections to `agent/pre-step` tail messages using Chief's own `source.kind` (`dsh-chief-digest`) paired with `auto-continue` echo allowlisting, and added SHA-1 dedup + compaction invalidation + `>= 30m OR >= 25 steps` non-empty board fallback re-injection.
- **Zero-Cache GitHub Star Sync & Multi-Window Reliability**: Bypassed 60s public API caching with cold-start delayed re-checks and synced multi-window relay wakeups cleanly across L0–L3.

---

## 14. 3-Domain Migration, Productivity Flow & Zero-Dep Native Markdown (`v2.5.0`)

As users ran `dsh-chief` across multiple machines and complex debugging sessions, portability and day-to-day ergonomics took center stage (`70 backend + 85 frontend`):

- **3-Domain Observability & Safe Migration (`portability-*.js` / `PortabilityPanel.js`)**: Partitioned state into **`runtime` (strictly read-only logs & snapshots) / `config` (settings & guard walls) / `vault` (memory, profile, voice notes & global archives)**, keeping disposable session scratch data out of portable bundles; shipped `.chief-bundle.zip`, `<= 1200T` AI diagnostic snapshots, and log-only support packs with `[REDACTED:*]` secret preservation, Dry-Run diffs, and 3-slot rollback.
- **Blocker Dock, Quote-to-Steer, `Alt+K` Palette & Native Markdown (`blocker-bar.js` / `markdown.js`)**: Unified the priority blocker strip across both host composer dock and Chief panel (zero intrusion when idle/muted/subagent); wired 1-click Quote-to-Steer targeting `@subagent`; upgraded `Alt+K` to a flicker-free command palette alongside `Alt+/` and `Alt+1–5`; and built a pure-React, zero-dependency Markdown renderer (tables, fenced code copy, Raw/Rendered toggle, no `dangerouslySetInnerHTML`).
- **5-Theme × Dark/Light Tactile Parity**: Scrubbed leftover raw accents across tabs and aligned focus rings and borders across all five themes.

---

## 15. Long-Horizon Hygiene, Phase 2 Extension Bus, `0.2.3+` Compat & Non-Intrusive UX Polish (`v2.6.0`)

With the core capabilities in place, multi-hour live runs and host upgrades exposed the last sharp edges: stacked `backdrop-filter` tiles dropped Chromium ANGLE RenderPasses during long scrolls; overnight cold sessions either hit warm KV caches or bounced repeated `/compact` reminders; DSH `0.2.3+` changed its WebServer auth contract ([Issue #11](https://github.com/gluztm/dsh-chief/issues/11)); and 2-hour live coding sessions exposed misleading red dependency queues and frozen-looking silent tool loops. `v2.6.0` (`74 backend + 87 frontend + 36 routes`) closed every one of them:

- **Long-Run Hygiene & 2-Way Compaction Controls (`hygiene-*.js` / `compaction-divider.js`)**: Streamlined `+` controls to **Smart Compact** vs. **Quota Compact** while moving **Cold-Resume Compact** to lightweight dock reminders and Settings (KV-warmth safe, boundary-truncated usage counting, `< 12K` thin-message protection, and mild `noop` cooldown handling when host `/compact` skips with *"could not produce a useful/smaller summary"*); automatically archives idle completed subagents after any compaction without touching host JSONL files; renders a collapsed inline compaction divider in Chief-enabled main chats.
- **Phase 2 Core Extension Bus (`dsh-chief.extension/v1`, strictly <= 40 KB delta)**: Opened **Pipe A** engineering context slots (`600ms` circuit breaker, SHA-1 dedup, 0-byte isolation on disabled chats), **Pipe B** isolated persona & `vibe` lane (never enters `@lead`), **13 redacted `chiefEvents`**, and `dshChiefUi` Child Slots—keeping all **10 Safety Kernel files MD5-locked** and Core 100% self-contained.
- **Chromium GPU Fix & DSH `0.2.3+` Compat (`H7` / `S10`)**: Consolidated multi-card blurs into a single static `::before` layer with ordered singleton `<head>` styles; marked all 36 HTTP routes `kind: 'exact'` + `auth: 'required'` with 3-tier fail-closed auth (`peer` / `requestRejection` / `admit` + `webCtx.root`) and reload-safe `sidebarRightTabs` registration.
- **Non-Intrusive Live-Run UX Polish (`H12`)**: Separated queued DAG `waiting` steps (neutral amber) from true `blocked` errors (red); aligned step vs. task counters everywhere; added zero-token, zero-disk in-memory `liveToolActivity` status banners; clarified L0 read-only patrol notices without surprise post-completion elevation popups; and unified **Rules for AI** cards with the same **`Global | This Chat | Paused`** layout as Custom Block Rules.

---

## 16. Simple/Expert Dual UI, Task Lines, Open STT & Frozen Contracts (`v3.0.0`)

At the one-month mark, the two remaining bottlenecks were first-run clarity and long-project continuity: newcomers faced a dense expert cockpit on day one, starting a fresh chat dropped boards and vaults tied to the old session, and STT/community packs lacked stable public contracts. `v3.0.0` (`76 backend + 92 frontend + 38 routes`) closed all three:

- **Simple / Expert Dual-Track UI**: Opens in a clean **Simple Mode** by default (Home / Tasks / Task Lines + bottom-left posture switcher), with 1-click switching to **Expert Mode**; locks the 5 base themes in fixed order, adds live drag-to-reorder sidebar icons, and requests screen wake-lock during Away Mode.
- **Task Lines (`ADR-08` · `mission-store.js`)**: Decouples persistent boards, 3-tier archives, and helper logs from single chats; **Continue in New Chat** pins a handoff summary into a fresh 0-history chat while locking the old chat read-only without mutating native JSONL logs.
- **Open STT & DIY Workshop (`ADR-09` · `chief-stt.js`)**: Opens a 5+1 STT provider chain with a separate low-cost wake-word lane and live probing; unifies the 3-tab DIY Workshop (Community / Skin & Wallpaper / Plugins) with 1-click desktop satellite install, video wallpapers (with optional sound/volume), and physical Global vs. Project `MEMORY.md` isolation.
- **Safety & Guard Wall Overhaul + Frozen Contracts (`docs/contracts/`)**: Defaults direct Codex dispatches to read-only (refusing unsupported hosts), moves guard-wall presets to on-demand Workshop installs, flattens merged rule names into equal-height cards, expands the event bus to 15 types, and freezes public contracts for extensions, STT, prompts, and asset packs.

---

## 17. From Multi-Panel Workbench to "One Entry, Finished Results" (`v3.3.0` → `v4.0.0`)

`v3.3.0` and `v3.4.0` solidified the backend: dual-model independent review (`chief_router` × `chief_advisor`), read-only fusion with host Monitor (`ctx.jobs`) and `agentTeams`, tighter-only `.dsh-chief.json` repo policies, and a 4-node Waiting Center separating job completion, delivery, review, and acceptance. Yet for a first-time user, boards, task lines, archives, and the Waiting Center were still concepts you had to learn before getting anything done.

`v4.0.0` rebuilt both the product surface and the module layout instead of piling more switches onto 3.x:

- **Why 4.0**: 3.4 answered "who is a delegation waiting on, which version was reviewed, and who decided". 4.0 lets you hand off a task and get a finished result without learning any of that machinery.
- **3.x → 4.0 paradigm shift**:
  - **Entry & roles**: Multi-panel sidebar controls gave way to a full-page welcome screen with a single input box. Sending starts a new chat automatically; the main chat, advisor, and subagents coordinate behind the scenes while Chief acts as your single point of contact.
  - **Outputs**: Plain text conclusions and file lists evolved into result cards and a persistent library (`result-spec` / `result-library` / `result-edit` / `result-transform` / `result-intent` / `result-links`) with live previews, checklist follow-ups, version history and rollback, downloads, and opening files in native apps.
  - **Dual track, zero migration**: Every 3.x workbench capability (task lines, boards, archives, memory, Waiting Center, guard walls, DIY workshop) stays in the sidebar **Expert Mode**. Existing data carries over automatically, and chats without Chief enabled remain strictly **0 bytes / 0 UI / 0 interception**.
- **Engineering rebuild (Poteto Gates 1–8)**: `v4.0.0` reorganized on top of `v3.4.0` into **154 client JS modules, 120 server JS modules, 38 same-origin loopback routes, and 51 `verify-*.mjs` gates** (later expanded to `121` server modules and `54` gates in `v4.0.3`; see Section 18 and Current Release below). Standardized `callChiefAction` and canonical ViewModel `deriveSimpleConsoleState`, isolated `src/client/simple/`, capped every source file under 2,000 lines with zero external runtime dependencies, added zero-dep JSDoc/tsc checks (`scripts/check-types.mjs`) and portable Linux CI, and left all **10 MD5-locked safety-kernel files untouched**.
- **Voice, themes & modest hardware**: Split composer voice controls into **Record Audio** and **Voice Mode (`Alt+V`)**, replaced the old room UI with a theme-aware iOS 5-layer silk wave overlay, added reusable anytime Voice Settings and a zero-dependency full-Unicode Chinese/English fuzzy wake-word engine (`voice-phonetics.js`), unified the 3-role model dialog (`MinimalModelSelector`) with Top-Layer tooltips, added five brand compasses with mouse-driven optical waves (1.25x DPR cap, 20 fps idle, 0 fps sleep when quiet, plus a seasonal snow overlay retiring after Jan 4, 2027), and turned on notes/memory and uncapped Away Mode defaults (hard caps stay configurable in Expert Mode).

---

## 18. Field Hotfixes, State Cold-Archiving & Automated Gate Hygiene (`v4.0.1` → `v4.0.3`)

Following the `v4.0.0` launch, live multi-project testing exposed practical rough edges and prompted full repository hygiene:

- **Field hotfixes (`v4.0.1` – `v4.0.2`)**: Fixed elapsed vs. round timers, anchored deliverable dropdown menus so they never drift or clip, separated in-progress artifacts from delivered outputs, prioritized explicit advisor vision screenshots with SHA-256 deduplication and throttle reuse (stopping retry loops), prevented premature "already dispatched/done" phrasing before approval, and replaced generic SVG focus boxes with shape-hugging focus rings.
- **State hygiene & automated doc gates (`v4.0.2` – `v4.0.3`)**: Added `state-archive.js` for compact `chief-state.json` persistence, disk deduplication, and 7-day cold archiving of idle non-protected sessions (loaded transparently on demand); added `scripts/sync-doc-metrics.mjs` to enforce version, module count, link, orphaned-test, and stale-asset checks in CI; introduced lexically safe zero-dep trimming in `scripts/build-client.mjs` (~23% smaller `client.js`); and refreshed the 5-era `v1.0 → v4.0` evolution GIFs, store screenshots, and bilingual docs across **54 `verify-*.mjs` gates**.

---

## Before vs. After

<!-- auto:metrics:evo-en-compare-mermaid -->

```mermaid
flowchart TB
  subgraph Early["Early Helper (v1.0)"]
    E1["Surface: Narrow right sidebar only"]
    E2["Scope: Inside a single chat window"]
    E3["Memory: Manual cold archive pulls"]
    E4["Safety: Prompt rules + passive logs"]
    E1 --> E2 --> E3 --> E4
  end

  subgraph Current["Current Hub (v4.1.0)"]
    C1["Interaction: Simple full-page entry + result stage · Expert sidebar keeps 3.x · iOS wave voice & fuzzy wake"]
    C2["Coordination: Single Chief surface · Background main chat / dual-model review / subagents / Waiting Center / Task Lines"]
    C3["Memory & Results: Result library & multi-turn transforms + M-1~M-5 memory + Open 5+1 STT + 3-domain bundles"]
    C4["Safety & Eng: 157 client + 124 server + 38 routes · Poteto Gates 1–8 · 10-file MD5 kernel · 0 runtime deps"]
    C1 --> C2 --> C3 --> C4
  end

  Early -.->|"Evolved to v4.1.0"| Current
```

<!-- /auto:metrics:evo-en-compare-mermaid -->

---

## Four Lessons From This Journey

Looking back across the evolution from `v1.0` to `v4.0`, four engineering principles still hold everything together:

1. **Memory is there to save prompt tokens, not stuff every turn.**  
   Whether via the `2,400`-token Cognitive Desktop + BM25/`[[WikiLink]]` pulls, zero-byte `@lead` isolation for Global/Project Memory, Voice Notes, and Pipe B satellites, or KV-safe Cold-Resume pruning, keep main chat context clean.

2. **Put brakes and confirmations in place before giving tools.**  
   Starting read-only at `L0`, gating dispatch behind real L0–L3 approvals, and enforcing the 9-module `tools/pre-execute` kernel stop accidents without trapping normal workflows.

3. **Keep teams audible and reachable even when you step away.**  
   Visual beam flow, zero-token `liveToolActivity`, unified blocker queues, 4-node Waiting Center receipts, hard spend breakers, speaker-out alerts, and 6-channel mobile pagers keep long runs observable at and away from your desk.

4. **Stay quiet when not asked.**  
   Zero idle background LLM calls, untouched unactivated chats, zero host chat DOM hacking, preserved KV prefix caches, and calm bottom-aurora wave retreat in active chats—invisible until needed.

---

<!-- auto:metrics:evo-en-current -->

## Current Release (`v4.1.0`)

`v4.1.0` keeps zero data migration and zero external runtime dependencies: `157` client JS modules, `124` server JS modules, `38` same-origin loopback routes, `6` model tools, and `59` `verify-*.mjs` automated gates (including automated doc-metrics verification).

<!-- /auto:metrics:evo-en-current -->

- **Dual-Track Experience & Deliverable Workbench**: Simple Mode opens full-page with auto-chat creation on send, instant reset to start page, a persistent result library with multi-turn transforms, version rollback, native app launch, and a unified 3-role model dialog; Expert Mode keeps the full 3.x workbench in the sidebar.
- **Classic iOS Wave Voice & Fuzzy Wake Word**: Splits composer voice controls into direct Record Audio and Voice Mode buttons, ships a 5-layer silk wave frosted overlay (`voice-stage.js`) + reusable anytime Voice Settings (`voice-quick-settings.js`), and adds a zero-dependency full-Unicode Chinese & English fuzzy phonetic wake-word engine (`voice-phonetics.js`).
- **Compass Identity, Modest-Hardware Polish & Holiday Edition**: `compass.js` unifies five themed compass icons with auto-hiding 4px scrollbars; `wave-field.js` + `wave-holiday.js` pair mouse-driven optical waves with a 1.25x DPR cap, idle throttling, true 0 fps sleep when quiet, and a seasonal snow overlay retiring after Jan 4, 2027.
- **Safety & Gate Baseline**: Carries forward read-only Monitor (`ctx.jobs`) / `agentTeams` fusion, tighter-only `.dsh-chief.json` policies, and 4-node Waiting Center receipts from `v3.3.0`–`v3.4.0`; all 10 safety-kernel files stay MD5-locked, with Poteto Gates 1–8, `check:types`, and `check:docs` enforced in CI.
