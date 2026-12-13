"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ExternalLink,
  History,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminApiError, can } from "@/lib/admin/api";
import {
  readFields,
  refsFrom,
  writeFields,
  type FieldRef,
} from "@/lib/admin/fields";
import { mergeChanges } from "@/lib/admin/merge";
import {
  POST_TYPES,
  SEO_FIELDS,
  TYPE_FIELDS,
  addComment,
  authorText,
  cancelSchedule,
  deletePost,
  discardPostChanges,
  getPost,
  listCategories,
  listNames,
  publishPost,
  resolveComment,
  savePost,
  stageOf,
  suggestSummary,
  withTypeParts,
  type Post,
  type PostType,
} from "@/lib/admin/posts";
import { AuthorRows } from "@/components/admin/author-picker";
import { useAdminAuth } from "@/components/admin/auth";
import { FieldList, PickField } from "@/components/admin/field-input";
import { StagePill } from "@/components/admin/insights";
import { MediaRow } from "@/components/admin/media-picker";
import { useLeaveGuard } from "@/components/admin/page-dialogs";
import {
  GoLiveDialog,
  SendBackDialog,
  SubmitDialog,
  UnpublishDialog,
} from "@/components/admin/post-dialogs";
import { RichText } from "@/components/admin/rich-text";
import { VersionsDialog } from "@/components/admin/versions-dialog";
import {
  Button,
  Card,
  LoadState,
  ToggleRow,
  errorText,
  fmtDayTime,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

type DialogName = "submit" | "sendback" | "golive" | "unpublish" | "history";

const textOf = (html: string | null) =>
  (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();

/** Small things worth a look before it goes live. They warn; they never block. */
function issuesIn(post: Post) {
  const issues: string[] = [];
  if (!post.excerpt?.trim()) issues.push("There's no summary for the cards.");
  if (!post.coverImage) issues.push("There's no cover picture.");
  if (post.title.length > 110) {
    issues.push("The title is long for a card (over 110 characters).");
  }
  const open = post.review?.comments.filter((c) => !c.resolvedAt).length;
  if (open)
    issues.push(
      `${open} ${open === 1 ? "comment is" : "comments are"} still open.`,
    );
  return issues;
}

/** What has to be fixed before it can even be saved. */
function problemIn(post: Post) {
  if (!post.title.trim()) return "Give the post a title first.";
  if (post.type === "video" && !post.videoUrl)
    return "Add the video's link first.";
  const event = post.event as {
    startsAt: string | null;
    endsAt: string | null;
  } | null;
  if (event?.startsAt && event.endsAt && event.endsAt < event.startsAt) {
    return "The event ends before it starts.";
  }
  return null;
}

/** One post: the text on the left, its settings on the right, and the review steps at the top. */
export function PostEditor() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(() => getPost(id), [id]);
  const categories = useAsync(listCategories, [], "categories").data ?? [];
  const names = useAsync(listNames, [], "names").data;

  const [saved, setSaved] = useState<Post | null>(null);
  const [post, setPost] = useState<Post | null>(null);
  const [refs, setRefs] = useState<Record<string, FieldRef>>({});
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (data) show(data);
  }, [data]);

  const dirty = !!post && JSON.stringify(post) !== JSON.stringify(saved);
  useLeaveGuard(dirty);

  function show(next: Post) {
    setSaved(next);
    setPost(next);
    setRefs((old) => ({ ...old, ...refsFrom(next._expanded) }));
  }

  if (!post || !saved) {
    const missing = !loading && !error && !data;
    return (
      <LoadState
        loading={loading}
        error={missing ? new Error("That post doesn't exist.") : error}
        onRetry={reload}
        label="this post"
      />
    );
  }

  const stage = stageOf(saved);
  const review = saved.review;
  const approver = can(user, "approve_insights");
  // Once the reviewer opens a post, only they can change it until they approve it or send it back.
  const locked = stage === "review" && !!review?.openedAt && !approver;
  const allRefs = { ...names, ...refs };
  const set = (patch: Partial<Post>) =>
    setPost((current) => ({ ...current!, ...patch }));

  async function run(step: () => Promise<Post | null>, message: string) {
    setBusy(true);
    setProblem(null);
    try {
      const next = await step();
      if (next) show(next);
      showToast(message);
      return true;
    } catch (err) {
      setProblem(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const missing = problemIn(post!);
    if (missing) {
      setProblem(missing);
      return false;
    }
    setBusy(true);
    setProblem(null);
    try {
      show(await savePost(post!));
      showToast(
        saved!.status === "published"
          ? "Saved. The live post hasn't changed yet."
          : "Draft saved.",
      );
      return true;
    } catch (err) {
      if (err instanceof AdminApiError && err.isConflict) await catchUp();
      else setProblem(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Someone saved first, or the reviewer has it. Their version is loaded with this person's changes kept on top. */
  async function catchUp() {
    const latest = await getPost(id);
    if (!latest) return;
    const opened =
      latest.review?.state === "in_review" && latest.review.openedAt;
    setSaved(latest);
    setPost(mergeChanges(saved!, post!, latest));
    setProblem(
      opened && !approver
        ? `${latest.review!.reviewer.name} is reading this now, so it can't change until they send it back. Copy anything you don't want to lose.`
        : "Someone else saved this post while you were writing. Your changes are now on top of theirs. Check it, then save again.",
    );
  }

  /** Saves first, so what's reviewed or published is what's on screen. */
  async function open(next: DialogName) {
    if (dirty && !(await save())) return;
    setDialog(next);
  }

  function finish(next: Post | null, message: string) {
    if (next) show(next);
    setDialog(null);
    showToast(message);
  }

  async function remove() {
    if (!window.confirm("Delete this post? It stays in Trash for 30 days."))
      return;
    setBusy(true);
    try {
      await deletePost(id);
      router.push("/admin/insights/");
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  }

  const fields = readFields(
    [...(TYPE_FIELDS[post.type] ?? []), ...SEO_FIELDS],
    post,
    allRefs,
  );
  const typeCount = TYPE_FIELDS[post.type]?.length ?? 0;
  function changeFields(next: typeof fields) {
    const copy = structuredClone(post!);
    writeFields(copy, next);
    setPost(copy);
    setRefs((old) => Object.assign({}, old, ...next.map((f) => f.refs ?? {})));
  }

  const hasChanges = dirty || !!saved.draftState?.hasDraft;
  const canPublish = approver && stage !== "review";
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link
          href="/admin/insights/"
          className="flex items-center gap-1 text-sm text-stone hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden /> All posts
        </Link>
        <StagePill post={saved} />
        <span className="text-sm text-stone">
          {dirty ? "Unsaved changes" : "Saved"}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {dirty && !locked && (
            <Button disabled={busy} onClick={save}>
              Save draft
            </Button>
          )}
          {stage === "scheduled" && (
            <Button
              disabled={busy}
              onClick={() =>
                run(
                  () => cancelSchedule(id),
                  "It won't go live by itself any more. Your changes are kept.",
                )
              }
            >
              Cancel the schedule
            </Button>
          )}
          {stage === "review" && approver && (
            <>
              <Button disabled={busy} onClick={() => open("sendback")}>
                Ask for changes
              </Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => open("golive")}
              >
                Approve
              </Button>
            </>
          )}
          {stage !== "review" && (stage !== "live" || hasChanges) && (
            <Button
              variant={canPublish ? "secondary" : "primary"}
              disabled={busy}
              onClick={() => open("submit")}
            >
              Send for review
            </Button>
          )}
          {canPublish && (stage !== "live" || hasChanges) && (
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => open("golive")}
            >
              {stage === "live" ? "Publish changes" : "Publish"}
            </Button>
          )}
        </span>
      </div>

      <StageNote post={saved} locked={locked} />
      {problem && (
        <p
          role="alert"
          className="mb-5 rounded-xl bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {problem}
        </p>
      )}

      <fieldset
        disabled={locked}
        className={cn(
          "grid gap-6 lg:grid-cols-[1fr_340px]",
          locked && "pointer-events-none opacity-70",
        )}
      >
        <article className="min-w-0 rounded-xl border border-black/10 bg-white p-6">
          <Cover url={allRefs[post.coverImage ?? ""]?.url} />
          <p className="mt-5 text-xs font-medium text-stone">
            {POST_TYPES[post.type]?.[0]}
          </p>
          <textarea
            value={post.title}
            onChange={(e) => set({ title: e.target.value })}
            rows={2}
            aria-label="Title"
            placeholder="Title"
            className="mt-1 w-full resize-none text-[28px] font-semibold leading-tight outline-none"
          />
          <p className="mb-5 text-sm text-stone">
            By {authorText(post, allRefs)} ·{" "}
            {Math.max(
              1,
              Math.round(textOf(post.body).split(/\s+/).length / 200),
            )}{" "}
            min read
          </p>
          {typeCount > 0 && (
            <div className="mb-6 rounded-xl bg-black/[0.02] p-4">
              <FieldList
                fields={fields.slice(0, typeCount)}
                onChange={(next) =>
                  changeFields([...next, ...fields.slice(typeCount)])
                }
              />
            </div>
          )}
          <RichText
            tall
            label="Text"
            value={post.body ?? ""}
            onChange={(body) => set({ body: body || null })}
          />
          <p className="mt-2 text-xs text-stone">
            You can paste straight from Word. Headings, lists and links are
            kept.
          </p>
        </article>

        <aside className="min-w-0 space-y-5">
          {review && (
            <Comments
              post={saved}
              busy={busy}
              onAdd={(quote, text) =>
                run(() => addComment(id, quote, text), "Comment added.")
              }
              onResolve={(commentId, resolved) =>
                run(
                  () => resolveComment(id, commentId, resolved),
                  resolved ? "Marked as done." : "Opened again.",
                )
              }
              unsaved={dirty}
            />
          )}
          <Card title="Post">
            <SelectRow
              label="Type"
              value={post.type}
              onChange={(type) =>
                setPost(withTypeParts({ ...post, type: type as PostType }))
              }
              options={Object.entries(POST_TYPES).map(([key, [name]]) => [
                key,
                name,
              ])}
            />
            <SelectRow
              label="Category"
              value={post.categories[0] ?? ""}
              onChange={(key) => set({ categories: [key] })}
              options={categories.map((c) => [c.key, c.name])}
            />
            <AuthorRows
              author={{
                person: post.author,
                name: post.authorName,
                photo: post.authorPhoto,
              }}
              coAuthors={post.coAuthors}
              refs={allRefs}
              onAuthor={(byline, next) => {
                setRefs(next);
                set({
                  author: byline.person,
                  authorName: byline.name,
                  authorPhoto: byline.photo,
                });
              }}
              onCoAuthors={(coAuthors, next) => {
                setRefs(next);
                set({ coAuthors });
              }}
            />
          </Card>
          <PickField
            field={{
              key: "practiceAreas",
              label: "Practice areas",
              type: "pick",
              from: "areas",
              limit: 4,
              value: JSON.stringify(post.practiceAreas),
              refs: allRefs,
            }}
            onChange={(change) =>
              set({ practiceAreas: JSON.parse(change.value) })
            }
          />
          <Card title="Cover and summary">
            <MediaRow
              label="Cover picture"
              value={
                post.coverImage
                  ? {
                      id: post.coverImage,
                      name: allRefs[post.coverImage]?.name ?? "Cover",
                      url: allRefs[post.coverImage]?.url ?? null,
                    }
                  : null
              }
              onChange={(file) => {
                if (file) {
                  const ref = { name: file.name, url: file.url ?? undefined };
                  setRefs({ ...refs, [file.id]: ref });
                }
                set({ coverImage: file?.id ?? null });
              }}
            />
            <div className="px-4 py-3">
              <span className="flex items-center justify-between text-sm font-medium">
                Summary
                <button
                  type="button"
                  onClick={() => set({ excerpt: suggestSummary(post) || null })}
                  className="text-xs underline hover:opacity-70"
                >
                  Use the first paragraph
                </button>
              </span>
              <textarea
                rows={4}
                value={post.excerpt ?? ""}
                onChange={(e) => set({ excerpt: e.target.value || null })}
                className={cn(textareaClass, "mt-1.5")}
                aria-label="Summary"
              />
              <span className="text-xs text-stone">
                One or two sentences, shown on cards and in search results.
              </span>
            </div>
          </Card>
          <Card>
            <ToggleRow
              label="Show on Home"
              hint={
                post.type === "event"
                  ? "Shows as Home's upcoming event."
                  : "Comes first in Recent Publications."
              }
              checked={post.showOnHome}
              onChange={(showOnHome) => set({ showOnHome })}
            />
          </Card>
          <details className="rounded-xl border border-black/10 bg-white">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold hover:bg-black/[0.02]">
              Search and sharing
            </summary>
            <div className="border-t border-black/[0.06] p-4">
              <FieldList
                fields={fields.slice(typeCount)}
                onChange={(next) =>
                  changeFields([...fields.slice(0, typeCount), ...next])
                }
              />
            </div>
          </details>
          <MoreActions
            post={saved}
            hasDraft={!!saved.draftState?.hasDraft}
            busy={busy}
            canUnpublish={approver}
            onHistory={() => setDialog("history")}
            onUnpublish={() => setDialog("unpublish")}
            onDiscard={() =>
              run(
                () => discardPostChanges(id),
                "Back to the version that's live.",
              )
            }
            onDelete={remove}
          />
        </aside>
      </fieldset>

      {dialog === "submit" && (
        <SubmitDialog
          post={saved}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog === "sendback" && (
        <SendBackDialog
          post={saved}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog === "golive" && (
        <GoLiveDialog
          post={saved}
          issues={issuesIn(saved)}
          approving={stage === "review"}
          onPublish={(at) => publishPost(id, at)}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog === "unpublish" && (
        <UnpublishDialog
          post={saved}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog === "history" && (
        <VersionsDialog
          path={`/admin/content/insights/${id}`}
          onClose={() => setDialog(null)}
          onRestored={() => {
            setDialog(null);
            showToast("That version is live again.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

/** One line at the top saying where the post stands and whose turn it is. */
function StageNote({ post, locked }: { post: Post; locked: boolean }) {
  const stage = stageOf(post);
  const review = post.review;
  let title = "";
  let text = "";
  if (stage === "review" && review) {
    title = locked
      ? `${review.reviewer.name} has it.`
      : `Waiting for ${review.reviewer.name}.`;
    text = locked
      ? "They've opened it to review, so it can't be changed until they approve it or send it back."
      : `Sent by ${review.submittedBy.name}, ${fmtDayTime(review.submittedAt)}.`;
    if (review.note) text += ` “${review.note}”`;
  } else if (stage === "sentback" && review) {
    title = `${review.reviewer.name} asked for changes.`;
    text = review.message ? `“${review.message}”` : "See the comments.";
  } else if (stage === "scheduled") {
    title = `Goes live ${fmtDayTime(post.draftState.scheduledFor!)}.`;
    text = "Lagos time. You can still change it until then.";
  } else if (stage === "live" && post.draftState?.hasDraft) {
    title = "There are changes that aren't live yet.";
    text = "Visitors still see the version before them.";
  } else {
    return null;
  }
  return (
    <p className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <b>{title}</b> {text}
    </p>
  );
}

function Cover({ url }: { url?: string }) {
  if (url) {
    return (
      <div
        className="h-44 rounded-lg bg-black/[0.05] bg-cover bg-center"
        style={{ backgroundImage: `url("${url}")` }}
      />
    );
  }
  return (
    <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-black/20 text-xs text-stone">
      No cover yet. Choose one on the right.
    </div>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 cursor-pointer bg-transparent text-right"
      >
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Comments({
  post,
  busy,
  unsaved,
  onAdd,
  onResolve,
}: {
  post: Post;
  busy: boolean;
  unsaved: boolean;
  onAdd: (quote: string, text: string) => Promise<boolean>;
  onResolve: (commentId: string, resolved: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [quote, setQuote] = useState("");
  const inReview = post.review?.state === "in_review";
  const comments = post.review?.comments ?? [];
  const open = comments.filter((c) => !c.resolvedAt).length;
  const box = useRef<HTMLDivElement>(null);

  // Remember what was highlighted in the text before the comment box takes over.
  function readSelection() {
    const picked = window.getSelection()?.toString().trim() ?? "";
    if (picked && !box.current?.contains(window.getSelection()!.anchorNode)) {
      setQuote(picked.slice(0, 2000));
    }
  }

  async function add() {
    if (await onAdd(quote || post.title, text.trim())) {
      setText("");
      setQuote("");
    }
  }

  if (!inReview && !comments.length) return null;
  return (
    <Card title={open ? `Comments (${open} open)` : "Comments"}>
      {comments.map((comment) => (
        <div
          key={comment.id}
          className={cn(
            "px-4 py-3 text-sm",
            comment.resolvedAt && "opacity-50",
          )}
        >
          <p className="font-medium">{comment.author.name}</p>
          <p className="mt-1 line-clamp-3 border-l-2 border-amber-300 pl-2 text-xs text-stone">
            “{comment.quote}”
          </p>
          <p className="mt-1">{comment.body}</p>
          <button
            type="button"
            disabled={busy || unsaved}
            title={unsaved ? "Save your changes first" : undefined}
            onClick={() => onResolve(comment.id, !comment.resolvedAt)}
            className="mt-1 flex items-center gap-1 text-xs font-medium underline hover:opacity-70 disabled:opacity-50"
          >
            <Check className="size-3" aria-hidden />
            {comment.resolvedAt ? "Open again" : "Done"}
          </button>
        </div>
      ))}
      {inReview && (
        <div ref={box} className="px-4 py-3" onMouseEnter={readSelection}>
          {quote ? (
            <p className="mb-2 line-clamp-3 border-l-2 border-amber-300 pl-2 text-xs text-stone">
              “{quote}”
            </p>
          ) : (
            <p className="mb-2 text-xs text-stone">
              Highlight words in the text to comment on them.
            </p>
          )}
          <textarea
            rows={2}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a comment"
            aria-label="Comment"
            className={textareaClass}
          />
          <Button
            className="mt-2 h-9 text-sm"
            disabled={busy || unsaved || !text.trim()}
            title={unsaved ? "Save your changes first" : undefined}
            onClick={add}
          >
            <MessageSquare className="size-4" aria-hidden /> Comment
          </Button>
        </div>
      )}
    </Card>
  );
}

function MoreActions({
  post,
  hasDraft,
  busy,
  canUnpublish,
  onHistory,
  onUnpublish,
  onDiscard,
  onDelete,
}: {
  post: Post;
  hasDraft: boolean;
  busy: boolean;
  canUnpublish: boolean;
  onHistory: () => void;
  onUnpublish: () => void;
  onDiscard: () => void;
  onDelete: () => void;
}) {
  const live = post.status === "published";
  const row =
    "flex w-full items-center gap-2 px-4 py-3 text-left text-sm hover:bg-black/[0.02] disabled:opacity-50";
  return (
    <Card>
      {live && (
        <a
          href={`/insights/${post.slug}/`}
          target="_blank"
          rel="noreferrer"
          className={row}
        >
          <ExternalLink className="size-4" aria-hidden /> See it on the site
        </a>
      )}
      <button type="button" className={row} onClick={onHistory}>
        <History className="size-4" aria-hidden /> Version history
      </button>
      {live && hasDraft && (
        <button
          type="button"
          className={row}
          disabled={busy}
          onClick={onDiscard}
        >
          Throw away the changes that aren&apos;t live
        </button>
      )}
      {live && canUnpublish && (
        <button type="button" className={row} onClick={onUnpublish}>
          Take it off the site…
        </button>
      )}
      <button
        type="button"
        className={cn(row, "text-danger")}
        disabled={busy}
        onClick={onDelete}
      >
        <Trash2 className="size-4" aria-hidden /> Delete
      </button>
    </Card>
  );
}
