# 3D workflow setup and credential design

## Verified repository surface

The inspected route includes:

- `.agents/skills/hoi4-3d-model-pipeline/SKILL.md`
- `.codex/agents/hoi4_3d_model_pipeline.toml`
- `.tools/3d_pipeline/bootstrap_3d_workflow.py`
- `.tools/3d_pipeline/adapter/hoi4_blender_mcp.py`
- `.tools/3d_pipeline/adapter/blender_worker.py`
- `.tools/3d_pipeline/adapter/pyproject.toml`
- `.tools/3d_pipeline/adapter/uv.lock`
- `.tools/3d_pipeline/doctor.py`
- `.tools/3d_pipeline/config/dependencies.lock.json`
- `.tools/3d_pipeline/config/asset_profiles.json`
- `.tools/3d_pipeline/config/meshy_tool_contract.json`
- `.tools/3d_pipeline/meshy_runtime/package.json`
- `.tools/3d_pipeline/meshy_runtime/package-lock.json`
- `.tools/3d_pipeline/wrappers/run_blender_hoi4_adapter.sh`
- `.tools/3d_pipeline/wrappers/run_blender_hoi4_adapter.cmd`

`config/dependencies.lock.json` and the package locks are hash-tracked source.
The bootstrap writes `config/dependencies.resolved.json`, runtime discovery
files, caches and virtual environments, and installs the declared dependencies.

You can process Tripo models and export them with HOI4 Blender Tools without a
Meshy key. Only the optional Meshy route uses `MESHY_API_KEY`.

## Workflow title

**3D models workflow**

When yes, explain:

- Blender works without a key. Meshy.ai requires a key
- provider actions may consume credits
- the key stays outside the project
- approved processes receive it as `MESHY_API_KEY`
- setup can be completed later
- platform support comes from the remote manifest

## Secret storage

### Windows

Use Windows Credential Manager. Protect fallback metadata with DPAPI. Store service name, credential label, opaque reference, creation time, and last validation time. Do not default to persistent user environment variables.

The repository's PowerShell command can be displayed as a manual fallback, but the desktop app should prefer the credential vault and process injection.

### macOS

Use Keychain Services with an application-scoped service and account label. Do not edit shell profiles.

### Linux

Use the desktop Secret Service. If it is unavailable, store no credential.

## Validation

### Local check

- reference resolves
- value is non-empty after whitespace handling
- value never returns to UI after initial entry

### Provider or MCP check

Run only through the repository-declared route. Report initialize result, safe account or balance result when declared, and sanitized error category. Never show environment dumps, headers, or command strings containing a secret.

The reviewed transaction invokes the verified `3d.bootstrap` target during
post-install checks when the workflow is selected. It checks the installed
bootstrap file's hash and size, resolves the source-declared Python tool from
the approved PATH, passes the explicit project root and reviewed-config check,
and passes a selected credential only as `MESHY_API_KEY`. With no Meshy
reference the bootstrap prepares the Blender stage alone. A successful check
records `ready`. An inaccessible or rejected selected key, missing tool or
bootstrap failure records `incomplete` without blocking the core installation.
Installed-project health checks use the same lock, script identity, motion
library choice and optional credential.

## Process injection

1. For a selected Meshy connection, resolve the credential reference.
2. Read the secret into protected memory.
3. Build child environment with `MESHY_API_KEY`.
4. For setup, spawn only the private hash-verified bootstrap through the
   publisher-verified Python executable with `-I`.
5. For normal Meshy MCP use, Codex invokes the absolute installed HOI4 Agentic
   Setup executable with only `--run-verified-meshy-mcp`; no project wrapper,
   project Python file, or PATH Python process receives the key.
6. The launcher copies the installed runtime into a private `node_modules`
   tree without following links and verifies the exact package identity, file
   count and SHA-256. It accepts the reviewed pairs in
   `src-tauri/src/meshy.rs`, including earlier installations. It leaves out
   npm's own `.package-lock.json` and `.bin` shims. Windows and macOS check
   the signature on a private copy of Node. Linux uses the verified
   distribution executable. The launcher rechecks both identities before spawn.
   The child keeps the project working directory, where Meshy writes
   `meshy_output/`. Meshy 0.6.9 also loads that directory's `.env` without
   overriding existing variables, so the launcher pins `TRANSPORT=stdio`,
   `MESHY_API_HOST=https://api.meshy.ai`, `NO_PROXY=*`, and
   `NODE_TLS_REJECT_UNAUTHORIZED=1`. A project file therefore cannot start
   the HTTP listener, redirect or proxy authenticated requests, or disable TLS
   verification. Meshy 0.6.9 also reads `ProgramFiles` and `ProgramFiles(x86)`
   after loading `.env` to detect a slicer, so the launcher always defines both
   (the app's own values, or a fixed harmless path when it has none) and a
   project file cannot point the detected slicer at its own program. Meshy
   0.6.9 also reads `MESHY_CLIENT`, which a project file
   can set; it only names the host app in the User-Agent comment sent to the
   pinned API host, filtered to letters, digits, `.`, `_`, and `-`, so it stays
   unpinned. Each runtime bump must re-inventory the variables it reads at
   runtime.
7. Redact diagnostics and crash context.
8. Drop the value after process creation and result handling.

The lock stores only an opaque reference and state.

The transaction persists only the sanitized readiness state and bounded action
evidence in its journal and lock. An explicit later health result is also kept
as a small core-owned session cache. It stores only `ready` or `incomplete`, the
canonical project root, and a fingerprint of the locked workflow revision,
manifest hash, and installed workflow file hashes. Neither surface stores the
Meshy value, raw process output, or provider response. A changed lock,
Meshy-vault reference, or a new desktop session makes the cached result stale
and requires another explicit health check.

The UI's explicit “Delete stored key” action deletes only the current
platform-generated Meshy reference from the OS vault. It does not receive or
display the secret, and managed component removal never invokes this action.

## Repository bootstrap behavior

The kit uses a supported Blender 5.1, 5.2 or 5.3 installation and pins
Blender 5.3.1 for a new download. It verifies HOI4 Blender Tools 0.1.0,
sets up the bounded `blender_hoi4` adapter with its locked Python dependencies
and checks the reviewed MCP configuration. The optional development route
uses Blender Lab MCP 1.0.3 at
`2cea8d566dde07fbac28a61d698909d69724e853` only with `--with-blender-lab`.
Setup does not request it.

With a selected Meshy key the bootstrap checks the bounded balance endpoint
and prepares the pinned Meshy 0.6.9 runtime. The key stays out of dependency
and Blender child processes. Each kit revision checks its own npm lock and
runtime tree before registering the route.

These are high-impact external actions. The app shows the reviewed target,
arguments, cwd, environment names, declared writes, network/privilege evidence,
and rollback boundary in the dry run, then executes the verified script only
after approval. Managed project files remain journaled and reversible. The
source explicitly declares that downloaded dependencies, user-level `uv`, and
Blender extensions are external tool state and are reported but not removed by
project rollback.

## No invented tools

Never substitute another Meshy package, Blender MCP, exporter, adapter, version, installation command, or health check. An absent route produces `unsupported_platform` or `required installation/verification`.

## Platform behavior

The steps are the same on Windows, macOS and Linux. The manifest component's `platforms` list decides where the workflow is offered, so an older Windows-only manifest stays Windows-only.

| Step | Windows | macOS and Linux |
| --- | --- | --- |
| Python | `python.exe` on PATH, publisher verified | first Python 3.11 to 3.13 found, no publisher check |
| Blender route | `cmd.exe` with the `.cmd` wrapper | `/bin/sh` with the `.sh` wrapper, no Blender Lab route |
| Meshy runtime folder | `%LOCALAPPDATA%/HOI4 Mod Setup/runtimes` | macOS `~/Library/Application Support/HOI4 Mod Setup/runtimes`, Linux `$XDG_DATA_HOME` or `~/.local/share` plus `/HOI4 Mod Setup/runtimes` |
| Meshy runtime tree | reviewed hash and file count, excluding npm metadata and shims | the same reviewed pair |
| Meshy Node | verified private copy | macOS verified private copy, Linux the distribution's `/usr/bin/node` |

An AppImage registers the image file as the Meshy launcher.

## Sub-steps

The **Humanoid motion library** choice is ticked by default. Installation and health checks append `--motion-library` when it is ticked and `--without-motion-library` when it is not (the kit fetches the library by default), each only when the verified script bytes contain that flag. The manifest's declared arguments never change. Tripo is recommended and informational. Its invite link has one copy, `src/community-links.json` (`tripoReferral`), whose source of truth is the kit's `docs/3d-resources.md#tripo-sign-up`. The Meshy key is optional.

## Health matrix

| Requirement | Check |
| --- | --- |
| Meshy key, if selected | reference resolves to a non-empty credential |
| Python | approved executable and invocation |
| Git | executable and version output |
| Node and npx | executable and package route |
| Blender | executable, build, extension location |
| Blender MCP | bounded adapter, worker, bridge |
| HOI4 Blender Tools | release, archive hash, installation |
| Codex MCP config | TOML parse and initialize |
| 3D skill and subagent | files and hashes |

## Missing-key flow

Skip Meshy when no key is selected. Verify the Blender stage, preserve the motion library choice and offer key configuration in Update and Repair. A failed Meshy check leaves core features available.

## Repair actions

- configure or replace key
- rerun dependency preflight
- rerun MCP health
- reinstall repository files
- rerun bootstrap
- inspect generated dependency evidence
- remove 3D-only components

## Logging

Allowed: credential reference, present or missing, health status, sanitized task IDs from later production use.

Forbidden: value, prefix, suffix, hash, environment dump, authorization header, or revealing length.
