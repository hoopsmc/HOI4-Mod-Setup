import { describe, expect, it } from "vitest";
import currentManifest from "../../../docs/source-manifest/hoi4-mod-setup.manifest.json";
import type { SourceManifestPreview } from "../../types";
import { packageInfoOf } from "./toolVersions";

describe("Desktop setup package versions", () => {
  it("reads Live Tools from the published workflow when there is no provider catalog", () => {
    const manifest = { ...currentManifest, source: { mode: "latest", resolved_revision: "b".repeat(40) } } as unknown as SourceManifestPreview;
    const tools = packageInfoOf(manifest).tools;
    expect(tools).toContainEqual({ name: "HOI4 Blender Tools", version: "0.1.0" });
    const other = { ...manifest, components: manifest.components.map((part) => ({ ...part, expected_files: [] })) };
    expect(packageInfoOf(other).tools.some((tool) => tool.name === "HOI4 Blender Tools")).toBe(false);
    expect(tools.filter((tool) => tool.name === "HOI4 Live Tools")).toEqual([{ name: "HOI4 Live Tools", version: "1.6.0" }]);
  });

  it("names all five tools from a setup package with a provider catalog", () => {
    const manifest = {
      source: { mode: "latest", resolved_revision: "a".repeat(40) },
      components: [{ id: "mcp.hoi4_agent_tools", required_tools: [{ id: "hoi4-agent-tools.cmd", version: "4.25.0" }] }],
      live_testing: { providers: [{ id: "hoi4_live_tools", display_name: "HOI4 Live Tools", route: { source_revision: "v1.5.2" } }] },
      image_generation: { providers: [{ id: "hoi4_imagegen", display_name: "HOI4 image generation (hoi4-imagegen)", route: { kind: "release_binary", package_version: "1.0.3" } }] },
    } as unknown as SourceManifestPreview;
    const built = [{ name: "HOI4 Script Extender", version: "0.1.1" }, { name: "HOI4 Blender Tools", version: "0.1.0" }];
    expect(packageInfoOf(manifest, built).tools.map((tool) => `${tool.name} ${tool.version}`)).toEqual([
      "HOI4 Script Extender 0.1.1", "HOI4 Blender Tools 0.1.0", "HOI4 Live Tools 1.5.2", "HOI4 Agent Tools 4.25.0", "HOI4 Imagegen 1.0.3",
    ]);
  });
});
