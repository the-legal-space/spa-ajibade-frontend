"use client";

import { useTrailTitle } from "@/components/admin/trail";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Film,
  History,
  Image as ImageIcon,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { AdminApiError, can } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { mergeChanges } from "@/lib/admin/merge";
import { refsFrom } from "@/lib/admin/fields";
import { BUILT_IN_STORIES } from "@/lib/mock/csr-stories";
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
import { useAdminAuth } from "@/components/admin/auth";
import { PublishDialog } from "@/components/admin/page-dialogs";
import { useLeaveGuard } from "@/components/admin/page-dialogs";
import { PreviewDialog, SectionSummary } from "@/components/admin/page-preview";
import { SectionEditor } from "@/components/admin/section-editor";
import { VersionsDialog } from "@/components/admin/versions-dialog";
import { ResponsibleBusinessTabs } from "@/components/admin/responsible-business-nav";
import {
  Button,
  CountChip,
  Dialog,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  StatusPill,
  errorText,
  fmtDate,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const editHref = (id: string) =>
  `/admin/responsible-business/stories/edit/?id=${encodeURIComponent(id)}`;

const CAUGHT_UP =
  "Someone else saved this activity while you were editing. Their newer copy is loaded and your changes are kept on top.";

export function StoriesView() {
  const { user } = useAdminAuth();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, showToast] = useToast();
  const canEdit = can(user, "edit_pages");

  const { data, error, loading, reload } = useAsync(
    () => listStories(),
    [],
    "stories",
  );
  const needle = q.trim().toLowerCase();
  const shown = (data ?? []).filter((story) =>
    story.title.toLowerCase().includes(needle),
  );
  const count = data?.length;

  return (
    <div>
      <PageHeader
        title="Responsible Business"
        chip={
          <CountChip>
            {count === undefined
              ? "… activities"
              : `${count} ${count === 1 ? "activity" : "activities"}`}
          </CountChip>
        }
        meta="Outreach and community work, with photos and the partner's website"
        actions={
          canEdit && (
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add activity
            </Button>
          )
        }
      />

      <ResponsibleBusinessTabs active="stories" />

      {(count ?? 0) > 6 && (
        <div className="mt-4">
          <SearchBox value={q} onChange={setQ} placeholder="Search activities" />
        </div>
      )}

      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="activities"
      />

      {data && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((story) => (
            <ActivityCard key={story.id} story={story} />
          ))}
          {!shown.length && (
            <p className="rounded-2xl border border-dashed border-[#d0d5dd] bg-white p-6 text-sm text-stone sm:col-span-2 xl:col-span-3">
              {q ? `No activity matches “${q}”.` : "No activities yet."}
            </p>
          )}
        </div>
      )}

      {adding && (
        <NewStoryDialog
          onClose={() => setAdding(false)}
          onCreated={(story) => {
            setAdding(false);
            showToast("Activity added. Fill in the details now.");
            router.push(editHref(story.id));
          }}
        />
      )}
      {toast}
    </div>
  );
}

/** One activity as the website shows it: its picture, date, title and the partner's website. */
function ActivityCard({ story }: { story: StoryDoc }) {
  // The website shows a copy of this story written into its code until the CMS one is published.
  const builtIn =
    story.status !== "published"
      ? BUILT_IN_STORIES.find(
          (copy) =>
            copy.slug === story.slug ||
            copy.title.trim().toLowerCase() === story.title.trim().toLowerCase(),
        )
      : undefined;
  const cover = story.cover
    ? refsFrom(story._expanded)[story.cover]?.url ?? story.cover
    : builtIn?.cover?.url ?? null;
  const site = story.links[0];
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#eceef2] bg-white transition-shadow hover:shadow-[0_4px_16px_rgba(16,24,40,0.08)]">
      {cover ? (
        <img
          src={cover}
          alt=""
          className="aspect-[4/3] w-full bg-[#f2f4f7] object-cover"
        />
      ) : (
        <span className="flex aspect-[4/3] w-full items-center justify-center bg-[#f5f7fa] text-[#98a2b3]">
          <ImageIcon className="size-8" aria-hidden />
        </span>
      )}
      <div className="flex flex-1 flex-col p-4">
        <span className="flex items-center justify-between gap-3 text-[13px] text-[#667085]">
          {story.startDate ? fmtDate(story.startDate) : "No date"}
          <StoryStatus story={story} />
        </span>
        <Link
          href={editHref(story.id)}
          className="mt-1.5 line-clamp-3 text-[15px] font-semibold leading-snug text-ink after:absolute after:inset-0 group-hover:text-cobalt"
        >
          {story.title}
        </Link>
        {builtIn && (
          <p className="relative z-10 mt-2 rounded-lg bg-[#fffaeb] px-3 py-2 text-[13px] leading-snug text-[#93370d]">
            The website shows a copy of this story kept in the website&apos;s code, with its photos. Add the
            date, photos and text here and publish it, so the admin controls it.
          </p>
        )}
        {site && (
          <a
            href={site.url}
            target="_blank"
            rel="noreferrer"
            className="relative z-10 mt-auto inline-flex items-center gap-1.5 self-start pt-3 text-[13px] text-[#667085] hover:text-cobalt"
          >
            <ExternalLink className="size-3.5" aria-hidden />
            {site.label}
          </a>
        )}
      </div>
    </article>
  );
}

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
      title="New activity"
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
      <Field label="Title">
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
        "rounded-2xl border border-[#eceef2] bg-white",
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
            className="rounded-full bg-[#eaecf0] px-2.5 py-0.5 text-xs font-medium hover:bg-black/10"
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
          className="block w-full p-4 text-left hover:bg-[#f5f7fa]"
        >
          <ActivityPreview section={section} />
        </button>
      )}
    </li>
  );
}

/** What a section holds, as the website shows it: the photos themselves, and dates written out. */
function ActivityPreview({ section }: { section: Section }) {
  const field = section.fields[0];
  if (field && (section.id === "story-gallery" || section.id === "story-videos")) {
    const rows = JSON.parse(field.value || "[]") as Record<string, string | null>[];
    if (!rows.length) return <SectionSummary section={section} />;
    const isPhotos = section.id === "story-gallery";
    const urls = rows.map((row) => {
      const id = (isPhotos ? row.image : row.poster) ?? "";
      return field.refs?.[id]?.url ?? null;
    });
    return (
      <span className="flex flex-wrap items-center gap-2">
        {urls.slice(0, 8).map((url, i) =>
          url ? (
            <img
              key={i}
              src={url}
              alt=""
              className="size-16 rounded-lg bg-[#f2f4f7] object-cover"
            />
          ) : (
            <span
              key={i}
              className="flex size-16 items-center justify-center rounded-lg bg-[#f2f4f7] text-[#98a2b3]"
            >
              {isPhotos ? (
                <ImageIcon className="size-5" aria-hidden />
              ) : (
                <Film className="size-5" aria-hidden />
              )}
            </span>
          ),
        )}
        <span className="ml-1 text-sm text-stone">
          {rows.length} {isPhotos ? (rows.length === 1 ? "photo" : "photos") : rows.length === 1 ? "video" : "videos"}
        </span>
      </span>
    );
  }
  if (section.id === "story-header") {
    const dated = {
      ...section,
      fields: section.fields.map((f) =>
        f.type === "date" && f.value ? { ...f, value: fmtDate(f.value) } : f,
      ),
    };
    return <SectionSummary section={dated} />;
  }
  return <SectionSummary section={section} />;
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
  const scheduled = message === "Activity scheduled.";
  return (
    <Dialog
      title={
        success
          ? scheduled
            ? "Activity scheduled"
            : "Activity published"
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
  useTrailTitle(
    draft?.title || (draft ? "New activity" : null),
    "/admin/responsible-business/stories/",
  );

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
      at ? "Activity scheduled." : "Activity published.",
      true,
    );
    if (saved) {
      setPublishSuccessMessage(at ? "Activity scheduled." : "Activity published.");
      applySaved(saved);
      setOpen(null);
    }
  }

  async function publish(at?: string) {
    if (!draft || validation) return;
    const saved = await run<StoryDoc>(
      () => publishStory(draft, at),
      at ? "Activity scheduled." : "Activity published.",
      true,
    );
    if (saved) {
      setPublishSuccessMessage(at ? "Activity scheduled." : "Activity published.");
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
      !window.confirm("Delete this activity? It stays in Trash for 30 days.")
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
    return <p className="text-sm text-danger">No activity was selected.</p>;
  }
  if (!draft) {
    return (
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the activity"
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
    title: draft.title || "New activity",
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
      <PageHeader
        title={draft.title || "New activity"}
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
          title={draft.title || "New activity"}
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
