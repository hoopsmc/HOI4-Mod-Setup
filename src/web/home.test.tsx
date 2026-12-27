import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebApp from "./WebApp";
import type { CoreClient } from "./core-client";
import { accountMod, rememberMod, resetWebMods, webMods, forgetMod, type WebMod } from "./home-store";
import { resetPackageInfo } from "./home-source";

const client = { call: vi.fn(async () => ({})), terminate: vi.fn() } as unknown as CoreClient;

const mod = (name: string, day: number, patch: Partial<WebMod> = {}): WebMod => ({
  id: name.toLowerCase().replace(/ /g, "_"), name, folder: "", kind: "new", step: "done", completed: true,
  at: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z`, config: {}, ...patch,
});

beforeEach(() => {
  resetWebMods();
  resetPackageInfo();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("the web edition's Home", () => {
  it("is the start page and the first entry of the rail; empty, it offers to start", async () => {
    render(<WebApp client={client} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Start your first mod" })).toBeInTheDocument();
    const rail = screen.getByRole("navigation", { name: "Setup steps" });
    expect(within(rail).getAllByRole("button")[0]).toHaveTextContent("Home");
    expect(within(rail).getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: /Create new mod/ }));
    expect(screen.getByRole("heading", { level: 1, name: "Start a mod project" })).toBeInTheDocument();
    fireEvent.click(within(rail).getByRole("button", { name: "Home" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Start your first mod" })).toBeInTheDocument();
  });

  it("lists one mod and opens its management, asking for the folder again", async () => {
    await rememberMod(mod("Iron Meridian", 20, { kind: "existing", folder: "iron_meridian" }));
    render(<WebApp client={client} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Your mods" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Open in/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Manage Iron Meridian" }));
    expect(screen.getByText("Manage Iron Meridian")).toBeInTheDocument();
    expect(screen.getByText(/Choose or drop the folder iron_meridian/)).toBeInTheDocument();
  });

  it("lists five mods with the interrupted one on top, and goes on with it", async () => {
    for (let day = 1; day <= 4; day += 1) await rememberMod(mod(`Mod ${day}`, day));
    await rememberMod(mod("Winter Crown", 2, { completed: false, step: "components", identity: { displayName: "Winter Crown", projectId: "winter_crown" }, brief: "A cold war" }));
    const { container } = render(<WebApp client={client} />);
    await screen.findByRole("heading", { level: 1, name: "Your mods" });
    const articles = container.querySelectorAll(".mods-page article");
    expect(articles).toHaveLength(5);
    expect(articles[0]).toHaveAttribute("aria-label", "Winter Crown");
    expect(articles[0]).toHaveTextContent("Stopped at Components");
    expect(articles[1]).toHaveAttribute("aria-label", "Mod 4");
    fireEvent.click(screen.getByRole("button", { name: "Continue setup: Winter Crown" }));
    expect(await screen.findByDisplayValue("Winter Crown")).toBeInTheDocument();
  });

  it("takes account projects in, and Remove from list hides one here only", async () => {
    const project = { id: "pacific", name: "Pacific Dawn", mod_folder: "pacific", git_remote: null, config: { completed: true, history: [{ event: "set_up", at: "2026-12-01T00:00:00Z" }] }, preferences: {} };
    expect(accountMod(project).at).toBe("2026-12-01T00:00:00Z");
    expect((await webMods([project])).map((item) => item.name)).toEqual(["Pacific Dawn"]);
    await forgetMod("pacific");
    await waitFor(async () => expect(await webMods([project])).toEqual([]));
  });
});
