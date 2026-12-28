# MCP setup

## Goal

MCP setup is derived from repository evidence. The app exposes each server's purpose, installation source, requirements, environment, state, and health.

## Current evidence

The source pins `hoi4-agent-tools@4.25.0` by npm SHA-512 integrity,
package-tree SHA-256 and file count, runtime-entry SHA-256 and size, and
13 required tool names. Each platform has a distinct package-tree identity.
Setup reads the exact route list from the selected revision, so an older
installation keeps the contract it reviewed. The managed integration guide
explains the tools. It cannot authorize executable content.

The bootstrap and Setup independently verify the complete installed tree
before Node starts. Setup materializes a verified private copy and rechecks
the executable hash before spawn. Windows uses the `.cmd` path to locate
the user prefix. Linux and Apple silicon Macs use native launchers. The
bootstrap pins its own npm toolchain and isolates the install from the user's
npm configuration. Repair uses the bootstrap from the locked revision.

For 3D, Setup registers the bounded Blender adapter through its declared
wrapper. A selected Meshy connection runs through Setup's verified launcher.
See [3D setup and credential handling](07_3d_meshy_credentials.md).

Package verification allows at most 32 MiB per file while retaining the
512 MiB total-tree and 10,000-file bounds. npm versions that emit a hidden
global `.package-lock.json` must retain the declared integrity there; when npm
does not emit that optional file, exact manifest integrity plus the complete
package-tree identity remain mandatory. Package version, tree evidence, and
required routes change with the canonical source manifest and are not copied
forward from an earlier release.

## MCP component fields

- server ID and display name
- capabilities
- source component
- platform support
- command and args
- cwd rule
- environment bindings
- required tools
- install source and version policy
- startup and tool timeouts
- health operation
- removal behavior

## Structured merge

Parse `.codex/config.toml` and preserve unrelated local servers. Validate command, cwd, secret handling, timeouts, duplicate IDs, and platform support.

Security-sensitive root values such as `approval_policy` and `sandbox_mode` receive explicit review. They are not copied silently.

## Health check

1. Require exact package name/version/integrity, canonical package-tree
   SHA-256/file count, runtime-entry SHA-256/size, and required tool evidence.
2. Resolve the reviewed wrapper only to its regular, link-free npm prefix; do
   not execute it.
3. Verify package metadata, any emitted hidden npm lock integrity, every
   installed package byte, and the runtime entry.
4. Verify the supported Node executable for the selected platform. Use the
   signed Windows executable, the private signed Apple silicon runtime or
   the trusted Linux package. Recheck its SHA-256 immediately at spawn.
5. Send the MCP JSON-RPC initialize request with protocol version, empty client
   capabilities, and client info, followed by `notifications/initialized`.
6. Require the exact negotiated protocol version, the reviewed package version
   advertised by the server, and a `tools` capability.
7. Call `tools/list` and require every route in the selected health rule.
8. Stop cleanly.

Do not run paid or mutating provider actions as generic health checks unless the repository declares a safe operation.

When any package-tree, entry, publisher, or tool evidence is unavailable, the
route remains unavailable and no same-named command is executed.

## Capability display

Setup uses the required tools in the selected manifest and the live MCP tool
list. The 4.25.0 health rule requires 13 routes. A package that declares
the Technology Tree Viewer must supply both `hoi4.tech_inspect` and
`hoi4.tech_render`. Comparisons use the inspector's `compare` mode.
The retired `hoi4.tech_compare` route cannot satisfy either check.
File and documentation additions can arrive through a manifest update.
Changes to the executable contract require a compatibility review.

## Credentials

Display only name, required state, secret state, source, and available or missing. Never display the value after entry.

## Status model

- not selected
- unsupported platform
- tool missing
- install planned
- installed, health not run
- healthy
- degraded
- blocked

## Update

Compare version policy, package evidence, command, configuration, environment requirements, and live tool list. Any package-source, command, or credential change requires review.

The published runtime must also be reproducible from immutable artifacts.
Pinning the top-level npm version does not pin transitive version ranges.
A canonical full-tree hash captured from one successful installation is not
proof that a later clean install will produce the same bytes. Before public
release, install the exact declared artifact into a disposable prefix and
verify the complete tree against the manifest. Publish a bundled runtime or
an integrity-complete pinned dependency closure when transitive resolution
can drift; do not replace the expected hash with whichever tree a user's
machine happens to contain, or bypass a failed check.

## Local unpublished package verification

`scripts/test_live_mcp.mjs` accepts `HOI4_MCP_LOCAL_TARBALL` only as an
explicit absolute path. It checks the local tarball's exact SHA-512 against
`package_integrity`, stages those verified bytes in its disposable prefix,
and skips only the registry integrity lookup. Package version, hidden npm lock
integrity when present, complete package-tree hash/count, runtime-entry
hash/size, protocol/version negotiation, and required tools remain mandatory.
The default path uses npm `dist.integrity` and fails closed while the pinned
version is unpublished. The application and bootstrap keep their registry
installation contract.

A pin verified only from a local tarball is not yet a published release. Before
it counts as published, replace the local-pack integrity with the published npm `dist.integrity`, recapture the complete tree and entry
from a clean published-package install, regenerate the canonical source
manifest, copy its committed Git blob into the bundle, and rerun the default
registry smoke test. Local smoke evidence does not prove npm publication.

## Removal

Remove only managed configuration contributions. Do not automatically uninstall a global package that may be shared by other projects. Report its external state instead.

## Security review

Highlight global package installation, network code download, writes outside the project, broad Codex sandbox settings, and servers that receive secrets.

## HOI4 Live Tools (optional workflow)

The current kit offers HOI4 Live Tools 1.6.0 on Windows and macOS. Setup
uses the release in the selected manifest. Home reads that version from `live.bootstrap` or
the provider catalog in earlier packages. The `workflow.live_tools` component installs
the `hoi4-live-playtest` skill and depends on `mcp.hoi4_live.bootstrap`.
Setup registers the per-user `hoi4-live` launcher in the selected clients'
project configuration. This kit revision has no Linux install route.

Setup checks the `live.bootstrap` command, fixed arguments, user privilege,
network access, writes and rollback boundary. The manifest pins the release
version, HTTPS URL, SHA-256 and byte count. The bootstrap checks the same
values before installation. Some older packages declare only the skill.

Flow, after the project files are written and verified:

1. The app re-reads the managed script from the project and checks it against the plan's hash and size.
2. It finds `python` on `PATH`, requires the Python Software Foundation publisher signature, and runs the script from a private verified copy with `-I --quiet --register none`, no credentials, and a 30 minute limit.
3. The script downloads the pinned archive over HTTPS (redirects only to GitHub hosts), checks size and SHA-256, extracts it safely to a temporary folder, and runs the release's `install.py --register none`: private environment, dependency install, and a start of the installed server that must list its tools. The installer writes the `hoi4-live` command in the install folder. The current bootstrap checks the size and SHA-256 of the matching native archive for Windows x64 or Apple silicon and passes the verified file to the installer.
4. Exit code 0 sets the workflow state to ready; any other result (3: the server did not verify; 4: a client registration failed; 5, from 1.5.0: the native runtime could not be installed), a missing Python, or a failed publisher check sets it to incomplete with the script's message (bounded and redacted). The core setup stays usable either way.

Removal removes only the managed project files and registrations. The installed program is external tool state, reported and not removed: `hoi4-live uninstall` (1.5.0 and newer) or `python install.py uninstall` from the release removes it, `hoi4-live doctor` checks it, and `hoi4-live update` moves it to a newer release. The server's own contract, exit codes, and layout are in `docs/integration.md` of the HOI4 Live Tools repository.
