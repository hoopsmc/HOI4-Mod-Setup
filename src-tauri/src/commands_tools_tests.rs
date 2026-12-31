//! Install tools for real, through the desktop commands. Ignored by default: it
//! installs into the current user's account, so run it on a clean machine.

use super::*;
use tauri::async_runtime::block_on;

fn entry(id: &str) -> crate::tools::ToolEntry {
    block_on(tools_overview())
        .unwrap()
        .tools
        .into_iter()
        .find(|tool| tool.id == id)
        .unwrap()
}

#[test]
#[ignore = "installs real tools for the current user"]
fn real_install_restart_repair_and_removal_on_a_clean_machine() {
    let overview = block_on(tools_overview()).unwrap();
    let revision = overview.revision.expect("the source was not read");
    let mut tools = vec![crate::tools::AGENT_TOOLS, crate::tools::IMAGEGEN];
    if Platform::current() != Platform::Linux {
        tools.push(crate::tools::LIVE_TOOLS);
    }
    let mut failures = Vec::new();
    for id in tools {
        let before = entry(id);
        println!(
            "{id}: {} {} -> {}",
            before.state,
            before.available.clone().unwrap_or_default(),
            before.destination
        );
        if before.state != "absent" {
            println!("{id}: already on this machine, not exercised");
            continue;
        }
        let installed = block_on(tools_install(id.into(), revision.clone())).unwrap();
        println!("{id}: {} - {}", installed.outcome, installed.message);
        if installed.outcome != "installed" {
            failures.push(format!("{id}: {}", installed.message));
            continue;
        }
        // What a restarted app reads.
        let after = entry(id);
        assert_eq!((after.state, after.removable), ("installed", true), "{id}");
        // Repair, and the run a mod setup makes on top of it.
        let again = block_on(tools_install(id.into(), revision.clone())).unwrap();
        assert_eq!(again.outcome, "installed", "{id}: {}", again.message);
        let removed = block_on(tools_remove(id.into())).unwrap();
        println!("{id}: {} - {}", removed.outcome, removed.message);
        assert_eq!(removed.outcome, "removed", "{id}");
        let gone = entry(id);
        assert_eq!((gone.state, gone.installed), ("absent", None), "{id}");
    }
    let app = application_data_root().unwrap();
    let inventory = crate::tools::Inventory::read(&app).unwrap();
    assert!(inventory.tools.is_empty(), "{:?}", inventory.tools);
    for left in std::fs::read_dir(app.join("tools")).unwrap().flatten() {
        assert_eq!(
            left.file_name(),
            "inventory.json",
            "residue: {:?}",
            left.path()
        );
    }
    assert!(failures.is_empty(), "{failures:#?}");
}
