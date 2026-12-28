import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountController, MemorySessionStore } from "../accounts/session";
import { ServerConfig } from "../accounts/config";
import { MemorySyncStore, SyncEngine } from "../accounts/sync";
import { AccountsProvider } from "../ui/accounts";
import { SiteBar } from "./parts/SiteBar";
import { SiteFooter } from "./parts/SiteFooter";
import { forgetSiteChrome, useSiteChrome } from "./parts/siteChrome";

afterEach(() => { cleanup(); forgetSiteChrome(); vi.unstubAllGlobals(); });

const SITE = "https://hoi4factory.app";
const shadow = (container: HTMLElement, name: string) => container.querySelector(`.${name}`)!.shadowRoot!;
const ACCOUNT = { id: "a1", email: "ada@example.test", email_verified: true, display_name: "Ada", picture_version: null };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

async function signedIn() {
  const fetchImpl = vi.fn(async (url: string) => url.endsWith("/auth/me") ? json({ account: ACCOUNT }) : new Response(null, { status: 204 }));
  const controller = new AccountController({ store: new MemorySessionStore(), config: new ServerConfig(), pageOrigin: SITE, fetchImpl: fetchImpl as never });
  const sync = new SyncEngine({ client: controller.client, store: new MemorySyncStore(), isSignedIn: () => false });
  await controller.start();
  return { controller, sync, fetchImpl };
}

describe("the website's header and footer", () => {
  it("has every link of the site's menu, Blog included, in the bar and in the phone menu", () => {
    const { container } = render(<SiteBar onSignIn={() => undefined} />);
    const root = shadow(container, "hf-site");
    const links = [...root.querySelectorAll("nav.main a")].map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([["Tools", `${SITE}/tools`], ["Get started", `${SITE}/get-started`], ["Docs", "https://docs.hoi4factory.app/"], ["Tutorials", `${SITE}/tutorials`], ["Blog", `${SITE}/blog`], ["Community", `${SITE}/community`]]);
    const menu = [...root.querySelectorAll("details.menu li a")].map((a) => a.textContent);
    for (const [name] of links) expect(menu).toContain(name);
    for (const a of root.querySelectorAll("a")) expect(a.getAttribute("href")).toMatch(/^https:\/\//);
    expect(root.querySelector("a.hdiscord")!.getAttribute("target")).toBe("_blank");
  });

  it("opens the Account dialog on Sign in and closes the phone menu; other links leave the page", () => {
    const onSignIn = vi.fn();
    const { container } = render(<SiteBar onSignIn={onSignIn} />);
    const root = shadow(container, "hf-site");
    const menu = root.querySelector("details.menu") as HTMLDetailsElement;
    menu.open = true;
    expect(fireEvent.click(menu.querySelector("a[data-signin]")!, { composed: true })).toBe(false);
    expect(menu.open).toBe(false);
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(fireEvent.click(root.querySelector("a.hdl")!, { composed: true })).toBe(true);
    const footer = render(<SiteFooter onSignIn={onSignIn} />);
    fireEvent.click(shadow(footer.container, "hf-site-footer").querySelector("a[data-signin]")!, { composed: true });
    expect(onSignIn).toHaveBeenCalledTimes(2);
  });

  it("shows the person signed in on the site, and signs them out", async () => {
    const { controller, sync, fetchImpl } = await signedIn();
    const { container } = render(<AccountsProvider controller={controller} sync={sync}><SiteBar onSignIn={() => undefined} /></AccountsProvider>);
    const root = shadow(container, "hf-site");
    const menu = root.querySelector("details.acct") as HTMLDetailsElement;
    await waitFor(() => expect(menu.hidden).toBe(false));
    expect(root.querySelector(".acct summary .aname")!.textContent).toBe("Ada");
    expect(root.querySelector(".acct summary .av")!.textContent).toBe("A");
    expect((root.querySelector(".hactions > .signin") as HTMLElement).hidden).toBe(true);
    fireEvent.click(root.querySelector(".asignout")!, { composed: true });
    await waitFor(() => expect(menu.hidden).toBe(true));
    expect((root.querySelector(".hactions > .signin") as HTMLElement).hidden).toBe(false);
    expect(fetchImpl.mock.calls.some(([url]) => url.endsWith("/auth/signout"))).toBe(true);
  });

  it("takes the live file on hoi4factory.app and keeps the built copy when there is none", async () => {
    function Probe({ host }: { host: string }) { return <p>{useSiteChrome(host).header.slice(0, 40)}</p>; }
    const fetchImpl = vi.fn(async () => json({ header: "<nav>today</nav>", footer: "f", css: "" }));
    vi.stubGlobal("fetch", fetchImpl);
    render(<Probe host="elsewhere.test" />);
    expect(fetchImpl).not.toHaveBeenCalled();
    cleanup();
    const view = render(<Probe host="hoi4factory.app" />);
    await waitFor(() => expect(view.container.textContent).toBe("<nav>today</nav>"));
    expect(fetchImpl).toHaveBeenCalledWith("/site-chrome.json", expect.objectContaining({ credentials: "omit", redirect: "error", cache: "no-cache" }));
    cleanup();
    forgetSiteChrome();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    const fallback = render(<Probe host="hoi4factory.app" />);
    await waitFor(() => expect(fallback.container.textContent).toContain("wrap"));
  });
});
