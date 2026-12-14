"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  History,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminApiError, can } from "@/lib/admin/api";
import { getMenu } from "@/lib/admin/content";
import { DEMO } from "@/lib/admin/demo";
import { readFields, type SectionField } from "@/lib/admin/fields";
import {
  isLegalId,
  newLegalSection,
  tidySettings,
} from "@/lib/admin/more-pages-live";
import { LIBRARY, MAX_SLIDES, SLIDE_FIELDS } from "@/lib/admin/page-fields";
import {
  getPage,
  publishPage,
  savePageSettings,
  type Section,
  type SitePage,
} from "@/lib/admin/pages";
import {
  deleteLiveSection,
  discardLiveDraft,
  getLivePage,
  publishLive,
  restoreLive,
  saveLiveDraft,
  saveLiveSettings,
} from "@/lib/admin/pages-live";
import {
  mergeSections,
  newLibrarySection,
  sectionText,
} from "@/lib/admin/sections";
import { useAdminAuth } from "@/components/admin/auth";
import {
  ApprovalNote,
  AskApprovalDialog,
  PageActions,
} from "@/components/admin/page-actions";
import {
  HistoryDialog,
  PageSettingsDialog,
  PublishDialog,
  accessibilityIssues,
  useLeaveGuard,
} from "@/components/admin/page-dialogs";
import {
  PreviewDialog,
  SectionSummary,
  Wire,
  imageOf,
} from "@/components/admin/page-preview";
import { SectionEditor } from "@/components/admin/section-editor";
import {
  Button,
  Dialog,
  LoadState,
  PageHeader,
  StatusPill,
  errorText,
  fmtAgo,
  fmtDayTime,
  useAsync,
  useToast,
} from "@/components/admin/ui";

type DialogName =
  | "publish"
  | "settings"
  | "history"
  | "preview"
  | "add"
  | "approval";

const PARENTS: Record<string, [string, string]> = {
  "practice-area": ["Practice Areas", "/admin/practice-areas/"],
  person: ["Our People", "/admin/people/"],
  legal: ["Terms & Privacy", "/admin/legal/"],
};

/** Which sections there are, in which order, and what they hold. */
const pageText = (sections: Section[]) =>
  JSON.stringify(sections.map((s) => [s.id, sectionText(s)]));

const CAUGHT_UP =
  "Someone else saved this page while you were editing. Your changes are now on top of theirs. Check them, then save again.";

/** The editor for any website page: its sections in order, each opening to be edited beside a preview. */
export function PageEditor({
  id,
  afterHeader,
  hideTrail,
}: {
  id: string;
  afterHeader?: ReactNode;
  hideTrail?: boolean;
}) {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(
    () => getPage(id),
    [id],
    `page:${id}`,
  );
  const [page, setPage] = useState<SitePage | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [open, setOpen] = useState<{ id: string; slide: number } | null>(null);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [menu, setMenu] = useState<[string, string][]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [toast, showToast] = useToast();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setPage(data);
    setSections(structuredClone(data.sections));
  }, [data]);

  const dirty = useMemo(
    () => !!page && pageText(sections) !== pageText(page.sections),
    [page, sections],
  );
  useLeaveGuard(dirty);

  if (!page) {
    const missing = !loading && !error && !data;
    return (
      <LoadState
        loading={loading || !!data}
        error={missing ? new Error("That page doesn't exist.") : error}
        onRetry={reload}
        label="this page"
      />
    );
  }

  const canPublish = can(user, "publish_pages");
  const needsApproval = page.kind === "legal" && !canPublish && !DEMO;
  const hasChanges = dirty || !!page.hasDraft || page.status === "draft";
  const savedSection = (section: Section) =>
    page.sections.find((s) => s.id === section.id) ?? null;
  const editing = open && sections.find((s) => s.id === open.id);

  function finish(message: string) {
    setOpen(null);
    setDialog(null);
    setProblem(null);
    showToast(message);
    reload();
  }

  /** Someone else saved first. Loads their version and puts this person's changes on top of it. */
  async function catchUp(mine: Section[]) {
    const latest = await getLivePage(id);
    setSections(mergeSections(page!.sections, mine, latest.sections));
    setPage(latest);
    setOpen(null);
    setDialog(null);
    setProblem(CAUGHT_UP);
  }

  /** Runs a step. What's on screen is kept if it fails. */
  async function run(
    step: () => Promise<unknown>,
    message: string,
    mine = sections,
  ) {
    setBusy(true);
    setProblem(null);
    try {
      await step();
      finish(message);
      return true;
    } catch (err) {
      if (err instanceof AdminApiError && err.isConflict && !DEMO) {
        await catchUp(mine);
      } else {
        setProblem(errorText(err));
        showToast(errorText(err));
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  const savedMessage =
    page.status === "draft"
      ? "Draft saved."
      : "Draft saved. The live site hasn't changed.";

  function save(next: Section[]) {
    if (DEMO) {
      setSections(next);
      setOpen(null);
      showToast("Saved as a draft. Publish the page when it's ready.");
      return Promise.resolve(true);
    }
    return run(() => saveLiveDraft(page!, next), savedMessage, next);
  }

  async function publish(next: Section[] | null, at?: string, name?: string) {
    const all = next ?? sections;
    const note = changed.map((s) => s.title).join(", ") || "Draft published";
    try {
      if (DEMO) await publishPage(page!.id, all, { by: "you", note, at });
      else await publishLive(page!, next, at);
    } catch (err) {
      if (err instanceof AdminApiError && err.isConflict && next && !DEMO) {
        await catchUp(next);
        return;
      }
      throw err;
    }
    finish(
      at
        ? `Goes live ${fmtDayTime(at)}.`
        : `${name ?? page!.title} is live. The site can take a few minutes to show it.`,
    );
  }

  const changed = sections.filter((section) => {
    const before = savedSection(section);
    return !before || sectionText(before) !== sectionText(section);
  });
  const removed = page.sections.filter(
    (before) => !sections.some((s) => s.id === before.id),
  );

  function move(index: number, by: number) {
    const next = [...sections];
    const [section] = next.splice(index, 1);
    next.splice(index + by, 0, section!);
    setSections(next);
  }

  /** The page's own sections come first: an added one can only follow one of them. */
  function canMove(index: number, by: number) {
    const target = sections[index + by];
    if (!target || (page!.kind === "legal" && target.id === "header")) {
      return false;
    }
    const isOwn = (section?: Section) => !!section && !section.library;
    if (DEMO || !page!.sections.some(isOwn)) return true;
    const next = [...sections];
    const [section] = next.splice(index, 1);
    next.splice(index + by, 0, section!);
    return isOwn(next[0]);
  }

  function toggle(section: Section) {
    const state = section.state === "hidden" ? "live" : "hidden";
    setSections(
      sections.map((s) => (s.id === section.id ? { ...s, state } : s)),
    );
  }

  function remove(section: Section) {
    const isNew = !savedSection(section);
    if (DEMO || section.library) {
      const question = `Remove “${section.title}” from this page?`;
      if (isNew || window.confirm(question)) {
        setSections(sections.filter((s) => s.id !== section.id));
      }
      return;
    }
    const question = `Delete “${section.title}” from this page? A copy stays in Trash for 30 days. It comes off the site when you publish.`;
    if (!window.confirm(question)) return;
    run(async () => {
      if (dirty) await saveLiveDraft(page!, sections);
      await deleteLiveSection(page!, section.id);
    }, `${section.title} is off the draft. Publish to take it off the site.`);
  }

  /** New sections go before the closing banner, where one usually wants them. */
  function add(section: Section) {
    const last = sections.at(-1);
    const beforeLast = last?.shared === "closing-banner" || (DEMO && last);
    setSections(
      beforeLast
        ? [...sections.slice(0, -1), section, last]
        : [...sections, section],
    );
    setDialog(null);
    setOpen({ id: section.id, slide: 0 });
  }

  function addSlide(section: Section) {
    const slides = section.slides ?? [];
    const slide = {
      id: `new-${Date.now()}`,
      title: "New slide",
      state: "live" as const,
      fields: readFields(SLIDE_FIELDS, {}, {}),
    };
    setSections(
      sections.map((s) =>
        s.id === section.id ? { ...s, slides: [...slides, slide] } : s,
      ),
    );
    setOpen({ id: section.id, slide: slides.length });
  }

  async function openSettings() {
    const needsMenu = page!.settings?.some((f) => f.key === "menuParent");
    if (needsMenu) {
      const items = await getMenu().catch(() => []);
      setMenu(
        items
          .filter((item) => !item.button)
          .map((item) => [item.href, item.label]),
      );
    }
    setDialog("settings");
  }

  async function saveSettings(fields: SectionField[]) {
    if (DEMO) {
      const value = (key: string) => fields.find((f) => f.key === key)!.value;
      await savePageSettings(page!.id, {
        title: value("title").trim() || page!.title,
        path: value("path"),
        description: value("description"),
      });
    } else {
      if (dirty) await saveLiveDraft(page!, sections);
      // Saving the sections moved the page on, so the settings go on top of the newest copy.
      const latest = dirty ? await getLivePage(id) : page!;
      await saveLiveSettings(latest, tidySettings(fields));
    }
    finish(
      page!.status === "draft" || DEMO
        ? "Page settings saved."
        : "Page settings saved. They go live when you publish.",
    );
  }

  async function askForApproval() {
    if (!dirty || (await save(sections))) setDialog("approval");
  }

  return (
    <div>
      {!hideTrail && <Trail page={page} />}
      <PageHeader
        title={page.title}
        chip={<PageStatus page={page} />}
        meta={<PageMeta page={page} dirty={dirty} />}
        actions={
          <>
            <Button disabled={busy} onClick={openSettings}>
              <Settings2 className="size-4" aria-hidden /> Page settings
            </Button>
            <Button onClick={() => setDialog("history")}>
              <History className="size-4" aria-hidden /> History
            </Button>
            <Button onClick={() => setDialog("preview")}>
              <Eye className="size-4" aria-hidden /> Preview
            </Button>
            {page.hasDraft && page.status !== "draft" && !dirty && (
              <Button
                variant="ghost"
                disabled={busy || !canPublish}
                onClick={() => {
                  const question =
                    "Throw away the saved changes? The live page stays as it is.";
                  if (window.confirm(question)) {
                    run(
                      () => discardLiveDraft(page),
                      "Back to the version that's live.",
                    );
                  }
                }}
              >
                Discard draft
              </Button>
            )}
            {!DEMO && dirty && (
              <Button disabled={busy} onClick={() => save(sections)}>
                Save draft
              </Button>
            )}
            {canPublish && (
              <Button
                variant="primary"
                onClick={() => setDialog("publish")}
                disabled={busy || !hasChanges}
              >
                Publish
              </Button>
            )}
            {needsApproval && (
              <Button
                variant="primary"
                onClick={askForApproval}
                disabled={busy || !hasChanges}
              >
                Send for approval
              </Button>
            )}
            <PageActions page={page} onDone={finish} />
          </>
        }
      />
      {afterHeader}

      <ApprovalNote page={page} canPublish={canPublish} onDone={finish} />
      {problem && (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {problem}
        </p>
      )}

      <ol className="mt-7 space-y-3">
        {sections.map((section, i) => (
          <SectionCard
            key={section.id}
            section={section}
            number={i + 1}
            fixed={!!page.fixedLayout || section.id === "header"}
            canHide={page.kind !== "legal"}
            canMoveUp={canMove(i, -1)}
            canMoveDown={canMove(i, 1)}
            onOpen={(slide = 0) => setOpen({ id: section.id, slide })}
            onMove={(by) => move(i, by)}
            onToggle={() => toggle(section)}
            onRemove={() => remove(section)}
            onAddSlide={() => addSlide(section)}
          />
        ))}
      </ol>
      {!page.fixedLayout && (
        <button
          type="button"
          onClick={() =>
            isLegalId(page.id) ? add(newLegalSection()) : setDialog("add")
          }
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-black/20 py-4 text-sm text-stone hover:border-black/40 hover:text-ink"
        >
          <Plus className="size-4" aria-hidden /> Add a section
        </button>
      )}

      {editing && (
        <SectionEditor
          key={editing.id}
          page={page}
          section={editing}
          startSlide={open.slide}
          original={savedSection(editing)}
          canPublish={canPublish}
          otherChanges={
            !!page.hasDraft || changed.some((s) => s.id !== editing.id)
          }
          onClose={() => setOpen(null)}
          onSave={async (next) => {
            await save(sections.map((s) => (s.id === next.id ? next : s)));
          }}
          onPublish={(next, at) =>
            publish(
              sections.map((s) => (s.id === next.id ? next : s)),
              at,
              next.title,
            )
          }
        />
      )}
      {dialog === "add" && (
        <AddSectionDialog onClose={() => setDialog(null)} onPick={add} />
      )}
      {dialog === "approval" && (
        <AskApprovalDialog
          page={page}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog === "publish" && (
        <PublishDialog
          title={`Publish ${page.title}?`}
          changes={[
            ...changed.map((s): [string, string] => [
              s.title,
              !savedSection(s)
                ? "New section"
                : s.state === "hidden"
                  ? "Hidden"
                  : "Changed",
            ]),
            ...removed.map((s): [string, string] => [s.title, "Removed"]),
          ]}
          issues={accessibilityIssues(sections)}
          note={
            page.hasDraft && dirty
              ? "The changes saved earlier go live too."
              : undefined
          }
          onClose={() => setDialog(null)}
          onConfirm={(at) => publish(dirty ? sections : null, at)}
        />
      )}
      {dialog === "settings" && (
        <PageSettingsDialog
          page={page}
          menu={menu}
          onClose={() => setDialog(null)}
          onSave={saveSettings}
        />
      )}
      {dialog === "history" && (
        <HistoryDialog
          page={page}
          current={sections}
          onClose={() => setDialog(null)}
          onRestore={(version) => {
            if (DEMO) {
              setSections(structuredClone(version.sections));
              setDialog(null);
              showToast(
                `Restored the version from ${fmtDayTime(version.at)}. Publish to make it live.`,
              );
              return;
            }
            run(
              () => restoreLive(page, version.number!),
              `The version from ${fmtDayTime(version.at)} is live again.`,
            );
          }}
        />
      )}
      {dialog === "preview" && (
        <PreviewDialog
          title={page.title}
          sections={sections}
          onClose={() => setDialog(null)}
        />
      )}
      {toast}
    </div>
  );
}

/** For pages opened by id: /admin/pages/edit/?id=… */
export function PageEditorFromQuery() {
  const id = useSearchParams().get("id") ?? "";
  return <PageEditor key={id} id={id} />;
}

/** "Website › Our People › Ada Obi" */
function Trail({ page }: { page: SitePage }) {
  const parent = PARENTS[page.kind];
  return (
    <nav className="mb-3 text-sm text-stone">
      Website ›{" "}
      {parent && (
        <>
          <Link href={parent[1]} className="hover:text-ink hover:underline">
            {parent[0]}
          </Link>{" "}
          ›{" "}
        </>
      )}
      {page.title}
    </nav>
  );
}

export function PageStatus({ page }: { page: SitePage }) {
  if (page.badge) return <StatusPill tone="outline">{page.badge}</StatusPill>;
  if (page.status === "live") return <StatusPill tone="dot">Live</StatusPill>;
  if (page.status === "scheduled") {
    return <StatusPill tone="amber">Scheduled</StatusPill>;
  }
  return <StatusPill tone="outline">Draft</StatusPill>;
}

function PageMeta({ page, dirty }: { page: SitePage; dirty: boolean }) {
  const address = `spaajibade.com${page.path === "/" ? "" : page.path}`;
  const by = page.publishedBy ? ` by ${page.publishedBy}` : "";
  const when =
    page.status === "scheduled" && page.scheduledFor
      ? `Goes live ${fmtDayTime(page.scheduledFor)}`
      : page.status === "draft"
        ? "Not on the site"
        : `Published ${fmtAgo(page.publishedAt)}${by}`;
  return (
    <>
      {address} · {when}
      {(dirty || (page.hasDraft && page.status === "live")) && (
        <span className="ml-2 font-medium text-amber-700">
          · {dirty ? "Unsaved changes" : "Changes not published yet"}
        </span>
      )}
    </>
  );
}

const STATE: Record<Section["state"], ["dot" | "amber" | "outline", string]> = {
  live: ["dot", "On the page"],
  draft: ["amber", "Draft"],
  hidden: ["outline", "Hidden"],
};

/** One section of the page: what it says, and its place. */
function SectionCard({
  section,
  number,
  fixed,
  canHide,
  canMoveUp,
  canMoveDown,
  onOpen,
  onMove,
  onToggle,
  onRemove,
  onAddSlide,
}: {
  section: Section;
  number: number;
  /** It can't be moved, hidden or removed. */
  fixed: boolean;
  canHide: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onOpen: (slide?: number) => void;
  onMove: (by: number) => void;
  onToggle: () => void;
  onRemove: () => void;
  onAddSlide: () => void;
}) {
  const { title, shared, automatic, slides, state } = section;
  const hidden = state === "hidden";
  const closed = !!shared || !!automatic;
  const hasSlides = !!slides?.length;
  return (
    <li
      className={cn(
        "rounded-xl border border-black/10",
        hasSlides ? "bg-black/[0.02]" : "bg-white",
        hidden && "opacity-60",
      )}
    >
      <div className="flex items-center gap-3 px-4 pt-3">
        <span className="text-xs tabular-nums text-stone">{number}</span>
        <button
          type="button"
          disabled={closed}
          onClick={() => onOpen()}
          className="min-w-0 flex-1 truncate text-left text-[15px] enabled:hover:underline disabled:cursor-default"
        >
          <span className="font-semibold">{title}</span>{" "}
          <span className="text-stone">{section.summary}</span>
        </button>
        {shared ? (
          <Link
            href={`/admin/blocks/${shared}/`}
            className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium hover:bg-black/10"
          >
            Shared · edit block
          </Link>
        ) : automatic ? (
          <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium">
            Automatic
          </span>
        ) : (
          <StatusPill tone={STATE[state][0]}>{STATE[state][1]}</StatusPill>
        )}
        {!fixed && (
          <span className="flex items-center text-stone">
            <IconButton
              label={`Move ${title} up`}
              disabled={!canMoveUp}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="size-4" />
            </IconButton>
            <IconButton
              label={`Move ${title} down`}
              disabled={!canMoveDown}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="size-4" />
            </IconButton>
            {canHide && (
              <IconButton
                label={hidden ? `Show ${title}` : `Hide ${title}`}
                onClick={onToggle}
              >
                {hidden ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </IconButton>
            )}
            {!closed && (
              <IconButton label={`Remove ${title}`} onClick={onRemove}>
                <Trash2 className="size-4" />
              </IconButton>
            )}
          </span>
        )}
      </div>
      {hasSlides ? (
        <div className="grid gap-3 p-4 sm:grid-cols-4">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => onOpen(i)}
              className={cn(
                "overflow-hidden rounded-lg border border-black/10 bg-white text-left hover:border-black/30",
                slide.state === "hidden" && "opacity-60",
              )}
            >
              <span className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium">
                <span className="truncate">{slide.title}</span>
                {slide.state === "hidden" && (
                  <StatusPill tone="outline">Hidden</StatusPill>
                )}
              </span>
              <Wire look="hero" dark src={imageOf(slide.fields)} />
            </button>
          ))}
          {slides.length < MAX_SLIDES && <AddSlide onClick={onAddSlide} />}
        </div>
      ) : (
        <button
          type="button"
          disabled={closed}
          onClick={() => onOpen()}
          className="block w-full p-4 text-left enabled:hover:bg-black/[0.02] disabled:cursor-default"
        >
          <SectionSummary section={section} />
        </button>
      )}
      {slides && !hasSlides && (
        <div className="px-4 pb-4">
          <AddSlide onClick={onAddSlide} />
        </div>
      )}
    </li>
  );
}

function AddSlide({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-black/20 text-sm text-stone hover:border-black/40 hover:text-ink"
    >
      <Plus className="size-4" aria-hidden /> Add slide
    </button>
  );
}

function IconButton({
  label,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className="rounded p-1.5 hover:bg-black/[0.05] hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/** The library of sections that can go on any page. */
function AddSectionDialog({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (section: Section) => void;
}) {
  return (
    <Dialog title="Add a section" onClose={onClose} wide>
      <ul className="grid gap-2 sm:grid-cols-2">
        {Object.entries(LIBRARY).map(([type, { name, about }]) => (
          <li key={type}>
            <button
              type="button"
              onClick={() => onPick(newLibrarySection(type))}
              className="h-full w-full rounded-xl border border-black/10 px-4 py-3 text-left hover:border-black/30 hover:bg-black/[0.02]"
            >
              <span className="block text-[15px] font-medium">{name}</span>
              <span className="text-sm text-stone">{about}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
