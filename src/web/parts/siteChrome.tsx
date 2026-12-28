// The header and footer of the HOI4 Factory website, drawn in a shadow root
// with the site's own style sheet: the site's rules never reach the app and the
// app's rules never reach them. On hoi4factory.app they come from
// /site-chrome.json, written by the site's build, so they are always the
// site's of that day. Elsewhere the committed copy
// (scripts/sync_site_chrome.mjs) stands in.

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { SITE_CHROME_FALLBACK } from "../site-chrome.generated";

export interface SiteChrome { header: string; footer: string; css: string; tools?: unknown; etag?: string | null }

/** The one host that publishes the live file. */
const LIVE_HOST = "hoi4factory.app";

let live: Promise<SiteChrome | null> | undefined;
let checked = 0;

function loadChrome() {
  checked = Date.now();
  live = fetchChrome();
  return live;
}

/** Share Home's first request with the header and footer. Only Home reads labels. */
export async function readSiteReleases() {
  if (window.location.hostname !== LIVE_HOST) return undefined;
  const chrome = await (!live || Date.now() - checked >= 60_000 ? loadChrome() : live);
  return chrome ? { tools: chrome.tools, etag: chrome.etag } : undefined;
}

async function fetchChrome(): Promise<SiteChrome | null> {
  try {
    const response = await fetch("/site-chrome.json", {
      credentials: "omit", redirect: "error", cache: "no-cache", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const value = await response.json() as Partial<SiteChrome>;
    if (!value) return null;
    if (typeof value.header !== "string" || typeof value.footer !== "string" || typeof value.css !== "string") return null;
    return { header: value.header, footer: value.footer, css: value.css, tools: value.tools, etag: response.headers.get("etag") };
  } catch {
    return null;
  }
}

/** For tests: forget the file read so far. */
export function forgetSiteChrome(): void {
  live = undefined;
}

export function useSiteChrome(hostname = window.location.hostname): SiteChrome {
  const [chrome, setChrome] = useState<SiteChrome>(SITE_CHROME_FALLBACK);
  useEffect(() => {
    if (hostname !== LIVE_HOST) return undefined;
    let active = true;
    void (live ?? loadChrome()).then((value) => { if (active && value) setChrome(value); });
    return () => { active = false; };
  }, [hostname]);
  return chrome;
}

/** Sign in is answered by the page's own dialog, and Discord opens beside a setup in progress. */
function prepare(root: ShadowRoot) {
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href$="/signin"]')) link.setAttribute("data-signin", "");
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[href^="https://discord.gg/"]')) link.target = "_blank";
}

/** `html` in a shadow root of a div, styled by `css`. Sign in opens `onSignIn`. */
export function ShadowChrome({ className, html, css, onSignIn, onRoot }: { className: string; html: string; css: string; onSignIn?: () => void; onRoot?: (root: ShadowRoot) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const root = element.shadowRoot ?? element.attachShadow({ mode: "open" });
    // A constructed sheet is allowed by the page's policy, a <style> element is not.
    if (typeof CSSStyleSheet !== "undefined" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      root.adoptedStyleSheets = [sheet];
    }
    if (!content.current || content.current.parentNode !== root) {
      content.current = document.createElement("div");
      root.replaceChildren(content.current);
    }
    // The markup is the site's own, from the same origin or from the build, never from user input.
    content.current.innerHTML = html;
    prepare(root);
    onRoot?.(root);
  }, [html, css]);
  const click = (event: ReactMouseEvent) => {
    // Seen from outside a shadow root the target is the host, so the path says what was clicked.
    const link = event.nativeEvent.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
    if (!link || !onSignIn || !link.hasAttribute("data-signin") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // The phone menu closes, so the dialog does not open over it.
    link.closest("details")?.removeAttribute("open");
    onSignIn();
  };
  return <div ref={host} className={className} onClick={click} />;
}
