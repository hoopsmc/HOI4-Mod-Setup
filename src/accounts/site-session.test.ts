import { describe, expect, it, vi } from "vitest";
import { ServerConfig } from "./config";
import { AccountController, MemorySessionStore, SITE_ORIGIN } from "./session";

const ACCOUNT = { id: "a1", email: "ada@example.test", email_verified: true };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A server with a website cookie that is on or off, and one older token it still accepts. */
function server(state: { cookie: boolean; token?: string }) {
  const calls: Array<{ path: string; credentials?: string; bearer?: string; body?: string }> = [];
  const fetchImpl = vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = url.split("/api/v1")[1];
    const bearer = (init.headers as Record<string, string> | undefined)?.Authorization?.slice(7);
    calls.push({ path, credentials: init.credentials, bearer, body: init.body as string | undefined });
    if (path === "/auth/me") return (bearer ? bearer === state.token : state.cookie && init.credentials === "include") ? json({ account: ACCOUNT }) : json({}, 401);
    if (path === "/auth/signin") { state.cookie = true; return json({ account: ACCOUNT }); }
    if (path === "/auth/signout") { if (init.credentials === "include") state.cookie = false; if (bearer === state.token) state.token = undefined; }
    return new Response(null, { status: 204 });
  });
  return { calls, fetchImpl: fetchImpl as never };
}

async function start(state: { cookie: boolean; token?: string }, stored?: string, onSignedOutElsewhere?: () => void) {
  const store = new MemorySessionStore();
  if (stored) await store.saveToken(stored);
  const api = server(state);
  const controller = new AccountController({ store, config: new ServerConfig(), pageOrigin: SITE_ORIGIN, fetchImpl: api.fetchImpl, onSignedOutElsewhere });
  await controller.start();
  return { controller, store, ...api };
}

describe("the website's session on hoi4factory.app", () => {
  it("is signed in at once from the cookie and keeps no token", async () => {
    const { controller, store, calls } = await start({ cookie: true });
    expect(controller.state.status).toBe("signed-in");
    expect(controller.getToken()).toBeNull();
    expect(await store.loadToken()).toBeNull();
    expect(calls[0]).toMatchObject({ path: "/auth/me", credentials: "include", bearer: undefined });
  });

  it("asks for no token on sign-in, and signs out on the server", async () => {
    const state = { cookie: false };
    const { controller, store, calls } = await start(state);
    expect(controller.state.status).toBe("signed-out");
    await controller.signIn("ada@example.test", "correct horse");
    expect(controller.state.status).toBe("signed-in");
    expect(JSON.parse(calls.find((call) => call.path === "/auth/signin")!.body!).session_token).toBe(false);
    expect(await store.loadToken()).toBeNull();
    await controller.signOut();
    expect(state.cookie).toBe(false);
    expect(controller.state.status).toBe("signed-out");
  });

  it("follows a sign-in and a sign-out made on the website", async () => {
    const state = { cookie: false };
    const elsewhere = vi.fn();
    const { controller } = await start(state, undefined, elsewhere);
    state.cookie = true;
    await controller.recheck();
    expect(controller.state.status).toBe("signed-in");
    state.cookie = false;
    await controller.recheck();
    expect(controller.state.status).toBe("signed-out");
    expect(elsewhere).toHaveBeenCalledTimes(1);
  });

  it("keeps an older sign-in of this page until the website has one, then ends it", async () => {
    const state = { cookie: false, token: "old" as string | undefined };
    const { controller, store, calls } = await start(state, "old");
    expect(controller.state.status).toBe("signed-in");
    expect(controller.getToken()).toBe("old");
    await controller.recheck();
    expect(controller.state.status).toBe("signed-in");
    state.cookie = true;
    await controller.recheck();
    expect(controller.getToken()).toBeNull();
    expect(await store.loadToken()).toBeNull();
    expect(calls.find((call) => call.path === "/auth/signout")).toMatchObject({ bearer: "old", credentials: "omit" });
    expect(state.cookie).toBe(true);
  });

  it("is left alone on every other host", async () => {
    const api = server({ cookie: true });
    const controller = new AccountController({ store: new MemorySessionStore(), config: new ServerConfig(), pageOrigin: "https://hoopsmc.github.io", fetchImpl: api.fetchImpl });
    await controller.start();
    expect(controller.state.status).toBe("signed-out");
    expect(api.calls).toEqual([]);
  });
});
