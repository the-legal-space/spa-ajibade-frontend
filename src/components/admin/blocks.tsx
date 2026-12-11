"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Calendar, ChevronRight, Globe, Layers, LayoutGrid, Mail, MessageSquare, Pencil, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BLOCKS,
  deleteFaq,
  getAnnouncement,
  getSimpleBlock,
  listBlocks,
  listFaqs,
  saveAnnouncement,
  saveSimpleBlock,
  type Announcement,
  type Faq,
  type SimpleBlock,
} from "@/lib/admin/content";
import { FaqDialog } from "@/components/admin/faq-dialog";
import {
  BackLink,
  Button,
  Card,
  ConfirmPublish,
  CountChip,
  EmptyRow,
  LoadState,
  PageHeader,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const ICONS: Record<string, typeof Layers> = {
  "top-bar": Layers,
  menu: LayoutGrid,
  announcement: Bell,
  search: Search,
  newsletter: Mail,
  faqs: MessageSquare,
  "closing-banner": Layers,
  footer: Globe,
  assistant: Sparkles,
  booking: Calendar,
};

/** Library › Shared blocks: the ten pieces that show on many pages. One edit updates every page. */
export function BlocksView() {
  const { data, error, loading, reload } = useAsync(listBlocks, [], "blocks");
  return (
    <div>
      <PageHeader title="Shared blocks" chip={<CountChip>{BLOCKS.length} blocks</CountChip>} meta="One edit updates every page that shows the block" />
      <LoadState loading={loading} error={error} onRetry={reload} label="shared blocks" />
      {data && (
        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
          {data.map((b) => {
            const Icon = ICONS[b.slug] ?? Layers;
            return (
              <li key={b.slug}>
                <Link href={`/admin/blocks/${b.slug}/`} className="flex h-full items-start gap-4 rounded-xl border border-black/10 bg-white p-5 hover:border-black/25">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/[0.05]">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 font-semibold">
                      {b.title}
                      <span className={cn("text-[11px] font-medium", b.state === "live" ? "text-ink" : "text-stone")}>{b.state}</span>
                    </span>
                    <span className="mt-1 block text-[15px] leading-6 text-ink-700">{b.text}</span>
                    <span className="mt-1 block text-xs text-stone">{b.meta}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-stone" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Header shared by every block editor: back link, title, "Shared" chip and the actions. */
export function BlockHeader({ slug, actions, meta }: { slug: string; actions?: React.ReactNode; meta?: string }) {
  const b = BLOCKS.find((x) => x.slug === slug);
  return (
    <>
      <BackLink href="/admin/blocks/">Shared blocks</BackLink>
      <div className="mt-4">
        <PageHeader title={b?.title ?? "Block"} chip={<CountChip>Shared</CountChip>} meta={meta ?? b?.meta} actions={actions} />
      </div>
    </>
  );
}

/** Top bar, Site search, Newsletter signup and Closing banner: a few text fields each. */
export function SimpleBlockEditor({ slug }: { slug: string }) {
  const { data, setData, error, loading, reload } = useAsync(() => getSimpleBlock(slug), [slug]);
  const [draft, setDraft] = useState<SimpleBlock | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setDraft(data ?? null), [data]);
  const changed = draft && data ? draft.fields.filter((f, i) => f.value !== data.fields[i]?.value) : [];

  async function publish() {
    if (!draft) return;
    try {
      setData(await saveSimpleBlock(draft));
      setConfirm(false);
      showToast("Published. Every page shows the change.");
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug={slug}
        actions={
          <>
            {changed.length > 0 && (
              <Button variant="ghost" onClick={() => setDraft(data ?? null)}>
                Discard
              </Button>
            )}
            <Button variant="primary" disabled={!changed.length} onClick={() => setConfirm(true)}>
              Publish
            </Button>
          </>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="the block" />
      {draft && (
        <Card className="mt-7 max-w-2xl">
          {draft.fields.map((f, i) => (
            <label key={f.key} className="block px-4 py-3">
              <span className="block text-sm text-stone">{f.label}</span>
              {f.long ? (
                <textarea
                  value={f.value}
                  rows={2}
                  onChange={(e) => setDraft({ ...draft, fields: draft.fields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })}
                  className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none"
                />
              ) : (
                <input
                  value={f.value}
                  onChange={(e) => setDraft({ ...draft, fields: draft.fields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })}
                  className="mt-1 w-full bg-transparent text-[15px] outline-none"
                />
              )}
              {f.hint && <span className="mt-1 block text-xs text-stone">{f.hint}</span>}
            </label>
          ))}
        </Card>
      )}
      {confirm && (
        <ConfirmPublish
          title="Publish the change?"
          text="Every page that shows this block changes straight away."
          changes={changed.map((f) => [f.label, f.value || "(empty)"])}
          onClose={() => setConfirm(false)}
          onConfirm={publish}
        />
      )}
      {toast}
    </div>
  );
}

/** Shared blocks › FAQs. */
export function FaqsEditor() {
  const { data, setData, error, loading, reload } = useAsync(listFaqs, []);
  const [editing, setEditing] = useState<Partial<Faq> | null>(null);
  const [toast, showToast] = useToast();
  const faqs = data ?? [];
  return (
    <div>
      <BlockHeader
        slug="faqs"
        meta={`${faqs.length} questions · shared across pages`}
        actions={
          <Button variant="primary" onClick={() => setEditing({})}>
            <Plus className="size-4" aria-hidden /> Add FAQ
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="FAQs" />
      {data && (
        <div className="mt-7">
          <Table head={["Question", "Shows on", "Status", ""]}>
            {faqs.map((f) => (
              <tr key={f.id} className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]">
                <td className="py-4 pl-5 pr-4 font-medium">
                  <button type="button" className="text-left hover:underline" onClick={() => setEditing(f)}>
                    {f.question}
                  </button>
                </td>
                <td className="px-4 py-4 text-sm text-stone">{f.shownOn.join(" · ") || "SPAACO AI only"}</td>
                <td className="px-4 py-4">
                  <StatusPill tone="dot">Live</StatusPill>
                </td>
                <td className="whitespace-nowrap pr-4 text-right">
                  <button type="button" aria-label={`Edit ${f.question}`} onClick={() => setEditing(f)} className="p-1.5 text-stone hover:text-ink">
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${f.question}`}
                    onClick={async () => {
                      if (!window.confirm(`Delete “${f.question}”? It goes to Trash for 30 days.`)) return;
                      try {
                        await deleteFaq(f.id);
                        setData(faqs.filter((x) => x.id !== f.id));
                        showToast("FAQ moved to Trash.");
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                    className="p-1.5 text-stone hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!faqs.length && <EmptyRow colSpan={4}>No FAQs yet.</EmptyRow>}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">SPAACO AI answers from these FAQs.</p>
        </div>
      )}
      {editing && (
        <FaqDialog
          faq={editing}
          onClose={() => setEditing(null)}
          onSaved={(f) => {
            setData(faqs.some((x) => x.id === f.id) ? faqs.map((x) => (x.id === f.id ? f : x)) : [...faqs, f]);
            setEditing(null);
            showToast(editing.id ? "FAQ updated." : "FAQ added.");
          }}
        />
      )}
      {toast}
    </div>
  );
}

const fmtWhen = (v: string) => new Date(v).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Shared blocks › Announcement bar: text, link, start and end, style; with a live preview. */
export function AnnouncementEditor() {
  const { data, setData, error, loading, reload } = useAsync(getAnnouncement, []);
  const [a, setA] = useState<Announcement | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setA(data ?? null), [data]);
  const dirty = JSON.stringify(a) !== JSON.stringify(data);
  const invalid = a && a.enabled && a.ends <= a.starts;

  async function save(next: Announcement, msg: string) {
    try {
      setData(await saveAnnouncement(next));
      setConfirm(false);
      showToast(msg);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug="announcement"
        meta="Top of every page"
        actions={
          <>
            {dirty && (
              <Button variant="ghost" onClick={() => setA(data ?? null)}>
                Discard
              </Button>
            )}
            <Button disabled={!dirty || !a} onClick={() => a && save({ ...a, enabled: false }, "Draft saved. The bar stays off.")}>
              Save draft
            </Button>
            <Button variant="primary" disabled={!a?.enabled || !!invalid || !a.text.trim()} onClick={() => setConfirm(true)}>
              Schedule
            </Button>
          </>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="the announcement bar" />
      {a && (
        <div className="mt-7 grid gap-8 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold">Live preview</p>
            <div className="overflow-hidden rounded-xl border border-black/10 bg-white">
              {a.enabled ? (
                <div className={cn("flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] text-white", a.colour === "black" ? "bg-ink" : "bg-card-blue")}>
                  <span>{a.text}</span>
                  <span className="shrink-0 underline">{a.linkLabel}</span>
                  {a.dismissible && <span aria-hidden>×</span>}
                </div>
              ) : (
                <p className="bg-black/[0.03] px-4 py-2.5 text-[13px] text-stone">The bar is off.</p>
              )}
              <div className="px-4 py-6">
                <p className="text-xs text-stone">SITE HEADER</p>
                <p className="mt-2 font-semibold">[Page content]</p>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <Card title="Message">
              <label className="block px-4 py-3">
                <span className="text-sm text-stone">Text</span>
                <textarea value={a.text} rows={2} onChange={(e) => setA({ ...a, text: e.target.value })} className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none" />
              </label>
              <label className="block px-4 py-3">
                <span className="text-sm text-stone">Link label</span>
                <input value={a.linkLabel} onChange={(e) => setA({ ...a, linkLabel: e.target.value })} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
              </label>
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Link goes to
                <select value={a.linkTo} onChange={(e) => setA({ ...a, linkTo: e.target.value })} className="bg-transparent text-right text-stone outline-none">
                  <option value="/discuss/">Discuss a Mandate</option>
                  <option value="/our-offices/">Our Offices</option>
                  <option value="/insights/">Insights & News</option>
                </select>
              </label>
            </Card>
            <Card title="When" note={invalid ? <span className="text-danger">The end must be after the start.</span> : "It hides itself at the end date."}>
              <ToggleRow label="Show the bar" checked={a.enabled} onChange={(v) => setA({ ...a, enabled: v })} />
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Starts
                <input type="datetime-local" value={a.starts} onChange={(e) => setA({ ...a, starts: e.target.value })} className="bg-transparent text-right text-stone outline-none" />
              </label>
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Ends
                <input type="datetime-local" value={a.ends} onChange={(e) => setA({ ...a, ends: e.target.value })} className="bg-transparent text-right text-stone outline-none" />
              </label>
            </Card>
            <Card title="Style">
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Colour
                <span className="flex rounded-lg bg-black/[0.05] p-0.5 text-sm">
                  {(["black", "slate"] as const).map((c) => (
                    <button key={c} type="button" aria-pressed={a.colour === c} onClick={() => setA({ ...a, colour: c })} className={cn("rounded-md px-3 py-1 capitalize hover:text-ink", a.colour === c && "bg-white shadow-sm")}>
                      {c}
                    </button>
                  ))}
                </span>
              </div>
              <ToggleRow label="Let visitors close it" checked={a.dismissible} onChange={(v) => setA({ ...a, dismissible: v })} />
            </Card>
          </div>
        </div>
      )}
      {confirm && a && (
        <ConfirmPublish
          title="Schedule the announcement bar?"
          text="It appears on every page at the start time and hides itself at the end."
          changes={[
            ["Shows", `${fmtWhen(a.starts)} → ${fmtWhen(a.ends)}`],
            ["Text", a.text],
          ]}
          action="Schedule"
          onClose={() => setConfirm(false)}
          onConfirm={() => save(a, `Scheduled: shows from ${fmtWhen(a.starts)} and hides itself on ${fmtWhen(a.ends)}.`)}
        />
      )}
      {toast}
    </div>
  );
}

