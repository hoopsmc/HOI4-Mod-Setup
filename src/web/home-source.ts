// Browser projects and the same tool directory as the site.

import { useEffect, useRef, useState } from "react";
import type { KnownProject } from "../lib/tauri";
import type { HomeSource } from "../ui/home/HomePage";
import { readSiteReleases } from "./parts/siteChrome";
import { useMaybeAccountServices } from "../ui/accounts/AccountsContext";
import { forgetMod, homeProject, webMods, type WebMod } from "./home-store";

const STEP_LINE: Record<string, string> = {
  start: "Stopped at the start",
  // Synced desktop drafts use the desktop screen names.
  welcome: "Stopped at the start",
  description: "Stopped at the description",
  identity: "Stopped at the mod details",
  describe: "Stopped at the description",
  details: "Stopped at the mod details",
  components: "Stopped at Components",
  integrations: "Stopped at Workflows",
  review: "Stopped before the download",
};

/** Home's list, and the mod behind each of its rows. */
export function useHomeSource(open: boolean, picture: { id: string; url: string | null } | null): { source: HomeSource; mod: (id: string) => WebMod | undefined } {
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
    cover: id => picture?.id === id ? picture.url : null,
    forget: (id) => forgetMod(id),
    readReleases: readSiteReleases,
    intro: "The mods set up in this browser and on your account.",
    stopped: (project) => STEP_LINE[project.interrupted?.state ?? ""] ?? "The setup is not finished",
  };
  return { source, mod: (id) => byId.get(id) };
}
