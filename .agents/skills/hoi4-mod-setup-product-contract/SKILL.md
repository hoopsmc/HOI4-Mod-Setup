---
name: hoi4-mod-setup-product-contract
description: Use for broad HOI4 Agentic Setup product changes, architecture decisions, new wizard capabilities, readiness behavior, optional workflow state, or completion reviews.
---

# HOI4 Agentic Setup product contract

## Use this skill when

- adding or changing a major product capability
- changing the Rust, Tauri, React, or platform ownership boundary
- changing new-project or existing-project flow
- changing readiness or Open in Codex behavior
- changing optional workflow semantics
- reviewing whether a large implementation satisfies the product promise

Use the narrower owning skill for scanner, source, transaction, security, UI, test, or release details.

## Required sources

Read:

- `AGENTS.md`
- `docs/GOAL_PROMPT.md`
- `docs/01_product_requirements.md`
- `docs/02_user_flows.md`
- `docs/09_component_dependency_model.md`
- `docs/16_platform_architecture.md`
- `docs/22_acceptance_criteria.md`
- `docs/30_codex_chatgpt_authentication.md`
- relevant schemas and examples

## Core invariants

- The user selects a setup assistant and model at the start; the Claude account/Claude Code route is the fresh default, and selected-provider authentication plus confirmed schema-valid analysis are required before Create, Import, Update, or Repair planning. There is no manual setup path: every desktop and web setup uses the chosen assistant, which fills in the details for the user to review.
- The setup assistant does not select or restrict the later development client. Provider optimization changes setup-time semantic conventions only; generated AGENTS/README content, installed development integrations, source trust, transaction safety, and readiness remain provider-independent.
- New projects create both descriptors, a valid replaceable thumbnail, and the selected folder profile.
- Latest-mode file components are dynamic source data. Compatible changed
  skills, new skills, new subagents, new default-profile components, and
  file-only optional-workflow declarations must be usable from the exact newly
  published Agentic manifest without an app release. A new or changed command
  route must match an existing audited app-owned allowlist contract or ship
  with an app release. Preserve platform, dependency, provider, checksum,
  conflict, and review gates; dynamic never means unvalidated.
- Script prefixes and primary namespaces are retained as project conventions in installation metadata and adapted guidance; neither is emitted as a key in the internal or launcher descriptor.
- Selected starter folders are real reviewed directory entries, not `.gitkeep`
  files; rollback removes only transaction-created folders that remain empty.
- On Linux, resolve the XDG Paradox user directory and bounded native/Flatpak Steam roots; ambiguous discoveries require a manual choice. Secrets use the desktop Secret Service with no plaintext fallback. HOI4 Live Tools has no Linux route and shows as unavailable.
- On Windows and macOS, a new project defaults to the platform-resolved `Documents/Paradox Interactive/Hearts of Iron IV/mod` directory. A missing or untrusted standard directory is visible and requires one explicit manual destination choice.
- The launcher descriptor is `<project_id>.mod` in the confirmed HOI4 `mod` directory; existing-project launcher registration is discovered from bounded sibling evidence and remains unresolved when registrations are ambiguous.
- Existing projects are scanned before mutation.
- No target project file is written before dry-run approval.
- Agentic HOI4 Modding is selectively fetched, never fully cloned by the app.
- Agentic source discovery uses one canonical
  `hoi4-mod-setup.manifest.json` path; schema compatibility is declared inside
  that file and parallel versioned filename aliases are not source history.
- Latest mode records an exact commit.
- Pinned mode is reproducible.
- Coding environments are a separate composable selection: exactly one primary
  (Claude Code by default) plus any additional offered clients. The resolved
  manifest owns each complete native package and, from format 6, each
  client's MCP support (`docs/36_coding_environment_catalog.md`); the setup assistant and Core/Core plus 3D profiles do not encode
  environment combinations.
- `CLAUDE.md`, `.claude/skills/`, and `.claude/agents/` are the canonical
  authoring package. The adapted `AGENTS.md`, `.agents/skills/`,
  `.codex/agents/`, and other native client trees are generated projections and
  must pass source-side drift checks. Runtime-neutral guidance, sync tools,
  docs, and selected workflows remain shared.
- User-modified files require a visible decision.
- Secrets never enter target project files or locks.
- Transactions are staged and reversible.
- Optional workflows cannot block core readiness when unselected or incomplete.
- Selecting 3D on a declared platform prepares its MCP routes and runs
  the reviewed source bootstrap during transaction post-install checks.
  Meshy is optional. Persist `ready` only after the verified-config run
  succeeds. A failure leaves the optional workflow `incomplete`.
  Managed rollback leaves external runtimes and Blender extensions installed.
- `workflow.super_events` is a provider-neutral optional component. Its
  recommendation uses the checked-in `codex-analysis` component ID/schema
  contract, unselected installs add no Super Events guidance to `AGENTS.md`,
  its verified runtime text/interface destinations use the confirmed mod
  prefix instead of the upstream `hoi4ms_*` template basenames, and its
  readiness check is non-blocking.
- The app's generic portrait workflow supports Cloud, Local, RunPod, and
  Disabled. Provider state and exact upstream revision are non-secret persisted
  state; enabled output installs the complete portrait-production contract,
  explicit provider router, exactly one selected provider skill, bounded
  subagent, and non-secret configuration; disabled output strips the portrait
  component closure and ComfyUI guidance. The optional-workflow row shows the
  honest minimum recommendation of 16 GB VRAM and 25 GB storage without making
  it a core readiness gate. See `docs/32_comfyui_portrait_pipeline.md` for the
  current contract and acceptance rules.
- The optional flattened ChatGPT project-sources export is selectable independently of the setup assistant on Components, maps skill `SKILL.md` files to `<skill>.md`, includes the adapted AGENTS/README/subagents, shows its files and sizes, and recommends Chat without starting an upload or planning action.
- Existing-project management separately offers ChatGPT source packaging when
  the scan finds an AGENTS.md, flattened skill, or subagent source; no
  installation lock is required. It defaults to Downloads, keeps detected
  AGENTS/README/flattened skills/subagents selected, leaves root Markdown
  unchecked, and writes a safe external ZIP without mutating the mod.
- The Windows desktop entry point uses the GUI subsystem, and the read-only
  scanner keeps its targeted setup inventory bounded to descriptors, approved
  instructions, skills, subagents, Codex/MCP configuration, managed setup
  state, and bounded Git evidence. A separate contained project-profile pass
  records bounded metadata and sampled text-prefix observations for gameplay
  structure, identifiers, localisation, and documentation. It skips hidden,
  cache, tooling, wiki, secret-like, and binary/media content bytes; its
  `profile_stats` and findings remain separate from setup-file counts, and it
  never claims exhaustive gameplay validation or a whole-repository Git state.
- A newer signed app version shown at startup is installed and restarted
  automatically; a failed update leaves the current app usable and retryable.
- Adapted project instructions remove the source template's complete
  `## Placeholder Guide` section before staging, merge review, or flattened
  export; template setup directions never become final project guidance.
- Unsupported routes remain honest. Detect the current operating system
  internally; ordinary screens do not display generic platform facts and show
  **Not available on this computer** only when compatibility affects the
  selected route.
- Detect the current operating system internally. Ordinary screens do not
  display generic platform facts; when compatibility affects the selected
  route, show only **Not available on this computer**.
- The UI stays focused and uses progressive disclosure.
- New-project identity conventions are generated from the mod name and brief before review; project ID, script prefix, namespace, tags, and starter folders are never presented blank when a usable input exists. Every generated value remains editable, and explicit edits are preserved.

## Architecture rules

Keep domain behavior in Rust core modules. Keep UI components declarative and typed. The UI may edit draft state, but it does not decide filesystem safety, hashes, source trust, merge validity, transaction success, or credential policy.

Every desktop Tauri command must use `#[tauri::command(async)]`, including
read-only scans, readiness, health checks, planning, and maintenance. Blocking
Rust core work must not run on the UI event loop; retain the regression test
`every_desktop_command_uses_the_async_dispatcher` in `src-tauri/src/commands.rs`.

Platform APIs belong behind interfaces. Core tests should run with fakes. Do not let Windows path assumptions leak into platform-neutral types.

## Change workflow

1. Identify the affected user promise and acceptance criteria.
2. Update or add an architecture decision when the boundary changes.
3. Update schemas before code when persisted state changes.
4. Add migrations for existing project state and lock data.
5. Implement through the correct ownership layer.
6. Add happy-path, failure-path, and platform tests.
7. Update user docs only for user-visible behavior.
8. Update contributor docs and the owning skill for workflow changes.
9. Produce a requirement-to-code and requirement-to-test crosswalk.

## Completion evidence

A broad product change needs:

- affected requirements and criteria
- design decision and tradeoffs
- persisted state or migration impact
- transaction and rollback impact
- security impact
- Windows, macOS and Linux behavior
- UI evidence when visible
- tests and fault scenarios
- documentation and skill updates
- blockers and unsupported routes
- setup provider/model/profile provenance and its isolation from development-client integrations

## Update this skill when

Update this skill when product invariants, architecture ownership, required documents, completion evidence, or the major change workflow changes.

## 4. Architecture boundary

The planned architecture is a Tauri desktop shell with a Rust core and a TypeScript React interface.

Parity is a standard: whatever the desktop app gains, the web edition gets in the same change, or `src/ui/parity.ts` says why a browser cannot
(`src/parity.test.ts` checks this). Wording and components both editions show live in `src/ui/`.

Accepted 2026-10-18 (`docs/38_web_edition_and_improvement_plan.md`): a web
edition served from this repository's GitHub Pages site at `/app/` shares the
React interface and a portable Rust core compiled to WebAssembly. It imports a
dropped folder read-only and exports a ZIP (an overlay of new and changed files
by default for existing mods, a full copy on request). API keys there stay in
memory with a visible warning. Every setup, on desktop and on the web, uses the
setup assistant chosen on its first step; the assistant fills in the details
and the user reviews them. There is no manual setup path. Claude.ai, ChatGPT,
and provider-CLI account sign-in, MCP bootstrap and health checks, Git, and
in-place transactions stay desktop-only. Accepted 2026-10-19: the web also
offers the free assistant relay and OpenRouter sign-in (OAuth PKCE), so it
does not depend on pasted API keys.
Portable logic lives in the core crate and reaches files, HTTP, time, and
randomness only through adapter traits.

The Rust side owns:

- filesystem access
- path normalization and containment
- project scanning
- descriptor parsing and rendering
- source resolution and downloads
- manifest validation
- hashing and cache integrity
- merge planning
- transaction journal, backup, apply, resume, and rollback
- credential store integration
- external process allowlisting and execution
- Git operations
- MCP health checks
- readiness evaluation
- platform adapters

The React side owns:

- wizard navigation
- editable review state
- evidence and preview presentation
- conflict comparison interaction
- progress presentation
- readiness presentation
- accessible keyboard and screen-reader behavior

The UI must not perform direct filesystem writes, run external commands, access credentials, or decide whether a transaction is safe. It calls typed Tauri commands and renders returned state.

Keep core domain logic independent from UI components and platform APIs. Platform-specific code belongs behind explicit interfaces. Test the core with fake filesystem, source, credential, process, Git, and clock adapters.

## 10. Optional workflow rules

The optional-workflow titles are declarative:

**3D models workflow**

**Super Events workflow**

The Blender stage can run without Meshy. A selected Meshy credential that is missing or invalid leaves 3D incomplete and keeps core setup usable. Derive packages, commands, versions, adapters, Blender integration, and health checks from verified repository files. Do not invent a macOS route for a Windows-only repository workflow.

The HOI4 portrait-production workflow is a bounded optional
workflow with Cloud, Local, RunPod, and Disabled choices. Its non-secret
provider state is persisted through project setup, import, settings, repair,
and readiness; provider credentials stay outside the project. LoRA is not a
separate setup option, component, project preference, or readiness state, and
the app does not invent a general ComfyUI route beyond this portrait contract.
Enabled projects install the verified complete portrait-production contract,
the explicit provider router, exactly one selected provider skill, the bounded
portrait subagent, and non-secret configuration through the manifest dependency
graph. Disabled projects receive none of that optional component closure.
When enabled, the Ready screen may show one concise external link to
`https://github.com/hoopsmc/comfyui-hoi4-portraits`; disabled projects retain
source-based portrait handling without ComfyUI-specific project instructions.

The startup updater always surfaces a newer signed app version, downloads and
verifies it, replaces the current installation, and restarts. A failed update
leaves the running version usable and exposes retry.

The app does not package ChatGPT project sources. The packager is the optional
`runtime.chatgpt_sources` manifest component, a `.tools` script installed only
when the user checks it on Components and run only by the user; no plan
prepares a `chatgpt_project_sources/` folder. See
`docs/33_chatgpt_source_packaging.md`.

## 10A. Image provider: hoi4-imagegen

The default image provider is hoi4-imagegen-mcp, a per-platform release binary
(`release_binary` route; see `docs/04_remote_repository_manifest.md`). Setup
downloads only the manifest-declared GitHub release URL, verifies size and
SHA-256 before opening the archive, extracts only the two declared entries, and
installs them side by side under `.tools/image_generation/hoi4-imagegen/<version>/`.
A replaced version is removed only after the new one passes
`hoi4-imagegen --version` and only while its files match the lock. The image
step is one checkbox ("Install hoi4-imagegen"; unchecked means none) with the
picture services shown under it: any number, one of them the first choice
(`backend` in the route settings, the others in `also`). The ChatGPT sign-in belongs to the binary:
accepted 2026-11-05, after the install the Ready screen opens it by itself once
per project and session. It shows `hoi4-imagegen login-risk-note` as plain
information beside the sign-in, treats a completed browser sign-in as the
user's acceptance (no typed answer, no confirmation screen), launches
`hoi4-imagegen login --accept-risk` with an argument array and reads
`login-status`; the user can retry it, and it never sees, stores or logs the
tokens. Provider keys stay in the OS credential store, where the binary reads
them itself; Setup also passes them to the `hoi4-imagegen doctor` process
through the scoped environment. The retired
GPTImage route is never installed; older manifests that list it are ignored.
