"use client";

// Other pages: the website's pages that aren't in the menu. None of them is a page you write like Home or About.
// Each one is a form or a message, so each card says what it is, where people find it, and where to change it.
// Pages the firm adds itself (an event, a campaign) are listed underneath.

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  FileQuestion,
  MailX,
  Plus,
} from "lucide-react";
import { listAddedPages } from "@/lib/admin/pages";
import { AI_ASSISTANT } from "@/lib/admin/features";
import { SITE_URL } from "@/lib/env";
import { PageStatus } from "@/components/admin/page-editor";
import { NewCustomPage, editHref } from "@/components/admin/page-lists";
import {
  Button,
  CountChip,
  LoadState,
  PageHeader,
  fmtAgo,
  useAsync,
} from "@/components/admin/ui";

type Action = { label: string; href: string };
type Built = {
  title: string;
  address: string | null;
  icon: typeof MailX;
  what: string;
  found: string;
  actions: Action[];
  warning?: string;
};

const SYSTEM_TEXTS = "/admin/blocks/system-pages/";

const BUILT_IN: Built[] = [
  {
    title: "Unsubscribe",
    address: "spaajibade.com/unsubscribe",
    icon: MailX,
    what: "Where people stop the legal insights emails. It is one email box and a button.",
    found: "The Unsubscribe link in the footer and in every newsletter.",
    actions: [
      { label: "See subscribers", href: "/admin/subscribers/" },
      { label: "Page wording", href: SYSTEM_TEXTS },
    ],
  },
  {
    title: "FAQs",
    address: null,
    icon: CircleHelp,
    what: `Questions and answers. They show in a “Still have questions?” box near the bottom of pages${AI_ASSISTANT ? ", and the SPAACO AI chat answers from them" : ""}.`,
    found: "Near the bottom of most pages.",
    actions: [{ label: "Add or edit questions", href: "/admin/blocks/faqs/" }],
    warning:
      "The FAQ’s link in the footer opens spaajibade.com/faq, which is blank on the live site. The developers need to build that page or remove the link.",
  },
  {
    title: "Page not found",
    address: null,
    icon: FileQuestion,
    what: "The message people see when a link is broken or a page has moved.",
    found: "Only when someone follows a link that doesn’t work.",
    actions: [{ label: "Message wording", href: SYSTEM_TEXTS }],
  },
];

export function OtherPagesView() {
  const { data, error, loading, reload } = useAsync(
    listAddedPages,
    [],
    "pages:added",
  );
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <PageHeader
        title="Other pages"
        chip={<CountChip>Not in the menu</CountChip>}
        meta="Forms and messages the website shows outside the menu, and pages you add"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> New page
          </Button>
        }
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {BUILT_IN.map((page) => (
          <BuiltInCard key={page.title} page={page} />
        ))}
      </div>

      <section className="mt-8">
        <h2 className="text-[15px] font-semibold">Pages you add</h2>
        <p className="mt-1 text-sm text-stone">
          For an event or a campaign. A new page isn’t in the menu until you add it in Shared blocks › Header and menu.
        </p>
        <LoadState
          loading={loading && !data}
          error={error}
          onRetry={reload}
          label="pages"
        />
        {data && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-[#eceef2] bg-white">
            {data.length ? (
              <ul className="divide-y divide-[#f0f2f5]">
                {data.map((page) => (
                  <li key={page.id}>
                    <Link
                      href={editHref(page)}
                      className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#f9fafb]"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">
                          {page.title}
                        </span>
                        <span className="block truncate text-[13px] text-stone">
                          spaajibade.com{page.path} · Updated {fmtAgo(page.publishedAt)}
                        </span>
                      </span>
                      <PageStatus page={page} />
                      <ChevronRight className="size-4 text-[#98a2b3]" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex w-full items-center justify-center gap-2 py-6 text-[15px] font-medium text-cobalt hover:bg-cobalt-25"
              >
                <Plus className="size-4" aria-hidden /> No pages added yet. Add one
              </button>
            )}
          </div>
        )}
      </section>

      {adding && <NewCustomPage onClose={() => setAdding(false)} />}
    </div>
  );
}

function BuiltInCard({ page }: { page: Built }) {
  const Icon = page.icon;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#eceef2] bg-white">
      <div className="flex-1 p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
            <Icon className="size-5" strokeWidth={1.8} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold leading-tight">{page.title}</h2>
            {page.address ? (
              <a
                // The same website as the other address links: the test site from the test admin, not spaajibade.com.
                href={`${SITE_URL}${page.address.replace(/^spaajibade\.com/, "")}/`}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-stone hover:text-cobalt"
              >
                {page.address}
                <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            ) : (
              <p className="mt-0.5 text-[13px] text-stone">Not a page of its own</p>
            )}
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-6">{page.what}</p>
        <p className="mt-2 text-sm text-stone">
          <span className="font-medium text-[#475467]">Where people find it: </span>
          {page.found}
        </p>
        {page.warning && (
          <p className="mt-3 flex gap-2 rounded-xl bg-[#fffaeb] px-3 py-2.5 text-[13px] leading-5 text-[#93370d]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {page.warning}
          </p>
        )}
      </div>
      <div className="divide-y divide-[#eceef2] border-t border-[#eceef2]">
        {page.actions.map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className="flex items-center justify-between px-5 py-3 text-[15px] font-medium text-cobalt hover:bg-cobalt-25"
          >
            {action.label}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ))}
      </div>
    </article>
  );
}
