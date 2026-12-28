import { useEffect, useState } from "react";
import packageInfo from "../../../package.json";
import { readPreference, writePreference } from "../../lib/local-preferences";
import { FACTORY_TOOLS } from "../../web/site-chrome.generated";

// Only release labels can cross this boundary. Names, links, presentation
// and installation evidence stay with the app and the selected package.
const known = new Set(FACTORY_TOOLS.map((tool) => tool.docs));
const semver = /^v?\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const entityTag = /^(?:W\/)?"[a-fA-F0-9]{32}"$/;
const key = "hoi4-setup.public-releases.v1";
const OPEN_INTERVAL = 60_000;
const REFRESH_INTERVAL = 15 * OPEN_INTERVAL;

function validLabel(id: string, version: string): boolean {
  if (id === "chaosx-bot") return version === "Online";
  if (version === "Unreleased") return true;
  if (id !== "agentic-hoi4-modding-kit") return semver.test(version);
  if (!/^\d{4}-\d{2}-\d{2}(?:\.\d{1,6})?$/.test(version)) return false;
  const day = version.slice(0, 10);
  const date = new Date(day);
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(day);
}

function older(value: string, previous: string): boolean {
  if (previous === "Unreleased" || previous === "Online") return false;
  if (value === "Unreleased") return true;
  const parts = (label: string) => label.replace(/^v/, "").split(/[.-]/).map(Number);
  const next = parts(value);
  const last = parts(previous);
  for (let index = 0; index < Math.max(next.length, last.length); index++) {
    const diff = (next[index] ?? 0) - (last[index] ?? 0);
    if (diff) return diff < 0;
  }
  return false;
}

export function releaseLabels(rows: unknown): Map<string, string> {
  const values = new Map<string, string>();
  if (!Array.isArray(rows) || rows.length > 64) return values;
  const seen = new Set<string>();
  for (const row of rows) {
    const id = row?.docs;
    if (!known.has(id)) continue;
    if (seen.has(id)) { values.delete(id); continue; }
    seen.add(id);
    if (typeof row.version !== "string" || !validLabel(id, row.version)) continue;
    if (id === "hoi4-agentic-setup" && older(row.version, packageInfo.version)) continue;
    values.set(id, row.version);
  }
  return values;
}

type Feed = { tools?: unknown; etag?: string | null; unchanged?: boolean };
export type ReleaseReader = (etag?: string) => Promise<Feed | null | undefined>;
interface Labels { versions: ReadonlyMap<string, string>; saved: boolean }
type Cache = { view: Labels; etag?: string; checked?: number; pending?: Promise<void> };
const feeds = new WeakMap<ReleaseReader, Cache>();

function cacheFor(read: ReleaseReader): Cache {
  let cached = feeds.get(read);
  if (!cached) {
    const text = readPreference(key);
    let stored: Feed | undefined;
    try { if (text && text.length <= 4096) stored = JSON.parse(text); } catch { /* Read the public list again. */ }
    const versions = releaseLabels(stored?.tools);
    const etag = versions.size === known.size && typeof stored?.etag === "string" && entityTag.test(stored.etag) ? stored.etag : undefined;
    cached = { view: { versions, saved: true }, etag };
    feeds.set(read, cached);
  }
  return cached;
}

async function refreshLabels(cache: Cache, read: ReleaseReader) {
  const value = await read(cache.etag).catch(() => undefined);
  if (value?.unchanged && cache.etag && value.etag === cache.etag) {
    cache.view = { ...cache.view, saved: false };
    return;
  }
  const fresh = releaseLabels(value?.tools);
  const versions = new Map(cache.view.versions);
  for (const [id, label] of fresh) {
    const current = versions.get(id);
    if (!current || !older(label, current)) versions.set(id, label);
  }
  const saved = [...versions].some(([id, label]) => fresh.get(id) !== label);
  cache.view = { versions, saved };
  if (!fresh.size) return;
  cache.etag = !saved && versions.size === known.size && typeof value?.etag === "string" && entityTag.test(value.etag) ? value.etag : undefined;
  const tools = [...versions].map(([docs, version]) => ({ docs, version }));
  writePreference(key, JSON.stringify({ tools, etag: cache.etag }));
}

/** One in-flight request per edition. A hidden or closed Home does no polling. */
export function usePublicReleases(read?: ReleaseReader) {
  const [view, setView] = useState(() => read ? cacheFor(read).view : undefined);
  useEffect(() => {
    if (!read) return;
    let active = true;
    const cache = cacheFor(read);
    const refresh = (after: number) => {
      if (document.visibilityState === "hidden") return;
      if (!cache.pending && (cache.checked === undefined || Date.now() - cache.checked >= after)) {
        cache.checked = Date.now();
        cache.pending = refreshLabels(cache, read).finally(() => { cache.pending = undefined; });
      }
      void cache.pending?.then(() => { if (active) setView(cache.view); });
    };
    const resume = () => refresh(REFRESH_INTERVAL);
    const reopen = () => refresh(OPEN_INTERVAL);
    reopen();
    const timer = window.setInterval(resume, REFRESH_INTERVAL);
    window.addEventListener("focus", resume);
    window.addEventListener("online", reopen);
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", reopen);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [read]);
  return view;
}
