//! Home's "Install tools": the HOI4 Factory tools that need no mod project.
//!
//! Each tool keeps the installer a project setup uses (the pinned bootstrap
//! script, the verified release archive, the pinned game library), run from a
//! private folder instead of a project. What this page installed is recorded in
//! `tools/inventory.json` of Setup's data folder, so it can be updated, repaired
//! and removed after a restart. A tool that was on the computer before is never
//! recorded as Setup's and is never removed here. Nothing is written into any
//! mod folder.

use crate::release_install::{
    install_release, installed_tree, remove_release, ReleaseDownloader, RemoveResult,
};
use crate::security::sha256_bytes;
use crate::AppError;
use hoi4_setup_core::release_binary::{ReleaseBinaryRoute, PROVIDER_ID};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

pub const AGENT_TOOLS: &str = "agent_tools";
pub const LIVE_TOOLS: &str = "live_tools";
pub const IMAGEGEN: &str = "imagegen";
pub const SCRIPT_EXTENDER: &str = "script_extender";

const AGENT_PACKAGE: &str = "hoi4-agent-tools";
const INVENTORY: &str = "tools/inventory.json";

/// The project component that needs each tool. Imagegen has none: a mod keeps
/// its own copy, so removing the shared one breaks nothing.
pub fn project_component(tool: &str) -> Option<&'static str> {
    match tool {
        AGENT_TOOLS => Some("mcp.hoi4_agent_tools"),
        LIVE_TOOLS => Some("workflow.live_tools"),
        SCRIPT_EXTENDER => Some("workflow.script_extender"),
        _ => None,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Record {
    pub version: String,
    /// The tool was not on this computer before this page installed it.
    pub owned: bool,
    /// `installing`, `ready` or `incomplete`.
    pub state: String,
    pub revision: String,
    /// hoi4-imagegen: the hash of the files that were written.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tree_sha256: Option<String>,
    /// hoi4-imagegen while it is being written: the version and hash of the
    /// whole copy this one replaces.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub replaces: Option<(String, String)>,
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct Inventory {
    #[serde(default)]
    pub tools: BTreeMap<String, Record>,
}

impl Inventory {
    /// A list that cannot be parsed moves to a new name, so nothing counts as
    /// Setup's. Returns that name.
    pub fn set_aside_damaged(app_root: &Path) -> Result<Option<String>, AppError> {
        let path = app_root.join(INVENTORY);
        let Ok(bytes) = std::fs::read(&path) else {
            return Ok(None);
        };
        if serde_json::from_slice::<Self>(&bytes).is_ok() {
            return Ok(None);
        }
        let name = format!("inventory.damaged-{}.json", uuid::Uuid::new_v4());
        std::fs::rename(&path, path.with_file_name(&name))?;
        Ok(Some(name))
    }

    pub fn read(app_root: &Path) -> Result<Self, AppError> {
        Self::set_aside_damaged(app_root)?;
        match std::fs::read(app_root.join(INVENTORY)) {
            Ok(bytes) => serde_json::from_slice(&bytes).map_err(|error| {
                AppError::Transaction(format!("the list of installed tools is damaged: {error}"))
            }),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(error) => Err(error.into()),
        }
    }

    fn write(&self, app_root: &Path) -> Result<(), AppError> {
        let path = app_root.join(INVENTORY);
        let folder = path.parent().expect("the inventory has a folder");
        std::fs::create_dir_all(folder)?;
        if crate::security::path_has_link_component(folder) {
            return Err(AppError::PathSecurity(
                "Setup's tool folder contains a link".into(),
            ));
        }
        let bytes = serde_json::to_vec_pretty(self)
            .map_err(|error| AppError::Transaction(error.to_string()))?;
        let staged = path.with_extension("json.new");
        std::fs::write(&staged, bytes)?;
        std::fs::rename(&staged, &path)?;
        Ok(())
    }

    fn set(app_root: &Path, tool: &str, record: Option<Record>) -> Result<(), AppError> {
        let mut inventory = Self::read(app_root)?;
        match record {
            Some(record) => inventory.tools.insert(tool.into(), record),
            None => inventory.tools.remove(tool),
        };
        inventory.write(app_root)
    }
}

/// Where the tools live on this computer.
#[derive(Debug, Clone)]
pub struct Places {
    pub app_root: PathBuf,
    /// The npm prefix the Agent Tools bootstrap installs into.
    pub npm_prefix: PathBuf,
    /// HOI4 Live Tools' own folder; `None` where it does not run.
    pub live_prefix: Option<PathBuf>,
    /// The base of the script extender's record; `None` off Windows.
    pub local_app_data: Option<PathBuf>,
}

impl Places {
    pub fn of_this_computer() -> Result<Self, AppError> {
        let app_root = crate::paths::application_data_root()?;
        let home = || {
            std::env::var_os("HOME")
                .map(PathBuf::from)
                .filter(|path| path.is_absolute())
                .ok_or_else(|| AppError::PathSecurity("HOME is unavailable".into()))
        };
        let (npm_prefix, live_prefix) = if cfg!(target_os = "windows") {
            let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
            (
                crate::paths::windows_npm_prefix()?,
                local.map(|path| path.join("hoi4-live-tools")),
            )
        } else if cfg!(target_os = "macos") {
            let support = home()?.join("Library/Application Support");
            (
                support.join("hoi4-mod-setup/npm"),
                Some(support.join("hoi4-live-tools")),
            )
        } else {
            // The bootstrap's own prefix, which is inside Setup's data folder.
            (app_root.join("npm"), None)
        };
        Ok(Self {
            app_root,
            npm_prefix,
            live_prefix,
            local_app_data: crate::accelerator::local_app_data(),
        })
    }

    pub fn agent_package(&self) -> PathBuf {
        let modules = if cfg!(target_os = "windows") {
            "node_modules"
        } else {
            "lib/node_modules"
        };
        self.npm_prefix.join(modules).join(AGENT_PACKAGE)
    }

    /// The shared hoi4-imagegen store, laid out like a project's copy.
    pub fn imagegen_root(&self) -> PathBuf {
        self.app_root.join("shared")
    }

    fn extender_pins(&self) -> &'static [crate::accelerator::AcceleratorPin] {
        crate::extender::PINS
    }
}

fn json_version(path: &Path) -> Option<String> {
    let value: serde_json::Value = serde_json::from_slice(&std::fs::read(path).ok()?).ok()?;
    let version = value.get("version")?.as_str()?;
    (version.len() <= 32
        && version
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-'))
    .then(|| version.to_owned())
}

/// The version on this computer, whoever installed it. `Some("")` when the
/// tool is there and its version cannot be read.
pub fn present(places: &Places, inventory: &Inventory, tool: &str) -> Option<String> {
    match tool {
        AGENT_TOOLS => {
            let package = places.agent_package();
            package
                .is_dir()
                .then(|| json_version(&package.join("package.json")).unwrap_or_default())
        }
        LIVE_TOOLS => {
            let prefix = places.live_prefix.as_ref()?;
            prefix
                .join("app")
                .is_dir()
                .then(|| json_version(&prefix.join("install.json")).unwrap_or_default())
        }
        IMAGEGEN => {
            let record = inventory.tools.get(IMAGEGEN)?;
            let here = |version: &str| {
                installed_tree(&places.imagegen_root(), version)
                    .ok()
                    .flatten()
                    .map(|_| version.to_owned())
            };
            // A stopped update may not have reached the new folder yet.
            here(&record.version).or_else(|| here(&record.replaces.as_ref()?.0))
        }
        SCRIPT_EXTENDER => {
            let base = places.local_app_data.as_deref()?;
            crate::extender::status(Some(base), places.extender_pins()).installed_version
        }
        _ => None,
    }
}

/// Whether version `left` comes after `right`. A version that cannot be read
/// as numbers is never newer and never older.
fn is_newer(left: &str, right: &str) -> bool {
    /// The numbers, whether it is a full release, and the pre-release parts.
    type Key<'a> = (Vec<u64>, bool, Vec<(u64, &'a str)>);
    fn key(version: &str) -> Option<Key<'_>> {
        let (core, early) = match version.split_once('-') {
            Some((core, early)) => (core, Some(early)),
            None => (version, None),
        };
        let mut numbers = core
            .split('.')
            .map(|part| part.parse().ok())
            .collect::<Option<Vec<u64>>>()?;
        while numbers.last() == Some(&0) {
            numbers.pop();
        }
        let parts = early
            .into_iter()
            .flat_map(|early| early.split('.'))
            .map(|part| match part.parse() {
                Ok(number) => (number, ""),
                Err(_) => (u64::MAX, part),
            })
            .collect();
        Some((numbers, early.is_none(), parts))
    }
    matches!((key(left), key(right)), (Some(left), Some(right)) if left > right)
}

/// What a tool's installer needs from the resolved source.
#[derive(Debug, Clone, Default)]
pub struct Release {
    pub version: String,
    /// The bootstrap script's path, SHA-256 and size.
    pub script: Option<(String, String, Option<u64>)>,
}

/// The releases one exact source revision declares for this computer.
#[derive(Default)]
pub struct Catalog {
    pub revision: String,
    pub releases: BTreeMap<&'static str, Release>,
    pub imagegen: Option<ReleaseBinaryRoute>,
}

pub fn catalog_of(
    resolution: &crate::source::SourceResolution,
    platform: crate::models::Platform,
) -> Catalog {
    let manifest = &resolution.manifest;
    let supported = |component: &str| {
        manifest
            .components
            .iter()
            .find(|item| item.id == component)
            .filter(|item| {
                item.platforms
                    .iter()
                    .any(|declared| declared.supports(platform))
            })
    };
    let parameter = |component: &str, name: &str| {
        supported(component)?
            .validation
            .iter()
            .find_map(|rule| rule.parameters.get(name)?.as_str().map(str::to_owned))
    };
    let script = |component: &str| {
        let file = supported(component)?.expected_files.first()?;
        Some((file.path.clone(), file.sha256.clone()?, file.size))
    };
    let mut releases = BTreeMap::new();
    let mut scripted = |tool, owner: &str, parameter_name: &str, bootstrap: &str| {
        if let (Some(version), Some(script)) = (parameter(owner, parameter_name), script(bootstrap))
        {
            releases.insert(
                tool,
                Release {
                    version,
                    script: Some(script),
                },
            );
        }
    };
    scripted(
        AGENT_TOOLS,
        "mcp.hoi4_agent_tools",
        "package_version",
        "mcp.hoi4_agent_tools.bootstrap",
    );
    if hoi4_setup_core::live_testing::live_tools_supported(platform) {
        scripted(
            LIVE_TOOLS,
            "workflow.live_tools",
            "release_version",
            "mcp.hoi4_live.bootstrap",
        );
    }
    let imagegen = manifest
        .image_generation
        .as_ref()
        .and_then(|catalog| catalog.get("providers")?.as_array())
        .and_then(|rows| {
            rows.iter()
                .find(|row| row.get("id").and_then(|id| id.as_str()) == Some(PROVIDER_ID))
        })
        .and_then(|row| ReleaseBinaryRoute::from_provider(row).ok())
        .filter(|route| route.target_for(platform, std::env::consts::ARCH).is_ok());
    if let Some(route) = &imagegen {
        releases.insert(
            IMAGEGEN,
            Release {
                version: route.version.clone(),
                script: None,
            },
        );
    }
    if platform == crate::models::Platform::Windows {
        if let Some(pin) = crate::extender::shipped_pin() {
            releases.insert(
                SCRIPT_EXTENDER,
                Release {
                    version: pin.version.to_string(),
                    script: None,
                },
            );
        }
    }
    Catalog {
        revision: resolution.identity.resolved_revision.clone(),
        releases,
        imagegen,
    }
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct Dependent {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ToolEntry {
    pub id: &'static str,
    pub name: &'static str,
    pub line: &'static str,
    /// `computer` or `game`.
    pub scope: &'static str,
    /// The folder it goes into, or an empty line when the game is missing.
    pub destination: String,
    /// hoi4-imagegen: the folder of the version that is here.
    pub installed_folder: Option<String>,
    pub available: Option<String>,
    pub installed: Option<String>,
    /// `absent`, `installed`, `update`, `incomplete`, `outside` or `unavailable`.
    pub state: &'static str,
    pub reason: Option<String>,
    pub removable: bool,
    /// Why it stays, for a tool that is here and not removable.
    pub keep_reason: Option<&'static str>,
    pub downloads: &'static str,
    /// Programs Setup installs first, when they are missing.
    pub needs: Vec<&'static str>,
    pub dependents: Vec<Dependent>,
}

/// What the computer lacks, found by the caller.
#[derive(Debug, Clone, Default)]
pub struct Host {
    pub game_dir: Option<PathBuf>,
    pub needs_python: bool,
    pub needs_node: bool,
    /// The mods Home knows, with the components each one has.
    pub mods: Vec<(Dependent, Vec<String>)>,
}

struct Described {
    id: &'static str,
    name: &'static str,
    line: &'static str,
    scope: &'static str,
    downloads: &'static str,
}

const DESCRIBED: [Described; 4] = [
    Described {
        id: AGENT_TOOLS,
        name: "HOI4 Agent Tools",
        line: "The MCP server your coding client uses to check, search and render a mod.",
        scope: "computer",
        downloads: "The pinned package from registry.npmjs.org, and Node.js from nodejs.org where it is missing.",
    },
    Described {
        id: LIVE_TOOLS,
        name: "HOI4 Live Tools",
        line: "Tests the running game: fires events, reads the log and takes screenshots. Experimental.",
        scope: "computer",
        downloads: "The pinned release from github.com and its Python packages from pypi.org.",
    },
    Described {
        id: IMAGEGEN,
        name: "HOI4 Imagegen",
        line: "Makes focus icons, portraits and other game art. You sign in when you first use it.",
        scope: "computer",
        downloads: "One release archive from github.com.",
    },
    Described {
        id: SCRIPT_EXTENDER,
        name: "HOI4 Script Extender",
        line: "Adds script commands to the game. Experimental.",
        scope: "game",
        downloads: "One release archive from github.com.",
    },
];

/// Every tool with its state. `catalog` is `None` while the source cannot be
/// read: what is installed still shows and can still be removed.
pub fn overview(
    places: &Places,
    catalog: Option<&Catalog>,
    host: &Host,
) -> Result<Vec<ToolEntry>, AppError> {
    let inventory = Inventory::read(&places.app_root)?;
    let shown = |path: &Path| crate::paths::user_facing_path(path);
    Ok(DESCRIBED
        .iter()
        .map(|tool| {
            let installed = present(places, &inventory, tool.id);
            let available = catalog
                .and_then(|catalog| catalog.releases.get(tool.id))
                .map(|release| release.version.clone());
            let record = inventory.tools.get(tool.id);
            let destination = match tool.id {
                AGENT_TOOLS => shown(&places.npm_prefix),
                LIVE_TOOLS => places.live_prefix.as_deref().map(shown).unwrap_or_default(),
                IMAGEGEN => {
                    let root = places.imagegen_root();
                    // The folder the next install writes.
                    let written = match (installed.as_ref(), available.as_ref()) {
                        (Some(here), Some(release)) if is_newer(here, release) => Some(here),
                        (here, release) => release.or(here),
                    };
                    match written {
                        Some(version) => shown(&imagegen_folder(&root, version)),
                        None => shown(&root),
                    }
                }
                _ => host.game_dir.as_deref().map(shown).unwrap_or_default(),
            };
            let installed_folder = installed
                .as_ref()
                .filter(|_| tool.id == IMAGEGEN)
                .map(|version| shown(&imagegen_folder(&places.imagegen_root(), version)));
            let keep_reason = installed
                .as_ref()
                .and_then(|_| removal_refusal(places, &inventory, tool.id));
            let removable = installed.is_some() && keep_reason.is_none();
            let platform_missing = (tool.id == LIVE_TOOLS && places.live_prefix.is_none())
                || (tool.id == SCRIPT_EXTENDER && places.local_app_data.is_none());
            let mut reason = None;
            let state = if let Some(version) = &installed {
                // A newer copy than the release is one the user put there since.
                let newer_here = available
                    .as_ref()
                    .is_some_and(|release| is_newer(version, release));
                if record.is_some_and(|r| r.state != "ready" && (r.owned || !newer_here)) {
                    "incomplete"
                } else if available
                    .as_ref()
                    .is_some_and(|release| is_newer(release, version))
                {
                    "update"
                } else if removable {
                    "installed"
                } else {
                    "outside"
                }
            } else if available.is_none() {
                reason = Some(if platform_missing {
                    "Not available for this system.".to_string()
                } else if catalog.is_none() {
                    "Needs a connection to read the current release.".to_string()
                } else {
                    "No release for this computer yet.".to_string()
                });
                "unavailable"
            } else if tool.id == SCRIPT_EXTENDER && host.game_dir.is_none() {
                reason =
                    Some("Needs Hearts of Iron IV, which was not found on this computer.".into());
                "unavailable"
            } else {
                "absent"
            };
            let mut needs = Vec::new();
            if matches!(tool.id, AGENT_TOOLS | LIVE_TOOLS) && host.needs_python {
                needs.push("Python");
            }
            if tool.id == AGENT_TOOLS && host.needs_node {
                needs.push("Node.js");
            }
            let dependents = project_component(tool.id)
                .map(|component| {
                    host.mods
                        .iter()
                        .filter(|(_, components)| components.iter().any(|id| id == component))
                        .map(|(dependent, _)| dependent.clone())
                        .collect()
                })
                .unwrap_or_default();
            ToolEntry {
                id: tool.id,
                name: tool.name,
                line: tool.line,
                scope: tool.scope,
                destination,
                installed_folder,
                available,
                installed,
                state,
                reason,
                removable,
                keep_reason,
                downloads: tool.downloads,
                needs,
                dependents,
            }
        })
        .collect())
}

/// Runs a verified bootstrap script, or Live Tools' own uninstaller.
pub trait Runner {
    /// Installs; the script decides where. `Ok(Err(..))` is a reported failure.
    fn bootstrap(&self, tool: &str, script: &[u8]) -> Result<Result<(), String>, AppError>;
    fn uninstall_live_tools(&self, prefix: &Path) -> Result<Result<(), String>, AppError>;
    fn cancelled(&self) -> bool;
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct ToolResult {
    pub tool: String,
    /// `installed`, `removed`, `kept`, `failed` or `cancelled`.
    pub outcome: String,
    pub message: String,
}

fn result(tool: &str, outcome: &str, message: impl Into<String>) -> ToolResult {
    ToolResult {
        tool: tool.into(),
        outcome: outcome.into(),
        message: message.into(),
    }
}

/// Reads a script of the source by path, checked against its SHA-256 and size.
pub type FetchScript<'a> = dyn Fn(&str, &str, Option<u64>) -> Result<Vec<u8>, AppError> + 'a;

/// A download that ends the install when it was cancelled meanwhile, before
/// anything is written.
struct Stoppable<'a> {
    inner: &'a dyn ReleaseDownloader,
    runner: &'a dyn Runner,
    stopped: std::cell::Cell<bool>,
}

impl ReleaseDownloader for Stoppable<'_> {
    fn download(&self, url: &str, limit: u64) -> Result<Vec<u8>, AppError> {
        let bytes = self.inner.download(url, limit);
        if self.runner.cancelled() {
            self.stopped.set(true);
            return Err(AppError::Transaction("stopped".into()));
        }
        bytes
    }
}

fn imagegen_folder(root: &Path, version: &str) -> PathBuf {
    hoi4_setup_core::release_binary::version_dir(version)
        .split('/')
        .fold(root.to_path_buf(), |path, part| path.join(part))
}

/// Remove the half-written folder that an `installing` record names.
fn clear_partial(root: &Path, version: &str) -> Result<(), AppError> {
    let mut parts = Path::new(version).components();
    let folder = imagegen_folder(root, version);
    if !matches!(
        (parts.next(), parts.next()),
        (Some(std::path::Component::Normal(_)), None)
    ) || folder
        .parent()
        .is_some_and(crate::security::path_has_link_component)
    {
        return Err(AppError::PathSecurity(format!(
            "{} is not inside Setup's tool folder and was left alone",
            folder.display()
        )));
    }
    remove_tree(&folder)
}

/// Install, update or repair one tool. A failure or a cancellation leaves no
/// half of a tool that was not there before; one that was there is recorded as
/// incomplete, and stays not Setup's.
pub fn install(
    places: &Places,
    catalog: &Catalog,
    tool: &str,
    game_dir: Option<&Path>,
    fetch_script: &FetchScript,
    downloader: &dyn ReleaseDownloader,
    runner: &dyn Runner,
) -> Result<ToolResult, AppError> {
    let release = catalog.releases.get(tool).ok_or_else(|| {
        AppError::UnsupportedPlatform("this tool is not offered for this computer".into())
    })?;
    let untouched = || {
        result(
            tool,
            "cancelled",
            "Stopped. Nothing of the tool was changed.",
        )
    };
    if runner.cancelled() {
        return Ok(untouched());
    }
    let inventory = Inventory::read(&places.app_root)?;
    let before = inventory.tools.get(tool).cloned();
    let was_present = present(places, &inventory, tool).is_some();
    // A copy of the user's own that a failed update left unusable stays theirs.
    let owned = match &before {
        Some(record) => record.owned || (!was_present && record.state == "ready"),
        None => !was_present,
    };
    // The page may be older than the copy: a newer one is never written over,
    // nor one of the release's version that Setup did not install.
    if matches!(tool, AGENT_TOOLS | LIVE_TOOLS) {
        let unfinished = before
            .as_ref()
            .is_some_and(|record| record.state != "ready");
        if present(places, &inventory, tool).is_some_and(|here| {
            is_newer(&here, &release.version)
                || (!owned && !unfinished && !is_newer(&release.version, &here))
        }) {
            return Ok(result(
                tool,
                "kept",
                "The copy on this computer is not older than the release, so it stays.",
            ));
        }
    }
    let record = |state: &str, tree: Option<String>| Record {
        version: release.version.clone(),
        owned,
        state: state.into(),
        revision: catalog.revision.clone(),
        tree_sha256: tree,
        replaces: None,
    };
    let downloader = Stoppable {
        inner: downloader,
        runner,
        stopped: Default::default(),
    };
    // The whole copy that was here before this run.
    let mut previous = before.clone();

    let outcome: Result<Option<String>, String> = match tool {
        AGENT_TOOLS | LIVE_TOOLS => {
            let (path, sha256, size) = release
                .script
                .as_ref()
                .ok_or_else(|| AppError::Source("the source declares no installer".into()))?;
            let script = fetch_script(path, sha256, *size)?;
            if runner.cancelled() {
                return Ok(untouched());
            }
            // Recorded before the script runs: a closed app still knows what to
            // repair or remove.
            Inventory::set(&places.app_root, tool, Some(record("installing", None)))?;
            let live_folder_was_there = places.live_prefix.as_ref().is_some_and(|p| p.exists());
            let ran = runner.bootstrap(tool, &script)?;
            if ran.is_err() && !was_present && owned {
                discard_partial(places, tool, live_folder_was_there)?;
            }
            ran.map(|()| None)
        }
        IMAGEGEN => {
            let route = catalog.imagegen.as_ref().expect("listed with a route");
            let target =
                route.target_for(crate::models::Platform::current(), std::env::consts::ARCH)?;
            let root = places.imagegen_root();
            std::fs::create_dir_all(&root)?;
            // A closed app left a half-written folder: it goes first.
            if let Some(left) = before
                .as_ref()
                .filter(|r| r.state == "installing" && r.tree_sha256.is_none())
            {
                clear_partial(&root, &left.version)?;
                previous = left.replaces.clone().map(|(version, tree)| Record {
                    version,
                    state: "ready".into(),
                    tree_sha256: Some(tree),
                    replaces: None,
                    ..left.clone()
                });
            }
            let known = previous
                .as_ref()
                .filter(|r| r.version == route.version)
                .and_then(|r| r.tree_sha256.as_deref());
            // Recorded before the folder is made. A folder that is already
            // there is never claimed, so a retry cannot clear it.
            if !imagegen_folder(&root, &route.version).exists() {
                let mut started = record("installing", None);
                started.replaces = previous
                    .as_ref()
                    .and_then(|r| Some((r.version.clone(), r.tree_sha256.clone()?)));
                Inventory::set(&places.app_root, tool, Some(started))?;
            }
            match install_release(&root, &route.version, target, known, &downloader) {
                Ok(receipt) => {
                    // The version this one replaces goes, while it is unchanged.
                    if let Some(old) = previous.as_ref().filter(|r| r.version != route.version) {
                        if let Some(tree) = &old.tree_sha256 {
                            let _ = remove_release(&root, &old.version, tree);
                        }
                    }
                    Ok(Some(receipt.tree_sha256))
                }
                Err(error) => Err(error.to_string()),
            }
        }
        SCRIPT_EXTENDER => {
            let base = places.local_app_data.as_deref().ok_or_else(|| {
                AppError::UnsupportedPlatform("the script extender is for Windows".into())
            })?;
            let game = game_dir.ok_or_else(|| {
                AppError::Transaction("Hearts of Iron IV was not found on this computer".into())
            })?;
            let pin = crate::extender::shipped_pin()
                .ok_or_else(|| AppError::Source("no pinned release".into()))?;
            if crate::accelerator::is_in(base, game) {
                Err("The engine accelerator is in the game. Take it out first; the two are not tested together.".into())
            } else {
                crate::extender::install(base, game, &pin, &downloader)
                    .map(|_| None)
                    .map_err(|error| error.to_string())
            }
        }
        _ => return Err(AppError::Transaction("unknown tool".into())),
    };

    let cancelled = runner.cancelled();
    match outcome {
        Ok(tree) => {
            Inventory::set(&places.app_root, tool, Some(record("ready", tree)))?;
            Ok(result(tool, "installed", "Installed and checked."))
        }
        Err(message) => {
            let stopped = downloader.stopped.get();
            let inventory = Inventory::read(&places.app_root)?;
            // Whether something here may be half written.
            let damaged = if tool == IMAGEGEN {
                // Its installer removes its own folder; the record stays only
                // where that did not work, so a retry clears it.
                let left = inventory.tools.get(tool).is_some_and(|r| {
                    r.state == "installing"
                        && imagegen_folder(&places.imagegen_root(), &r.version).exists()
                });
                if !left {
                    Inventory::set(&places.app_root, tool, previous)?;
                }
                left
            } else if stopped {
                Inventory::set(&places.app_root, tool, before)?;
                false
            } else {
                let here = present(places, &inventory, tool).is_some();
                // The script extender keeps its own record of what is Setup's.
                let kept = if (!here && (owned || tool == SCRIPT_EXTENDER))
                    || (tool == SCRIPT_EXTENDER && was_present && before.is_none())
                {
                    None
                } else {
                    let mut kept = before
                        .filter(|_| was_present)
                        .unwrap_or_else(|| record("incomplete", None));
                    kept.state = "incomplete".into();
                    Some(kept)
                };
                let damaged = kept.is_some() && (here || !was_present);
                Inventory::set(&places.app_root, tool, kept)?;
                damaged
            };
            let gone = !stopped
                && was_present
                && present(places, &Inventory::read(&places.app_root)?, tool).is_none();
            let left = if damaged {
                Some("What is on this computer may be incomplete and needs repair.")
            } else if gone {
                Some("The copy that was here is no longer found.")
            } else {
                None
            };
            Ok(if stopped {
                untouched()
            } else if cancelled {
                let left = left.unwrap_or("Nothing half installed was left.");
                result(tool, "cancelled", format!("Stopped. {left}"))
            } else {
                let mut message = crate::security::redact_secrets(&message, &[]);
                if let Some(left) = left {
                    message = format!("{}. {left}", message.trim_end_matches('.'));
                }
                result(tool, "failed", message)
            })
        }
    }
}

/// Take away what a stopped bootstrap left of a tool that was not there before.
fn discard_partial(
    places: &Places,
    tool: &str,
    live_folder_was_there: bool,
) -> Result<(), AppError> {
    match tool {
        AGENT_TOOLS => remove_agent_package(places),
        LIVE_TOOLS => {
            if let Some(prefix) = places.live_prefix.as_ref() {
                if !live_folder_was_there {
                    remove_tree(prefix)?;
                } else {
                    for name in ["app", "app.new", "app.old", "venv", "native", "native.new"] {
                        remove_tree(&prefix.join(name))?;
                    }
                }
            }
            Ok(())
        }
        _ => Ok(()),
    }
}

fn remove_tree(path: &Path) -> Result<(), AppError> {
    match std::fs::symlink_metadata(path) {
        Ok(metadata) if metadata.is_dir() && !crate::security::is_link_metadata(&metadata) => {
            std::fs::remove_dir_all(path).map_err(AppError::from)
        }
        Ok(_) => Err(AppError::PathSecurity(format!(
            "{} is not an ordinary folder and was left alone",
            path.display()
        ))),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.into()),
    }
}

/// Delete the Agent Tools package and the command files that start it. The
/// folder is renamed first, so a running server refuses the removal as a whole.
fn remove_agent_package(places: &Places) -> Result<(), AppError> {
    let package = places.agent_package();
    if crate::security::path_has_link_component(&places.npm_prefix) {
        return Err(AppError::PathSecurity(
            "the npm folder contains a link and was left alone".into(),
        ));
    }
    if package.exists() {
        let aside = package.with_file_name(format!(
            ".{AGENT_PACKAGE}-removing-{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::rename(&package, &aside).map_err(|_| {
            AppError::Transaction(
                "HOI4 Agent Tools is running. Close your coding clients, then remove it again."
                    .into(),
            )
        })?;
        remove_tree(&aside)?;
    }
    let commands = if cfg!(target_os = "windows") {
        places.npm_prefix.clone()
    } else {
        places.npm_prefix.join("bin")
    };
    let Ok(entries) = std::fs::read_dir(&commands) else {
        return Ok(());
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(metadata) = std::fs::symlink_metadata(&path) else {
            continue;
        };
        let starts_it = if metadata.file_type().is_symlink() {
            std::fs::read_link(&path).is_ok_and(|to| {
                to.to_string_lossy()
                    .contains("node_modules/hoi4-agent-tools/")
            })
        } else if metadata.is_file() && metadata.len() < 16 * 1024 {
            std::fs::read_to_string(&path).is_ok_and(|text| {
                text.contains("node_modules\\hoi4-agent-tools\\")
                    || text.contains("node_modules/hoi4-agent-tools/")
            })
        } else {
            false
        };
        if starts_it {
            std::fs::remove_file(&path)?;
        }
    }
    Ok(())
}

/// Why this page may not remove a tool, or `None` when it may.
pub fn removal_refusal(places: &Places, inventory: &Inventory, tool: &str) -> Option<&'static str> {
    let here = present(places, inventory, tool);
    if tool == SCRIPT_EXTENDER {
        // Its own record shows that Setup put it there.
        return here.is_none().then_some("It is not installed.");
    }
    let Some(record) = inventory.tools.get(tool) else {
        return Some("It was installed outside this page, so Setup does not remove it.");
    };
    if !record.owned {
        return Some("It was on this computer before, so Setup does not remove it.");
    }
    None
}

pub fn remove(
    places: &Places,
    tool: &str,
    game_dir: Option<&Path>,
    runner: &dyn Runner,
) -> Result<ToolResult, AppError> {
    let inventory = Inventory::read(&places.app_root)?;
    if let Some(reason) = removal_refusal(places, &inventory, tool) {
        return Ok(result(tool, "kept", reason));
    }
    let message = match tool {
        AGENT_TOOLS => {
            remove_agent_package(places)?;
            "Removed. Node.js and Python stay."
        }
        LIVE_TOOLS => {
            let prefix = places
                .live_prefix
                .as_ref()
                .ok_or_else(|| AppError::UnsupportedPlatform("not on this system".into()))?;
            if prefix.join("app/install.py").is_file() {
                if let Err(message) = runner.uninstall_live_tools(prefix)? {
                    return Ok(result(tool, "failed", message));
                }
            } else {
                for name in ["app", "app.new", "app.old", "venv", "native"] {
                    remove_tree(&prefix.join(name))?;
                }
            }
            "Removed. Your Live Tools settings and reports stay in its folder."
        }
        IMAGEGEN => {
            let record = &inventory.tools[IMAGEGEN];
            let root = places.imagegen_root();
            let mut copies = Vec::new();
            match &record.tree_sha256 {
                Some(tree) => copies.push((&record.version, tree)),
                None if record.state == "installing" => clear_partial(&root, &record.version)?,
                None => {}
            }
            copies.extend(
                record
                    .replaces
                    .as_ref()
                    .map(|(version, tree)| (version, tree)),
            );
            for (version, tree) in copies {
                match remove_release(&root, version, tree)? {
                    RemoveResult::ModifiedKept => {
                        return Ok(result(
                            tool,
                            "kept",
                            "Its files were changed after the install, so they stay.",
                        ))
                    }
                    RemoveResult::InUseKept { .. } => {
                        return Ok(result(
                            tool,
                            "failed",
                            "It is running. Close your coding clients, then remove it again.",
                        ))
                    }
                    RemoveResult::Removed | RemoveResult::AlreadyAbsent => {}
                }
            }
            remove_tree(&root.join("downloads"))?;
            "Removed. Mods keep their own copy, and your sign-in stays."
        }
        SCRIPT_EXTENDER => {
            let base = places.local_app_data.as_deref().ok_or_else(|| {
                AppError::UnsupportedPlatform("the script extender is for Windows".into())
            })?;
            crate::extender::remove(base, game_dir)?;
            "Removed from the game folder."
        }
        _ => return Err(AppError::Transaction("unknown tool".into())),
    };
    Inventory::set(&places.app_root, tool, None)?;
    Ok(result(tool, "removed", message))
}

/// The components a mod's setup record lists.
pub fn project_components(project_root: &Path) -> Vec<String> {
    let lock = crate::paths::project_metadata_root(project_root).join("install.lock.json");
    let Ok(bytes) = std::fs::read(lock) else {
        return Vec::new();
    };
    let Ok(value) = serde_json::from_slice::<serde_json::Value>(&bytes) else {
        return Vec::new();
    };
    value["components"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|component| component["id"].as_str().map(str::to_owned))
        .collect()
}

/// Keeps each downloaded release archive, so a mod that is connected later
/// reuses it without a second download. The installer checks its SHA-256
/// every time it is used.
pub struct SharedDownloader<'a> {
    pub folder: PathBuf,
    /// Only the tools page stores; a project setup just reads.
    pub store: bool,
    pub inner: &'a dyn ReleaseDownloader,
}

impl ReleaseDownloader for SharedDownloader<'_> {
    fn download(&self, url: &str, limit: u64) -> Result<Vec<u8>, AppError> {
        let file = self.folder.join(sha256_bytes(url.as_bytes()));
        let seal = file.with_extension("sha256");
        if let (Ok(bytes), Ok(expected)) = (std::fs::read(&file), std::fs::read_to_string(&seal)) {
            if bytes.len() as u64 <= limit && sha256_bytes(&bytes) == expected {
                return Ok(bytes);
            }
        }
        let bytes = self.inner.download(url, limit)?;
        if self.store && std::fs::create_dir_all(&self.folder).is_ok() {
            let kept = std::fs::write(&file, &bytes)
                .and_then(|()| std::fs::write(&seal, sha256_bytes(&bytes)));
            if kept.is_err() {
                let _ = std::fs::remove_file(&file);
            }
        }
        Ok(bytes)
    }
}

#[cfg(test)]
#[path = "tools_tests.rs"]
mod tests;
