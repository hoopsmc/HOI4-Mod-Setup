// The first screen of both editions: the mods it knows, what needs finishing,
// and the videos and tool versions below. Navigation is the caller's job. The
// desktop app reads its own lists; the web edition passes a `source`.

import { useCallback, useEffect, useState, type ReactNode, type Ref } from "react";
import "./home.css";
import { FACTORY_TOOLS } from "../../web/site-chrome.generated";
import { usePublicReleases, type ReleaseReader } from "./publicReleases";
import { forgetProject, homePublicReleases, homeToolVersions, isTauriRuntime, knownProjectCover, knownProjects, openExternalUrlResult, openInCodingEnvironment, previewSourceManifestResult, rememberProjectUse, type KnownProject } from "../../lib/tauri";
import type { AgentStartResult, SourceManifestPreview } from "../../types";
import { homeVideos, tutorialVideoUrl, CommunityIcon, type HomeVideo } from "../community";
import { StartCards, type StartChoice, type StartMode } from "../home";
import { Icon } from "../Icon";
import { CopyableCommand, ExpandableList } from "../layout";
import { clientName, mainClient, openedLine, stoppedLine } from "./format";
import { FIXTURE_PACKAGE, fixtureCover, fixtureProjects, type FixtureState } from "./fixtures";
import { packageInfoOf, versionText, type PackageInfo } from "./toolVersions";

type Projects = { kind: "loading" } | { kind: "error"; message: string } | { kind: "list"; projects: KnownProject[] };

// Kept while the app runs, so coming back to Home shows the list at once.
let lastProjects: KnownProject[] | undefined;
let loadedPackage: PackageInfo | undefined;
// Only visible cards queue a read. Keep at most one full image in transit from the desktop.
let coverQueue = Promise.resolve();

/** For tests: forget what an earlier render loaded. */
export function resetHomeCache() {
  lastProjects = undefined;
  loadedPackage = undefined;
}

/** The fixture stands in only for a development build in a plain browser. */
function fixtureState(): FixtureState | undefined {
  if (!import.meta.env.DEV || isTauriRuntime()) return undefined;
  return (new URLSearchParams(window.location.search).get("home") as FixtureState | null) ?? "mods";
}

/** Where Home's mods come from where there is no computer to list them from: the web edition. */
export interface HomeSource {
  /** Changes when the list should be read again. */
  revision: string;
  load: () => Promise<KnownProject[]>;
  /** The list read last, shown at once while it is read again. */
  last?: KnownProject[];
  cover: (root: string) => string | null;
  /** Takes the mod off this list only. */
  forget: (root: string) => Promise<void>;
  readReleases?: ReleaseReader;
  /** What the list holds, for a screen reader. */
  intro: string;
  /** Where an unfinished setup stopped. */
  stopped: (project: KnownProject) => string;
}

export interface HomePageProps {
  source?: HomeSource;
  /** The running desktop app, also shown in its title bar. */
  appVersion?: string;
  /** Shown after the page, such as the website's footer. */
  footer?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** The setup package the wizard already loaded, if any. */
  manifest?: SourceManifestPreview;
  choices: Record<StartMode, StartChoice>;
  placeholder: string;
  onStart: (mode: StartMode) => void;
  /** Opens the recovery of the interrupted setup; a returned line says why it could not. */
  onContinue: (project: KnownProject) => Promise<string | undefined>;
  /** Opens Manage for this mod, on its task list or straight on Update. */
  onManage: (project: KnownProject, task: "pick" | "update") => Promise<string | undefined>;
  /** Import with this mod's folder already chosen, for a mod whose setup record is gone. */
  onSetUpAgain: (project: KnownProject) => void;
  /** Install tools without a mod; the web edition has no computer to install on. */
  onInstallTools?: () => void;
}

/** What the journal of a stopped setup still allows, as the button that opens its recovery. */
const RECOVERY_LABEL: Record<string, string> = { resume: "Continue setup", rollback: "Undo changes", discard_staging: "Start again" };

function useProjects(source?: HomeSource) {
  const fixture = source ? undefined : fixtureState();
  const [state, setState] = useState<Projects>(() => {
    if (fixture === "loading") return { kind: "loading" };
    if (fixture === "error") return { kind: "error", message: "The list file could not be read." };
    if (fixture) return { kind: "list", projects: fixtureProjects(fixture) };
    const kept = source ? source.last : lastProjects;
    return kept ? { kind: "list", projects: kept } : { kind: "loading" };
  });
  const load = useCallback(async () => {
    if (fixture) return;
    if (source) {
      setState({ kind: "list", projects: await source.load() });
      return;
    }
    const result = await knownProjects();
    if (result.value) {
      lastProjects = result.value;
      setState({ kind: "list", projects: result.value });
    } else if (!lastProjects) {
      setState({ kind: "error", message: result.error ?? "The list could not be read." });
    }
  }, [fixture, source?.revision]);
  useEffect(() => { void load(); }, [load]);
  const retry = () => { setState({ kind: "loading" }); void load(); };
  return { state, retry, reload: load, drop: (root: string) => setState((current) => {
    if (current.kind !== "list") return current;
    const projects = current.projects.filter((project) => project.project_root !== root);
    if (!fixture && !source) lastProjects = projects;
    return { kind: "list", projects };
  }) };
}

function ModCover({ project, source, placeholder, mark }: {
  project: KnownProject; source?: HomeSource; placeholder?: string; mark?: string;
}) {
  const root = project.project_root;
  const fixture = source ? undefined : fixtureState();
  const missing = project.state === "missing";
  const local = !source && !fixture && !missing;
  const [picture, setPicture] = useState<string | null>(null);
  const [broken, setBroken] = useState<string>();
  useEffect(() => {
    if (!local) return;
    let active = true;
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      coverQueue = coverQueue.then(async () => {
        if (!active) return;
        const cover = await knownProjectCover(root).catch(() => null);
        pending = false;
        if (active) setPicture(cover);
      });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, [local, root]);
  const cover = missing ? null : source ? source.cover(root) : fixture ? fixtureCover(root) : picture;
  return cover && cover !== broken
    ? <img src={cover} alt="" onError={() => setBroken(cover)} />
    : placeholder ? <img className={mark} src={placeholder} alt="" /> : null;
}

/** A selected revision takes precedence. Only cache the latest package across setups. */
function usePackage(manifest?: SourceManifestPreview, source?: HomeSource): PackageInfo | undefined {
  const fixture = source ? undefined : fixtureState();
  const [latest, setLatest] = useState<PackageInfo | undefined>(loadedPackage);
  const [built, setBuilt] = useState<PackageInfo["tools"]>([]);
  useEffect(() => {
    if (source || fixture || !isTauriRuntime()) return;
    let active = true;
    void (async () => {
      const versions = await homeToolVersions();
      if (!active) return;
      setBuilt(versions);
      if (manifest ? manifest.source.mode !== "latest" : loadedPackage) return;
      const value = manifest ?? (await previewSourceManifestResult("latest", "")).value;
      if (active && value) {
        loadedPackage = packageInfoOf(value, versions);
        setLatest(loadedPackage);
      }
    })();
    return () => { active = false; };
  }, [manifest, fixture, source]);
  if (source) return undefined;
  if (fixture) return FIXTURE_PACKAGE;
  if (manifest) return packageInfoOf(manifest, built);
  return latest ?? (built.length ? { commit: "", tools: built } : undefined);
}

interface RowState { busy?: "open" | "go"; message?: string; result?: AgentStartResult }

export function HomePage({ headingRef, appVersion, manifest, choices, placeholder, source, footer, onStart, onContinue, onManage, onSetUpAgain, onInstallTools }: HomePageProps) {
  const { state, retry, drop } = useProjects(source);
  const projects = state.kind === "list" ? state.projects : [];
  const info = usePackage(manifest, source);
  const releases = usePublicReleases(source ? source.readReleases : isTauriRuntime() ? homePublicReleases : undefined);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const setRow = (root: string, row: RowState) => setRows((current) => ({ ...current, [root]: row }));

  const open = async (project: KnownProject) => {
    const client = mainClient(project);
    if (!client) return;
    const label = clientName(client, manifest);
    const root = project.project_root;
    // Setup repeats its final check before a start, which can take a minute.
    setRow(root, { busy: "open", message: `Setup is checking the mod before it opens ${label}. This can take a minute.` });
    const started = await openInCodingEnvironment(root, client);
    if (!started) {
      setRow(root, { message: `${label} could not be started. Check its installation, or open the mod folder in ${label} yourself.` });
      return;
    }
    if (started.opened && !started.problem) void rememberProjectUse(root);
    setRow(root, { message: started.message, result: started });
  };
  const go = async (project: KnownProject, action: () => Promise<string | undefined>) => {
    const root = project.project_root;
    setRow(root, { busy: "go" });
    const problem = await action();
    setRow(root, { message: problem });
  };
  const forget = async (project: KnownProject) => {
    if (source) {
      await source.forget(project.project_root);
    } else if (!fixtureState()) {
      const result = await forgetProject(project.project_root);
      if (result.error) { setRow(project.project_root, { message: result.error }); return; }
    }
    drop(project.project_root);
  };

  const interrupted = projects.filter((project) => project.state === "interrupted");
  const others = projects.filter((project) => project.state !== "interrupted");
  // A mod whose record is gone still leads the page when it is the newest one with a folder.
  const hero = others.find((project) => project.state === "ready") ?? others.find((project) => project.state === "unrecorded");
  const solo = hero !== undefined && projects.length === 1;
  const list = others.filter((project) => project !== hero);
  const empty = state.kind === "list" && projects.length === 0;

  const status = (project: KnownProject) => {
    const row = rows[project.project_root];
    const result = row?.result;
    if (!row?.message) return null;
    return <div className="mods-status" role="status">
      <span>{row.message}</span>
      {result?.command && result.fix === "manual" && <CopyableCommand command={result.command} />}
      {result?.install_url && <button type="button" className="text-button" onClick={() => void openExternalUrlResult(result.install_url!)}>Get {clientName(mainClient(project) ?? "", manifest)}</button>}
    </div>;
  };
  const removeButton = (project: KnownProject) => <button type="button" className="text-button mods-remove" aria-label={`Remove ${project.name} from the list`} onClick={() => void forget(project)}>Remove from list</button>;
  const actions = (project: KnownProject, primary: boolean) => {
    const client = mainClient(project);
    const busy = rows[project.project_root]?.busy;
    const outdated = Boolean(project.source_commit && info?.commit && project.source_commit !== info.commit);
    return <div className="mods-actions">
      {outdated && <button type="button" className="button secondary" disabled={Boolean(busy)} aria-label={`Update ${project.name}`} onClick={() => void go(project, () => onManage(project, "update"))}><Icon name="refresh" />Update</button>}
      {client && <button type="button" className={`button ${primary ? "primary" : "secondary mods-open"}`} disabled={Boolean(busy)} aria-busy={busy === "open" || undefined} aria-label={`Open in ${clientName(client, manifest)}: ${project.name}`} onClick={() => void open(project)}>Open in {clientName(client, manifest)}</button>}
      <button type="button" className={`button ${primary && !client ? "primary" : "secondary"}`} disabled={Boolean(busy)} aria-busy={busy === "go" || undefined} aria-label={`Manage ${project.name}`} onClick={() => void go(project, () => onManage(project, "pick"))}>Manage</button>
    </div>;
  };

  const row = (project: KnownProject): ReactNode => {
    const missing = project.state === "missing";
    const unrecorded = project.state === "unrecorded";
    return <article className={`mods-row${missing ? " missing" : ""}`} aria-label={project.name}>
      <span className="mods-thumb" aria-hidden="true"><ModCover project={project} source={source} placeholder={placeholder} mark="mods-thumb-mark" /></span>
      <div className="mods-text">
        <h2 title={project.shown_path}>{project.name}</h2>
        {missing ? <p className="mods-missing"><Icon name="warning" />Folder not found: <span>{project.shown_path}</span></p> : unrecorded ? <p className="mods-missing"><Icon name="warning" />Setup has no record of this mod any more.</p> : openedLine(project.last_used) && <p>{openedLine(project.last_used)}</p>}
        {status(project)}
      </div>
      {missing
        ? <div className="mods-actions"><button type="button" className="button secondary" aria-label={`Remove ${project.name} from the list`} onClick={() => void forget(project)}>Remove from list</button></div>
        : unrecorded
          ? <div className="mods-actions">{removeButton(project)}<button type="button" className="button secondary" aria-label={`Set up ${project.name} again`} onClick={() => onSetUpAgain(project)}>Set up again</button></div>
          : actions(project, false)}
    </article>;
  };

  return <div className="content-scroll mods-scroll">
    <div className="mods-page">
      <header className="mods-head">
        <h1 id="screen-title" ref={headingRef} tabIndex={-1}>{empty ? "Start your first mod" : "Your mods"}</h1>
        <p id="screen-supporting" className="visually-hidden">{source?.intro ?? "The mods set up on this computer."}</p>
        {!empty && <div className="mods-head-actions">
          <button type="button" className="button primary" onClick={() => onStart("new")}><Icon name="plus" />New mod</button>
          <button type="button" className="button secondary" onClick={() => onStart("existing")}>Import a mod</button>
          {onInstallTools && <button type="button" className="button secondary" onClick={onInstallTools}><Icon name="wrench" />Install tools</button>}
        </div>}
      </header>

      {state.kind === "loading" && <div className="mods-loading" role="status" aria-busy="true">
        <span className="visually-hidden">Loading your mods…</span>
        <div className="mods-skeleton hero" /><div className="mods-skeleton" /><div className="mods-skeleton" />
      </div>}
      {state.kind === "error" && <div className="mods-error" role="alert">
        <Icon name="error" size={24} />
        <div><strong>Your mods could not be loaded</strong><p>{state.message} Your mod folders are not affected.</p></div>
        <button type="button" className="button secondary" onClick={retry}>Try again</button>
      </div>}
      {empty && <div className="mods-empty">
        <p>Create a new mod or bring one you already have. Setup keeps it listed here.{onInstallTools ? " The tools also work on their own." : ""}</p>
        <StartCards choices={choices} onChoose={onStart} onTools={onInstallTools} />
      </div>}

      {interrupted.map((project) => {
        const label = RECOVERY_LABEL[project.interrupted?.action ?? ""];
        const stopped = source ? source.stopped(project) : stoppedLine(project.interrupted?.state ?? "");
        return <article key={project.project_root} className="mods-interrupted" aria-label={project.name}>
          <ModCover project={project} source={source} />
          <div className="mods-text">
            <h2 title={project.shown_path}>{project.name}</h2>
            <p>{stopped}</p>
            {status(project)}
          </div>
          <div className="mods-actions">
            {removeButton(project)}
            <button type="button" className="button primary" disabled={Boolean(rows[project.project_root]?.busy)} aria-label={label ? `${label}: ${project.name}` : `Manage ${project.name}`} onClick={() => void go(project, () => label ? onContinue(project) : onManage(project, "pick"))}>{label ?? "Manage"}</button>
          </div>
        </article>;
      })}

      {hero && <article className={`mods-hero${solo ? " solo" : ""}`} aria-label={hero.name}>
        <span className="mods-hero-art" aria-hidden="true"><ModCover key={hero.project_root} project={hero} source={source} placeholder={placeholder} mark="mods-hero-mark" /></span>
        <div className="mods-hero-text">
          <h2 className={hero.name.length > 32 ? "long" : undefined} title={hero.shown_path}>{hero.name}</h2>
          {openedLine(hero.last_used) && <p>{openedLine(hero.last_used)}</p>}
          {hero.state === "unrecorded" && <p className="mods-missing"><Icon name="warning" />Setup has no record of this mod any more.</p>}
          {hero.state === "unrecorded"
            ? <div className="mods-actions"><button type="button" className="button primary" aria-label={`Set up ${hero.name} again`} onClick={() => onSetUpAgain(hero)}>Set up again</button>{removeButton(hero)}</div>
            : actions(hero, true)}
          {status(hero)}
        </div>
      </article>}

      {list.length > 0 && <ExpandableList className="mods-list" label="Other mods" noun="other mods" initial={4} items={list.map((project) => ({ key: project.project_root, node: row(project) }))} />}

      <Learn appVersion={appVersion} info={source ? undefined : info} web={Boolean(source)} releases={releases?.versions} saved={releases?.saved} />
    </div>
    {footer}
  </div>;
}

function Learn({ appVersion, info, web, releases, saved }: { appVersion?: string; info?: PackageInfo; web: boolean; releases?: ReadonlyMap<string, string>; saved?: boolean }) {
  const tutorial = tutorialVideoUrl();
  const videos: HomeVideo[] = [...(tutorial ? [{ url: tutorial, title: "Video tutorial", subtitle: "", alt: "Video tutorial" }] : []), ...homeVideos()];
  const showRelease = Boolean(releases?.size);
  const releaseHeading = saved ? "Saved release" : "Release";
  const showSetup = !web && Boolean(appVersion || info?.tools.length);
  const revision = info && /^[0-9a-f]{40}$/.test(info.commit) ? info.commit : undefined;
  return <div className="mods-more">
    {videos.length > 0 && <section className="mods-learn" aria-labelledby="mods-learn-title">
      <h2 id="mods-learn-title">Learn</h2>
      <ul>{videos.map((video) => <li key={video.url}>
        <a className="video-card mods-video" href={video.url} target="_blank" rel="noreferrer noopener" onClick={(event) => {
          if (!isTauriRuntime()) return;
          event.preventDefault();
          void openExternalUrlResult(video.url);
        }}>
          <span className="mods-video-thumb">
            {video.thumbnailSrc && <img src={video.thumbnailSrc} alt="" />}
            <span className="mods-video-play" aria-hidden="true"><CommunityIcon id="play" /></span>
          </span>
          <span className="mods-video-title">{video.title}</span>
          <span className="visually-hidden"> (opens in your browser)</span>
        </a>
      </li>)}</ul>
    </section>}
    <section className="mods-tools" aria-labelledby="mods-tools-title">
      <h2 id="mods-tools-title">HOI4 Factory tools</h2>
      <table aria-labelledby="mods-tools-title">
        <thead><tr>
          <th scope="col">Tool</th>
          <th scope="col">What it does</th>
          {showRelease && <th scope="col">{releaseHeading}</th>}
          {showSetup && <th scope="col">In setup</th>}
        </tr></thead>
        <tbody>{FACTORY_TOOLS.map((tool) => {
          const release = versionText(releases?.get(tool.docs));
          const label = !saved && (web || release === "Unreleased" || release === "Online") ? release : releaseHeading + " " + release;
          const kit = tool.docs === "agentic-hoi4-modding-kit";
          const included = kit ? revision?.slice(0, 8) : versionText(tool.docs === "hoi4-agentic-setup"
            ? appVersion : info?.tools.find((item) => item.name === tool.name)?.version);
          const detail = kit && revision ? "Kit commit " + revision : undefined;
          const published = kit && release ? "Published kit package " + release : undefined;
          return <tr key={tool.docs}>
            <th scope="row">
              {web ? <a href={'https://docs.hoi4factory.app/' + tool.docs + '/'} target="_blank" rel="noreferrer noopener">{tool.name}<span className="visually-hidden"> (opens in your browser)</span></a> : tool.name}
              {release && <span className="mods-inline-version" title={published}>{label}</span>}
              {included && <span className="mods-inline-version" title={detail}>In setup {included}</span>}
            </th>
            <td>{tool.purpose}</td>
            {showRelease && <td className="mods-tool-version" title={published}>{release || "Unknown"}</td>}
            {showSetup && <td className="mods-tool-version" title={detail}>{included || "N/A"}</td>}
          </tr>;
        })}</tbody>
      </table>
    </section>
  </div>;
}
