"use client";

import { ArchiveRestore, Bell, ChevronRight, Download, ExternalLink, FileText, Layers, Search, Settings2, UserRound } from "lucide-react";
import Link from "next/link";
import { CountChip, PageHeader } from "@/components/admin/ui";

const AREAS = [
  { title: "General", href: "/admin/settings/general/", text: "Site name, logo, favicon, default share image", meta: "S.P.A. Ajibade & Co.", icon: Settings2 },
  { title: "Search defaults", href: "/admin/settings/general/", text: "Default page title and description", meta: "Used when a page has none", icon: Search },
  { title: "Notifications", href: "/admin/settings/notifications/", text: "Who hears about bookings, messages and reviews", meta: "Per office", icon: Bell },
  { title: "Redirects", href: "/admin/settings/redirects/", text: "Old link to new link, including old /wp-content/ PDFs", meta: "Moved pages and files", icon: ExternalLink },
  { title: "Legal pages", href: "/admin/settings/legal/", text: "Terms of Service and Privacy Policy", meta: "Opens Terms & Privacy", icon: FileText },
  { title: "Integrations", href: "/admin/settings/integrations/", text: "Cloudinary, email platform, calendar, analytics", meta: "2 of 4 connected", icon: Layers, warning: true },
  { title: "Export and backup", href: "/admin/settings/export/", text: "Download all content", meta: "Nightly backup", icon: Download },
  { title: "Privacy and data", href: "/admin/settings/privacy/", text: "Consent log, retention, find, export or erase one person's data", meta: "NDPA 2023", icon: UserRound },
  { title: "Trash", href: "/admin/settings/trash/", text: "Deleted items, kept for 30 days", meta: "Restore or delete for good", icon: ArchiveRestore },
];

/** Admin › Site settings: the nine settings areas, each with its own screen. */
export function SettingsView() {
  return (
    <div>
      <PageHeader title="Site settings" chip={<CountChip>{AREAS.length} areas</CountChip>} meta="Settings for the whole site" />
      <ul className="mt-7 grid gap-3 sm:grid-cols-2">
        {AREAS.map(({ title, href, text, meta, icon: Icon, warning }) => (
          <li key={title}>
            <Link
              href={href}
              className="flex h-full w-full items-start gap-4 rounded-xl border border-black/10 bg-white p-5 text-left hover:border-black/25"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/[0.05]">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">
                  {title}
                  {warning && <span className="rounded bg-[#fdf1dc] px-1.5 text-[11px] font-medium text-[#8a5a00]">Check</span>}
                </span>
                <span className="mt-1 block text-[15px] leading-6 text-ink-700">{text}</span>
                <span className="mt-1 block text-xs text-stone">{meta}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-stone" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
