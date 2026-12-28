# Source audit and verification record

## Audit scope

The checked-in setup package uses the format 7 manifest from
[Agentic HOI4 Modding](https://github.com/hoopsmc/Agentic-HOI4-Modding/commit/3d6ed95e43a9d716921b77f87da09fd4252757dd).
The generator read source revision `275819ab20ef76d56e9b5392eff281aea7f56452`.
The publication changes only `hoi4-mod-setup.manifest.json`. Its Git blob
is `83bd8082c13c6a78ca3b387cb6f6a88cf16b5497` and the SHA-256 of its 1,914,070 bytes is
`4003b8de3f0d4988b5ce6fa775cf7f9827d1db85fc19c8e2b3a0f86cdc46db18`.

`source-audit/current_manifest_identity.json` binds the published bytes to
the source revision. The 119 components declare HOI4 Agent Tools
4.25.0, the bounded Blender workflow, the optional Meshy runtime and
HOI4 Live Tools 1.6.0. Setup resolves each installation at a single
commit and checks the selected files against that manifest.

The [format 5 compatibility fixture](fixtures/README.md#format-5-bootstrap-fixture)
remains available to older locks with its exact hash. The inventories in
`source-audit/uploaded_sources_inventory.json` and
`source-audit/live_repository_inventory.json` describe the original audit
at revision `4c06817803a6c64ae54d43063d019617fd991c24`.

## Original audit

The supplied text sources were loaded, parsed, section-indexed, and reviewed. This covers `AGENTS(4).md`, `CHAOS_REDUX_MECHANICS(4).md`, every supplied skill Markdown file, every supplied `chaosx_*.toml` subagent file, and all three supplied catalog CSV snapshots.

The live repository inspection re-inventoried every manifest-declared skill and
Codex subagent path and verified its immutable Git-blob evidence. That
sync inspected the added and changed contract surfaces, including:

- `README.md`
- `AGENTS_template.md`
- `AGENTS_chaos_redux.md`
- `.codex/config.toml`
- the generic 3D skill and 3D subagent
- the Debug and Playtest skill, portrait router, AI probability auditor, and
  event UI worker
- `.tools/3d_pipeline/bootstrap_3d_workflow.py`
- the bounded `blender_hoi4` adapter, worker, profiles, and Meshy contract
- the app-owned Meshy launcher contract plus Blender Lab and production Blender adapter wrappers
- the checked-in 3D dependency record
- `docs/systems/hoi4_agent_tools_mcp_integration.md`
- the offline wiki directory structure and observed page names
- the wiki snapshot marker filename
- `.gitignore`
- the source-declared Codex and provider configuration
- native Claude Code, Cursor, Qoder, and OpenCode settings, MCP files, maps,
  and projected agent trees
- `.tools/sync/` generators and drift checks for canonical Claude sources

Unchanged workflow prose remains covered by its prior full-read audit plus the
new exact path, size, and SHA-256 inventory. The present update checks file evidence without claiming a fresh line-by-line
review of every unchanged wiki or workflow file.

## Verification limits

The body of every offline wiki article was not fully read. The installer design inspected the distribution, observed page set, required core page names, and snapshot marker. Binary media in the wiki and visual reference libraries were not individually inspected. Their paths, containment, hashes, and component ownership belong to installation validation.

The original audit recorded the source license and the wiki separately.
The format 7 manifest reports verified source and license metadata for the
wiki. It distinguishes wiki text from images, which retain their own terms.
Older projects use the provenance recorded at installation.

The schema-5 manifest at `cbefeb75cb469ec8b851baa542de53c47dcd754e` was generated from `7c3667037abd32422e5b9073add36098f208be17`. Its exact Git-blob SHA-256 is `2d2b2908959fa7ddd0148cbf8575a841d597776b0f735438288f3c2e76b0025c`; it contains 1665 file-evidence records. The MCP pin comes from npm registry integrity and a clean isolated published-package installation. Runtime resolution verifies every selected blob against the same immutable source revision before staging.

### Health and installation checks

The current Agent Tools health rule names 13 required tools. Setup compares
the server's advertised version and tool list with the selected revision.
The format 5 compatibility fixture separately requires its original 28 tools,
including the Technology Tree Viewer routes.

The 3D manifest declares uv and records the reviewed bootstrap arguments,
network access, expected external writes, current-user privilege and rollback
boundary. The upstream workflow regenerates file evidence when a declared
tree changes. File-only additions can then reach Setup without an app update.

## Original repository inventory

| Group | Observed role |
| --- | --- |
| `.agents/skills/` | Generic reusable HOI4 workflows |
| `.codex/agents/` | Generic bounded Codex subagents |
| `.codex/config.toml` | Codex and MCP configuration example |
| `.tools/3d_pipeline/` | Optional 3D bootstrap and support files |
| `hoi4_wiki/` (earlier `paradox_wiki/`) | Offline Markdown snapshot and media |
| `AGENTS_template.md` | Mod-agnostic project instruction template |
| `AGENTS_chaos_redux.md` | Full project-specific example |
| `README.md` | Setup guidance and repository overview |

Generic skills reviewed:

- `hoi4-3d-model-pipeline`
- `hoi4-debug-playtest`
- `hoi4-decisions-missions`
- `hoi4-events`
- `hoi4-feature-assets`
- `hoi4-feature-planning`
- `hoi4-focus-trees`
- `hoi4-frame-animation`
- `hoi4-improvement-loop`
- `hoi4-mtth`
- `hoi4-subagents`
- `hoi4-text-audio-research`

Selected-only workflow skills reviewed:

- `hoi4-portrait-production`
- `hoi4-comfyui`
- `hoi4-comfyui-local`
- `hoi4-comfyui-runpod`
- `hoi4-super-events`

Generic subagents reviewed:

- `hoi4_3d_model_pipeline`
- `hoi4_ai_probability_auditor`
- `hoi4_asset_source_researcher`
- `hoi4_audio_researcher`
- `hoi4_country_package_auditor`
- `hoi4_decision_mission_auditor`
- `hoi4_documentation_curator`
- `hoi4_event_ui_worker`
- `hoi4_feature_completion_auditor`
- `hoi4_focus_tree_auditor`
- `hoi4_generated_feature_art`
- `hoi4_icon_artist`
- `hoi4_improvement_loop_planner`
- `hoi4_localisation_auditor`
- `hoi4_quote_remark_researcher`
- `hoi4_repo_explorer`
- `hoi4_scripted_system_architect`
- `hoi4_skill_maintainer`
- `hoi4_spreadsheet_doc_worker`

Selected-only workflow subagents reviewed:

- `hoi4_portrait_creator`
- `hoi4_super_event_art_researcher`
- `hoi4_super_event_audio_researcher`
- `hoi4_super_event_quote_researcher`

## Findings that shape the product

### Exact commit content must be authoritative

Repository directory pages and cached listings can lag or differ. The application must resolve a commit first and expand that exact tree. A branch directory listing alone cannot define an installation.

### MCP package identity depends on the platform

The current manifest names the Windows launcher and the native Linux and
Apple silicon launchers. Each has a separate package-tree identity. Setup
checks the matching tree, verifies Node and starts the declared server entry.
An older project uses only the routes declared by its locked revision.

### 3D setup follows the selected source

The current workflow provides Windows and shell wrappers for HOI4 Blender
Tools. The selected source supplies the bootstrap, dependency locks and
optional Meshy runtime. Setup checks the declared files and keeps the motion
library choice when running a health check. See the [3D installation
contract](07_3d_meshy_credentials.md) for supported systems and credentials.

### Generic files still contain project-specific examples

Some reusable skills include absolute Chaos Redux paths or project-specific reference locations. The scanner must report them. AGENTS adaptation must replace, preserve by explicit approval, or remove them. They cannot become defaults for another mod.

### Wiki location follows the selected revision

Setup uses the destination, required pages, media policy and provenance from
the selected source. See [wiki installation](05_wiki_installation.md) for
the change of directory and the checks on older projects.

## Catalog observations

The supplied Chaos Redux event catalog snapshot contains hundreds of mixed-state records, including finished, new, needs-testing, blank, malformed, and shifted rows. The cluster and scenario snapshots contain smaller registries. This supports evidence-backed schema validation, explicit source ownership, and a rule against silent normalization. The application does not edit these catalogs during setup.

## Source precedence

1. The exact live repository commit defines the current reusable package.
2. Supplied project files define Chaos Redux-specific expectations and deeper examples.
3. Differences are recorded and reviewed. They are never silently resolved.
4. Repository scripts define actual executable behavior. Documentation remains guidance and evidence.

## Remaining source limitations

- keep source, wiki text and media provenance separate when refreshing the manifest
- publish new or changed executable routes only alongside a reviewed app-owned
  allowlisted adapter; file-only component additions remain dynamic
- retain the current immutable MCP package-tree and live tool-list health
  evidence whenever the supported package is republished

## Open-source GitHub repository references

The open-source repository additions were checked against current official GitHub documentation for repository customization and licensing, issue and pull request templates, CODEOWNERS, Dependabot version updates, and security policies on July 25, 2026.

The evidence inventory is stored in `source-audit/github_repository_practices.json`.

The package does not claim that repository settings, rulesets, signing environments, or private vulnerability reporting are active. Those require configuration in the final GitHub repository.

## OpenAI Codex integration verification, 2026-07-26

The official Codex App Server documentation was inspected for the product integration boundary. It identifies App Server as the deep product integration interface, documents stdio JSONL transport, ChatGPT-managed browser and device-code authentication, account state, rate-limit methods, and per-turn `outputSchema`.

The official ChatGPT plan help article confirms that users access Codex by signing in with their ChatGPT account and that availability and usage limits depend on current product policy.

The resulting product contract uses ChatGPT-managed authentication and does not request an OpenAI API key. Evidence is recorded in `source-audit/openai_codex_app_server.json`.
