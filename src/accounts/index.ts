import { AccountController, createSessionStore } from "./session";
import type { SessionStore } from "./session";
import { SyncEngine } from "./sync";
import type { SyncStore } from "./sync";
import { IndexedDbSyncStore } from "./sync-store";

export * from "./client";
export * from "./config";
export * from "./preferences";
export * from "./session";
export * from "./social";
export * from "./sync";

/** Builds the controller and the sync engine the screens share. Call once, then `await controller.start()` and `await sync.init()`. */
export async function createAccountServices(options: { sessionStore?: SessionStore; syncStore?: SyncStore } = {}) {
  let sync: SyncEngine;
  const controller = new AccountController({ store: options.sessionStore ?? await createSessionStore(), onSignedOutElsewhere: () => { void sync.reset(); } });
  if (controller.cookieSession) {
    // Signing in or out on the website shows here when this tab is looked at again.
    const recheck = () => { if (document.visibilityState === "visible") void controller.recheck(); };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("storage", (event) => { if (event.key === "hf-account") void controller.recheck(); });
  }
  sync = new SyncEngine({
    client: controller.client,
    store: options.syncStore ?? new IndexedDbSyncStore(),
    isSignedIn: () => controller.state.status === "signed-in",
    onUnauthenticated: () => { void controller.forget(); },
  });
  return { controller, sync };
}
