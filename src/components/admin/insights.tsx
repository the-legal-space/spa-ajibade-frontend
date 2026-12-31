"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { can } from "@/lib/admin/api";
import { listAreas } from "@/lib/admin/directory";
import {
  POST_TYPES,
  changePosts,
  countPosts,
  createPost,
  dateOf,
  listCalendarPosts,
  listCategories,
  listNames,
  listPosts,
  listTopics,
  publishPost,
  stageOf,
  type BulkChange,
  type Post,
  type PostStage,
  type PostType,
} from "@/lib/admin/posts";
import { useAdminAuth } from "@/components/admin/auth";
import { CategoriesView } from "@/components/admin/insight-categories";
import { TopicsView } from "@/components/admin/insight-topics";
import { LandingTabs } from "@/components/admin/page-lists";
import { Pager } from "@/components/admin/pager";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  StatusPill,
  Table,
  errorText,
  fmtDate,
  fmtDayTime,
  inputClass,
  lagosDay,
  useAsync,
  useToast,
} from "@/components/admin/ui";

export const postHref = (id: string) =>
  `/admin/insights/post/?id=${encodeURIComponent(id)}`;

export const STAGES: Record<
  PostStage,
  [string, "dot" | "outline" | "new"]
> = {
  live: ["Live", "dot"],
  draft: ["Draft", "outline"],
  scheduled: ["Scheduled", "new"],
};

type Tab = "all" | "calendar" | "categories" | "topics";

export function InsightsView() {
  const { user } = useAdminAuth();
  const counts = useAsync(countPosts, [], "post-counts");
  const [tab, setTab] = useState<Tab | "landing">("all");
  const [picking, setPicking] = useState(false);

  return (
    <div>
      <PageHeader
        title="Insights & News"
        chip={counts.data && <CountChip>{counts.data.all} posts</CountChip>}
        meta="Articles, firm news, events and newsletters"
        actions={
          can(user, "edit_pages") && (
            <Button variant="primary" onClick={() => setPicking(true)}>
              <Plus className="size-4" aria-hidden /> New post
            </Button>
          )
        }
      />
      <LandingTabs
        landingId="insights-landing"
        tabs={[
          { value: "all", label: "All posts" },
          { value: "categories", label: "Categories" },
          { value: "topics", label: "Topics" },
        ]}
        value={tab}
        onChange={setTab}
      >
        {tab === "all" && (
          <PostList counts={counts.data} onChanged={counts.reload} />
        )}
        {tab === "calendar" && <ContentCalendar />}
        {tab === "categories" && <CategoriesView />}
        {tab === "topics" && <TopicsView />}
      </LandingTabs>
      {picking && <NewPostDialog onClose={() => setPicking(false)} />}
    </div>
  );
}

function PostList({
  counts,
  onChanged,
}: {
  counts: { draft: number; scheduled: number; untagged: number } | null;
  onChanged: () => void;
}) {
  const { user } = useAdminAuth();
  const [filter, setFilter] = useState("all");
  const [area, setArea] = useState("");
  const [topic, setTopic] = useState("");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<string[]>([]);
  const [toast, showToast] = useToast();
  const names = useAsync(listNames, [], "names").data ?? {};
  const categories = useAsync(listCategories, [], "categories").data ?? [];
  const areas = useAsync(listAreas, [], "area-options").data ?? [];
  const topics = useAsync(listTopics, [], "topics").data ?? [];

  // Search once they stop typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(typed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const isFirstView = filter === "all" && !area && !topic && !q && page === 1;
  const { data, error, loading, reload } = useAsync(
    () => listPosts({ filter, area, topic, q, page }),
    [filter, area, topic, q, page],
    isFirstView ? "posts" : undefined,
  );

  const withCount = (label: string, count?: number) =>
    count === undefined ? label : `${label} (${count})`;

  function changeFilter(next: string) {
    setFilter(next);
    setPage(1);
    setChecked([]);
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <SearchBox
            value={typed}
            onChange={setTyped}
            placeholder="Search posts"
          />
        </div>
        <select
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setPage(1);
          }}
          aria-label="Practice area"
          className="h-11 rounded-xl border border-[#e4e7ec] bg-white px-3 text-[15px] outline-none focus:border-cobalt/50"
        >
          <option value="">Every practice area</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </select>
        {topics.length > 0 && (
          <select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setPage(1);
            }}
            aria-label="Topic"
            className="h-11 rounded-xl border border-[#e4e7ec] bg-white px-3 text-[15px] outline-none focus:border-cobalt/50"
          >
            <option value="">Every topic</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="mt-4">
        <Chips
          options={[
            { value: "all", label: "All" },
            // Unpublished and scheduled posts only get a filter when there are some.
            ...(counts?.draft
              ? [{ value: "draft", label: withCount("Not published", counts.draft) }]
              : []),
            ...(counts?.scheduled
              ? [{ value: "scheduled", label: withCount("Scheduled", counts.scheduled) }]
              : []),
            ...categories.map((c) => ({
              value: `category:${c.key}`,
              label: c.name,
            })),
            ...(counts?.untagged
              ? [{ value: "untagged", label: withCount("No practice area or topic", counts.untagged) }]
              : []),
          ]}
          value={filter}
          onChange={changeFilter}
        />
      </div>
      {checked.length > 0 && can(user, "publish_pages") && (
        <BulkBar
          ids={checked}
          areas={areas}
          topics={topics}
          categories={categories.map((c) => [c.key, c.name])}
          onClear={() => setChecked([])}
          onDone={(message) => {
            setChecked([]);
            showToast(message);
            reload();
            onChanged();
          }}
        />
      )}
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="posts"
      />
      {data && (
        <div className={cn("mt-4", loading && "opacity-60")}>
          <Table
            head={["", "Title", "Type", "Practice area", "Last edited", "Status"]}
          >
            {data.posts.map((post) => (
              <RowLink
                key={post.id}
                href={postHref(post.id)}
                cells={[
                  <input
                    key="tick"
                    type="checkbox"
                    aria-label={`Select ${post.title}`}
                    checked={checked.includes(post.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      setChecked(
                        e.target.checked
                          ? [...checked, post.id]
                          : checked.filter((id) => id !== post.id),
                      )
                    }
                    className="size-4 accent-cobalt"
                  />,
                  <Link
                    key="title"
                    href={postHref(post.id)}
                    className="line-clamp-2 max-w-[340px] font-medium hover:underline"
                  >
                    {post.title}
                  </Link>,
                  POST_TYPES[post.type]?.[0] ?? "Article",
                  areaText(post, names),
                  <PostDates key="dates" post={post} />,
                  <StagePill key="stage" post={post} />,
                ]}
              />
            ))}
            {!data.posts.length && (
              <EmptyRow colSpan={6}>No posts match.</EmptyRow>
            )}
          </Table>
          <Pager page={page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {toast}
    </>
  );
}

/** The list is sorted by last edited, so that date comes first, with the publish date under it. */
function PostDates({ post }: { post: Post }) {
  const goesLive = post.draftState?.scheduledFor;
  let second = "";
  if (goesLive) {
    second = `Goes live ${fmtDate(goesLive)}`;
  } else if (post.publishedAt) {
    second = `Published ${fmtDate(post.publishedAt)}`;
  }
  return (
    <span className="whitespace-nowrap">
      {fmtDate(post.updatedAt)}
      {second && <span className="block text-xs text-stone">{second}</span>}
    </span>
  );
}

function areaText(post: Post, names: Record<string, { name: string }>) {
  const [first, ...rest] = post.practiceAreas;
  if (!first) return "—";
  const name = names[first]?.name ?? "…";
  return rest.length ? `${name} +${rest.length}` : name;
}

export function StagePill({ post }: { post: Post }) {
  const stage = stageOf(post);
  const [label, tone] = STAGES[stage];
  const unpublished = stage === "live" && post.draftState?.hasDraft;
  return (
    <StatusPill tone={tone}>{unpublished ? "Live, edited" : label}</StatusPill>
  );
}

/** What can be done to the ticked posts. The changes are live at once, so each one asks first. */
function BulkBar({
  ids,
  areas,
  topics,
  categories,
  onClear,
  onDone,
}: {
  ids: string[];
  areas: { id: string; title: string }[];
  topics: { id: string; name: string }[];
  categories: [key: string, name: string][];
  onClear: () => void;
  onDone: (message: string) => void;
}) {
  const [action, setAction] = useState<BulkChange["action"] | null>(null);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const posts = `${ids.length} ${ids.length === 1 ? "post" : "posts"}`;
  const titles: Record<BulkChange["action"], string> = {
    add_practice_area: `Add a practice area to ${posts}`,
    remove_practice_area: `Take a practice area off ${posts}`,
    add_topic: `Add a topic to ${posts}`,
    remove_topic: `Take a topic off ${posts}`,
    set_category: `Change the category of ${posts}`,
    unpublish: `Take ${posts} off the site?`,
  };
  const isTopic = action === "add_topic" || action === "remove_topic";
  const choices =
    action === "set_category"
      ? categories
      : isTopic
        ? topics.map((t): [string, string] => [t.id, t.name])
        : areas.map((a): [string, string] => [a.id, a.title]);

  async function apply() {
    if (!action) return;
    setBusy(true);
    setError(null);
    let change: BulkChange;
    if (action === "unpublish") change = { action };
    else if (action === "set_category") change = { action, category: choice };
    else if (action === "add_topic" || action === "remove_topic") change = { action, topic: choice };
    else change = { action, practiceArea: choice };
    try {
      const updated = await changePosts(ids, change);
      onDone(`${updated} ${updated === 1 ? "post" : "posts"} changed.`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function open(next: BulkChange["action"]) {
    setAction(next);
    setChoice("");
    setError(null);
  }

  const button = "underline hover:opacity-70";
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-cobalt px-4 py-2.5 text-sm text-white">
      {ids.length} selected
      <button
        type="button"
        className={cn(button, "ml-auto")}
        onClick={() => open("add_practice_area")}
      >
        Add practice area
      </button>
      <button
        type="button"
        className={button}
        onClick={() => open("remove_practice_area")}
      >
        Remove practice area
      </button>
      {topics.length > 0 && (
        <>
          <button type="button" className={button} onClick={() => open("add_topic")}>
            Add topic
          </button>
          <button type="button" className={button} onClick={() => open("remove_topic")}>
            Remove topic
          </button>
        </>
      )}
      <button
        type="button"
        className={button}
        onClick={() => open("set_category")}
      >
        Change category
      </button>
      <button
        type="button"
        className={button}
        onClick={() => open("unpublish")}
      >
        Unpublish
      </button>
      <button type="button" className={button} onClick={onClear}>
        Clear
      </button>
      {action && (
        <div className="text-ink">
          <Dialog
            title={titles[action]}
            onClose={() => setAction(null)}
            footer={
              <>
                <Button variant="ghost" onClick={() => setAction(null)}>
                  Cancel
                </Button>
                <Button
                  variant={action === "unpublish" ? "danger" : "primary"}
                  disabled={busy || (action !== "unpublish" && !choice)}
                  onClick={apply}
                >
                  {action === "unpublish" ? "Unpublish" : "Change now"}
                </Button>
              </>
            }
          >
            {action === "unpublish" ? (
              <p className="text-sm text-stone">
                They go back to Drafts. Nothing is deleted, and their old
                addresses go to the Insights page.
              </p>
            ) : (
              <Field
                label={action === "set_category" ? "Category" : isTopic ? "Topic" : "Practice area"}
                hint="The live posts change straight away."
              >
                <select
                  value={choice}
                  onChange={(e) => setChoice(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose one</option>
                  {choices.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          </Dialog>
        </div>
      )}
    </div>
  );
}

function NewPostDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [type, setType] = useState<PostType | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(chosen: PostType, video: string | null = null) {
    setBusy(true);
    setError(null);
    try {
      const post = await createPost(chosen, await listCategories(), video);
      router.push(postHref(post.id));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (type === "video") {
    return (
      <Dialog
        title="Paste the video's link"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={() => setType(null)}>
              Back
            </Button>
            <Button
              variant="primary"
              disabled={busy || !/^https?:\/\/\S+$/.test(videoUrl.trim())}
              onClick={() => create("video", videoUrl.trim())}
            >
              {busy ? "Creating…" : "Continue"}
            </Button>
          </>
        }
      >
        <Field
          label="YouTube or Vimeo address"
          hint="Open the video, then copy the address from the browser."
        >
          <input
            autoFocus
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            className={inputClass}
          />
        </Field>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Dialog>
    );
  }

  return (
    <Dialog title="What are you posting?" onClose={onClose} wide>
      <div className="grid gap-2 sm:grid-cols-3">
        {(Object.keys(POST_TYPES) as PostType[]).map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => (key === "video" ? setType(key) : create(key))}
            className="rounded-xl border border-[#e4e7ec] p-3 text-left enabled:hover:border-black/30 disabled:opacity-50"
          >
            <span className="block text-sm font-semibold">
              {POST_TYPES[key][0]}
            </span>
            <span className="mt-0.5 block text-xs text-stone">
              {POST_TYPES[key][1]}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-stone">
        It starts as a draft with the right boxes for its type.
      </p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** Month grid of posts. Drag one that isn't live to another day to schedule it for 9:00 that morning. */
function ContentCalendar() {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(listCalendarPosts, []);
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [drag, setDrag] = useState<Post | null>(null);
  const [drop, setDrop] = useState<{ post: Post; at: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  const days = useMemo(() => {
    const monday = 1 - ((month.getDay() + 6) % 7);
    return Array.from(
      { length: 42 },
      (_, i) => new Date(month.getFullYear(), month.getMonth(), monday + i),
    );
  }, [month]);
  const monthName = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
  }).format(month);

  function startDrop(day: Date) {
    if (!drag) return;
    const pad = (n: number) => String(n).padStart(2, "0");
    const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
    const at = new Date(`${date}T09:00:00+01:00`);
    if (at.getTime() < Date.now())
      showToast("Pick a day that's still to come.");
    else setDrop({ post: drag, at: at.toISOString() });
    setDrag(null);
  }

  async function schedule() {
    if (!drop) return;
    setBusy(true);
    setProblem(null);
    try {
      await publishPost(drop.post.id, drop.at);
      showToast(`Goes live ${fmtDayTime(drop.at)}.`);
      setDrop(null);
      reload();
    } catch (err) {
      setProblem(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const canSchedule = can(user, "publish_pages");
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button
          aria-label="Previous month"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
          }
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          aria-label="Next month"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
          }
        >
          <ChevronRight className="size-4" />
        </Button>
        <span className="ml-2 font-semibold">{monthName}</span>
        {canSchedule && (
          <span className="ml-auto text-xs text-stone">
            Drag a draft or scheduled post to the day it should go live.
          </span>
        )}
      </div>
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="the calendar"
      />
      {data && (
        <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-[#eceef2] bg-white text-sm">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div
              key={day}
              className="border-b border-[#e4e7ec] px-2 py-2 text-xs text-stone"
            >
              {day}
            </div>
          ))}
          {days.map((day) => (
            <div
              key={day.toISOString()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => startDrop(day)}
              className={cn(
                "min-h-24 min-w-0 border-b border-r border-[#f0f2f5] p-1.5",
                day.getMonth() !== month.getMonth() &&
                  "bg-[#f9fafb] text-stone",
              )}
            >
              <span className="text-xs">{day.getDate()}</span>
              {data
                .filter((post) => isOnDay(post, day))
                .map((post) => (
                  <CalendarPost
                    key={post.id}
                    post={post}
                    movable={canSchedule}
                    onDrag={() => setDrag(post)}
                  />
                ))}
            </div>
          ))}
        </div>
      )}
      {drop && (
        <Dialog
          title="Schedule this post?"
          onClose={() => setDrop(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDrop(null)}>
                Cancel
              </Button>
              <Button variant="primary" disabled={busy} onClick={schedule}>
                Schedule
              </Button>
            </>
          }
        >
          <p className="text-sm">
            “{drop.post.title}” goes live on {fmtDayTime(drop.at)}, Lagos time.
          </p>
          {problem && <p className="mt-3 text-sm text-danger">{problem}</p>}
        </Dialog>
      )}
      {toast}
    </div>
  );
}

function isOnDay(post: Post, day: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const key = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
  return lagosDay(new Date(dateOf(post))) === key;
}

function CalendarPost({
  post,
  movable,
  onDrag,
}: {
  post: Post;
  movable: boolean;
  onDrag: () => void;
}) {
  const stage = stageOf(post);
  const canMove = movable && (stage === "draft" || stage === "scheduled");
  return (
    <Link
      href={postHref(post.id)}
      draggable={canMove}
      onDragStart={onDrag}
      title={`${post.title} · ${STAGES[stage][0]}`}
      className={cn(
        "mt-1 block truncate rounded px-1.5 py-0.5 text-[11px] hover:brightness-95",
        canMove && "cursor-grab",
        stage === "live" && "bg-[#eaecf0]",
        stage === "scheduled" && "bg-cobalt-50 text-cobalt",
        stage !== "live" &&
          stage !== "scheduled" &&
          "border border-dashed border-black/25",
      )}
    >
      {post.title}
    </Link>
  );
}
