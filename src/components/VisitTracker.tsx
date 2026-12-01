"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const KEY = "mw_vid";

/** A random id for this browser, so the admin page can count people (not only page views). */
function visitorId() {
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID(); // storage blocked: counted as a new person each time
  }
}

/** Counts each page opened (see /api/track). */
export function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path || /^\/(admin|admin-login|worker)(\/|$)/.test(path)) return;
    if (navigator.webdriver) return; // automated test browsers don't count
    const body = JSON.stringify({ visitor: visitorId(), path });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    }
  }, [path]);
  return null;
}
