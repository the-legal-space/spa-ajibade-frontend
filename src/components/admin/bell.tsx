"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  listNotices,
  markAllNoticesRead,
  markNoticeRead,
  type Notice,
} from "@/lib/admin/bell";
import { errorText, fmtReceived } from "@/components/admin/ui";

const EVERY_TWO_MINUTES = 120_000;

/** The bell: what needs you, with an unread count. Opening one marks it read and goes to it. */
export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const latest = await listNotices();
      setNotices(latest.notices);
      setUnread(latest.unread);
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  // Checked now and then while the tab is in view, so the count is right without reloading the page.
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, EVERY_TWO_MINUTES);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) =>
      !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openNotice(notice: Notice) {
    if (!notice.read) {
      setUnread((n) => Math.max(0, n - 1));
      setNotices(
        (list) =>
          list &&
          list.map((n) => (n.id === notice.id ? { ...n, read: true } : n)),
      );
      markNoticeRead(notice.id).catch(load);
    }
    if (notice.href) {
      setOpen(false);
      router.push(notice.href);
    }
  }

  function readAll() {
    setUnread(0);
    setNotices((list) => list && list.map((n) => ({ ...n, read: true })));
    markAllNoticesRead().catch(load);
  }

  const label = unread ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          if (!open) void load();
        }}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className="relative flex size-9 items-center justify-center rounded-full text-ink-700 hover:bg-black/[0.05]"
      >
        <Bell className="size-[18px]" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-medium text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-4 top-16 z-30 rounded-xl border border-black/10 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="text-sm text-stone hover:text-ink"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[60vh] divide-y divide-black/[0.06] overflow-y-auto">
            {error && <p className="px-4 py-4 text-sm text-danger">{error}</p>}
            {notices?.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openNotice(n)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-black/[0.03]"
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    !n.read && "bg-card-blue",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cn("block text-sm", !n.read && "font-semibold")}
                  >
                    {n.title}
                  </span>
                  <span className="block truncate text-xs text-stone">
                    {[n.detail, fmtReceived(n.at)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            ))}
            {notices && !notices.length && (
              <p className="px-4 py-6 text-center text-sm text-stone">
                Nothing yet. New bookings, messages and reviews show here.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
