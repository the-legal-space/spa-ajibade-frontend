"use client";

import { useTrailTitle } from "@/components/admin/trail";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Columns2,
  Eye,
  EyeOff,
  ExternalLink,
  GalleryHorizontalEnd,
  History,
  Briefcase,
  Building2,
  FileText,
  Home as HomeIcon,
  Newspaper,
  Scale,
  Users,
  LayoutGrid,
  List,
  ListTree,
  MapPin,
  Megaphone,
  PanelTop,
  Pencil,
  Plus,
  Quote,
  RefreshCw,
  Settings2,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/env";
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

/** The icon in the page header, matching the sidebar. */
function pageIcon(page: SitePage): LucideIcon {
  const byId: Record<string, LucideIcon> = {
    home: HomeIcon,
    about: Building2,
    "practice-landing": Scale,
    "people-landing": Users,
    "insights-landing": Newspaper,
    "careers-landing": Briefcase,
  };
  if (byId[page.id]) return byId[page.id]!;
  if (page.kind === "practice-area") return Scale;
  if (page.kind === "person") return UserRound;
  return FileText;
}


/**
 * Sections the website leaves out while they are empty. On these pages the admin leaves them out too, so the list
 * matches the live page; once something is filled in (in the CMS), the section shows again. Nothing is deleted.
 */
const HIDDEN_WHILE_EMPTY: Record<string, string[]> = {
  "responsible-business": ["intro", "impactSummary", "featuredStory", "partnerWithUs"],
};

const blankValue = (value: unknown): boolean => {
  if (value === null || value === undefined || value === false || value === "") return true;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text || text === "false" || text === "null" || text === "no") return true;
    if (/^[[{]/.test(text)) {
      try {
        return blankValue(JSON.parse(text));
      } catch {
        return false;
      }
    }
    return false;
  }
  if (Array.isArray(value)) return value.every(blankValue);
  if (typeof value === "object") return Object.values(value).every(blankValue);
  return false;
};

/** True for an empty section the website doesn't show, which this page's list leaves out. */
function hiddenWhileEmpty(pageId: string, section: Section) {
  return (
    !!HIDDEN_WHILE_EMPTY[pageId]?.includes(section.id) &&
    section.fields.every((field) => blankValue(field.value))
  );
}

/** Which sections there are, in which order, and what they hold. */
const pageText = (sections: Section[]) =>
  JSON.stringify(sections.map((s) => [s.id, sectionText(s)]));

const CAUGHT_UP =
  "Someone else saved this page while you were editing. Your changes are now on top of theirs. Check them, then save again.";

/** The editor for any website page: its sections in order, each opening to be edited beside a preview. */
export function PageEditor({
  id,
  afterHeader,
  variant = "outline",
  heading,
}: {
  id: string;
  afterHeader?: ReactNode;
  hideTrail?: boolean;
  /** Overrides the page's name in the header, e.g. "Landing page" inside the Practice Areas screen. */
  heading?: string;
  /** "outline": the redesigned layout (section list on the left, cards with a clear Edit button). Home only for now. */
  variant?: "classic" | "outline";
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
  const listed = sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) => !page || !hiddenWhileEmpty(page.id, section));
  useLeaveGuard(dirty);
  // The top bar's trail ends with this page, and its section is the way back.
  useTrailTitle(page?.title);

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

  /** How far a move goes, stepping over sections this page leaves out of the list. */
  function stepFrom(index: number, by: number) {
    let to = index + by;
    while (sections[to] && hiddenWhileEmpty(page!.id, sections[to]!)) to += by;
    return to - index;
  }

  function move(index: number, by: number) {
    by = stepFrom(index, by);
    const next = [...sections];
    const [section] = next.splice(index, 1);
    next.splice(index + by, 0, section!);
    setSections(next);
  }

  /** The page's own sections come first: an added one can only follow one of them. */
  function canMove(index: number, by: number) {
    by = stepFrom(index, by);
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
    // The site shows slides instead of the header's pictures once there are any. So the first slide added
    // turns each picture into a slide of its own, starting with the header's words, and the new one follows.
    const existing = slides.length ? slides : picturesAsSlides(section);
    setSections(
      sections.map((s) =>
        s.id === section.id ? { ...s, slides: [...existing, slide] } : s,
      ),
    );
    setOpen({ id: section.id, slide: existing.length });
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

  const outline = variant === "outline";
  const mainActions = (
          <>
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
  );

  return (
    <div className={outline ? "flex flex-col gap-4" : undefined}>
      {outline ? (
        <PageHero
          page={page}
          heading={heading}
          dirty={dirty}
          hasChanges={hasChanges}
          busy={busy}
          onSettings={openSettings}
          onHistory={() => setDialog("history")}
          onPreview={() => setDialog("preview")}
          actions={mainActions}
        />
      ) : (
        <>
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
                {mainActions}
              </>
            }
          />
        </>
      )}
      {afterHeader}

      <ApprovalNote page={page} canPublish={canPublish} onDone={finish} />
      {problem && (
        <p
          role="alert"
          className={cn("rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900", variant !== "outline" && "mt-5")}
        >
          {problem}
        </p>
      )}

      {variant === "outline" ? (
        <div className="xl:grid xl:grid-cols-[200px_minmax(0,1fr)] xl:items-start xl:gap-4">
          <SectionOutline sections={listed.map(({ section }) => section)} />
          <div>
            <ol className="space-y-4">
              {listed.map(({ section, index: i }, shown) => (
                <SectionRow
                  key={section.id}
                  section={section}
                  number={shown + 1}
                  total={listed.length}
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
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cobalt-100 bg-white/60 py-5 text-[15px] font-medium text-cobalt transition-colors hover:border-cobalt/40 hover:bg-cobalt-50"
              >
                <Plus className="size-4" aria-hidden /> Add a section
              </button>
            )}
          </div>
        </div>
      ) : (
      <>
      <ol className="mt-7 space-y-3">
        {listed.map(({ section, index: i }, shown) => (
          <SectionCard
            key={section.id}
            section={section}
            number={shown + 1}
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
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#c9d0da] py-4 text-sm text-stone hover:border-black/40 hover:text-ink"
        >
          <Plus className="size-4" aria-hidden /> Add a section
        </button>
      )}
      </>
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
export function PageEditorFromQuery({ variant }: { variant?: "classic" | "outline" } = {}) {
  const id = useSearchParams().get("id") ?? "";
  return <PageEditor key={id} id={id} variant={variant} />;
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
        "rounded-xl border border-[#e4e7ec]",
        hasSlides ? "bg-[#f9fafb]" : "bg-white",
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
            className="rounded-full bg-[#eaecf0] px-2.5 py-0.5 text-xs font-medium hover:bg-black/10"
          >
            Shared · edit block
          </Link>
        ) : automatic ? (
          <span className="rounded-full bg-[#eaecf0] px-2.5 py-0.5 text-xs font-medium">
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
                "overflow-hidden rounded-lg border border-[#e4e7ec] bg-white text-left hover:border-black/30",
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
          className="block w-full p-4 text-left enabled:hover:bg-[#f5f7fa] disabled:cursor-default"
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
      className="flex min-h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#c9d0da] text-sm text-stone hover:border-black/40 hover:text-ink"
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
      className="rounded p-1.5 hover:bg-[#eaecf0] hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}


/* ---------- Outline layout (Home) ---------- */

const LOOK_ICON: Record<Section["look"], LucideIcon> = {
  header: PanelTop,
  hero: GalleryHorizontalEnd,
  carousel: GalleryHorizontalEnd,
  split: Columns2,
  text: AlignLeft,
  grid: LayoutGrid,
  quote: Quote,
  cta: Megaphone,
  profile: UserRound,
  contacts: MapPin,
  toc: ListTree,
  list: List,
};

const ROW_STATE: Record<Section["state"], [string, string]> = {
  live: ["Visible", "bg-[#ecfdf3] text-[#067647]"],
  draft: ["Draft", "bg-[#fffaeb] text-[#b54708]"],
  hidden: ["Hidden", "bg-[#f2f4f7] text-[#475467]"],
};

/** What kind of section this is, for the badge and the dot in the outline. */
function rowKind(section: Section): [string, string, string] {
  if (section.shared) return ["Shared on every page", "bg-[#f4f3ff] text-[#5925dc]", "bg-[#7a5af8]"];
  if (section.automatic) return ["Fills in automatically", "bg-[#f0f9ff] text-[#026aa2]", "bg-[#0ba5ec]"];
  const [label, cls] = ROW_STATE[section.state];
  const dot = section.state === "live" ? "bg-[#12b76a]" : section.state === "draft" ? "bg-[#f79009]" : "bg-[#98a2b3]";
  return [label, cls, dot];
}

const rowAnchor = (id: string) => `section-${id}`;

/** A header's pictures as slides: one per picture, each starting with the header's headline, text and buttons. */
function picturesAsSlides(section: Section): NonNullable<Section["slides"]> {
  const pictures = section.fields.find((field) => field.type === "images");
  if (!pictures) return [];
  const ids = JSON.parse(pictures.value || "[]") as string[];
  const shared = (suffix: string) =>
    section.fields.find((field) => field.key.endsWith(suffix))?.value ?? "";
  const copy: Record<string, string> = {
    headline: shared(".title"),
    paragraph: shared(".subtitle"),
    primaryButton: shared(".primaryCta"),
    secondaryButton: shared(".secondaryCta"),
  };
  return ids.map((id, index) => {
    const ref = pictures.refs?.[id];
    const fields = readFields(SLIDE_FIELDS, {}, {}).map((field) => {
      if (field.key === "image") {
        return { ...field, value: id, src: ref?.url, refs: ref ? { [id]: ref } : undefined };
      }
      if (field.key === "alt") return { ...field, value: ref?.name ?? "" };
      return field.key in copy ? { ...field, value: copy[field.key]! } : field;
    });
    return {
      id: `new-${Date.now()}-${index}`,
      title: (ref?.name || `Slide ${index + 1}`).slice(0, 40),
      state: "live" as const,
      fields,
    };
  });
}

/** The sections in order, to jump straight to one. */
function SectionOutline({ sections }: { sections: Section[] }) {
  return (
    <nav aria-label="Sections on this page" className="sticky top-[96px] hidden xl:block">
      <p className="px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#98a2b3]">
        On this page · {sections.length}
      </p>
      <ol className="mt-2 space-y-0.5">
        {sections.map((section, i) => (
          <li key={section.id}>
            <a
              href={`#${rowAnchor(section.id)}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(rowAnchor(section.id))?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13.5px] text-[#475467] hover:bg-white hover:text-ink",
                section.state === "hidden" && "opacity-60",
              )}
            >
              <span className="w-4 shrink-0 text-right text-[11px] tabular-nums text-[#98a2b3]">{i + 1}</span>
              <span className="truncate">{section.title}</span>
              <span className={cn("ml-auto size-1.5 shrink-0 rounded-full", rowKind(section)[2])} aria-hidden />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One section of the page, redesigned: what it is, what it says, and a clear way to edit it. */
function SectionRow({
  section,
  number,
  total,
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
  total: number;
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
  const Icon = LOOK_ICON[section.look] ?? LayoutGrid;
  const [badge, badgeClass] = rowKind(section);
  // Short lists of names (menu items, practice areas, awards) show in full as tags rather than cut to four lines.
  const chips =
    section.items?.length &&
    section.items.every((item) => !item.image) &&
    (shared === "menu" || section.items.every((item) => !item.text))
      ? section.items
      : null;
  // A header with several pictures is a carousel: show every picture, and say how it turns.
  const picturesField = section.fields.find((field) => field.type === "images");
  const pictures = picturesField
    ? (JSON.parse(picturesField.value || "[]") as string[])
        .map((id) => picturesField.refs?.[id])
        .filter((ref): ref is NonNullable<typeof ref> => !!ref?.url)
    : [];
  const fieldValue = (suffix: string) => section.fields.find((field) => field.key.endsWith(suffix))?.value;
  const seconds = fieldValue("carousel.intervalSeconds");
  const slideCount = slides?.filter((slide) => slide.state !== "hidden").length ?? 0;
  const carousel =
    hasSlides || (slides && pictures.length > 1)
      ? [
          hasSlides ? `Carousel · ${slideCount} ${slideCount === 1 ? "slide" : "slides"}` : `Carousel · ${pictures.length} pictures`,
          fieldValue("carousel.autoplay") === "no" ? "changed by hand" : seconds ? `changes every ${seconds} seconds` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null;
  const tile = shared
    ? "bg-[#f4f3ff] text-[#6941c6]"
    : automatic
      ? "bg-[#f0f9ff] text-[#0086c9]"
      : "bg-cobalt-50 text-cobalt";

  return (
    <li
      id={rowAnchor(section.id)}
      className="scroll-mt-24 rounded-2xl border border-[#eceef2] bg-white transition-shadow hover:shadow-[0_8px_24px_-16px_rgba(16,24,40,0.2)]"
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 p-5">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tile, hidden && "opacity-60")}>
          <Icon className="size-5" strokeWidth={1.7} aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-[240px]">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#98a2b3]">
            Section {number} of {total}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h3 className="text-[16.5px] font-semibold leading-snug tracking-[-0.01em]">{title}</h3>
            <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", badgeClass)}>{badge}</span>
            {carousel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-cobalt-50 px-2 py-0.5 text-[11.5px] font-medium text-cobalt">
                <GalleryHorizontalEnd className="size-3" aria-hidden /> {carousel}
              </span>
            )}
            {(shared || automatic) && hidden && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", ROW_STATE.hidden[1])}>Hidden</span>
            )}
          </div>
          {section.summary && <p className="mt-1 text-[14px] leading-5 text-[#667085]">{section.summary}</p>}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {!fixed && (
            <span className="flex items-center rounded-xl border border-[#eceef2] p-0.5 text-[#667085]">
              <RowTool label={`Move ${title} up`} disabled={!canMoveUp} onClick={() => onMove(-1)}>
                <ArrowUp className="size-4" />
              </RowTool>
              <RowTool label={`Move ${title} down`} disabled={!canMoveDown} onClick={() => onMove(1)}>
                <ArrowDown className="size-4" />
              </RowTool>
              {canHide && (
                <RowTool label={hidden ? `Show ${title}` : `Hide ${title}`} onClick={onToggle}>
                  {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </RowTool>
              )}
              {!closed && (
                <RowTool label={`Remove ${title}`} onClick={onRemove} danger>
                  <Trash2 className="size-4" />
                </RowTool>
              )}
            </span>
          )}
          {shared ? (
            <Link
              href={`/admin/blocks/${shared}/`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#f4f3ff] px-3.5 text-[14px] font-medium text-[#5925dc] transition-colors hover:bg-[#ebe9fe]"
            >
              Edit shared block <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          ) : automatic ? (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2 text-[13px] text-[#667085]">
              <RefreshCw className="size-3.5" aria-hidden /> Nothing to edit
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpen()}
              aria-label={`Edit ${title}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-action px-3.5 text-[14px] font-medium text-white transition-colors hover:bg-action-hover"
            >
              <Pencil className="size-3.5" aria-hidden /> Edit
            </button>
          )}
        </div>
      </div>

      <div className={cn("px-5 pb-5", hidden && "opacity-60")}>
        {hasSlides ? (
          <div className="grid gap-3 rounded-xl bg-[#f9fafb] p-3 sm:grid-cols-2 lg:grid-cols-4">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => onOpen(i)}
                className={cn(
                  "group overflow-hidden rounded-xl border border-[#eceef2] bg-white text-left transition-all hover:border-cobalt/40 hover:ring-2 hover:ring-cobalt/15",
                  slide.state === "hidden" && "opacity-60",
                )}
              >
                <span className="flex items-center justify-between gap-2 px-3 py-2 text-[13.5px] font-medium">
                  <span className="truncate">{slide.title}</span>
                  {slide.state === "hidden" ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px]", ROW_STATE.hidden[1])}>Hidden</span>
                  ) : (
                    <Pencil className="size-3.5 shrink-0 text-[#98a2b3] group-hover:text-cobalt" aria-hidden />
                  )}
                </span>
                <Wire look="hero" dark src={imageOf(slide.fields)} />
              </button>
            ))}
            {slides.length < MAX_SLIDES && <RowAddSlide onClick={onAddSlide} />}
          </div>
        ) : closed ? (
          <div className="rounded-xl bg-[#f9fafb] p-4">
            {chips ? (
              <MenuChips items={chips} />
            ) : (
              <SectionSummary section={section} />
            )}
            <p className="mt-3 border-t border-[#eceef2] pt-3 text-[12.5px] text-[#667085]">
              {shared
                ? "This block is shared. Editing it changes every page that uses it."
                : "The site keeps this section up to date by itself."}
            </p>
          </div>
        ) : pictures.length > 0 ? (
          <div className="rounded-xl bg-[#f9fafb] p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {pictures.map((picture, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => onOpen()}
                  aria-label={`Edit ${title}: picture ${index + 1} of ${pictures.length}`}
                  className="group block overflow-hidden rounded-lg border border-[#eceef2] bg-white text-left transition-all hover:border-cobalt/40 hover:ring-2 hover:ring-cobalt/15"
                >
                  <span className="relative block aspect-[16/10] bg-[#f2f4f7]">
                    <img src={picture.url!} alt="" className="absolute inset-0 size-full object-cover" />
                    <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white">
                      {index + 1} of {pictures.length}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 px-2.5 py-1.5 text-[12.5px] text-[#475467]">
                    <span className="truncate" title={picture.name}>{picture.name}</span>
                    <Pencil className="ml-auto size-3.5 shrink-0 text-[#98a2b3] group-hover:text-cobalt" aria-hidden />
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={slides ? onAddSlide : () => onOpen()}
                className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-cobalt-100 bg-white/60 text-[13.5px] font-medium text-cobalt transition-colors hover:border-cobalt/40 hover:bg-cobalt-50"
              >
                <Plus className="size-4" aria-hidden /> {slides ? "Add new slide" : "Add picture"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpen()}
              aria-label={`Edit ${title}`}
              className="mt-3 block w-full rounded-lg border-t border-[#eceef2] pt-3 text-left transition-colors hover:bg-cobalt-25"
            >
              <SectionSummary section={{ ...section, fields: section.fields.filter((field) => field !== picturesField) }} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpen()}
            aria-label={`Edit ${title}`}
            className="block w-full rounded-xl bg-[#f9fafb] p-4 text-left ring-cobalt/20 transition-all hover:bg-cobalt-25 hover:ring-2"
          >
            {chips ? (
              <>
                {section.fields.length > 0 && (
                  <span className="mb-3 block border-b border-[#eceef2] pb-3">
                    <SectionSummary section={{ ...section, items: undefined }} />
                  </span>
                )}
                <MenuChips items={chips} />
              </>
            ) : (
              <SectionSummary section={section} />
            )}
          </button>
        )}
        {slides && !hasSlides && pictures.length === 0 && (
          <div className="mt-3">
            <RowAddSlide onClick={onAddSlide} />
          </div>
        )}
      </div>
    </li>
  );
}

/** The page's own header for the outline layout: what the page is, where it lives, and what can be done with it. */
function PageHero({
  page,
  heading,
  dirty,
  hasChanges,
  busy,
  onSettings,
  onHistory,
  onPreview,
  actions,
}: {
  page: SitePage;
  heading?: string;
  dirty: boolean;
  hasChanges: boolean;
  busy: boolean;
  onSettings: () => void;
  onHistory: () => void;
  onPreview: () => void;
  actions: ReactNode;
}) {
  const address = `spaajibade.com${page.path === "/" ? "" : page.path}`;
  const Icon = pageIcon(page);
  // Inside a screen that has its own title (Practice Areas › Landing page) this is a sub-heading.
  const Title = heading ? "h2" : "h1";
  const by = page.publishedBy ? ` by ${page.publishedBy}` : "";
  const when =
    page.status === "scheduled" && page.scheduledFor
      ? `Goes live ${fmtDayTime(page.scheduledFor)}`
      : page.status === "draft"
        ? "Not on the site yet"
        : `Published ${fmtAgo(page.publishedAt)}${by}`;
  const pending = dirty
    ? ["Unsaved changes", "bg-[#f79009]", "text-[#b54708]"]
    : page.hasDraft && page.status === "live"
      ? ["Changes not published yet", "bg-[#f79009]", "text-[#b54708]"]
      : hasChanges
        ? ["Ready to publish", "bg-cobalt", "text-cobalt"]
        : ["Everything is published", "bg-[#12b76a]", "text-[#067647]"];

  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border border-[#eceef2] bg-white p-5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
        <Icon className="size-[22px]" strokeWidth={1.7} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-[260px]">
        <div className="flex flex-wrap items-center gap-2">
          <Title className="text-[24px] font-semibold leading-tight tracking-[-0.015em]">{heading ?? page.title}</Title>
          <PageStatus page={page} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-[#667085]">
          <a
            href={`${SITE_URL}${page.path}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#475467] hover:text-cobalt"
          >
            {address} <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <span aria-hidden>·</span>
          <span>{when}</span>
        </p>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-3">
        <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", pending[2])}>
          <span className={cn("size-1.5 rounded-full", pending[1])} aria-hidden />
          {pending[0]}
        </span>
        <span className="flex items-center rounded-xl border border-[#eceef2] bg-[#f9fafb] p-1">
          <HeroTool label="Page settings" disabled={busy} onClick={onSettings}>
            <Settings2 className="size-4" aria-hidden />
          </HeroTool>
          <HeroTool label="History" onClick={onHistory}>
            <History className="size-4" aria-hidden />
          </HeroTool>
          <HeroTool label="Preview" onClick={onPreview}>
            <Eye className="size-4" aria-hidden />
          </HeroTool>
        </span>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
    </header>
  );
}

function HeroTool({
  label,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      {...props}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-medium text-[#475467] transition-colors hover:bg-white hover:text-ink hover:shadow-sm disabled:opacity-50"
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

/** A short list shown in full as tags: the menu, practice areas, awards. Spans, as it can sit inside a button. */
function MenuChips({ items }: { items: NonNullable<Section["items"]> }) {
  return (
    <span className="flex flex-wrap gap-2">
      {items.map((item, index) => {
        const children = item.text ? item.text.split(" · ").filter(Boolean) : [];
        return (
          <span
            key={index}
            title={children.length ? `Dropdown: ${item.text}` : undefined}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#eceef2] bg-white px-2.5 py-1 text-[13px] font-medium"
          >
            {item.title}
            {children.length > 0 && (
              <span className="rounded-md bg-[#f2f4f7] px-1.5 text-[11px] font-medium text-[#667085]">
                {children.length} in dropdown
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function RowAddSlide({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-32 w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-cobalt-100 text-[13.5px] font-medium text-cobalt transition-colors hover:border-cobalt/40 hover:bg-cobalt-50"
    >
      <Plus className="size-4" aria-hidden /> Add new slide
    </button>
  );
}

function RowTool({
  label,
  danger,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        "rounded-lg p-1.5 transition-colors disabled:opacity-30",
        danger ? "hover:bg-[#fef3f2] hover:text-[#d92d20]" : "hover:bg-[#f2f4f7] hover:text-ink",
      )}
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
              className="h-full w-full rounded-xl border border-[#e4e7ec] px-4 py-3 text-left hover:border-black/30 hover:bg-[#f5f7fa]"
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
