// The footer of the HOI4 Factory website, the last thing on the page when it is
// built for hoi4factory.app/setup/ (WEB_EMBEDDED=1). It is the site's footer
// (./siteChrome). Its Sign in link opens this page's Account dialog.

import { useEffect, useState } from "react";
import { useMaybeAccountServices } from "../../ui/accounts/AccountsContext";
import { ShadowChrome, useSiteChrome } from "./siteChrome";

// In the page the footer sits in the content column, not across the window, so
// the site's width breakpoints are asked of the footer itself.
const FOOTER_CSS = `
:host { display: block; width: 100%; margin: 32px 0 0; container-type: inline-size; font-family: var(--font-body); line-height: var(--lh-body); color: var(--color-text); text-align: left; }
*, *::before, *::after { box-sizing: border-box; }
p { margin: 0; }
.sprite { position: absolute; }
[hidden] { display: none !important; }
footer.site { margin: 0; background: transparent; }
footer.site .wrap, footer.site .wrap.fwide { width: 100%; margin: 0; }
footer.site .fgroups { column-gap: var(--space-3); }
`;

export function SiteFooter({ onSignIn }: { onSignIn?: () => void }) {
  const chrome = useSiteChrome();
  const controller = useMaybeAccountServices()?.controller;
  const [signedIn, setSignedIn] = useState(false);
  const [shadow, setShadow] = useState<ShadowRoot | null>(null);
  useEffect(() => {
    if (!controller) return undefined;
    const read = () => setSignedIn(controller.state.status === "signed-in");
    read();
    return controller.subscribe(read);
  }, [controller]);
  useEffect(() => {
    for (const element of shadow?.querySelectorAll<HTMLElement>("[data-acct-out]") ?? []) element.hidden = signedIn;
    for (const element of shadow?.querySelectorAll<HTMLElement>("[data-acct-in]") ?? []) element.hidden = !signedIn;
  }, [shadow, signedIn, chrome]);
  const css = `${chrome.css.replace(/@media\s*(\(\s*max-width:\s*\d+px\s*\))/g, "@container $1")}\n${FOOTER_CSS}`;
  return <ShadowChrome className="hf-site-footer" html={`<footer class="site">${chrome.footer}</footer>`} css={css} onSignIn={onSignIn} onRoot={setShadow} />;
}
