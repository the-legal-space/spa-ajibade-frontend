"use client";

import { ArchiveRestore, Bell, ChevronRight, Download, ExternalLink, FileText, Layers, Search, Settings2, UserRound } from "lucide-react";
import { CountChip, PageHeader, useToast } from "@/components/admin/ui";

const AREAS = [
  { title: "General", text: "Site name, logo, favicon, default share image", meta: "S.P.A. Ajibade & Co.", icon: Settings2 },
  { title: "Search defaults", text: "Default page title and description", meta: "Used when a page has none", icon: Search },
  { title: "Notifications", text: "Who hears about bookings, messages and reviews", meta: "Per office", icon: Bell },
  { title: "Redirects", text: "Old link to new link, including old /wp-content/ PDFs", meta: "Moved pages and files", icon: ExternalLink },
  { title: "Legal pages", text: "Terms of Service and Privacy Policy", meta: "Opens Terms & Privacy", icon: FileText },
  { title: "Integrations", text: "Cloudinary, email platform, calendar, analytics", meta: "Connections", icon: Layers, warning: true },
  { title: "Export and backup", text: "Download all content", meta: "Nightly backup", icon: Download },
  { title: "Privacy and data", text: "Consent log, retention, find, export or erase one person's data", meta: "NDPA 2023", icon: UserRound },
  { title: "Trash", text: "Deleted items, kept for 30 days", meta: "Restore or delete for good", icon: ArchiveRestore },
];

/** Admin › Site settings: the nine settings areas. Each opens its own screen as it's built. */
export function SettingsView() {
  const [toast, showToast] = useToast();
  return (
    <div>
      <PageHeader title="Site settings" chip={<CountChip>{AREAS.length} areas</CountChip>} meta="Settings for the whole site" />
      <ul className="mt-7 grid gap-3 sm:grid-cols-2">
        {AREAS.map(({ title, text, meta, icon: Icon, warning }) => (
          <li key={title}>
            <button
              type="button"
              onClick={() => showToast(`${title} is on the way.`)}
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
            </button>
          </li>
        ))}
      </ul>
      {toast}
    </div>
  );
}
