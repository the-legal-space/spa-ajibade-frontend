"use client";

import { ArchiveRestore, Bell, ChevronRight, Download, ExternalLink, History, Layers, Settings2, UserRound } from "lucide-react";
import Link from "next/link";
import { CountChip, PageHeader } from "@/components/admin/ui";

/** The settings areas, each with its own screen. The header of each screen uses the same icon. */
export const SETTINGS_AREAS = [
  { title: "General", href: "/admin/settings/general/", text: "Site name, tagline, favicon, share picture and what Google shows", meta: "Every page", icon: Settings2 },
  { title: "Activity log", href: "/admin/activity/", text: "Who changed what in the admin, and when", meta: "For accountability", icon: History },
  { title: "Notifications", href: "/admin/settings/notifications/", text: "Who is told about new bookings and messages", meta: "Per office", icon: Bell },
  { title: "Redirects", href: "/admin/settings/redirects/", text: "Send an old link to its new page, including old WordPress PDFs", meta: "Moved pages and files", icon: ExternalLink },
  { title: "Privacy and data", href: "/admin/settings/privacy/", text: "Find, export or erase one person's data, and how long things are kept", meta: "NDPA 2023", icon: UserRound },
  { title: "Trash", href: "/admin/settings/trash/", text: "Deleted items, kept for 30 days so they can be restored", meta: "Undo a delete", icon: ArchiveRestore },
  { title: "Export and backup", href: "/admin/settings/export/", text: "Download all the website's content as one file", meta: "Backup", icon: Download },
  { title: "Integrations", href: "/admin/settings/integrations/", text: "File storage, email, calendar and analytics", meta: "What's connected", icon: Layers },
];

/** Admin › Site settings: the settings areas, each with its own screen. */
export function SettingsView() {
  return (
    <div>
      <PageHeader title="Site settings" chip={<CountChip>{SETTINGS_AREAS.length} areas</CountChip>} meta="Settings for the whole site. Only the IT manager can open them." />
      <ul className="mt-4 grid gap-4 lg:grid-cols-2">
        {SETTINGS_AREAS.map(({ title, href, text, meta, icon: Icon }) => (
          <li key={title}>
            <Link href={href} className="group flex h-full items-center gap-4 rounded-2xl border border-[#eceef2] bg-white p-4 transition-colors hover:border-cobalt/40">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-cobalt">
                <Icon className="size-5" strokeWidth={1.7} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{title}</span>
                <span className="mt-1 block text-[14px] leading-6 text-[#475467]">{text}</span>
                <span className="mt-0.5 block text-xs text-stone">{meta}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-stone transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
