// The top bar of the HOI4 Factory website, used in place of Setup's own title
// bar when the page is built for hoi4factory.app/setup/ (WEB_EMBEDDED=1). It
// is the site's header (./siteChrome), with the account this page is signed in
// with: name and picture, Account, Settings and Sign out, as on the site.

import { useEffect, useState, useSyncExternalStore } from "react";
import type { AccountController } from "../../accounts/session";
import type { Account } from "../../accounts/client";
import { useMaybeAccountServices } from "../../ui/accounts/AccountsContext";
import { displayNameOf } from "../../ui/accounts/avatar";
import { ShadowChrome, useSiteChrome } from "./siteChrome";

/** True in the HOI4 Factory website build. */
export function webEmbedded(): boolean {
  return import.meta.env.VITE_WEB_EMBEDDED === "1";
}

const HEADER_CSS = `
:host { display: block; position: relative; z-index: 40; flex: 0 0 auto; width: 100%; font-family: var(--font-body); font-size: var(--fs-md); line-height: var(--lh-body); color: var(--color-text); text-align: left; }
*, *::before, *::after { box-sizing: border-box; }
.sprite { position: absolute; }
img, svg { max-width: 100%; }
[hidden] { display: none !important; }
`;

/** The signed-in account, null when signed out or before it is known. */
function useSignedIn(controller: AccountController | undefined): Account | null {
  const state = useSyncExternalStore(
    (listener) => controller?.subscribe(listener) ?? (() => undefined),
    () => controller?.state,
  );
  return state?.status === "signed-in" && state.account.email ? state.account : null;
}

/** Shows the account in the site's own header markup, as its account-state.js does. */
function showAccount(root: ShadowRoot, account: Account | null, picture: string | null) {
  const all = <T extends Element = HTMLElement>(selector: string) => root.querySelectorAll<T & HTMLElement>(selector);
  for (const element of all(".signin, .m-signin, [data-acct-out]")) element.hidden = Boolean(account);
  for (const element of all(".m-acct, [data-acct-in]")) element.hidden = !account;
  for (const menu of all("details.acct")) {
    menu.hidden = !account;
    if (!account) menu.removeAttribute("open");
    else menu.querySelector("summary")?.setAttribute("aria-label", `Your account: ${displayNameOf(account)}`);
  }
  if (!account) return;
  const name = displayNameOf(account) || "Your account";
  for (const element of all(".acct .aname")) element.textContent = name;
  for (const element of all(".acct .aemail")) {
    element.textContent = account.email;
    element.hidden = !account.display_name;
  }
  for (const element of all(".acct .av")) {
    element.classList.toggle("haspic", Boolean(picture));
    if (picture) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = picture;
      element.replaceChildren(image);
    } else element.textContent = (name.replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "?").toUpperCase();
  }
}

export function SiteBar({ onSignIn }: { onSignIn: () => void }) {
  const chrome = useSiteChrome();
  const controller = useMaybeAccountServices()?.controller;
  const account = useSignedIn(controller);
  const [root, setRoot] = useState<{ shadow: ShadowRoot; html: string } | null>(null);
  const [picture, setPicture] = useState<string | null>(null);
  const version = account?.picture_version ?? null;
  const html = `<header class="site">${chrome.header}</header>`;

  useEffect(() => {
    setPicture(null);
    if (!controller || version === null) return undefined;
    let current = true;
    void controller.pictureUrl(version).then((url) => { if (current) setPicture(url); });
    return () => { current = false; };
  }, [controller, version, account?.id]);

  useEffect(() => {
    if (root) showAccount(root.shadow, account, picture);
  }, [root, account, picture]);

  // The two menus close like the site's: on Escape, and on a click elsewhere.
  useEffect(() => {
    if (!root) return undefined;
    const close = (event: Event) => {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Escape") return;
      const path = event.composedPath();
      for (const menu of root.shadow.querySelectorAll("details[open]")) if (event.type === "keydown" || !path.includes(menu)) menu.removeAttribute("open");
    };
    const signOut = (event: Event) => {
      if (!(event.target as Element).closest(".asignout")) return;
      (event.target as Element).closest("details")?.removeAttribute("open");
      void controller?.signOut();
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    root.shadow.addEventListener("click", signOut);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
      root.shadow.removeEventListener("click", signOut);
    };
  }, [root, controller]);

  return <ShadowChrome className="hf-site" html={html} css={`${chrome.css}\n${HEADER_CSS}`} onSignIn={onSignIn} onRoot={(shadow) => setRoot({ shadow, html })} />;
}
