// What the web edition gives Home: the mods (./home-store) and the versions the
// newest setup package declares.

import { useEffect, useRef, useState } from "react";
import type { KnownProject } from "../lib/tauri";
import type { HomeSource } from "../ui/home/HomePage";
import { packageInfoOf, type PackageInfo } from "../ui/home/toolVersions";
import { useMaybeAccountServices } from "../ui/accounts/AccountsContext";
import type { SourceManifestPreview } from "../types";
import { MANIFEST_PATH, recordRequest, SOURCE_NAME, SOURCE_OWNER } from "./github";
import { forgetMod, homeProject, webMods, type WebMod } from "./home-store";

let loaded: Promise<PackageInfo | undefined> | undefined;

/** For tests: forget the package read so far. */
export function resetPackageInfo(): void {
  loaded = undefined;
}

// Read from the branch itself, not through GitHub's API: Home only shows these
// numbers, and the API's hourly limit is kept for the setup.
const NEWEST_MANIFEST = `https://raw.githubusercontent.com/${SOURCE_OWNER}/${SOURCE_NAME}/main/${MANIFEST_PATH}`;

async function newestPackage(): Promise<PackageInfo | undefined> {
  try {
    const response = await fetch(NEWEST_MANIFEST);
    recordRequest(NEWEST_MANIFEST, response.status);
    if (!response.ok) throw new Error("not readable");
    const manifest = await response.json() as Partial<SourceManifestPreview>;
    return packageInfoOf({ ...manifest, components: manifest.components ?? [], source: { mode: "latest", resolved_revision: "" } } as SourceManifestPreview);
  } catch {
    // Without GitHub the section is left out; it is tried again on the next visit.
    loaded = undefined;
    return undefined;
  }
}

const STEP_LINE: Record<string, string> = {
  start: "Stopped at the start",
  describe: "Stopped at the description",
  details: "Stopped at the mod details",
  components: "Stopped at Components",
  integrations: "Stopped at Workflows",
  review: "Stopped before the download",
};

/** Home's list, and the mod behind each of its rows. */
export function useHomeSource(open: boolean): { source: HomeSource; mod: (id: string) => WebMod | undefined } {
  const services = useMaybeAccountServices();
  const [revision, setRevision] = useState(0);
  const [byId] = useState(() => new Map<string, WebMod>());
  const last = useRef<KnownProject[]>(undefined);
  useEffect(() => {
    if (!services || !open) return undefined;
    const changed = () => setRevision((value) => value + 1);
    const offController = services.controller.subscribe(changed);
    const offSync = services.sync.subscribe(changed);
    return () => { offController(); offSync(); };
  }, [services, open]);
  const source: HomeSource = {
    revision: String(revision),
    load: async () => {
      const signedIn = services?.controller.state.status === "signed-in";
      const mods = await webMods(signedIn ? services.sync.projects() : []);
      byId.clear();
      for (const mod of mods) byId.set(mod.id, mod);
      last.current = mods.map(homeProject);
      return last.current;
    },
    last: last.current,
    cover: () => null,
    forget: (id) => forgetMod(id),
    info: () => (loaded ??= newestPackage()),
    intro: "The mods set up in this browser and on your account.",
    stopped: (project) => STEP_LINE[project.interrupted?.state ?? ""] ?? "The setup is not finished",
  };
  return { source, mod: (id) => byId.get(id) };
}
