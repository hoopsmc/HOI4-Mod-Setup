import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebApp from "./WebApp";
import { deriveGeneratedIdentity } from "../identity";
import type { CoreClient } from "./core-client";
import { accountMod, rememberMod, resetWebMods, webMods, forgetMod, type WebMod } from "./home-store";

const client = { call: vi.fn(async () => ({})), terminate: vi.fn() } as unknown as CoreClient;

const mod = (name: string, day: number, patch: Partial<WebMod> = {}): WebMod => ({
  id: name.toLowerCase().replace(/ /g, "_"), name, folder: "", kind: "new", step: "done", completed: true,
  at: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z`, config: {}, ...patch,
});

beforeEach(() => {
  resetWebMods();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("the web edition's Home", () => {
  it("is the start page and the first entry of the rail; empty, it offers to start", async () => {
    render(<WebApp client={client} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Start your first mod" })).toBeInTheDocument();
    const tools = screen.getByRole("table", { name: "HOI4 Factory tools" });
    expect(within(tools).getAllByRole("row")).toHaveLength(11);
    expect(within(tools).getByText("HOI4 Script Extender")).toBeInTheDocument();
    expect(within(tools).getByText("ChaosX Bot")).toBeInTheDocument();
    const rail = screen.getByRole("navigation", { name: "Setup steps" });
    expect(within(rail).getAllByRole("button")[0]).toHaveTextContent("Home");
    expect(within(rail).getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: /Create new mod/ }));
    expect(screen.getByRole("heading", { level: 1, name: "Start a mod project" })).toBeInTheDocument();
    fireEvent.click(within(rail).getByRole("button", { name: "Home" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Start your first mod" })).toBeInTheDocument();
  });

  it("keeps a single draft through typing, a reload and a manual ID change", async () => {
    const view = render(<WebApp client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: /Create new mod/ }));
    fireEvent.change(screen.getByLabelText("AI provider"), { target: { value: "claude" } });
    fireEvent.change(screen.getByLabelText("API key"), { target: { value: "demo" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const name = screen.getByLabelText("Mod name");
    await rememberMod(mod("At", 20));
    for (const value of ["A", "At", "Atl", "Atla", "Atlan", "Atla", "", "Atlan", "Atlant", "Atlanti", "Atlantis"]) {
      fireEvent.change(name, { target: { value } });
    }
    expect((await webMods([])).map((item) => item.name)).toEqual(["Atlantis", "At"]);
    view.unmount();
    render(<WebApp client={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue setup: Atlantis" }));
    const id = await screen.findByLabelText(/Mod ID/);
    for (const value of ["", "west", "west_sea"]) fireEvent.change(id, { target: { value } });
    expect((await webMods([])).map((item) => [item.id, item.completed])).toEqual([["west_sea", false], ["at", true]]);
  });

  it("groups old typing fragments on Home without deleting account projects or separate names", async () => {
    const old = ["a", "at", "atl", "atla", "atlan", "atlant", "atlanti", "atlantis"].map((name) => {
      const id = deriveGeneratedIdentity(name, "").projectId;
      return { id, name, mod_folder: id, git_remote: null, config: { step: "description", completed: false, history: [] }, preferences: {} };
    });
    expect((await webMods(old)).map((item) => item.name)).toEqual(["atlantis"]);
    expect(old).toHaveLength(8);
    expect(await webMods(old.slice(1))).toHaveLength(7);
    for (const [index, item] of old.entries()) {
      await rememberMod(mod(item.name, 1, { id: item.id, completed: false, step: "describe", identity: { displayName: item.name },
        config: { step: "describe", completed: false }, at: new Date(1700000000000 + index * 100).toISOString() }));
    }
    expect((await webMods([])).map((item) => item.name)).toEqual(["atlantis"]);
    await forgetMod("atlantis");
    expect(await webMods([])).toEqual([]);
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
