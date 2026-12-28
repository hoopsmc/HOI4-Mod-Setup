import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readPreference, writePreference } from "../../lib/local-preferences";
import { FACTORY_TOOLS } from "../../web/site-chrome.generated";
import { releaseLabels, usePublicReleases } from "./publicReleases";

const key = "hoi4-setup.public-releases.v1";
const etag = '"0b0c87eba30de957b6b75391be6eafe7"';
const live = "hoi4-live-tools";
const kit = "agentic-hoi4-modding-kit";
const tools = FACTORY_TOOLS.map(({ docs }) => ({
  docs, version: docs === "chaosx-bot" ? "Online" : docs === kit ? "2026-12-19.2" : "v1.6.0",
  url: "https://example.test/ignored", name: "untrusted",
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  globalThis.localStorage.removeItem(key);
});

describe("Home public releases", () => {
  it("uses only known IDs and valid labels, including dated kit revisions", () => {
    const versions = releaseLabels([
      { docs: live, version: "v1.6.0" },
      { docs: "hoi4-agentic-setup", version: "v0.0.1" },
      { docs: "unlisted", version: "v1.2.3" },
      { docs: "hoi4-blender-tools", version: "Online" },
      { docs: "chaosx-bot", version: "Online" },
      { docs: kit, version: "2026-12-19.2" },
      { docs: "hoi4-engine-accelerator", version: "Unreleased" },
      { docs: "hoi4-agent-tools", version: "https://example.test/" },
    ]);
    expect([...versions]).toEqual([[live, "v1.6.0"], ["chaosx-bot", "Online"], [kit, "2026-12-19.2"], ["hoi4-engine-accelerator", "Unreleased"]]);
    expect(releaseLabels([{ docs: kit, version: "2026-02-31" }, { docs: live, version: "v1.4.0" }, { docs: live, version: "v1.6.0" }]).size).toBe(0);
  });

  it("shares refreshes, pauses when hidden and revalidates saved labels after a restart", async () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const read = vi.fn(async () => ({ tools, etag }));
    const first = renderHook(() => usePublicReleases(read));
    const second = renderHook(() => usePublicReleases(read));
    await act(async () => {});
    expect(read).toHaveBeenCalledTimes(1);
    expect(first.result.current?.versions.get(live)).toBe("v1.6.0");
    expect(second.result.current?.saved).toBe(false);
    const stored = JSON.parse(readPreference(key)!);
    expect(stored).toEqual({ tools: tools.map(({ docs, version }) => ({ docs, version })), etag });
    visibility.mockReturnValue("hidden");
    await act(async () => vi.advanceTimersByTimeAsync(15 * 60_000));
    expect(read).toHaveBeenCalledTimes(1);
    visibility.mockReturnValue("visible");
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
    expect(read).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenLastCalledWith(etag);
    first.unmount();
    second.unmount();

    const restart = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ unchanged: true, etag })
      .mockResolvedValueOnce({ tools: [{ docs: live, version: "v1.7.0" }, { docs: kit, version: "2026-12-19.1" }] });
    const recovered = renderHook(() => usePublicReleases(restart));
    await act(async () => {});
    expect(restart).toHaveBeenCalledWith(etag);
    expect(recovered.result.current?.saved).toBe(true);
    expect(recovered.result.current?.versions.get(live)).toBe("v1.6.0");
    await act(async () => { vi.advanceTimersByTime(60_000); window.dispatchEvent(new Event("online")); });
    expect(recovered.result.current?.saved).toBe(false);
    await act(async () => vi.advanceTimersByTimeAsync(30 * 60_000));
    expect(recovered.result.current?.versions.get(live)).toBe("v1.7.0");
    expect(recovered.result.current?.versions.get(kit)).toBe("2026-12-19.2");
    expect(recovered.result.current?.saved).toBe(true);
  });

  it("discards a stale Setup version and its validator when the app has advanced", async () => {
    writePreference(key, JSON.stringify({ etag, tools: tools.map((tool) => tool.docs === "hoi4-agentic-setup" ? { ...tool, version: "v0.0.1" } : tool) }));
    const offline = vi.fn(async () => null);
    const result = renderHook(() => usePublicReleases(offline));
    await act(async () => {});
    expect(offline).toHaveBeenCalledWith(undefined);
    expect(result.result.current?.versions.has("hoi4-agentic-setup")).toBe(false);
    expect(result.result.current?.versions.get(live)).toBe("v1.6.0");
  });
});
