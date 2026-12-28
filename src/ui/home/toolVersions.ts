// The optional "In setup" column on desktop Home. The directory itself
// includes tools outside the setup package and remains available offline.

import type { SourceManifestPreview } from "../../types";

export interface ToolVersion { name: string; version: string; line?: string }
export interface PackageInfo { commit: string; tools: ToolVersion[] }

const PLAIN = /^v?(\d+\.\d+\.\d+)$/;

function plain(value: string | null | undefined): string | undefined {
  return value ? PLAIN.exec(value.trim())?.[1] : undefined;
}

/** Public tags and package versions use the same label. Dates and commit IDs stay exact. */
export function versionText(value?: string) {
  const version = plain(value);
  return version ? "v" + version : value;
}

/** The package's own versions, and `built` for the tools the package names without one. */
export function packageInfoOf(manifest: SourceManifestPreview, built: readonly ToolVersion[] = []): PackageInfo {
  const tools: ToolVersion[] = [...built];
  const add = (name: string, version: string | undefined) => {
    if (version && !tools.some((tool) => tool.name === name)) tools.push({ name, version });
  };
  for (const provider of manifest.live_testing?.providers ?? []) add(provider.display_name.replace(/\s*\(experimental\)/i, ""), plain(provider.route.source_revision));
  for (const component of manifest.components) {
    // The package records the dependency lock by hash, not the add-on version.
    // Only label the lock we reviewed. A different lock can pin a different add-on.
    if (component.id === "workflow.3d" && component.expected_files?.some((file) =>
      file.path === ".tools/3d_pipeline/config/dependencies.lock.json" &&
      file.sha256 === "3ae1c0b3e493d01000e50af37ec5c7478763aabb7ff9a51e042e0d46e397b09d")) {
      add("HOI4 Blender Tools", "0.1.0");
    }
    if (component.id === "workflow.live_tools") {
      const version = component.validation?.find((rule) => rule.id === "live.bootstrap")?.parameters?.release_version;
      if (typeof version === "string") add("HOI4 Live Tools", plain(version));
    }
    for (const tool of component.required_tools ?? []) if (tool.id.startsWith("hoi4-agent-tools")) add("HOI4 Agent Tools", plain(tool.version));
  }
  for (const provider of manifest.image_generation?.providers ?? []) {
    const route = provider.route as typeof provider.route & { package_version?: string | null };
    if (route.kind === "release_binary") add(provider.id === "hoi4_imagegen" ? "HOI4 Imagegen" : provider.display_name, plain(route.package_version));
  }
  return { commit: manifest.source.resolved_revision, tools };
}
