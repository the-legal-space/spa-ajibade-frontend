// The bell in the top bar: the signed-in person's own notifications.

import { adminJson } from "@/lib/admin/api";
import { DEMO, daysAgo } from "@/lib/admin/demo";
import { dashboardHref } from "@/lib/admin/links";

export type Notice = {
  id: string;
  title: string;
  detail: string;
  /** The screen that opens it; null when there is nothing to open. */
  href: string | null;
  read: boolean;
  at: string;
};

type ApiNotice = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

let demoNotices: Notice[] = [
  {
    id: "n1",
    title: "New booking BKG-7KQ2MD",
    detail: "Lagos office",
    href: "/admin/bookings/",
    read: false,
    at: daysAgo(0, 8, 14),
  },
  {
    id: "n2",
    title: "A post is waiting for your review",
    detail: "Transfer pricing after the Tax Act",
    href: "/admin/insights/",
    read: false,
    at: daysAgo(1, 15, 2),
  },
  {
    id: "n3",
    title: "New message MSG-3TFH8W",
    detail: "Abuja office",
    href: "/admin/messages/",
    read: true,
    at: daysAgo(3, 10, 40),
  },
];

/** The latest 20, and how many are unread in all. */
export async function listNotices() {
  if (DEMO) {
    return {
      notices: demoNotices,
      unread: demoNotices.filter((n) => !n.read).length,
    };
  }
  const { data, meta } = await adminJson<{
    data: ApiNotice[];
    meta: { unreadCount: number };
  }>("/admin/notifications", { query: { pageSize: 20 }, fresh: true });
  return {
    notices: data.map((n) => ({
      id: n.id,
      title: n.title,
      detail: n.body ?? "",
      href: n.link ? dashboardHref(n.link) : null,
      read: n.readAt !== null,
      at: n.createdAt,
    })),
    unread: meta.unreadCount,
  };
}

export async function markNoticeRead(id: string) {
  if (DEMO) {
    demoNotices = demoNotices.map((n) =>
      n.id === id ? { ...n, read: true } : n,
    );
    return;
  }
  await adminJson(`/admin/notifications/${id}/read`, { method: "POST" });
}

export async function markAllNoticesRead() {
  if (DEMO) {
    demoNotices = demoNotices.map((n) => ({ ...n, read: true }));
    return;
  }
  await adminJson("/admin/notifications/read-all", { method: "POST" });
}
