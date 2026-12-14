"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Eye,
  History,
  Settings2,
  Trash2,
} from "lucide-react";
import { AdminApiError, can } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { mergeChanges } from "@/lib/admin/merge";
import {
  applyStorySection,
  createStory,
  deleteStory,
  discardStory,
  getStory,
  listStories,
  publishStory,
  saveStory,
  storyProblem,
  storySections,
  type StoryDoc,
} from "@/lib/admin/responsible-business";
import type { Section, SitePage } from "@/lib/admin/pages";
import { listPickOptions, type PickOption } from "@/lib/admin/pick-options";
import { useAdminAuth } from "@/components/admin/auth";
import { PublishDialog } from "@/components/admin/page-dialogs";
import { useLeaveGuard } from "@/components/admin/page-dialogs";
import { PreviewDialog, SectionSummary } from "@/components/admin/page-preview";
import { SectionEditor } from "@/components/admin/section-editor";
import { VersionsDialog } from "@/components/admin/versions-dialog";
import {
  MoveCandidatesDialog,
  TagStoriesDialog,
} from "@/components/admin/responsible-business-story-actions";
import { ResponsibleBusinessTabs } from "@/components/admin/responsible-business-nav";
import {
  Button,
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
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const editHref = (id: string) =>
  `/admin/responsible-business/stories/edit/?id=${encodeURIComponent(id)}`;

const CAUGHT_UP =
  "Someone else saved this story while you were editing. Their newer copy is loaded and your changes are kept on top.";

export function StoriesView() {
  const params = useSearchParams();
  const { user } = useAdminAuth();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cause, setCause] = useState("");
  const [partner, setPartner] = useState("");
  const [year, setYear] = useState("");
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState<"tag" | "move" | null>(null);
  const [toast, showToast] = useToast();
  const canEdit = can(user, "edit_pages");
  const move = params.get("move") === "1";

  useEffect(() => setSelected([]), [q, cause, partner, year]);
  useEffect(() => {
    if (move) setAction("move");
  }, [move]);

  const { data, error, loading, reload } = useAsync(
    async () => {
      const [stories, all, causes, partners] = await Promise.all([
        listStories({ q, cause, partner, year }),
        listStories(),
        listPickOptions("causes"),
        listPickOptions("partners"),
      ]);
      const years = Array.from(
        new Set(
          all
            .map((story) => story.startDate?.slice(0, 4))
            .filter((value): value is string => !!value),
        ),
      ).sort((a, b) => b.localeCompare(a));
      return { stories, all, causes, partners, years };
    },
    [q, cause, partner, year],
    `stories:${q}:${cause}:${partner}:${year}`,
  );

  const names = (ids: string[], options: PickOption[]) =>
    ids
      .map((id) => options.find((option) => option.id === id)?.name ?? id)
      .join(", ");

  return (
    <div>
      <PageHeader
        title="Responsible Business"
        chip={<CountChip>{data?.all.length ?? "…"} stories</CountChip>}
        meta="Stories, outreach and community work"
        actions={
          canEdit && (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Add story
            </Button>
          )
        }
      />

      <ResponsibleBusinessTabs
        active={move ? "move" : "stories"}
        counts={{ stories: data?.all.length }}
      />

      {!!selected.length && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
          <span>{selected.length} selected</span>
          <button
            type="button"
            className="ml-auto underline hover:opacity-70"
            onClick={() => setAction("tag")}
          >
            Tag selected
          </button>
          <button
            type="button"
            className="underline hover:opacity-70"
            onClick={() => setSelected([])}
          >
            Clear
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_220px]">
        <SearchBox value={q} onChange={setQ} placeholder="Search stories" />
        <select
          value={partner}
          onChange={(event) => setPartner(event.target.value)}
          className={inputClass}
          aria-label="Filter by partner"
        >
          <option value="">All partners</option>
          {data?.partners.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium uppercase tracking-wide text-stone">
          Causes
        </span>
        <button
          type="button"
          aria-pressed={!cause}
          onClick={() => setCause("")}
          className={filterClass(!cause)}
        >
          All
        </button>
        {data?.causes.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={cause === option.id}
            onClick={() => setCause(option.id)}
            className={filterClass(cause === option.id)}
          >
            {option.name}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium uppercase tracking-wide text-stone">
          Year
        </span>
        <button
          type="button"
          aria-pressed={!year}
          onClick={() => setYear("")}
          className={filterClass(!year)}
        >
          All
        </button>
        {data?.years.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={year === value}
            onClick={() => setYear(value)}
            className={filterClass(year === value)}
          >
            {value}
          </button>
        ))}
      </div>

      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="stories"
      />

      {data && (
        <div className="mt-5">
          <Table head={["", "Story", "Date", "Cause", "Partner", "Status"]}>
            {data.stories.map((story) => (
              <RowLink
                key={story.id}
                href={editHref(story.id)}
                cells={[
                  <input
                    key="tick"
                    type="checkbox"
                    aria-label={`Select ${story.title}`}
                    checked={selected.includes(story.id)}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, story.id]
                          : selected.filter((id) => id !== story.id),
                      )
                    }
                    className="size-4 accent-[#526d80]"
                  />,
                  story.title,
                  story.startDate ? fmtDate(story.startDate) : "—",
                  names(story.causes, data.causes) || "—",
                  names(story.partners, data.partners) || "—",
                  <StoryStatus key="status" story={story} />,
                ]}
              />
            ))}
            {!data.stories.length && (
              <EmptyRow colSpan={6}>No story matches these filters.</EmptyRow>
            )}
          </Table>
        </div>
      )}

      {adding && (
        <NewStoryDialog
          onClose={() => setAdding(false)}
          onCreated={(story) => {
            setAdding(false);
            showToast("Story created. Add the details now.");
            router.push(editHref(story.id));
          }}
        />
      )}
      {action === "tag" && (
        <TagStoriesDialog
          ids={selected}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            setSelected([]);
            showToast("Stories tagged.");
            reload();
          }}
        />
      )}
      {action === "move" && (
        <MoveCandidatesDialog
          onClose={() => {
            setAction(null);
            router.replace("/admin/responsible-business/stories/");
          }}
          onDone={() => {
            setAction(null);
            router.replace("/admin/responsible-business/stories/");
            showToast("Post moved to stories.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

const filterClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${
    active
      ? "border-ink bg-ink text-white"
      : "border-black/10 bg-white text-stone hover:border-black/25 hover:text-ink"
  }`;

function StoryStatus({ story }: { story: StoryDoc }) {
  if (story.draftState.scheduledFor) {
    return <StatusPill tone="amber">Scheduled</StatusPill>;
  }
  if (story.draftState.hasDraft) {
    return <StatusPill tone="amber">Draft changes</StatusPill>;
  }
  return story.status === "published" ? (
    <StatusPill tone="dot">Live</StatusPill>
  ) : (
    <StatusPill tone="outline">Draft</StatusPill>
  );
}

function NewStoryDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (story: StoryDoc) => void;
}) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      onCreated(await createStory(title.trim()));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="New Responsible Business story"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !title.trim()}
            onClick={create}
          >
            Create story
          </Button>
        </>
      }
    >
      <Field label="Story title">
        <input
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="For example: Free legal clinic, Surulere"
          className={inputClass}
        />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function StorySectionCard({
  section,
  number,
  onOpen,
}: {
  section: Section;
  number: number;
  onOpen: () => void;
}) {
  const shared = !!section.shared;
  const status =
    section.state === "hidden"
      ? ["outline", "Hidden"]
      : section.state === "draft"
        ? ["amber", "Draft"]
        : ["dot", "On the page"];
  return (
    <li
      className={cn(
        "rounded-xl border border-black/10 bg-white",
        section.state === "hidden" && "opacity-60",
      )}
    >
      <div className="flex items-center gap-3 px-4 pt-3">
        <span className="text-xs tabular-nums text-stone">
          {String(number).padStart(2, "0")}
        </span>
        {shared ? (
          <Link
            href={`/admin/blocks/${section.shared}/`}
            className="min-w-0 flex-1 truncate text-left text-[15px] hover:underline"
          >
            <span className="font-semibold">{section.title}</span>{" "}
            <span className="text-stone">{section.summary}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 flex-1 truncate text-left text-[15px] hover:underline"
          >
            <span className="font-semibold">{section.title}</span>{" "}
            <span className="text-stone">{section.summary}</span>
          </button>
        )}
        {shared ? (
          <Link
            href={`/admin/blocks/${section.shared}/`}
            className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium hover:bg-black/10"
          >
            Shared · edit block
          </Link>
        ) : (
          <StatusPill tone={status[0] as "dot" | "amber" | "outline"}>
            {status[1]}
          </StatusPill>
        )}
      </div>
      {shared ? (
        <div className="px-4 pb-4 pt-3 text-sm text-stone">
          The site header is edited once and used everywhere.
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          className="block w-full p-4 text-left hover:bg-black/[0.02]"
        >
          <SectionSummary section={section} />
        </button>
      )}
    </li>
  );
}

function StorySettingsDialog({
  story,
  onClose,
  onSave,
}: {
  story: StoryDoc;
  onClose: () => void;
  onSave: (slug: string) => Promise<void>;
}) {
  const [slug, setSlug] = useState(story.slug);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(slug);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Page settings"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !valid} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Address" hint="The part after /responsible-business/">
        <input
          autoFocus
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          className={inputClass}
        />
      </Field>
      {!valid && slug && (
        <p className="mt-3 text-sm text-danger">
          Use lowercase letters, numbers and hyphens.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function PublishStatusDialog({
  status,
  message,
  onClose,
}: {
  status: "success" | "error";
  message: string;
  onClose: () => void;
}) {
  const success = status === "success";
  const scheduled = message === "Story scheduled.";
  return (
    <Dialog
      title={
        success
          ? scheduled
            ? "Story scheduled"
            : "Story published"
          : "Publishing failed"
      }
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {success ? "Done" : "Close"}
        </Button>
      }
    >
      <div className="flex items-start gap-3">
        {success ? (
          <CheckCircle2
            className="mt-0.5 size-6 shrink-0 text-green-700"
            aria-hidden
          />
        ) : (
          <AlertCircle
            className="mt-0.5 size-6 shrink-0 text-danger"
            aria-hidden
          />
        )}
        <p className="text-[15px] leading-6 text-ink-700">{message}</p>
      </div>
    </Dialog>
  );
}

export function StoryEditor() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const { user } = useAdminAuth();
  const [base, setBase] = useState<StoryDoc | null>(null);
  const [draft, setDraft] = useState<StoryDoc | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<
    "publish" | "history" | "settings" | "preview" | null
  >(null);
  const [publishStatus, setPublishStatus] = useState<
    "success" | "error" | null
  >(null);
  const [publishSuccessMessage, setPublishSuccessMessage] = useState("");
  const [publishError, setPublishError] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [toast, showToast] = useToast();
  const canEdit = can(user, "edit_pages");
  const canPublish = can(user, "publish_pages");

  const { data, error, loading, reload } = useAsync(
    () =>
      id ? getStory(id) : Promise.reject(new Error("No story was selected.")),
    [id],
    id ? `story:${id}` : undefined,
  );

  useEffect(() => {
    if (!data) return;
    setBase(data);
    setDraft(structuredClone(data));
    setSections(storySections(data));
  }, [data]);

  const dirty =
    !!base && !!draft && JSON.stringify(base) !== JSON.stringify(draft);
  const validation = draft ? storyProblem(draft) : null;
  useLeaveGuard(dirty);

  async function catchUp() {
    if (!id || !base || !draft) return;
    const latest = await getStory(id);
    const merged = mergeChanges(base, draft, latest);
    setBase(latest);
    setDraft(merged);
    setSections(storySections(merged));
    setProblem(CAUGHT_UP);
  }

  async function run<T>(
    step: () => Promise<T>,
    message: string,
    throwOnError = false,
  ) {
    setBusy(true);
    setProblem(null);
    try {
      const result = await step();
      await reload();
      showToast(message);
      return result;
    } catch (err) {
      if (err instanceof AdminApiError && err.isConflict) {
        await catchUp();
      } else {
        setProblem(errorText(err));
      }
      if (throwOnError) throw err;
      return null;
    } finally {
      setBusy(false);
    }
  }

  function applySaved(saved: StoryDoc) {
    setBase(saved);
    setDraft(saved);
    setSections(storySections(saved));
  }

  async function saveSection(section: Section) {
    if (!draft) return;
    const saved = await run<StoryDoc>(
      () => saveStory(applyStorySection(draft, section)),
      "Draft saved.",
    );
    if (saved) applySaved(saved);
  }

  async function publishSection(section: Section, at?: string) {
    if (!draft) return;
    const saved = await run<StoryDoc>(
      () => publishStory(applyStorySection(draft, section), at),
      at ? "Story scheduled." : "Story published.",
      true,
    );
    if (saved) {
      setPublishSuccessMessage(at ? "Story scheduled." : "Story published.");
      applySaved(saved);
      setOpen(null);
    }
  }

  async function publish(at?: string) {
    if (!draft || validation) return;
    const saved = await run<StoryDoc>(
      () => publishStory(draft, at),
      at ? "Story scheduled." : "Story published.",
      true,
    );
    if (saved) {
      setPublishSuccessMessage(at ? "Story scheduled." : "Story published.");
      applySaved(saved);
    }
  }

  async function discard() {
    if (!draft) return;
    const saved = await run<StoryDoc>(
      () => discardStory(draft.id),
      "Draft discarded.",
    );
    if (saved) applySaved(saved);
  }

  async function saveSettings(slug: string) {
    if (!draft) return;
    const saved = await run<StoryDoc>(
      () => saveStory({ ...draft, slug }),
      "Page settings saved.",
    );
    if (saved) {
      applySaved(saved);
      setDialog(null);
    }
  }

  async function remove() {
    if (
      !draft ||
      !window.confirm("Delete this story? It stays in Trash for 30 days.")
    )
      return;
    setBusy(true);
    setProblem(null);
    try {
      await deleteStory(draft.id);
      router.push("/admin/responsible-business/stories/");
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  }

  if (!id) {
    return <p className="text-sm text-danger">No story was selected.</p>;
  }
  if (!draft) {
    return (
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the story"
      />
    );
  }

  const scheduled = !!draft.draftState.scheduledFor;
  const status = scheduled
    ? "Scheduled"
    : draft.draftState.hasDraft
      ? "Draft changes"
      : draft.status === "published"
        ? "Live"
        : "Draft";
  const statusTone =
    scheduled || draft.draftState.hasDraft
      ? "amber"
      : draft.status === "published"
        ? "dot"
        : "outline";
  const editing = open
    ? sections.find((section) => section.id === open)
    : undefined;
  const original =
    base && open
      ? (storySections(base).find((section) => section.id === open) ?? null)
      : null;
  const editIndex = editing
    ? sections.findIndex((section) => section.id === editing.id)
    : -1;
  const next = editIndex >= 0 ? sections[editIndex + 1] : undefined;
  const page: SitePage = {
    id: draft.id,
    kind: "page",
    title: draft.title || "New story",
    path: `/responsible-business/${draft.slug}`,
    status: draft.status === "published" ? "live" : "draft",
    publishedAt: draft.publishedAt ?? new Date(0).toISOString(),
    publishedBy: "",
    sections,
    versions: [],
    description: "",
    raw: draft,
  };

  return (
    <div>
      <Link
        href="/admin/responsible-business/stories/"
        className="flex items-center gap-1 text-sm text-stone hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden /> All stories
      </Link>

      <PageHeader
        title={draft.title || "New story"}
        chip={<StatusPill tone={statusTone}>{status}</StatusPill>}
        meta={
          draft.status === "published" ? "Live on the site" : "Draft · not live"
        }
        actions={
          <>
            {canEdit && (
              <Button disabled={busy} onClick={() => setDialog("settings")}>
                <Settings2 className="size-4" aria-hidden /> Page settings
              </Button>
            )}
            {canPublish && (
              <Button disabled={busy} onClick={() => setDialog("history")}>
                <History className="size-4" aria-hidden /> History
              </Button>
            )}
            <Button disabled={busy} onClick={() => setDialog("preview")}>
              <Eye className="size-4" aria-hidden /> Preview
            </Button>
            {draft.draftState.hasDraft && canPublish && (
              <Button disabled={busy} onClick={discard}>
                Discard draft
              </Button>
            )}
            {canPublish && (draft.status === "draft" || dirty) && (
              <Button
                variant="primary"
                disabled={busy || !!validation}
                onClick={() => setDialog("publish")}
              >
                {draft.status === "published" ? "Publish changes" : "Publish"}
              </Button>
            )}
            {canPublish && (
              <Button variant="danger" disabled={busy} onClick={remove}>
                <Trash2 className="size-4" aria-hidden /> Delete
              </Button>
            )}
          </>
        }
      />

      {problem && (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {problem}
        </p>
      )}
      {validation && (
        <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {validation}
        </p>
      )}

      <ol className="mt-6 space-y-3">
        {sections.map((section, index) => (
          <StorySectionCard
            key={section.id}
            section={section}
            number={index + 1}
            onOpen={() => setOpen(section.id)}
          />
        ))}
      </ol>

      {editing && (
        <SectionEditor
          key={editing.id}
          page={page}
          section={editing}
          startSlide={0}
          original={original}
          canPublish={canPublish}
          otherChanges={false}
          onClose={() => setOpen(null)}
          onSave={saveSection}
          onPublish={publishSection}
          onPublishSuccess={() => setPublishStatus("success")}
          onPublishError={(message) => {
            setOpen(null);
            setPublishError(message);
            setPublishStatus("error");
          }}
          nextLabel={next ? `Save and next: ${next.title}` : undefined}
          onNext={next ? () => setOpen(next.id) : undefined}
        />
      )}

      {dialog === "publish" && (
        <PublishDialog
          title={`Publish “${draft.title}”?`}
          changes={[]}
          issues={validation ? [validation] : []}
          onClose={() => setDialog(null)}
          onConfirm={publish}
          onSuccess={() => setPublishStatus("success")}
          onError={(message) => {
            setDialog(null);
            setPublishError(message);
            setPublishStatus("error");
          }}
        />
      )}
      {dialog === "history" && (
        <VersionsDialog
          path={`/admin/content/stories/${draft.id}`}
          onClose={() => setDialog(null)}
          onRestored={() => {
            setDialog(null);
            showToast("That version is live again.");
            reload();
          }}
        />
      )}
      {dialog === "settings" && (
        <StorySettingsDialog
          story={draft}
          onClose={() => setDialog(null)}
          onSave={saveSettings}
        />
      )}
      {dialog === "preview" && (
        <PreviewDialog
          title={draft.title || "New story"}
          sections={sections}
          onClose={() => setDialog(null)}
        />
      )}
      {publishStatus && (
        <PublishStatusDialog
          status={publishStatus}
          message={
            publishStatus === "success" ? publishSuccessMessage : publishError
          }
          onClose={() => setPublishStatus(null)}
        />
      )}
      {toast}
    </div>
  );
}
