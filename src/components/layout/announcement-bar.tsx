"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { Announcement } from "@/lib/api/schemas";
import { SmartLink } from "@/components/ui/smart-link";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "spa-announcement-dismissed";

/** A short fingerprint of the announcement, so a new or edited one shows again after an old one was dismissed. */
function keyOf(a: Announcement) {
  const text = `${a.text}|${a.link?.href ?? ""}`;
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

/**
 * The site-wide announcement above the top bar (A3). The API decides when it shows; a dismissible one,
 * once closed, stays closed for this visitor (kept in localStorage) until the firm changes it.
 */
export function AnnouncementBar({ announcement }: { announcement: Announcement }) {
  const key = keyOf(announcement);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!announcement.dismissible) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === key) setDismissed(true);
    } catch {
      /* storage unavailable: the bar simply shows */
    }
  }, [announcement.dismissible, key]);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {
      /* storage unavailable: closed for this page view only */
    }
  };

  return (
    <div
      role="region"
      aria-label="Announcement"
      className={cn("relative z-50 text-white", announcement.colour === "slate" ? "bg-slate-700" : "bg-ink-800")}
    >
      <div className="container-site flex min-h-11 items-center justify-center gap-3 py-2 text-center text-[13px] leading-5 md:text-sm">
        <p className="min-w-0">
          {announcement.text}
          {announcement.link ? (
            <>
              {" "}
              <SmartLink link={announcement.link} className="font-medium underline underline-offset-2 hover:opacity-80" />
            </>
          ) : null}
        </p>
        {announcement.dismissible ? (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss announcement"
            className="grid size-8 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  );
}
