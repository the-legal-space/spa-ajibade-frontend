"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronLeft, ChevronRight, List, MessageSquare, Plus, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { createPost, deletePost, getPost, listPosts, listReviewers, POST_TYPE_HINT, POST_TYPES, savePost, suggestSummary, type Post, type PostStatus, type PostType } from "@/lib/admin/posts";
import { LandingTabs } from "@/components/admin/page-lists";
import { PublishDialog, useLeaveGuard } from "@/components/admin/page-editor";
import {
  Button,
  Card,
  Chips,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  fmtDate,
  fmtDayTime,
  inputClass,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const postHref = (id: string) => `/admin/insights/post/?id=${encodeURIComponent(id)}`;
const STATUS: Record<PostStatus, [string, "dot" | "amber" | "outline" | "new"]> = {
  live: ["Live", "dot"],
  draft: ["Draft", "outline"],
  review: ["In review", "amber"],
  scheduled: ["Scheduled", "new"],
};
type Filter = "all" | "Insights" | "News" | "Newsletters" | "Events" | PostStatus;

export function InsightsView() {
  const { data, error, loading, reload } = useAsync(listPosts, [], "posts");
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "calendar" | "landing">("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const posts = data ?? [];
  const count = (s: PostStatus) => posts.filter((p) => p.status === s).length;
  const rows = posts.filter((p) => (filter === "all" || p.category === filter || p.status === filter) && p.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader
        title="Insights & News"
        chip={<CountChip>{posts.length} posts</CountChip>}
        meta="Published 2 days ago by Ada"
        actions={
          <Button variant="primary" onClick={() => setPicking(true)}>
            <Plus className="size-4" aria-hidden /> New post
          </Button>
        }
      />
      <LandingTabs
        landingId="insights-landing"
        tabs={[
          { value: "all", label: `All posts (${posts.length})` },
          { value: "calendar", label: "Content calendar" },
        ]}
        value={tab}
        onChange={setTab}
      >
        <LoadState loading={loading} error={error} onRetry={reload} label="posts" />
        {data && tab === "calendar" && <ContentCalendar posts={posts} onChanged={reload} />}
        {data && tab === "all" && (
          <>
            <SearchBox value={q} onChange={setQ} placeholder={`Search ${posts.length} posts`} />
            <div className="mt-4">
              <Chips
                options={[
                  { value: "all" as Filter, label: "All" },
                  { value: "Insights", label: "Insights" },
                  { value: "News", label: "News" },
                  { value: "Newsletters", label: "Newsletters" },
                  { value: "Events", label: "Events" },
                  { value: "draft", label: `Drafts (${count("draft")})` },
                  { value: "review", label: `In review (${count("review")})` },
                  { value: "scheduled", label: `Scheduled (${count("scheduled")})` },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </div>
            {checked.length > 0 && (
              <div className="mt-4 flex items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
                {checked.length} selected
                <button
                  type="button"
                  className="ml-auto underline hover:opacity-70"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${checked.length} post${checked.length > 1 ? "s" : ""}? They go to Trash for 30 days.`)) return;
                    for (const id of checked) await deletePost(id);
                    setChecked([]);
                    reload();
                  }}
                >
                  Delete
                </button>
                <button type="button" className="underline hover:opacity-70" onClick={() => setChecked([])}>
                  Clear
                </button>
              </div>
            )}
            <div className="mt-4">
              <Table head={["", "Title", "Type", "Practice area", "Date", "Status"]}>
                {rows.length ? (
                  rows.map((p) => (
                    <RowLink
                      key={p.id}
                      href={postHref(p.id)}
                      cells={[
                        <input
                          key="c"
                          type="checkbox"
                          aria-label={`Select ${p.title}`}
                          checked={checked.includes(p.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setChecked(e.target.checked ? [...checked, p.id] : checked.filter((x) => x !== p.id))}
                          className="size-4 accent-[#526d80]"
                        />,
                        <Link key="t" href={postHref(p.id)} className="line-clamp-3 max-w-[340px] font-medium hover:underline">
                          {p.title}
                        </Link>,
                        p.type,
                        p.areas[0] ?? "—",
                        p.status === "scheduled" && p.scheduledFor ? fmtDate(p.scheduledFor) : p.status === "live" ? fmtDate(p.date) : "Today",
                        <StatusPill key="s" tone={STATUS[p.status][1]}>
                          {STATUS[p.status][0]}
                        </StatusPill>,
                      ]}
                    />
                  ))
                ) : (
                  <EmptyRow colSpan={6}>No posts match.</EmptyRow>
                )}
              </Table>
            </div>
          </>
        )}
      </LandingTabs>
      {picking && (
        <Dialog title="What are you posting?" onClose={() => setPicking(false)} wide>
          <div className="grid gap-2 sm:grid-cols-3">
            {POST_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => createPost(t).then((p) => router.push(postHref(p.id)))}
                className="rounded-xl border border-black/10 p-3 text-left hover:border-black/30"
              >
                <span className="block text-sm font-semibold">{t}</span>
                <span className="mt-0.5 block text-xs text-stone">{POST_TYPE_HINT[t]}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-stone">The type sets the fields. Each type has a layout on the site, so posts of a kind look alike.</p>
        </Dialog>
      )}
    </div>
  );
}

/** Month grid of live, scheduled and draft posts. Drag a scheduled or draft post to another day to reschedule it. */
function ContentCalendar({ posts, onChanged }: { posts: Post[]; onChanged: () => void }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [drag, setDrag] = useState<string | null>(null);
  const [toast, show] = useToast();
  const days = useMemo(() => {
    const start = new Date(month);
    start.setDate(1 - ((start.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);
  const dayOf = (p: Post) => new Date(p.status === "scheduled" && p.scheduledFor ? p.scheduledFor : p.date).toDateString();
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(month);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <Button aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-2 font-semibold">{label}</span>
        <span className="ml-auto text-xs text-stone">Drag a draft or scheduled post to another day to schedule it.</span>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-black/10 bg-white text-sm">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="border-b border-black/10 px-2 py-2 text-xs text-stone">
            {d}
          </div>
        ))}
        {days.map((d) => (
          <div
            key={d.toISOString()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={async () => {
              if (!drag) return;
              const at = new Date(d);
              at.setHours(9, 0, 0, 0);
              await savePost(drag, { status: "scheduled", scheduledFor: at.toISOString() });
              setDrag(null);
              show(`Scheduled for ${fmtDayTime(at.toISOString())}.`);
              onChanged();
            }}
            className={cn("min-h-24 border-b border-r border-black/[0.06] p-1.5", d.getMonth() !== month.getMonth() && "bg-black/[0.02] text-stone")}
          >
            <span className="text-xs">{d.getDate()}</span>
            {posts
              .filter((p) => dayOf(p) === d.toDateString())
              .map((p) => (
                <Link
                  key={p.id}
                  href={postHref(p.id)}
                  draggable={p.status !== "live"}
                  onDragStart={() => setDrag(p.id)}
                  className={cn(
                    "mt-1 block truncate rounded px-1.5 py-0.5 text-[11px] hover:brightness-95",
                    p.status === "live" ? "bg-black/[0.06]" : p.status === "scheduled" ? "cursor-grab bg-[#e3eefc] text-[#1d4f91]" : "cursor-grab border border-dashed border-black/25",
                  )}
                  title={p.title}
                >
                  {p.title}
                </Link>
              ))}
          </div>
        ))}
      </div>
      {toast}
    </div>
  );
}

/** One post: the body on the left, post settings on the right; reviewers see comments and Approve / Send back. */
export function PostEditor() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, loading, reload } = useAsync(() => getPost(id), [id]);
  const reviewers = useAsync(listReviewers, [], "reviewers").data ?? [];
  const [post, setPost] = useState<Post | null>(null);
  const [dialog, setDialog] = useState<null | "publish" | "submit" | "sendback" | "newsletter">(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  const router = useRouter();
  useEffect(() => {
    if (data) setPost(structuredClone(data));
  }, [data]);
  const dirty = !!post && !!data && JSON.stringify(post) !== JSON.stringify(data);
  useLeaveGuard(dirty);

  if (!post || !data) return <LoadState loading={loading} error={error ?? (!loading && !data ? new Error("That post doesn't exist.") : null)} onRetry={reload} label="this post" />;
  const set = (p: Partial<Post>) => setPost({ ...post, ...p });
  const save = async (p: Partial<Post>, msg: string) => {
    await savePost(post.id, { ...post, ...p });
    show(msg);
    reload();
  };
  const reviewing = post.status === "review";
  const open = post.comments.filter((c) => !c.resolved);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href="/admin/insights/" className="flex items-center gap-1 text-sm text-stone hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden /> All posts
        </Link>
        <StatusPill tone={STATUS[post.status][1]}>{STATUS[post.status][0]}</StatusPill>
        <span className="text-sm text-stone">{dirty ? "Unsaved changes" : reviewing ? `Waiting for ${post.reviewer}` : "Saved"}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          {dirty && <Button onClick={() => save({}, "Draft saved.")}>Save draft</Button>}
          {post.type === "Newsletter issue" && <Button onClick={() => setDialog("newsletter")}>Send to subscribers</Button>}
          {post.status === "draft" && (
            <Button variant="primary" onClick={() => setDialog("submit")}>
              Submit for review
            </Button>
          )}
          {reviewing && (
            <>
              <Button onClick={() => setDialog("sendback")}>Send back</Button>
              <Button variant="primary" onClick={() => setDialog("publish")}>
                Approve
              </Button>
            </>
          )}
          {(post.status === "live" || post.status === "scheduled") && (
            <Button variant="primary" disabled={!dirty} onClick={() => setDialog("publish")}>
              Publish changes
            </Button>
          )}
        </span>
      </div>
      {reviewing && (
        <p className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <b>Waiting for review.</b> Submitted by {post.author}. {open.length ? `${open.length} comment${open.length > 1 ? "s" : ""} to act on.` : "Select text and add a comment, or approve it."}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <article className="rounded-xl border border-black/10 bg-white p-6">
          <div className="flex h-44 items-center justify-center rounded-lg bg-gradient-to-br from-[#5d7486] to-[#2f3c47] text-xs text-white/70">{post.cover.split(" · ")[0]}</div>
          <p className="mt-5 text-xs font-medium uppercase text-stone">{post.type}</p>
          <textarea value={post.title} onChange={(e) => set({ title: e.target.value })} rows={2} aria-label="Title" className="mt-1 w-full resize-none text-[28px] font-semibold leading-tight outline-none" />
          <p className="text-sm text-stone">
            By {post.author} · {STATUS[post.status][0]} · {Math.max(1, Math.round(post.body.split(/\s+/).length / 200))} min read
          </p>
          {post.event && <EventFields post={post} set={set} />}
          <textarea
            value={post.body}
            onChange={(e) => set({ body: e.target.value })}
            rows={16}
            aria-label="Body"
            className="mt-4 w-full rounded-lg border border-black/10 p-3 text-[15px] leading-7 outline-none focus:border-ink"
          />
          <p className="mt-1 text-xs text-stone">Use “## ” for a subheading.</p>
        </article>

        <aside className="space-y-5">
          {(reviewing || post.comments.length > 0) && (
            <Card title={`Comments${open.length ? ` (${open.length})` : ""}`}>
              {post.comments.length === 0 && <p className="px-4 py-3 text-sm text-stone">No comments yet.</p>}
              {post.comments.map((c) => (
                <div key={c.id} className={cn("px-4 py-3 text-sm", c.resolved && "opacity-50")}>
                  <p className="font-medium">{c.by}</p>
                  <p className="mt-1 border-l-2 border-amber-300 pl-2 text-xs text-stone">“{c.quote}”</p>
                  <p className="mt-1">{c.text}</p>
                  {!c.resolved && (
                    <button type="button" className="mt-1 flex items-center gap-1 text-xs font-medium underline hover:opacity-70" onClick={() => set({ comments: post.comments.map((x) => (x.id === c.id ? { ...x, resolved: true } : x)) })}>
                      <Check className="size-3" aria-hidden /> Resolve
                    </button>
                  )}
                </div>
              ))}
              <div className="px-4 py-3">
                <textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment" className={textareaClass} />
                <Button
                  className="mt-2"
                  disabled={!comment.trim()}
                  onClick={() => {
                    set({ comments: [...post.comments, { id: `c${Date.now()}`, by: "you", at: new Date().toISOString(), quote: post.title, text: comment.trim(), resolved: false }] });
                    setComment("");
                  }}
                >
                  <MessageSquare className="size-4" aria-hidden /> Comment
                </Button>
              </div>
            </Card>
          )}
          <Card title="Post">
            <Row label="Type">
              <select value={post.type} onChange={(e) => set({ type: e.target.value as PostType })} className="bg-transparent text-right">
                {POST_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Row>
            <Row label="Category">
              <select value={post.category} onChange={(e) => set({ category: e.target.value as Post["category"] })} className="bg-transparent text-right">
                {["Insights", "News", "Newsletters", "Events"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Row>
            <Row label="Practice areas">
              <input value={post.areas.join(", ")} onChange={(e) => set({ areas: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} className="w-40 text-right outline-none" aria-label="Practice areas" />
            </Row>
            <Row label="Author">
              <input value={post.author} onChange={(e) => set({ author: e.target.value })} className="w-40 text-right outline-none" aria-label="Author" />
            </Row>
          </Card>
          <Card title="Cover and summary">
            <Row label="Cover">
              <Link href="/admin/media/" className="text-sm underline hover:opacity-70">
                Replace
              </Link>
            </Row>
            <div className="px-4 py-3">
              <span className="flex items-center justify-between text-sm font-medium">
                Summary
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    set({ summary: await suggestSummary(post) });
                    setBusy(false);
                  }}
                  className="flex items-center gap-1 text-xs font-medium text-[#1d4f91] disabled:opacity-50 enabled:hover:underline"
                >
                  <Sparkles className="size-3.5" aria-hidden /> {busy ? "Writing…" : "Suggest with AI"}
                </button>
              </span>
              <textarea rows={3} value={post.summary} onChange={(e) => set({ summary: e.target.value })} className={cn(textareaClass, "mt-1.5")} aria-label="Summary" />
              <span className="text-xs text-stone">One or two sentences, shown on cards and in search results. Check an AI summary before publishing.</span>
            </div>
          </Card>
          <Card title="Publishing">
            <Row label="Reviewer">
              <select value={post.reviewer} onChange={(e) => set({ reviewer: e.target.value })} className="bg-transparent text-right">
                {!post.reviewer && <option value="">Pick a reviewer</option>}
                {reviewers.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </Row>
            <ToggleRow label="Show on Home when published" checked={post.onHome} onChange={(v) => set({ onHome: v })} />
          </Card>
          <Button
            variant="ghost"
            className="text-danger"
            onClick={async () => {
              if (!window.confirm("Delete this post? It goes to Trash for 30 days.")) return;
              await deletePost(post.id);
              router.push("/admin/insights/");
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Delete post
          </Button>
        </aside>
      </div>

      {dialog === "submit" && (
        <Dialog
          title="Submit for review?"
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  await save({ status: "review" }, `Sent to ${post.reviewer} for review.`);
                  setDialog(null);
                }}
              >
                Submit
              </Button>
            </>
          }
        >
          <Field label="Reviewer">
            <select value={post.reviewer} onChange={(e) => set({ reviewer: e.target.value })} className={inputClass}>
              {!post.reviewer && <option value="">Pick a reviewer</option>}
              {reviewers.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
          <Field label="Note for the reviewer">
            <textarea rows={3} value={post.note ?? ""} onChange={(e) => set({ note: e.target.value })} className={textareaClass} />
          </Field>
        </Dialog>
      )}
      {dialog === "sendback" && (
        <Dialog
          title="Send back to the author?"
          onClose={() => setDialog(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  await save({ status: "draft" }, `Sent back to ${post.author} with ${open.length} comment${open.length === 1 ? "" : "s"}.`);
                  setDialog(null);
                }}
              >
                Send back
              </Button>
            </>
          }
        >
          <p className="text-sm text-stone">
            {post.author} gets an email with your {open.length} open comment{open.length === 1 ? "" : "s"}. The post goes back to Drafts.
          </p>
        </Dialog>
      )}
      {dialog === "publish" && (
        <PublishDialog
          title={`Publish “${post.title}”?`}
          changes={[
            ["Title", post.title],
            ["Summary", post.summary],
          ]}
          issues={[...(post.summary.trim() ? [] : ["The summary is empty."]), ...(open.length ? [`${open.length} comment${open.length > 1 ? "s are" : " is"} still open.`] : []), ...(post.title.length > 110 ? ["The title is long for cards (over 110 characters)."] : [])]}
          onClose={() => setDialog(null)}
          onConfirm={async (at) => {
            await savePost(post.id, { ...post, status: at ? "scheduled" : "live", scheduledFor: at, date: at ?? new Date().toISOString() });
            setDialog(null);
            show(at ? `Scheduled for ${fmtDayTime(at)}.` : "Published.");
            reload();
          }}
        />
      )}
      {dialog === "newsletter" && <NewsletterDialog post={post} onClose={() => setDialog(null)} onSent={(n) => (setDialog(null), show(`Sent to ${n} subscribers.`))} />}
      {toast}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
      <span>{label}</span>
      {children}
    </div>
  );
}

/** Date, place, registration and the check-in list for an Event post. */
function EventFields({ post, set }: { post: Post; set: (p: Partial<Post>) => void }) {
  const ev = post.event!;
  const [q, setQ] = useState("");
  const upd = (p: Partial<NonNullable<Post["event"]>>) => set({ event: { ...ev, ...p } });
  const local = new Date(new Date(ev.when).getTime() - new Date(ev.when).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const here = ev.registered.filter((r) => r.checkedIn).length;
  return (
    <div className="mt-4 rounded-xl border border-black/10 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <CalendarDays className="size-4" aria-hidden /> Event
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Date and time">
          <input type="datetime-local" value={local} onChange={(e) => upd({ when: new Date(e.target.value).toISOString() })} className={inputClass} />
        </Field>
        <Field label="Place">
          <input value={ev.where} onChange={(e) => upd({ where: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <div className="mt-3 rounded-xl border border-black/10">
        <ToggleRow label="Take registrations" hint="Adds a Register form to the event page." checked={ev.registration} onChange={(v) => upd({ registration: v })} />
      </div>
      {ev.registration && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <List className="size-4" aria-hidden /> Registered {ev.registered.length} / {ev.capacity} · checked in {here}
            </p>
            <a
              className="text-sm underline hover:opacity-70"
              download={`${post.title.replace(/\W+/g, "-")}-registrations.csv`}
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(["Name,Email,Checked in", ...ev.registered.map((r) => `${r.name},${r.email},${r.checkedIn ? "yes" : "no"}`)].join("\n"))}`}
            >
              Download CSV
            </a>
          </div>
          <div className="mt-2">
            <SearchBox value={q} onChange={setQ} placeholder="Find a guest to check in" />
          </div>
          <ul className="mt-2 divide-y divide-black/[0.06] rounded-xl border border-black/10">
            {ev.registered
              .filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase()))
              .map((r) => (
                <li key={r.email} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span>
                    {r.name} <span className="text-stone">· {r.email}</span>
                  </span>
                  <Button className="h-8" variant={r.checkedIn ? "secondary" : "primary"} onClick={() => upd({ registered: ev.registered.map((x) => (x.email === r.email ? { ...x, checkedIn: !x.checkedIn } : x)) })}>
                    {r.checkedIn ? "Checked in ✓" : "Check in"}
                  </Button>
                </li>
              ))}
            {ev.registered.length === 0 && <li className="px-4 py-3 text-sm text-stone">Nobody has registered yet.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Newsletter composer: subject, preview text, audience and a test send, before sending a Newsletter issue. */
function NewsletterDialog({ post, onClose, onSent }: { post: Post; onClose: () => void; onSent: (n: number) => void }) {
  const [subject, setSubject] = useState(post.title.replace(/^Newsletter:\s*/, ""));
  const [preview, setPreview] = useState(post.summary);
  const [audience, setAudience] = useState<"all" | "area">("all");
  const [tested, setTested] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const n = audience === "all" ? 1284 : 312;
  return (
    <Dialog
      title="Send to subscribers"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!subject.trim()}
            onClick={() =>
              savePost(post.id, { status: "live" })
                .then(() => onSent(n))
                .catch((e) => setErr(errorText(e)))
            }
          >
            Send to {n.toLocaleString()}
          </Button>
        </>
      }
    >
      <Field label="Subject line" hint={`${subject.length} / 60`}>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Preview text" hint="Shown after the subject in most inboxes.">
        <input value={preview} onChange={(e) => setPreview(e.target.value)} className={inputClass} />
      </Field>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
        Send to
        <Segmented
          options={[
            { value: "all", label: "All subscribers" },
            { value: "area", label: "Follows this area" },
          ]}
          value={audience}
          onChange={setAudience}
        />
      </div>
      <div className="mt-4 rounded-xl border border-black/10 p-4 text-sm">
        <p className="font-semibold">{subject || "(no subject)"}</p>
        <p className="text-stone">{preview}</p>
      </div>
      <Button className="mt-3" onClick={() => setTested(true)}>
        {tested ? "Test sent to you ✓" : "Send me a test"}
      </Button>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}
