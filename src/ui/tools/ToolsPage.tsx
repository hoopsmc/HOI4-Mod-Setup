// Home's Install tools: the HOI4 tools that work without a mod project. It
// shows where each one goes and a review before anything changes, and it
// reads its list from disk every time, so it is the same after a restart.

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import "./tools.css";
import { toolsCancel, toolsInstall, toolsOverview, toolsRemove } from "../../lib/tauri";
import type { ToolEntry, ToolResult, ToolsOverview } from "../../types";
import { Banner } from "../Banner";
import { Icon, type IconName } from "../Icon";
import { Progress } from "../progress";

const ICONS: Record<string, IconName> = { agent_tools: "wrench", live_tools: "play", imagegen: "image", script_extender: "code" };

/** What belongs to one mod, so it is not offered here. */
export const MOD_ONLY: { name: string; icon: IconName; why: string }[] = [
  { name: "Instructions and skills", icon: "skills", why: "They are written for one mod and live in its folder." },
  { name: "Offline HOI4 wiki", icon: "book", why: "Your coding client reads the copy inside the mod." },
  { name: "Coding client connection", icon: "plug", why: "The MCP entry that starts a tool is part of a mod's setup." },
  { name: "3D models, with Blender Tools", icon: "boxes", why: "Its pipeline and Blender adapter are set up in the mod folder." },
  { name: "Portraits and Super Events", icon: "portrait", why: "They add workflows and game files to a mod." },
];

const STATE: Record<ToolEntry["state"], { label: string; tone: string }> = {
  absent: { label: "Not installed", tone: "muted" },
  installed: { label: "Installed", tone: "pass" },
  update: { label: "Update available", tone: "info" },
  incomplete: { label: "Did not finish", tone: "review" },
  outside: { label: "Already on this computer", tone: "pass" },
  unavailable: { label: "Not available", tone: "muted" },
};

/** A path that wraps after a separator, not inside a folder's name. */
const Folder = ({ path }: { path: string }) => <code>{path.split(/(?<=[\\/])/).map((part, index) => <Fragment key={index}>{part}<wbr /></Fragment>)}</code>;

const selectable = (tool: ToolEntry) => (tool.state === "absent" || tool.state === "update" || tool.state === "incomplete") && Boolean(tool.available);

function plannedAction(tool: ToolEntry): string {
  if (tool.state === "update") return `Update from ${tool.installed || "an unknown version"} to ${tool.available}`;
  if (tool.state === "incomplete") return `Repair with version ${tool.available}`;
  return `Install version ${tool.available}`;
}

type View =
  | { kind: "list" }
  | { kind: "review" }
  | { kind: "remove"; tool: ToolEntry }
  | { kind: "working"; line: string; step: number; of: number; stopping: boolean }
  | { kind: "done"; results: (ToolResult & { name: string })[] };

export function ToolsPage({ onBack, onConnect, onBusy }: { onBack: () => void; onConnect: () => void; onBusy?: (busy: boolean) => void }) {
  const [overview, setOverview] = useState<ToolsOverview>();
  const [error, setError] = useState<string>();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [view, setView] = useState<View>({ kind: "list" });
  const stopped = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setError(undefined);
    const result = await toolsOverview();
    if (result.value) setOverview(result.value);
    else setError(result.error ?? "The tools could not be read.");
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { heading.current?.focus(); }, [view.kind]);

  const tools = overview?.tools ?? [];
  const picked = tools.filter((tool) => chosen.has(tool.id) && selectable(tool));
  const busy = view.kind === "working";

  const toggle = (id: string) => setChosen((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const finish = async (results: (ToolResult & { name: string })[]) => {
    setChosen(new Set());
    setOverview(undefined);
    setView({ kind: "done", results });
    onBusy?.(false);
    await load();
  };

  const install = async () => {
    const revision = overview?.revision;
    if (!revision) return;
    stopped.current = false;
    onBusy?.(true);
    const results: (ToolResult & { name: string })[] = [];
    for (const [index, tool] of picked.entries()) {
      if (stopped.current) {
        results.push({ tool: tool.id, name: tool.name, outcome: "cancelled", message: "Not started." });
        continue;
      }
      setView({ kind: "working", line: `Installing ${tool.name}`, step: index + 1, of: picked.length, stopping: false });
      const result = await toolsInstall(tool.id, revision);
      results.push({ name: tool.name, ...(result.value ?? { tool: tool.id, outcome: "failed" as const, message: result.error ?? "The install stopped." }) });
    }
    await finish(results);
  };

  const remove = async (tool: ToolEntry) => {
    onBusy?.(true);
    setView({ kind: "working", line: `Removing ${tool.name}`, step: 1, of: 1, stopping: false });
    const result = await toolsRemove(tool.id);
    await finish([{ name: tool.name, ...(result.value ?? { tool: tool.id, outcome: "failed" as const, message: result.error ?? "The removal stopped." }) }]);
  };

  const cancel = () => {
    stopped.current = true;
    setView((current) => current.kind === "working" ? { ...current, stopping: true } : current);
    void toolsCancel();
  };

  const back = view.kind === "list" || view.kind === "done" ? onBack : () => setView({ kind: "list" });
  const title = view.kind === "review" ? "Review before anything changes" : view.kind === "remove" ? `Remove ${view.tool.name}?` : "Install tools";

  const row = (tool: ToolEntry) => {
    const state = STATE[tool.state];
    const can = selectable(tool);
    const newer = tool.state === "update" && can;
    const version = newer ? `${tool.installed || "unknown"} to ${tool.available}` : tool.installed || (tool.state === "absent" ? tool.available : null);
    return <li key={tool.id} className={`tools-row${chosen.has(tool.id) && can ? " chosen" : ""}`}>
      <label className="tools-pick">
        <input type="checkbox" checked={can && chosen.has(tool.id)} disabled={!can} onChange={() => toggle(tool.id)} />
        <span className="tools-icon" aria-hidden="true"><Icon name={ICONS[tool.id] ?? "wrench"} size={32} /></span>
        <span className="tools-text">
          <strong>{tool.name}{version ? <span className="tools-version">{version}</span> : null}</strong>
          <span>{tool.line}</span>
          {tool.destination && <small><span>{tool.scope === "game" ? "In the game folder" : "Goes to"}</span> <Folder path={tool.destination} /></small>}
          {tool.reason && <small>{tool.reason}</small>}
          {tool.installed !== null && tool.keep_reason && <small>{tool.keep_reason}</small>}
        </span>
      </label>
      <div className="tools-side">
        <span className={`status status-${state.tone}`}>{(state.tone === "pass") && <Icon name="check" />}{state.label}</span>
        {can && tool.state !== "absent" && <button type="button" className="button primary small" aria-label={`${tool.state === "update" ? "Update" : "Repair"} ${tool.name}`} onClick={() => { setChosen(new Set([tool.id])); setView({ kind: "review" }); }}>{tool.state === "update" ? "Update" : "Repair"}</button>}
        {tool.removable && <button type="button" className="button secondary small" aria-label={`Remove ${tool.name}`} onClick={() => setView({ kind: "remove", tool })}>Remove</button>}
      </div>
    </li>;
  };

  return <div className="content-scroll mods-scroll">
    <div className="mods-page tools-page">
      <header className="tools-head">
        <button type="button" className="tools-back" aria-label="Back" title="Back" disabled={busy} onClick={back}><Icon name="back" size={24} /></button>
        <h1 id="screen-title" ref={heading} tabIndex={-1}>{title}</h1>
      </header>
      <p id="screen-supporting" className="tools-intro">{view.kind === "review"
        ? "Nothing has changed yet. No mod folder is touched and no sign-in is asked for."
        : view.kind === "remove" ? "Only what Setup installed here is removed."
          : "Tools for this computer. No mod needed, and every mod you connect later uses the same install."}</p>

      {view.kind === "list" && <>
        {error && <Banner tone="error" heading="The tools could not be read" actions={[{ label: "Try again", onClick: () => void load(), primary: true }]}><p>{error}</p></Banner>}
        {overview?.source_error && <Banner tone="warning" heading="No connection to the tool releases" actions={[{ label: "Try again", onClick: () => void load(), primary: true }]} details={<p>{overview.source_error}</p>}><p>Installed tools are listed and can still be removed.</p></Banner>}
        {overview?.notice && <Banner tone="warning" heading="The list of installed tools was damaged"><p>{overview.notice}</p></Banner>}
        {!overview && !error && <div className="mods-loading" role="status" aria-busy="true"><span className="visually-hidden">Loading the tools…</span><div className="mods-skeleton" /><div className="mods-skeleton" /><div className="mods-skeleton" /></div>}
        {overview && <>
          <ul className="tools-list" aria-label="Tools">{tools.map(row)}</ul>
          <div className="tools-actions pinned">
            <span>{picked.length ? `${picked.length} selected` : "Tick the tools you want."}</span>
            <button type="button" className="button primary tools-main" disabled={!picked.length} onClick={() => setView({ kind: "review" })}>Review</button>
          </div>
          <section className="panel tools-mod-only" aria-labelledby="tools-mod-only">
            <div className="tools-mod-head">
              <h2 id="tools-mod-only">Comes with a mod</h2>
              <button type="button" className="button secondary" onClick={onConnect}>Connect a mod</button>
            </div>
            <ul>{MOD_ONLY.map((item) => <li key={item.name}><Icon name={item.icon} size={24} /><span><strong>{item.name}</strong><small>{item.why}</small></span></li>)}</ul>
          </section>
        </>}
      </>}

      {view.kind === "review" && <>
        <ul className="tools-list" aria-label="Changes">{picked.map((tool) => <li key={tool.id} className="tools-row tools-change">
          <span className="tools-icon" aria-hidden="true"><Icon name={ICONS[tool.id] ?? "wrench"} size={32} /></span>
          <div className="tools-text">
            <strong>{tool.name}</strong>
            <span>{plannedAction(tool)}</span>
            <dl>
              <dt>Goes to</dt><dd><Folder path={tool.destination} /></dd>
              {tool.keep_reason && <><dt>Your copy</dt><dd>Setup did not install this copy. This writes over it.</dd></>}
              <dt>Downloads</dt><dd>{tool.downloads}</dd>
              {tool.needs.length > 0 && <><dt>Installed first</dt><dd>{tool.needs.map((need) => need === "Python" ? "Python from python.org or your system's packages" : "Node.js").join(" and ")}, for your user account. {tool.needs.length > 1 ? "They stay" : "It stays"} when you remove the tool.</dd></>}
            </dl>
          </div>
        </li>)}</ul>
        <div className="tools-actions">
          <button type="button" className="button secondary" onClick={() => setView({ kind: "list" })}>Back</button>
          <button type="button" className="button primary tools-main" disabled={!picked.length} onClick={() => void install()}>{picked.every((tool) => tool.state === "update") ? "Update" : "Install"}</button>
        </div>
      </>}

      {view.kind === "remove" && <>
        <section className="panel tools-remove">
          <p>Removes {view.tool.name} {view.tool.installed} from <Folder path={view.tool.installed_folder ?? view.tool.destination} />.</p>
          {view.tool.scope === "computer" && <p>Close your coding clients first.</p>}
          {view.tool.dependents.length > 0 && <Banner tone="warning" heading={view.tool.dependents.length === 1 ? "One of your mods uses it" : `${view.tool.dependents.length} of your mods use it`}>
            <p>The mod files stay as they are. The tool stops working there until you install it again.</p>
            <ul>{view.tool.dependents.map((mod) => <li key={mod.path}><strong>{mod.name}</strong> <code>{mod.path}</code></li>)}</ul>
          </Banner>}
          {view.tool.dependents.length === 0 && <p className="muted">No mod on Home depends on it.</p>}
        </section>
        <div className="tools-actions">
          <button type="button" className="button secondary tools-danger" onClick={() => void remove(view.tool)}>{view.tool.dependents.length ? "Remove anyway" : "Remove"}</button>
          <button type="button" className="button primary tools-main" onClick={() => setView({ kind: "list" })}>Keep it</button>
        </div>
      </>}

      {view.kind === "working" && <section className="panel tools-working" role="status" aria-busy="true">
        <strong>{view.line}{view.of > 1 ? ` (${view.step} of ${view.of})` : ""}</strong>
        <Progress label={view.line} />
        <span>{view.stopping ? "Stopping as soon as the current step allows…" : "This can take a few minutes."}</span>
        {view.line.startsWith("Installing") && <button type="button" className="button secondary" disabled={view.stopping} onClick={cancel}>Cancel</button>}
      </section>}

      {view.kind === "done" && <>
        {view.results.map((result) => <Banner key={result.tool} tone={result.outcome === "installed" || result.outcome === "removed" ? "success" : result.outcome === "failed" ? "error" : "info"} heading={`${result.name}: ${result.outcome === "installed" ? "installed" : result.outcome === "removed" ? "removed" : result.outcome === "failed" ? "did not finish" : result.outcome === "cancelled" ? "cancelled" : "kept"}`}>
          <p>{result.message}</p>
          {result.outcome === "installed" && result.tool === "imagegen" && <p>Sign in when you first use it: run <code>hoi4-imagegen login</code> from <code>{tools.find((tool) => tool.id === "imagegen")?.destination}</code>, or let a connected mod do it.</p>}
        </Banner>)}
        <div className="tools-actions">
          <button type="button" className="button secondary" onClick={onConnect}>Connect a mod</button>
          <button type="button" className="button primary tools-main" onClick={() => setView({ kind: "list" })}>Back to tools</button>
        </div>
      </>}
    </div>
  </div>;
}
