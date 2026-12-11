"use client";

import { useEffect } from "react";
import { API_BASE_URL } from "@/lib/env";

/**
 * Static export only: there is no server to answer an unknown path, so the 404 page asks the CMS for a
 * redirect (A12) from the browser and replaces the location when there is one.
 */
export function RedirectCheck() {
  useEffect(() => {
    const path = window.location.pathname;
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/redirects/resolve?path=${encodeURIComponent(path)}`, { signal: controller.signal, cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const to = json?.data?.to;
        if (typeof to === "string" && to && to !== path) window.location.replace(to);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return null;
}
