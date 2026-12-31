use super::*;
use crate::imagegen_tests::{host_triple, release_archive, target_for};
use std::cell::Cell;

/// A clean computer: no mod, nothing installed.
struct Clean {
    _folder: tempfile::TempDir,
    places: Places,
}

fn clean() -> Clean {
    let folder = tempfile::tempdir().unwrap();
    let root = std::fs::canonicalize(folder.path()).unwrap();
    let places = Places {
        app_root: root.join("app"),
        npm_prefix: root.join("npm"),
        live_prefix: Some(root.join("live")),
        local_app_data: Some(root.join("local")),
    };
    Clean {
        _folder: folder,
        places,
    }
}

fn write(path: &Path, text: &str) {
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, text).unwrap();
}

/// What the two bootstraps leave behind, or a half of it when they fail.
struct Script<'a> {
    places: &'a Places,
    fails: bool,
    cancelled: Cell<bool>,
    stop_while_running: bool,
    moves_aside: bool,
}

impl<'a> Script<'a> {
    fn works(places: &'a Places) -> Self {
        Self {
            places,
            fails: false,
            cancelled: Cell::new(false),
            stop_while_running: false,
            moves_aside: false,
        }
    }
}

fn put_agent_tools(places: &Places, version: &str) {
    write(
        &places.agent_package().join("package.json"),
        &format!("{{\"version\":\"{version}\"}}"),
    );
    let shim = if cfg!(target_os = "windows") {
        places.npm_prefix.join("hoi4-agent-tools.cmd")
    } else {
        places.npm_prefix.join("bin/hoi4-agent-tools")
    };
    write(
        &shim,
        "node node_modules/hoi4-agent-tools/dist/bin/stdio.js",
    );
    write(&places.npm_prefix.join("other.cmd"), "another program");
}

impl Runner for Script<'_> {
    fn bootstrap(&self, tool: &str, _script: &[u8]) -> Result<Result<(), String>, AppError> {
        if tool == AGENT_TOOLS {
            put_agent_tools(self.places, "4.0.0");
        } else if self.moves_aside {
            let prefix = self.places.live_prefix.as_ref().unwrap();
            if prefix.join("app").exists() {
                std::fs::rename(prefix.join("app"), prefix.join("app.old")).unwrap();
            }
        } else {
            let prefix = self.places.live_prefix.as_ref().unwrap();
            write(&prefix.join("app/install.py"), "installer");
            write(&prefix.join("install.json"), "{\"version\":\"1.6.0\"}");
        }
        if self.stop_while_running {
            self.cancelled.set(true);
        }
        Ok(if self.fails || self.stop_while_running {
            Err("it stopped".into())
        } else {
            Ok(())
        })
    }

    fn uninstall_live_tools(&self, prefix: &Path) -> Result<Result<(), String>, AppError> {
        std::fs::remove_dir_all(prefix.join("app")).unwrap();
        Ok(Ok(()))
    }

    fn cancelled(&self) -> bool {
        self.cancelled.get()
    }
}

struct Archive(Vec<u8>, Cell<u32>);

impl ReleaseDownloader for Archive {
    fn download(&self, _url: &str, _limit: u64) -> Result<Vec<u8>, AppError> {
        self.1.set(self.1.get() + 1);
        Ok(self.0.clone())
    }
}

fn catalog() -> Catalog {
    let script = |version: &str| Release {
        version: version.into(),
        script: Some(("script.py".into(), "0".repeat(64), None)),
    };
    Catalog {
        revision: "a".repeat(40),
        releases: BTreeMap::from([
            (AGENT_TOOLS, script("4.0.0")),
            (LIVE_TOOLS, script("1.6.0")),
        ]),
        imagegen: None,
    }
}

fn add(places: &Places, tool: &str, script: &Script) -> ToolResult {
    install(
        places,
        &catalog(),
        tool,
        None,
        &|_, _, _| Ok(b"script".to_vec()),
        &Archive(Vec::new(), Cell::new(0)),
        script,
    )
    .unwrap()
}

fn entry(places: &Places, host: &Host, tool: &str) -> ToolEntry {
    overview(places, Some(&catalog()), host)
        .unwrap()
        .into_iter()
        .find(|entry| entry.id == tool)
        .unwrap()
}

fn record(places: &Places, tool: &str) -> Option<Record> {
    Inventory::read(&places.app_root)
        .unwrap()
        .tools
        .get(tool)
        .cloned()
}

#[test]
fn one_tool_installs_is_remembered_and_is_removed_without_a_mod() {
    let computer = clean();
    let places = &computer.places;
    let script = Script::works(places);
    assert_eq!(entry(places, &Host::default(), AGENT_TOOLS).state, "absent");

    assert_eq!(add(places, AGENT_TOOLS, &script).outcome, "installed");
    // A restart reads the same list from disk.
    let shown = entry(places, &Host::default(), AGENT_TOOLS);
    assert_eq!((shown.state, shown.removable), ("installed", true));
    assert!(record(places, AGENT_TOOLS).unwrap().owned);
    assert_eq!(entry(places, &Host::default(), LIVE_TOOLS).state, "absent");

    let removed = remove(places, AGENT_TOOLS, None, &script).unwrap();
    assert_eq!(removed.outcome, "removed");
    assert!(!places.agent_package().exists());
    assert!(places.npm_prefix.join("other.cmd").is_file());
    assert!(record(places, AGENT_TOOLS).is_none());
    assert_eq!(entry(places, &Host::default(), AGENT_TOOLS).state, "absent");
}

#[test]
fn a_tool_that_was_already_there_is_never_removed() {
    let computer = clean();
    let places = &computer.places;
    put_agent_tools(places, "3.0.0");
    let script = Script::works(places);
    let shown = entry(places, &Host::default(), AGENT_TOOLS);
    assert_eq!((shown.state, shown.removable), ("update", false));

    add(places, AGENT_TOOLS, &script);
    let shown = entry(places, &Host::default(), AGENT_TOOLS);
    assert_eq!((shown.state, shown.removable), ("outside", false));
    assert_eq!(
        remove(places, AGENT_TOOLS, None, &script).unwrap().outcome,
        "kept"
    );
    assert!(places.agent_package().is_dir());
}

#[test]
fn a_failed_or_stopped_install_leaves_nothing_of_a_new_tool() {
    for stopped in [false, true] {
        let computer = clean();
        let places = &computer.places;
        let script = Script {
            fails: !stopped,
            stop_while_running: stopped,
            ..Script::works(places)
        };
        for tool in [AGENT_TOOLS, LIVE_TOOLS] {
            script.cancelled.set(false);
            let outcome = add(places, tool, &script).outcome;
            assert_eq!(outcome, if stopped { "cancelled" } else { "failed" });
            assert!(record(places, tool).is_none());
        }
        assert!(!places.agent_package().exists());
        assert!(!places.live_prefix.as_ref().unwrap().exists());
    }
}

#[test]
fn cancelling_before_the_start_changes_nothing() {
    let computer = clean();
    let script = Script::works(&computer.places);
    script.cancelled.set(true);
    assert_eq!(
        add(&computer.places, AGENT_TOOLS, &script).outcome,
        "cancelled"
    );
    assert!(!computer.places.app_root.exists());
    assert!(!computer.places.npm_prefix.exists());
}

#[test]
fn a_mod_that_uses_a_tool_is_named_before_its_removal() {
    let computer = clean();
    let places = &computer.places;
    let script = Script::works(places);
    add(places, LIVE_TOOLS, &script);
    let project = tempfile::tempdir().unwrap();
    write(
        &project.path().join(".hoi4-mod-setup/install.lock.json"),
        "{\"components\":[{\"id\":\"workflow.live_tools\"}]}",
    );
    let dependent = Dependent {
        name: "My Mod".into(),
        path: project.path().display().to_string(),
    };
    let host = Host {
        mods: vec![(dependent.clone(), project_components(project.path()))],
        ..Host::default()
    };
    assert_eq!(entry(places, &host, LIVE_TOOLS).dependents, vec![dependent]);
    assert!(entry(places, &host, AGENT_TOOLS).dependents.is_empty());
    assert_eq!(
        remove(places, LIVE_TOOLS, None, &script).unwrap().outcome,
        "removed"
    );
    assert_eq!(entry(places, &host, LIVE_TOOLS).state, "absent");
    // The mod itself is not touched.
    assert!(project
        .path()
        .join(".hoi4-mod-setup/install.lock.json")
        .is_file());
}

#[test]
fn imagegen_is_shared_and_a_mod_reuses_the_downloaded_archive() {
    let computer = clean();
    let places = &computer.places;
    let triple = host_triple();
    let (bytes, kind) = release_archive("1.0.0", triple, b"mcp", b"cli");
    let target = target_for("1.0.0", triple, &bytes, kind);
    let route = ReleaseBinaryRoute {
        version: "1.0.0".into(),
        targets: BTreeMap::from([(triple.to_string(), target.clone())]),
    };
    let catalog = Catalog {
        revision: "a".repeat(40),
        releases: BTreeMap::from([(
            IMAGEGEN,
            Release {
                version: "1.0.0".into(),
                script: None,
            },
        )]),
        imagegen: Some(route),
    };
    let http = Archive(bytes, Cell::new(0));
    let store = places.imagegen_root().join("downloads");
    let shared = SharedDownloader {
        folder: store.clone(),
        store: true,
        inner: &http,
    };
    let installed = install(
        places,
        &catalog,
        IMAGEGEN,
        None,
        &|_, _, _| unreachable!(),
        &shared,
        &Script::works(places),
    )
    .unwrap();
    assert_eq!(installed.outcome, "installed");
    assert_eq!(
        present(
            places,
            &Inventory::read(&places.app_root).unwrap(),
            IMAGEGEN
        )
        .as_deref(),
        Some("1.0.0")
    );

    // Connecting a mod later: the same bytes, no second download.
    let project = SharedDownloader {
        folder: store.clone(),
        store: false,
        inner: &http,
    };
    project.download(&target.url, target.size).unwrap();
    assert_eq!(http.1.get(), 1);

    let removed = remove(places, IMAGEGEN, None, &Script::works(places)).unwrap();
    assert_eq!(removed.outcome, "removed");
    assert!(!store.exists());
    assert!(record(places, IMAGEGEN).is_none());
}

#[test]
fn your_own_copy_of_the_same_or_a_newer_version_is_never_written_over() {
    for version in ["4.0.0", "4.1.0"] {
        let computer = clean();
        let places = &computer.places;
        put_agent_tools(places, version);
        assert_eq!(
            entry(places, &Host::default(), AGENT_TOOLS).state,
            "outside"
        );
        let script = Script {
            fails: true,
            ..Script::works(places)
        };
        // Even when asked for directly, the installer does not run.
        assert_eq!(add(places, AGENT_TOOLS, &script).outcome, "kept");
        let here = present(places, &Inventory::default(), AGENT_TOOLS);
        assert_eq!(here.as_deref(), Some(version));
        assert!(record(places, AGENT_TOOLS).is_none());
    }
}

#[test]
fn a_failed_or_stopped_update_of_your_own_copy_reports_what_is_on_the_disk() {
    for stopped in [false, true] {
        let computer = clean();
        let places = &computer.places;
        put_agent_tools(places, "3.0.0");
        let script = Script {
            fails: !stopped,
            stop_while_running: stopped,
            ..Script::works(places)
        };
        let ended = add(places, AGENT_TOOLS, &script);
        assert_eq!(ended.outcome, if stopped { "cancelled" } else { "failed" });
        assert!(ended.message.contains("needs repair"), "{}", ended.message);
        let shown = entry(places, &Host::default(), AGENT_TOOLS);
        assert_eq!((shown.state, shown.removable), ("incomplete", false));
        // The script had already written its version.
        assert_eq!(shown.installed.as_deref(), Some("4.0.0"));
        assert!(!record(places, AGENT_TOOLS).unwrap().owned);
    }
}

#[test]
fn your_own_copy_stays_yours_when_a_failed_update_moved_it_aside() {
    let computer = clean();
    let places = &computer.places;
    let prefix = places.live_prefix.clone().unwrap();
    write(&prefix.join("app/mine.txt"), "mine");
    write(&prefix.join("install.json"), "{\"version\":\"1.0.0\"}");
    let broken = Script {
        fails: true,
        moves_aside: true,
        ..Script::works(places)
    };
    for _ in 0..2 {
        assert_eq!(add(places, LIVE_TOOLS, &broken).outcome, "failed");
        assert!(prefix.join("app.old/mine.txt").is_file());
        assert!(!record(places, LIVE_TOOLS).unwrap().owned);
    }
    assert_eq!(
        add(places, LIVE_TOOLS, &Script::works(places)).outcome,
        "installed"
    );
    assert!(!entry(places, &Host::default(), LIVE_TOOLS).removable);
}

/// Notes what is recorded while the archive is on its way.
struct Watching<'a>(&'a Places, Vec<u8>, Cell<bool>);

impl ReleaseDownloader for Watching<'_> {
    fn download(&self, _url: &str, _limit: u64) -> Result<Vec<u8>, AppError> {
        let state = record(self.0, IMAGEGEN).map(|record| record.state);
        self.2.set(state.as_deref() == Some("installing"));
        Ok(self.1.clone())
    }
}

#[test]
fn imagegen_is_recorded_first_and_a_half_written_folder_does_not_block_a_retry() {
    let computer = clean();
    let places = &computer.places;
    let triple = host_triple();
    let (bytes, kind) = release_archive("1.0.0", triple, b"mcp", b"cli");
    let target = target_for("1.0.0", triple, &bytes, kind);
    let catalog = Catalog {
        revision: "a".repeat(40),
        releases: BTreeMap::from([(
            IMAGEGEN,
            Release {
                version: "1.0.0".into(),
                script: None,
            },
        )]),
        imagegen: Some(ReleaseBinaryRoute {
            version: "1.0.0".into(),
            targets: BTreeMap::from([(triple.to_string(), target)]),
        }),
    };
    // What a killed app leaves: the record and part of the folder.
    Inventory::set(
        &places.app_root,
        IMAGEGEN,
        Some(Record {
            version: "1.0.0".into(),
            owned: true,
            state: "installing".into(),
            revision: "a".repeat(40),
            tree_sha256: None,
            replaces: None,
        }),
    )
    .unwrap();
    let folder = imagegen_folder(&places.imagegen_root(), "1.0.0");
    write(&folder.join("half"), "half");

    let http = Watching(places, bytes, Cell::new(false));
    let installed = install(
        places,
        &catalog,
        IMAGEGEN,
        None,
        &|_, _, _| unreachable!(),
        &http,
        &Script::works(places),
    )
    .unwrap();
    assert_eq!(installed.outcome, "installed", "{}", installed.message);
    assert!(http.2.get(), "nothing was recorded before the write");
    assert!(!folder.join("half").exists());
}

#[test]
fn a_damaged_list_is_set_aside_and_nothing_counts_as_setups() {
    let computer = clean();
    let places = &computer.places;
    put_agent_tools(places, "4.0.0");
    write(&places.app_root.join(INVENTORY), "{not json");
    let name = Inventory::set_aside_damaged(&places.app_root)
        .unwrap()
        .unwrap();
    assert!(places.app_root.join("tools").join(name).is_file());
    let shown = entry(places, &Host::default(), AGENT_TOOLS);
    assert_eq!((shown.state, shown.removable), ("outside", false));
}
