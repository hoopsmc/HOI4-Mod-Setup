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
        if id == crate::tools::AGENT_TOOLS {
            connect_a_new_mod(&revision);
            let connected = entry(id);
            assert_eq!(
                (connected.state, connected.removable),
                ("installed", true),
                "after a mod was connected"
            );
        }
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

/// A real new mod on the same computer, with the Agent Tools installed above.
fn connect_a_new_mod(revision: &str) {
    use super::lifecycle_tests::offline_lifecycle::{confirm, state};
    use crate::transaction::{run_transaction, TransactionOptions};
    use serde_json::json;

    let mods = tempfile::tempdir().unwrap();
    let app = tempfile::tempdir().unwrap();
    // Setup resolves the project root through its parent, so no link on the way.
    let parent = std::fs::canonicalize(mods.path()).unwrap();
    let parent = PathBuf::from(parent.to_string_lossy().trim_start_matches(r"\\?\"));
    let root = parent.join("connected_mod");
    let mut selection = state(&root, "new");
    selection["identity"]["displayName"] = json!("Connected Mod");
    selection["identity"]["projectId"] = json!("connected_mod");
    selection["identity"]["scriptPrefix"] = json!("cnm");
    selection["identity"]["primaryNamespace"] = json!("cnm");
    selection["identity"]["launcherDescriptorPath"] = json!(parent.join("connected_mod.mod"));
    selection["sourceMode"] = json!("pinned_commit");
    selection["pinnedRef"] = json!(revision);
    selection["gitMode"] = json!("skip");
    selection["initialCommit"] = json!(false);
    selection["primaryCodingEnvironment"] = json!("claude_code");
    selection["additionalCodingEnvironments"] = json!([]);
    selection["selectedComponents"] = json!([
        "core.claude.instructions",
        "core.agents",
        "mcp.hoi4_agent_tools"
    ]);
    selection["meshSelected"] = json!(false);
    selection["superEventsSelected"] = json!(false);
    selection["portraitPipeline"] = json!({"enabled":false,"provider":"disabled"});
    selection["liveTesting"] = json!({"provider":"none"});
    selection["imageGeneration"] = json!({"primary_provider":"none","additional_providers":[]});
    confirm(&mut selection);
    let (mut plan, prepared) = build_plan(&selection).unwrap();
    plan.approvals.dry_run_reviewed = true;
    plan.approvals.external_actions_reviewed = true;
    let (journal, _lock) = run_transaction(
        &root,
        &plan,
        &prepared,
        &TransactionOptions {
            app_data_root: Some(app.path().to_owned()),
            post_install_action_runner: Some(run_reviewed_post_install_actions),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(journal.state, "completed");
    let used = crate::tools::project_components(&root);
    println!("connected mod uses {used:?}");
    let component = crate::tools::project_component(crate::tools::AGENT_TOOLS).unwrap();
    assert!(used.iter().any(|id| id == component));
}
