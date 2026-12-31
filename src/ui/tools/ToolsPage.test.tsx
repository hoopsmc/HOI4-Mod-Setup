import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toolsInstall, toolsOverview, toolsRemove } from "../../lib/tauri";
import type { ToolEntry } from "../../types";
import { ToolsPage } from "./ToolsPage";

vi.mock("../../lib/tauri", async () => ({
  ...(await vi.importActual<typeof import("../../lib/tauri")>("../../lib/tauri")),
  toolsOverview: vi.fn(), toolsInstall: vi.fn(), toolsRemove: vi.fn(), toolsCancel: vi.fn(),
}));

const tool = (id: string, patch: Partial<ToolEntry> = {}): ToolEntry => ({
  id, name: `Tool ${id}`, line: "What it does.", scope: "computer", destination: `C:/tools/${id}`, available: "2.0.0", installed: null,
  state: "absent", reason: null, removable: false, keep_reason: null, downloads: "One archive.", needs: [], dependents: [], ...patch,
});

const show = (tools: ToolEntry[]) => vi.mocked(toolsOverview).mockResolvedValue({ value: { revision: "a".repeat(40), source_error: null, tools } });

beforeEach(() => { vi.mocked(toolsInstall).mockResolvedValue({ value: { tool: "a", outcome: "installed", message: "Installed and checked." } }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Install tools", () => {
  it("shows where a tool goes and installs only after the review", async () => {
    show([tool("a", { needs: ["Python"] }), tool("b")]);
    render(<ToolsPage onBack={() => undefined} onConnect={() => undefined} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /Tool a/ }));
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    const changes = screen.getByRole("list", { name: "Changes" });
    expect(within(changes).getByText("C:/tools/a")).toBeInTheDocument();
    expect(within(changes).getByText(/^Python from python.org.*for your user account/)).toBeInTheDocument();
    expect(within(changes).queryByText("Tool b")).not.toBeInTheDocument();
    expect(toolsInstall).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(await screen.findByText("Installed and checked.")).toBeInTheDocument();
    expect(vi.mocked(toolsInstall).mock.calls).toEqual([["a", "a".repeat(40)]]);
  });

  it("names the mods that use a tool before it goes", async () => {
    show([tool("a", { state: "installed", installed: "2.0.0", removable: true, dependents: [{ name: "Pale Harbor", path: "C:/mods/Pale Harbor" }] })]);
    vi.mocked(toolsRemove).mockResolvedValue({ value: { tool: "a", outcome: "removed", message: "Removed." } });
    render(<ToolsPage onBack={() => undefined} onConnect={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Remove Tool a" }));
    expect(screen.getByText("Pale Harbor")).toBeInTheDocument();
    expect(toolsRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove anyway" }));
    await waitFor(() => expect(toolsRemove).toHaveBeenCalledWith("a"));
  });

  it("updates one tool from its row, after the review", async () => {
    show([tool("a", { state: "update", installed: "1.0.0", removable: true })]);
    render(<ToolsPage onBack={() => undefined} onConnect={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Update Tool a" }));
    expect(screen.getByText("Update from 1.0.0 to 2.0.0")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    await waitFor(() => expect(toolsInstall).toHaveBeenCalledWith("a", "a".repeat(40)));
  });

  it("says on the review that Setup did not install the copy it writes over", async () => {
    show([tool("a", { state: "update", installed: "1.0.0", keep_reason: "It was installed outside this page." })]);
    render(<ToolsPage onBack={() => undefined} onConnect={() => undefined} />);
    fireEvent.click(await screen.findByRole("button", { name: "Update Tool a" }));
    expect(screen.getByText("Setup did not install this copy. This writes over it.")).toBeInTheDocument();
    expect(toolsInstall).not.toHaveBeenCalled();
  });

  it("offers no removal of a tool that was already there", async () => {
    show([tool("a", { state: "outside", installed: "2.0.0", keep_reason: "It was on this computer before, so Setup leaves it alone." })]);
    render(<ToolsPage onBack={() => undefined} onConnect={() => undefined} />);
    expect(await screen.findByText("Already on this computer")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
