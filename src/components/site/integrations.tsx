"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Third-party scripts, each switched on by its ID alone (set in the admin's
 * Settings later; environment variables for now). Neither loads with the page:
 * both wait for the visitor's first tap, scroll or key press, or a few seconds
 * after the page has loaded, whichever comes first. On a phone that keeps their
 * ~450 KB of JavaScript off the main thread while the page is drawing and
 * becoming usable (Google's LCP and INP measurements).
 */
const ENGAGE = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

function whenEngaged(run: () => void, fallbackMs: number) {
  let done = false;
  let timer = 0;
  const fire = () => {
    if (done) return;
    done = true;
    cleanup();
    run();
  };
  const arm = () => { timer = window.setTimeout(fire, fallbackMs); };
  const cleanup = () => {
    window.clearTimeout(timer);
    window.removeEventListener("load", arm);
    ENGAGE.forEach((e) => window.removeEventListener(e, fire));
  };
  ENGAGE.forEach((e) => window.addEventListener(e, fire, { once: true, passive: true }));
  if (document.readyState === "complete") arm();
  else window.addEventListener("load", arm, { once: true });
  return cleanup;
}
export type IntegrationIds = { tawkProperty: string; tawkWidget: string; ga4: string; tawkDetails?: boolean };

type TawkWindow = Window & { Tawk_API?: Record<string, unknown>; Tawk_LoadStart?: Date };

export function Integrations({ tawkProperty, tawkWidget, ga4, tawkDetails = true }: IntegrationIds) {
  useEffect(() => {
    (window as Window & { __BCA_TAWK_DETAILS__?: boolean }).__BCA_TAWK_DETAILS__ = tawkDetails;
  }, [tawkDetails]);
  const path = usePathname();
  // Trip pages have a booking bar along the bottom on phones: the chat bubble sits above it.
  const aboveBar = path.startsWith("/trip/") && path.split("/").filter(Boolean).length === 2;

  useEffect(() => {
    if (!tawkProperty) return;
    const w = window as TawkWindow;
    w.Tawk_API = w.Tawk_API ?? {};
    w.Tawk_API.customStyle = {
      zIndex: 45,
      visibility: {
        desktop: { position: "br", xOffset: 24, yOffset: 24 },
        mobile: { position: "br", xOffset: 12, yOffset: aboveBar ? 92 : 16 },
      },
    };
    const load = () => {
      if (document.getElementById("tawk-script")) return;
      w.Tawk_LoadStart = new Date();
      const s = document.createElement("script");
      s.id = "tawk-script";
      s.async = true;
      s.src = `https://embed.tawk.to/${tawkProperty}/${tawkWidget}`;
      s.charset = "UTF-8";
      s.setAttribute("crossorigin", "*");
      document.body.appendChild(s);
    };
    if (document.getElementById("tawk-script")) return;
    return whenEngaged(load, 7000);
  }, [tawkProperty, tawkWidget, aboveBar]);

  useEffect(() => {
    if (!ga4 || document.getElementById("ga4-script")) return;
    return whenEngaged(() => {
      if (document.getElementById("ga4-script")) return;
      const w = window as Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      // gtag.js reads the `arguments` object, not an array: keep this a plain function.
      // eslint-disable-next-line prefer-rest-params
      w.gtag = function gtag() { w.dataLayer!.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", ga4, { anonymize_ip: true });
      const s = document.createElement("script");
      s.id = "ga4-script";
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
      document.head.appendChild(s);
    }, 3500);
  }, [ga4]);

  return null;
}
