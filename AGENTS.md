# HOI4 Agentic Setup repository instructions

This file governs development of the **HOI4 Agentic Setup** desktop application. It does not govern a Hearts of Iron IV mod that the application prepares. The application may generate or adapt an `AGENTS.md` inside a target mod project, but that generated file is a separate artifact with separate ownership.

## Run, test and release

- See `DEVELOPMENT.md` for prerequisites. Run `pnpm install --frozen-lockfile`, then `pnpm tauri dev` on a dedicated test desktop or `pnpm web:dev` for the web edition.
- Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm test:rust`. Follow the testing skill for platform and failure tests.
- An agent never opens the application window on a desktop that a person is using. That covers `pnpm tauri dev`, `pnpm desktop:e2e`, `pnpm installer:e2e`, `scripts/run_offline_acceptance.mjs`, the installer and any test that opens a window. Run them on Linux under a virtual display as CI does (`xvfb-run -a dbus-run-session -- pnpm desktop:e2e`), in a container or WSL with a scratch home folder, or leave them to the pull request checks. Unit tests that open no window run anywhere. If you cannot tell whether a test opens a window, treat it as one that does.
- Follow `RELEASING.md` for versioning, packaging and release tags (`vMAJOR.MINOR.PATCH`). Use pull requests for `main`.
- Merge pull requests and push without asking the maintainer once the required checks pass (maintainer decision D-23, 2026-11-06). Never force push, never reset or clean in a way that loses work, and never delete a branch with unmerged work.
- Check `docs/GOAL_PROMPT.md` and `docs/22_acceptance_criteria.md` against current tests, open issues and pull requests for the plan and implementation status.
- Keep desktop and web behavior aligned. Document browser limits in `src/ui/parity.ts`. Preserve the separation between the Rust core, React interface and Tauri shell.
- Before you add a step, choice or screen, ask whether the app can find the answer itself or make it unnecessary. Write down a limit of the browser or a platform only after a try, with its version.

## 1. Product promise

HOI4 Agentic Setup prepares a new or existing Hearts of Iron IV mod for agentic development with a user-selected AI provider. Once its relay is deployed, the free assistant (one free OpenRouter model through the maintainer's relay, no account) is the default setup assistant; otherwise Claude, signed in through the user's own Claude Code with Claude Haiku 5.5, is the default. The checked-in Claude catalog keeps the legacy Haiku 4.5 choice and accepts a bounded exact model ID under Advanced.

Every implementation must preserve these promises:

- inspect before changing an existing project
- create a launcher-discoverable, game-loadable new project with both descriptors and a valid placeholder thumbnail
- keep deterministic facts separate from required semantic proposals until the user confirms them
- never clone the complete Agentic HOI4 Modding source repository
- resolve latest mode to an exact commit before downloading files
- if unauthenticated GitHub REST resolution hits a rate-limit-only 403/429,
  use only the fixed repository's read-only Git ref advertisement for names and
  commit IDs; never use it for object downloads or a checkout
- support immutable pinned commit or release installs
- download only selected manifest-declared files
- verify downloaded content before apply
- never overwrite a user-modified file silently
- keep credentials outside the target project and installation lock
- use staged, journaled, reversible transactions
- keep optional workflows non-blocking for core AI readiness
- show honest unsupported and incomplete states
- keep the desktop interface restrained and task-focused
- support Windows, macOS and Linux without inventing unsupported platform routes

The source planning package, accepted architecture decisions, schemas, and tests are part of the product contract. A change that weakens one of these promises requires an explicit design decision and matching documentation.

## 2. Required reading

For a first implementation pass or a broad architectural change, read:

1. `README.md`
2. `docs/GOAL_PROMPT.md`
3. `docs/01_product_requirements.md`
4. `docs/02_user_flows.md`
5. `docs/03_scanner_design.md`
6. `docs/04_remote_repository_manifest.md`
7. `docs/09_component_dependency_model.md`
8. `docs/10_merge_conflict_rules.md`
9. `docs/13_security_model.md`
10. `docs/14_transaction_rollback.md`
11. `docs/16_platform_architecture.md`
12. `docs/17_ui_accessibility.md`
13. `docs/20_testing_strategy.md`
14. `docs/22_acceptance_criteria.md`
15. `docs/26_open_source_github_workflow.md`
16. `docs/27_repo_local_skill_strategy.md`
17. `docs/28_agents_subagent_architecture.md`
18. `docs/30_codex_chatgpt_authentication.md` when authentication or analysis is involved
19. `docs/31_ai_provider_profiles_and_chat_sources.md` when provider selection or flattened Chat sources are involved
20. the repo-local skill that owns the current task

For a bounded change, read the owning skill and the directly relevant design documents. Do not scan unrelated source trees or generated artifacts when exact files are already known.

## 3. Source-of-truth order

Use this precedence when sources disagree:

1. explicit user instruction for the current task
2. accepted product requirement or architecture decision
3. JSON Schema and transaction invariants
4. owning repo-local skill
5. implementation tests and current verified behavior
6. general documentation
7. examples and UI references

Examples are not allowed to override schemas or security rules. Current implementation is evidence of behavior, not automatic approval to change the intended product.

## Rule index

Read each applicable section in its linked skill before editing. The numbers preserve the original rule references.
These are the application's own skills. Claude reads them through the `.claude/skills` link.
Paths in the coding-environment rules describe files installed in a target mod. Helper profiles for this repository live in `.codex/agents/`.

| Rule | Owning skill |
|---|---|
| 4. Architecture boundary | [product-contract](.agents/skills/hoi4-mod-setup-product-contract/SKILL.md) |
| 5. Repository source rules | [source-manifest](.agents/skills/hoi4-mod-setup-source-manifest/SKILL.md) |
| 5A. AI provider authentication and Codex App Server | [codex-integration](.agents/skills/hoi4-mod-setup-codex-integration/SKILL.md) |
| 5B. Coding-environment selection | [source-manifest](.agents/skills/hoi4-mod-setup-source-manifest/SKILL.md) |
| 6. Existing project scanner | [project-scanner](.agents/skills/hoi4-mod-setup-project-scanner/SKILL.md) |
| 7. Transaction contract | [transactions](.agents/skills/hoi4-mod-setup-transactions/SKILL.md) |
| 8. Merge and ownership rules | [transactions](.agents/skills/hoi4-mod-setup-transactions/SKILL.md) |
| 9. Credential and process rules | [security](.agents/skills/hoi4-mod-setup-security/SKILL.md) |
| 10. Optional workflow rules | [product-contract](.agents/skills/hoi4-mod-setup-product-contract/SKILL.md) |
| 10A. Image provider: hoi4-imagegen | [product-contract](.agents/skills/hoi4-mod-setup-product-contract/SKILL.md) |
| 11. UI rules | [ui-accessibility](.agents/skills/hoi4-mod-setup-ui-accessibility/SKILL.md) |
| 12. Testing and validation | [testing](.agents/skills/hoi4-mod-setup-testing/SKILL.md) |
| 13. Open-source repository rules | [open-source-release](.agents/skills/hoi4-mod-setup-open-source-release/SKILL.md) |
| 14. Living skill contract | [skill-maintenance](.agents/skills/hoi4-mod-setup-skill-maintenance/SKILL.md) |
| 17. Codex integration completion gate | [codex-integration](.agents/skills/hoi4-mod-setup-codex-integration/SKILL.md) |

Update the owning skill with any change to a workflow or invariant. Run the skill maintenance ownership check before completion.
For authentication or semantic analysis, section 17 applies in full.

## 15. Subagent routing

All custom subagents are spawned with `fork_context=false`. The parent prompt must contain the exact scope, files, constraints, accepted decisions, and handoff path.

Use:

- `hoi4setup_codex_integration_auditor` for ChatGPT authentication, App Server, structured analysis, and data-boundary audits
- `hoi4setup_source_manifest_auditor` for source, manifest, selective download, and wiki distribution audits
- `hoi4setup_scanner_auditor` for read-only scan evidence and classification audits
- `hoi4setup_transaction_recovery_auditor` for journal, apply, recovery, rollback, and fault-injection audits
- `hoi4setup_security_auditor` for credentials, process execution, filesystem containment, redaction, and supply-chain audits
- `hoi4setup_ui_accessibility_auditor` for bounded UI and accessibility audits or narrow fixes
- `hoi4setup_platform_release_auditor` for Windows, macOS, Linux, signing, notarization, packaging, and release evidence
- `hoi4setup_documentation_curator` for documentation-only consistency work
- `hoi4setup_skill_maintainer` for repo-local skill creation and updates

Subagents do not own final completion. The parent reviews every handoff and reruns the relevant final tests.

## 16. Completion report

For meaningful work, report:

- files changed
- product surfaces changed
- schemas or migrations changed
- security and credential impact
- transaction and rollback impact
- platform impact
- tests and fault scenarios run
- UI evidence when visible behavior changed
- documentation updated
- skills updated or a reason no skill update was needed
- subagent handoffs reviewed
- blockers, unsupported routes, and simplifications

Do not claim completion because the app builds or a single happy path works. Completion means the accepted behavior, failure handling, documentation, and relevant tests agree.
