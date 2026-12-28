// The mods this browser has worked on, for Home. A record holds what the page
// needs to show the mod and to take it up again: names, choices and the step
// reached. Never a file, a path or a key. Signed in, the account's projects
// join them. If storage is blocked, the list lasts until the page closes.

import type { ProjectDraft } from "../accounts/client";
import { typingFragments } from "../accounts/continueProject";
import { EARLY_SETUP_ID } from "../accounts/supportState";
import type { KnownProject } from "../lib/tauri";

export interface WebMod {
  id: string;
  name: string;
  /** The folder's name, empty for a new mod that has none yet. */
  folder: string;
  kind: "new" | "existing";
  /** The wizard step reached. */
  step: string;
  completed: boolean;
  /** When it was last worked on. */
  at: string;
  /** The choices, as the account keeps them, and for a new mod what was typed about it. */
  config: Record<string, unknown>;
  identity?: Record<string, unknown>;
  brief?: string;
  /** A superseded keystroke saved by an older browser. Keep its data off the list. */
  typingFragment?: boolean;
}

interface Saved { mods: WebMod[]; hidden: string[] }

const DATABASE = "hoi4-mod-setup-home";
const STORE = "kv";
const KEY = "mods";
const LIMIT = 50;

let memory: Saved = { mods: [], hidden: [] };
let opened: Promise<IDBDatabase | null> | undefined;
let chain: Promise<unknown> = Promise.resolve();

/** For tests: forget everything held. */
export function resetWebMods(): void {
  memory = { mods: [], hidden: [] };
  opened = undefined;
}

function open(): Promise<IDBDatabase | null> {
  opened ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opened;
}

async function read(): Promise<Saved> {
  const database = await open();
  if (!database) return memory;
  return new Promise((resolve) => {
    try {
      const request = database.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve((request.result as Saved | undefined) ?? memory);
      request.onerror = () => resolve(memory);
    } catch {
      resolve(memory);
    }
  });
}

async function write(saved: Saved): Promise<void> {
  memory = saved;
  const database = await open();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const request = database.transaction(STORE, "readwrite").objectStore(STORE).put(saved, KEY);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** One change at a time, so two quick ones never lose each other. */
function change<T>(work: (saved: Saved) => T): Promise<T> {
  const run = chain.then(async () => {
    const saved = await read();
    const next = { mods: [...saved.mods], hidden: [...saved.hidden] };
    const result = work(next);
    await write(next);
    return result;
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Keeps the mod. A setup once finished stays finished while it is managed again. */
export function rememberMod(mod: WebMod, draft?: { id?: string }): Promise<void> {
  return change((saved) => {
    const earlier = saved.mods.find((item) => item.id === mod.id && !item.typingFragment);
    // A name being typed may pass through a different project's exact ID.
    // Move only the unfinished record owned by this wizard, never a prefix match.
    if (draft) {
      if (earlier && draft.id !== mod.id && !mod.completed && (mod.kind === "new" || earlier.folder !== mod.folder)) return;
      if (draft.id && draft.id !== mod.id) {
        saved.mods = saved.mods.filter((item) => item.id !== draft.id || item.completed);
      }
      draft.id = mod.id;
    }
    const kept = { ...mod, completed: mod.completed || earlier?.completed === true };
    saved.mods = [kept, ...saved.mods.filter((item) => item.id !== mod.id)].slice(0, LIMIT);
    saved.hidden = saved.hidden.filter((id) => id !== mod.id);
  });
}

/** Takes a mod off Home's list. An account project stays on the account. */
export function forgetMod(id: string): Promise<void> {
  return change((saved) => {
    saved.mods = saved.mods.filter((item) => item.id !== id);
    if (!saved.hidden.includes(id)) saved.hidden.push(id);
  });
}

const text = (value: unknown): string => typeof value === "string" ? value : "";

/** An account project as a mod. Its history says when it was last worked on. */
export function accountMod(project: ProjectDraft): WebMod {
  const history = Array.isArray(project.config.history) ? project.config.history as Array<{ at?: unknown }> : [];
  return {
    id: project.id,
    name: project.name || project.id,
    folder: project.mod_folder,
    kind: "existing",
    step: text(project.config.step),
    // Only a record that says it is unfinished counts as interrupted.
    completed: project.config.completed !== false,
    at: text(history[history.length - 1]?.at),
    config: project.config,
  };
}

/** This browser's mods and the account's, newest first. This browser's record of a mod wins. */
export async function webMods(account: ProjectDraft[]): Promise<WebMod[]> {
  await chain;
  const saved = await read();
  const visible = saved.mods.filter((mod) => !mod.typingFragment);
  const known = new Set(visible.map((mod) => mod.id));
  const remoteFragments = typingFragments(account);
  const added = account.filter((project) => project.id !== EARLY_SETUP_ID && !known.has(project.id)
    && !remoteFragments.has(project.id) && !saved.hidden.includes(project.id)).map(accountMod);
  const localFragments = typingFragments(visible.filter((mod) =>
    mod.kind === "new" && !mod.folder && !mod.completed && !mod.brief && mod.identity?.displayName === mod.name
  ).map((mod) => ({
    id: mod.id, name: mod.name, updated_at: mod.at, mod_folder: "", git_remote: null, preferences: {}, config: mod.config,
  })));
  if (localFragments.size) {
    // Otherwise renaming or forgetting the surviving draft reveals its previous letter.
    await change((next) => {
      next.mods = next.mods.map((mod) => localFragments.has(mod.id) && visible.some((old) => old.id === mod.id && old.at === mod.at)
        ? { ...mod, typingFragment: true } : mod);
    });
  }
  return [...visible.filter((mod) => !localFragments.has(mod.id)), ...added].sort((a, b) => b.at.localeCompare(a.at));
}

/** A mod as Home shows it. */
export function homeProject(mod: WebMod): KnownProject {
  return {
    project_root: mod.id,
    shown_path: mod.folder || mod.name,
    name: mod.name,
    last_used: mod.at || null,
    // A browser opens no coding client, so Home offers no button for one.
    clients: [],
    primary_client: null,
    state: mod.completed ? "ready" : "interrupted",
    interrupted: mod.completed ? null : { transaction_id: "", state: mod.step, action: "resume" },
    source_commit: null,
  };
}
