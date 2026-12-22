"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ensureSession, hasSession } from "./session";

const TOKENS = /[#&](confirmation_token|recovery_token|invite_token|email_change_token|access_token|error_description)=/;

const subscribe = (changed: () => void) => {
  const timer = setInterval(() => void ensureSession().catch(() => false).then(changed), 60_000);
  return () => clearInterval(timer);
};

/** "Sign in" or "My account" in the header. Also keeps the session alive while a page is open. */
export default function AccountLink({ lang, labels, className }: { lang: string; labels: { login: string; account: string }; className: string }) {
  const signedIn = useSyncExternalStore(subscribe, hasSession, () => false);

  useEffect(() => {
    // Links in Identity emails open the home page with a token after the #:
    // the sign-in page is the one that knows what to do with it.
    if (TOKENS.test(window.location.hash) && !window.location.pathname.endsWith("/login")) {
      window.location.replace(`/${lang}/login${window.location.hash}`);
      return;
    }
    void ensureSession().catch(() => false);
  }, [lang]);

  return (
    <a href={signedIn ? `/${lang}/account` : `/${lang}/login`} className={className}>
      {signedIn ? labels.account : labels.login}
    </a>
  );
}
