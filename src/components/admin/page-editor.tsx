"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  History,
  ImageIcon,
  Monitor,
  Plus,
  Settings2,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  blankSection,
  getPage,
  publishPage,
  savePageSettings,
  type PageVersion,
  type Section,
  type SectionField,
  type SitePage,
} from "@/lib/admin/pages";
import { DEMO } from "@/lib/admin/demo";
import { AdminApiError } from "@/lib/admin/api";
import {
  discardLiveDraft,
  getLiveVersionSections,
  publishLive,
  restoreLive,
  saveLiveDraft,
  saveLiveSeo,
} from "@/lib/admin/pages-live";
import {
  Button,
  Card,
  Dialog,
  Field,
  LoadState,
  PageHeader,
  Segmented,
  StatusPill,
  errorText,
  fmtAgo,
  fmtDayTime,
  inputClass,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const PARENTS: Record<string, [string, string]> = {
  "practice-area": ["Practice Areas", "/admin/practice-areas/"],
  person: ["Our People", "/admin/people/"],
  legal: ["Terms & Privacy", "/admin/legal/"],
};

const sectionText = (s: Section) =>
  JSON.stringify([s.title, s.state, s.fields, s.slides]);

/** A save that lost a race gets a plain explanation instead of the API's message. */
function saveError(e: unknown) {
  if (e instanceof AdminApiError && e.isConflict)
    return "Someone else saved this page while you were editing. Reload to see their changes, then make yours again.";
  return errorText(e);
}

/** Things the accessibility check flags before publishing. */
export function accessibilityIssues(sections: Section[]) {
  const out: string[] = [];
  for (const s of sections) {
    if (s.state === "hidden") continue;
    const all = [
      ...s.fields,
      ...(s.slides ?? []).flatMap((sl) =>
        sl.fields.map((x) => ({ ...x, label: `${sl.title} · ${x.label}` })),
      ),
    ];
    for (const x of all) {
      if (x.max && x.value.length > x.max)
        out.push(
          `${s.title}: “${x.label}” is ${x.value.length} characters (keep it under ${x.max}).`,
        );
      if (x.key === "alt" && !x.value.trim())
        out.push(`${s.title}: an image has no alt text.`);
      if (x.key === "headline" && !x.value.trim())
        out.push(`${s.title}: the headline is empty.`);
      if (x.type === "link" && /click here|read more$/i.test(x.value))
        out.push(`${s.title}: “${x.value}” doesn't say where the link goes.`);
    }
  }
  return out;
}

/** The editor for any website page: a stack of section cards, each opening the section editor with a live preview. */
export function PageEditor({ id }: { id: string }) {
  const { data, error, loading, reload } = useAsync(
    () => getPage(id),
    [id],
    `page:${id}`,
  );
  const [sections, setSections] = useState<Section[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [openSlide, setOpenSlide] = useState(0);
  const [dialog, setDialog] = useState<
    null | "publish" | "settings" | "history" | "preview"
  >(null);
  const [toast, show] = useToast();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) setSections(structuredClone(data.sections));
  }, [data]);

  /** Runs a save; on any error shows it (a conflict explains itself) and keeps the editor's changes. */
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      show(done);
      reload();
      return true;
    } catch (e) {
      show(saveError(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const dirty = useMemo(
    () =>
      !!data &&
      !!sections &&
      JSON.stringify(sections) !== JSON.stringify(data.sections),
    [data, sections],
  );
  useLeaveGuard(dirty);

  if (!data || !sections)
    return (
      <LoadState
        loading={loading}
        error={
          error ??
          (!loading && !data ? new Error("That page doesn't exist.") : null)
        }
        onRetry={reload}
        label="this page"
      />
    );

  const parent = PARENTS[data.kind];
  const editing = open ? sections.find((s) => s.id === open) : null;
  const changedTitles = sections.filter((s) => {
    const before = data.sections.find((b) => b.id === s.id);
    return !before || sectionText(before) !== sectionText(s);
  });
  const removed = data.sections.filter(
    (b) => !sections.some((s) => s.id === b.id),
  );

  const move = (i: number, d: -1 | 1) => {
    const next = [...sections];
    const [s] = next.splice(i, 1);
    next.splice(i + d, 0, s!);
    setSections(next);
  };
  const patch = (sid: string, p: Partial<Section>) =>
    setSections(sections.map((s) => (s.id === sid ? { ...s, ...p } : s)));

  return (
    <div>
      <nav className="mb-3 text-sm text-stone">
        Website ›{" "}
        {parent ? (
          <Link href={parent[1]} className="hover:text-ink">
            {parent[0]}
          </Link>
        ) : (
          data.title
        )}
        {parent && <> › {data.title}</>}
      </nav>
      <PageHeader
        title={data.title}
        chip={
          <StatusPill
            tone={
              data.status === "live"
                ? "dot"
                : data.status === "scheduled"
                  ? "amber"
                  : "outline"
            }
          >
            {data.status === "live"
              ? "Live"
              : data.status === "scheduled"
                ? "Scheduled"
                : "Draft"}
          </StatusPill>
        }
        meta={
          <>
            spaajibade.com{data.path === "/" ? "" : data.path} ·{" "}
            {data.status === "scheduled" && data.scheduledFor
              ? `Publishes ${fmtDayTime(data.scheduledFor)}`
              : `Published ${fmtAgo(data.publishedAt)} by ${data.publishedBy}`}
            {(dirty || data.hasDraft) && (
              <span className="ml-2 font-medium text-amber-700">
                · {dirty ? "Unsaved changes" : "Draft not published yet"}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button onClick={() => setDialog("settings")}>
              <Settings2 className="size-4" aria-hidden /> Page settings
            </Button>
            <Button onClick={() => setDialog("history")}>
              <History className="size-4" aria-hidden /> Version history
            </Button>
            <Button onClick={() => setDialog("preview")}>
              <Eye className="size-4" aria-hidden /> Preview
            </Button>
            {data.hasDraft && !dirty && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  window.confirm(
                    "Discard the saved draft? The live page stays as it is.",
                  ) && run(() => discardLiveDraft(data), "Draft discarded.")
                }
              >
                Discard draft
              </Button>
            )}
            {!DEMO && dirty && (
              <Button
                disabled={busy}
                onClick={() =>
                  run(
                    () => saveLiveDraft(data, sections),
                    "Saved as a draft. The live site hasn't changed.",
                  )
                }
              >
                Save draft
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => setDialog("publish")}
              disabled={!dirty && !data.hasDraft}
            >
              Publish
            </Button>
          </>
        }
      />

      <ol className="mt-7 space-y-3">
        {sections.map((s, i) => (
          <li
            key={s.id}
            className={cn(
              "rounded-xl border bg-white",
              s.slides ? "border-black/10 bg-black/[0.02]" : "border-black/10",
              s.state === "hidden" && "opacity-60",
            )}
          >
            <div className="flex items-center gap-3 px-4 pt-3">
              <span className="text-xs tabular-nums text-stone">
                {String(i + 1).padStart(2, "0")}
              </span>
              <button
                type="button"
                disabled={!!s.shared}
                onClick={() => setOpen(s.id)}
                className="min-w-0 flex-1 text-left text-[15px] disabled:cursor-default enabled:hover:underline"
              >
                <span className="font-semibold">{s.title}</span>{" "}
                <span className="text-stone">{s.summary}</span>
              </button>
              {s.shared ? (
                <Link
                  href={`/admin/blocks/${s.shared}/`}
                  className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium hover:bg-black/10"
                >
                  Shared · edit block
                </Link>
              ) : s.automatic ? (
                <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium">
                  Automatic
                </span>
              ) : (
                <StatusPill
                  tone={
                    s.state === "live"
                      ? "dot"
                      : s.state === "draft"
                        ? "amber"
                        : "outline"
                  }
                >
                  {s.state === "live"
                    ? "Live"
                    : s.state === "draft"
                      ? "Draft"
                      : "Hidden"}
                </StatusPill>
              )}
              {!data.fixedLayout && (
                <span className="flex items-center text-stone">
                  <IconButton
                    label="Move up"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </IconButton>
                  <IconButton
                    label="Move down"
                    disabled={i === sections.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </IconButton>
                  <IconButton
                    label={
                      s.state === "hidden"
                        ? `Show ${s.title}`
                        : `Hide ${s.title}`
                    }
                    onClick={() =>
                      patch(s.id, {
                        state: s.state === "hidden" ? "live" : "hidden",
                      })
                    }
                  >
                    {s.state === "hidden" ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </IconButton>
                  {!s.shared && !s.automatic && (
                    <IconButton
                      label={`Remove ${s.title}`}
                      onClick={() =>
                        setSections(sections.filter((x) => x.id !== s.id))
                      }
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  )}
                </span>
              )}
            </div>
            {s.slides ? (
              <div className="grid gap-3 p-4 sm:grid-cols-4">
                {s.slides.map((sl, n) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => (setOpenSlide(n), setOpen(s.id))}
                    className="overflow-hidden rounded-lg border border-black/10 bg-white text-left hover:border-black/30"
                  >
                    <span className="flex items-center justify-between px-3 py-2 text-sm font-medium">
                      Slide {n + 1}
                      <StatusPill
                        tone={
                          sl.state === "live"
                            ? "dot"
                            : sl.state === "draft"
                              ? "amber"
                              : "outline"
                        }
                      >
                        {sl.state === "live"
                          ? "Live"
                          : sl.state === "draft"
                            ? "Draft"
                            : "Hidden"}
                      </StatusPill>
                    </span>
                    <Wire look="hero" dark src={imageOf(sl.fields)} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    patch(s.id, {
                      slides: [
                        ...s.slides!,
                        {
                          id: `new-${Date.now()}`,
                          title: "New slide",
                          state: "draft",
                          fields: s.slides![0]!.fields.map((x) => ({
                            ...x,
                            value: "",
                          })),
                        },
                      ],
                    });
                    setOpenSlide(s.slides!.length);
                    setOpen(s.id);
                  }}
                  className="flex min-h-32 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-black/20 text-sm text-stone hover:border-black/40 hover:text-ink"
                >
                  <Plus className="size-4" aria-hidden /> Add slide
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!!s.shared || !!s.automatic}
                onClick={() => (setOpenSlide(0), setOpen(s.id))}
                className="block w-full p-4 text-left disabled:cursor-default enabled:hover:bg-black/[0.02]"
              >
                <SectionSummary section={s} />
              </button>
            )}
          </li>
        ))}
      </ol>
      {!data.fixedLayout && (
        <button
          type="button"
          onClick={() => {
            const s = blankSection();
            setSections([...sections.slice(0, -1), s, ...sections.slice(-1)]);
            setOpen(s.id);
          }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-black/20 py-4 text-sm text-stone hover:border-black/40 hover:text-ink"
        >
          <Plus className="size-4" aria-hidden /> Add a section
        </button>
      )}

      {editing && (
        <SectionEditor
          page={data}
          section={editing}
          startSlide={openSlide}
          original={data.sections.find((b) => b.id === editing.id) ?? null}
          onClose={() => setOpen(null)}
          onSave={async (next) => {
            const all = sections.map((s) => (s.id === next.id ? next : s));
            if (DEMO) {
              patch(next.id, next);
              setOpen(null);
              show("Saved as a draft. Publish the page when it's ready.");
              return;
            }
            if (
              await run(
                () => saveLiveDraft(data, all),
                "Saved as a draft. The live site hasn't changed.",
              )
            )
              setOpen(null);
          }}
          onPublish={async (next, at) => {
            const all = sections.map((s) => (s.id === next.id ? next : s));
            const note = `${next.title} changed`;
            if (DEMO) await publishPage(data.id, all, { by: "you", note, at });
            else
              await publishLive(data, all, { note, at }).catch((e) =>
                Promise.reject(new Error(saveError(e))),
              );
            setOpen(null);
            show(
              at
                ? `Scheduled for ${fmtDayTime(at)}.`
                : `${next.title} is live.`,
            );
            reload();
          }}
        />
      )}
      {dialog === "publish" && (
        <PublishDialog
          title={`Publish ${data.title}?`}
          changes={[
            ...changedTitles.map((s): [string, string] => [
              s.title,
              data.sections.some((b) => b.id === s.id)
                ? s.state === "hidden"
                  ? "Hidden"
                  : "Changed"
                : "New section",
            ]),
            ...removed.map((s): [string, string] => [s.title, "Removed"]),
          ]}
          issues={accessibilityIssues(sections)}
          onClose={() => setDialog(null)}
          onConfirm={async (at) => {
            const note =
              changedTitles.map((s) => s.title).join(", ") ||
              (dirty ? "Sections reordered" : "Draft published");
            if (DEMO)
              await publishPage(data.id, sections, { by: "you", note, at });
            else
              await publishLive(data, dirty ? sections : null, {
                note,
                at,
              }).catch((e) => Promise.reject(new Error(saveError(e))));
            setDialog(null);
            show(
              at
                ? `Scheduled for ${fmtDayTime(at)}.`
                : `${data.title} is live.`,
            );
            reload();
          }}
        />
      )}
      {dialog === "settings" && (
        <PageSettingsDialog
          page={data}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            show("Page settings saved.");
            reload();
          }}
        />
      )}
      {dialog === "history" && (
        <HistoryDialog
          page={data}
          current={sections}
          onClose={() => setDialog(null)}
          onRestore={async (v) => {
            if (DEMO) {
              setSections(structuredClone(v.sections));
              setDialog(null);
              show(
                `Restored the version from ${fmtDayTime(v.at)}. Publish to make it live.`,
              );
              return;
            }
            if (
              await run(
                () => restoreLive(data, v.number!),
                `The version from ${fmtDayTime(v.at)} is live again.`,
              )
            )
              setDialog(null);
          }}
        />
      )}
      {dialog === "preview" && (
        <PreviewDialog
          title={data.title}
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
  return <PageEditor id={id} />;
}

/** Asks before leaving with unpublished changes (closing the tab, reload, or a sidebar link). */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (
        !a ||
        a.target === "_blank" ||
        !a.href ||
        a.href.startsWith("javascript")
      )
        return;
      if (
        !window.confirm(
          "Leave without publishing? Your changes on this page will be lost.",
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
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

/** Grey wireframe of a section, used on cards and in the preview. */
/** The first image in a set of fields, for previews. */
const imageOf = (fields: SectionField[]) =>
  fields.find((x) => x.type === "image" && x.src)?.src;

/** An image filling its box, or nothing while there is none. */
function Pic({
  src,
  className,
  whole,
}: {
  src?: string;
  className?: string;
  whole?: boolean;
}) {
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn(
        "size-full",
        whole ? "object-contain" : "object-cover",
        className,
      )}
    />
  ) : null;
}

function Wire({
  look,
  dark,
  src,
}: {
  look: Section["look"];
  dark?: boolean;
  src?: string;
}) {
  const bar = (w: string, c = "bg-black/10") => (
    <span className={cn("block h-2.5 rounded", c)} style={{ width: w }} />
  );
  if (look === "header")
    return (
      <span className="flex items-center gap-4">
        <span className="h-4 w-14 rounded bg-ink" />
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="h-1.5 w-10 rounded bg-black/10" />
        ))}
        <span className="ml-auto h-5 w-24 rounded-full bg-ink" />
      </span>
    );
  if (dark || look === "hero" || look === "cta")
    return (
      <span
        className={cn(
          "relative flex h-24 flex-col justify-end gap-1.5 overflow-hidden rounded-md p-3",
          dark || look === "cta" || src ? "bg-ink" : "bg-black/[0.06]",
        )}
      >
        {src && (
          <>
            <Pic src={src} className="absolute inset-0" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
          </>
        )}
        {bar(
          "60%",
          dark || look === "cta" || src
            ? "relative bg-white/50"
            : "bg-black/20",
        )}
        {bar(
          "40%",
          dark || look === "cta" || src
            ? "relative bg-white/30"
            : "bg-black/10",
        )}
      </span>
    );
  if (look === "split" || look === "quote" || look === "profile")
    return (
      <span className="grid grid-cols-2 gap-4">
        <span
          className={cn(
            "block overflow-hidden rounded-md bg-black/[0.06]",
            look === "profile" ? "h-28 w-24" : "h-20",
          )}
        >
          <Pic src={src} />
        </span>
        <span className="space-y-2 pt-2">
          {bar("90%")}
          {bar("70%")}
          {bar("80%")}
        </span>
      </span>
    );
  if (look === "grid" || look === "contacts")
    return (
      <span className="grid grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="h-14 rounded-md bg-black/[0.06]" />
        ))}
      </span>
    );
  return (
    <span className="block space-y-2">
      {bar("50%", "bg-black/20")}
      {bar("95%")}
      {bar("88%")}
      {bar("70%")}
    </span>
  );
}

/** Renders a section's fields as a rough version of the live page. */
// Fields that only matter inside the editor, not worth repeating on the card.
const CARD_HIDDEN_KEYS = ["alt", "home"];

/** A short look at what a section really says, for its card on the page. */
function SectionSummary({ section }: { section: Section }) {
  const image = imageOf(section.fields);
  const texts = section.fields.filter(
    (field) =>
      (field.type === "text" ||
        field.type === "long" ||
        field.type === "link") &&
      field.value &&
      !CARD_HIDDEN_KEYS.includes(field.key),
  );
  const items = section.items ?? [];

  // The site fills this section in, but there is nothing to show for this page yet.
  if (section.items && items.length === 0 && texts.length === 0) {
    return <span className="text-sm text-stone">Nothing to show yet.</span>;
  }

  if (!image && texts.length === 0 && items.length === 0) {
    return <Wire look={section.look} />;
  }

  // A grid of people: show their faces in a row rather than a list of names.
  const withPhotos = items.filter((item) => item.image);
  if (withPhotos.length > 0) {
    const shown = withPhotos.slice(0, 12);
    const hidden = items.length - shown.length;
    return (
      <span className="flex items-center gap-2">
        {shown.map((item, index) => (
          <span
            key={index}
            title={item.title}
            className="block size-12 shrink-0 overflow-hidden rounded-full bg-black/[0.06]"
          >
            <Pic src={item.image} className="object-top" />
          </span>
        ))}
        {hidden > 0 && (
          <span className="ml-1 text-sm text-stone">+{hidden} more</span>
        )}
      </span>
    );
  }

  return (
    <span className="flex gap-4">
      {image && (
        <span className="block h-24 w-20 shrink-0 overflow-hidden rounded-md bg-black/[0.06]">
          <Pic src={image} />
        </span>
      )}
      <span className="block min-w-0 flex-1 space-y-1.5 text-sm">
        {texts.slice(0, 4).map((field) => (
          <span key={field.key} className="flex gap-3">
            <span className="w-28 shrink-0 text-stone">{field.label}</span>
            <span
              className={cn(
                "min-w-0",
                field.type === "long" ? "line-clamp-2" : "truncate",
              )}
            >
              {field.value}
            </span>
          </span>
        ))}
        {items.slice(0, 4).map((item, index) => (
          <span key={index} className="flex gap-3">
            <span className="min-w-0 truncate font-medium">{item.title}</span>
            {item.text && (
              <span className="min-w-0 flex-1 truncate text-stone">
                {item.text.split("\n")[0]}
              </span>
            )}
          </span>
        ))}
      </span>
    </span>
  );
}

// Short facts shown as "Label  value" rows under the text, like the contact block on a profile.
const DETAIL_KEYS = ["areas", "email", "linkedin", "phone", "address"];

/** Content the site fills in by itself, such as recent insights or the offices in the footer. */
function ItemsPreview({ section }: { section: Section }) {
  const items = section.items ?? [];
  const hasPhotos = items.some((item) => item.image);

  if (hasPhotos) {
    return (
      <div className="rounded-xl border border-black/10 bg-white p-6">
        <p className="mb-4 text-xs text-stone">{section.title}</p>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {items.map((item, index) => (
            <li key={index}>
              <div className="aspect-[4/5] overflow-hidden rounded-lg bg-[#e9ecef]">
                <Pic src={item.image} className="object-top" />
              </div>
              <p className="mt-2 text-sm font-medium">{item.title}</p>
              {item.text && <p className="text-xs text-stone">{item.text}</p>}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-black/10 bg-white p-6">
      <p className="mb-4 text-xs text-stone">{section.title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-stone">Nothing to show yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3">
          {items.map((item, index) => (
            <li key={index} className="rounded-lg bg-black/[0.03] p-4">
              <p className="line-clamp-3 text-sm font-medium">{item.title}</p>
              {item.text && (
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs leading-5 text-stone">
                  {item.text}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LivePreview({
  section,
  phone,
  slide: shown,
  onSlide,
}: {
  section: Section;
  phone?: boolean;
  slide?: number;
  onSlide?: (n: number) => void;
}) {
  const [own, setOwn] = useState(0);
  const slide = shown ?? own;
  const setSlide = onSlide ?? setOwn;
  const fields = section.slides
    ? (section.slides[slide]?.fields ?? [])
    : section.fields;
  const v = (k: string) => fields.find((x) => x.key === k)?.value ?? "";
  const dark =
    !!section.slides || section.look === "hero" || section.look === "cta";
  const img = fields.find((x) => x.type === "image");
  const behind = dark && !!img?.src;
  const details = fields.filter(
    (field) => DETAIL_KEYS.includes(field.key) && field.value,
  );
  return (
    <div className={cn("mx-auto", phone ? "w-[300px]" : "w-full")}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl",
          dark ? "bg-[#1f2328] text-white" : "border border-black/10 bg-white",
        )}
      >
        {behind && (
          <>
            <Pic src={img.src} className="absolute inset-0" />
            <span
              className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10"
              aria-hidden
            />
          </>
        )}
        <div
          className={cn(
            "relative p-6",
            phone && "p-5",
            behind && (phone ? "min-h-[320px]" : "min-h-[300px]"),
            behind && "flex flex-col justify-end",
          )}
        >
          {v("label") && (
            <p className="text-xs uppercase opacity-70">{v("label")}</p>
          )}
          {v("role") && <p className="text-sm opacity-70">{v("role")}</p>}
          <p
            className={cn(
              "font-semibold leading-tight",
              phone ? "text-xl" : "text-[28px]",
            )}
          >
            {v("headline") ||
              v("name") ||
              [v("honorific"), v("firstName"), v("lastName")]
                .filter(Boolean)
                .join(" ") ||
              section.title}
          </p>
          {(v("paragraph") ||
            v("intro") ||
            v("text") ||
            v("quote") ||
            v("bio")) && (
            <p className="mt-3 whitespace-pre-line text-sm leading-6 opacity-80">
              {v("paragraph") ||
                v("intro") ||
                v("text") ||
                v("quote") ||
                v("bio")}
            </p>
          )}
          {details.length > 0 && (
            <dl className="mt-4 space-y-1 text-sm">
              {details.map((field) => (
                <div key={field.key} className="flex gap-3">
                  <dt className="w-32 shrink-0 opacity-60">{field.label}</dt>
                  <dd className="min-w-0 break-words">{field.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {fields
            .filter((x) => x.type === "list" && x.value)
            .map((x) => (
              <ul key={x.key} className="mt-3 list-disc pl-5 text-sm leading-6">
                {x.value.split("\n").map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            ))}
          <div className="mt-4 flex flex-wrap gap-2">
            {fields
              .filter((x) => x.type === "link" && x.value)
              .map((x, i) => (
                <span
                  key={x.key}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-xs font-medium",
                    i === 0
                      ? dark
                        ? "bg-white text-ink"
                        : "bg-ink text-white"
                      : "border border-current",
                  )}
                >
                  {x.value.split("→")[0]?.trim()}
                </span>
              ))}
          </div>
        </div>
        {img &&
          !behind &&
          (img.src ? (
            <div
              className={cn(
                "relative",
                section.look === "profile"
                  ? phone
                    ? "h-80 bg-[#e9ecef]"
                    : "h-96 bg-[#e9ecef]"
                  : phone
                    ? "h-44"
                    : "h-64",
              )}
            >
              {/* Portraits are shown whole, not cropped to a strip. */}
              <Pic
                src={img.src}
                className="absolute inset-0"
                whole={section.look === "profile"}
              />
            </div>
          ) : (
            <div
              className={cn(
                "flex h-28 items-center justify-center gap-2 text-xs",
                dark ? "bg-white/10" : "bg-black/[0.04] text-stone",
              )}
            >
              <ImageIcon className="size-4" aria-hidden />{" "}
              {img.value.split(" · ")[0] || "No image"}
            </div>
          ))}
      </div>
      {section.slides && (
        <div className="mt-3 flex items-center justify-center gap-3 text-sm text-stone">
          <button
            type="button"
            onClick={() => setSlide(Math.max(0, slide - 1))}
            aria-label="Previous slide"
            className="px-2 rounded-md hover:bg-black/[0.05] hover:text-ink"
          >
            ‹
          </button>
          Slide {slide + 1} of {section.slides.length}
          <button
            type="button"
            onClick={() =>
              setSlide(Math.min(section.slides!.length - 1, slide + 1))
            }
            aria-label="Next slide"
            className="px-2 rounded-md hover:bg-black/[0.05] hover:text-ink"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

function FieldInput({
  field,
  onChange,
}: {
  field: SectionField;
  onChange: (v: string) => void;
}) {
  const over = field.max && field.value.length > field.max;
  return (
    <Field
      label={field.label}
      hint={
        field.type === "list"
          ? "One item per line."
          : field.type === "link"
            ? "Button text → address"
            : field.hint
      }
    >
      {field.type === "long" || field.type === "list" ? (
        <textarea
          rows={field.type === "list" ? 4 : 4}
          value={field.value}
          onChange={(e) => onChange(e.target.value)}
          className={textareaClass}
        />
      ) : field.type === "image" ? (
        <span className="flex items-center gap-3 rounded-lg border border-black/15 bg-white p-2">
          <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded bg-black/[0.06]">
            {field.src ? (
              <Pic src={field.src} />
            ) : (
              <ImageIcon className="size-4 text-stone" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm">
            {field.value || "No image"}
          </span>
          <Link
            href="/admin/media/"
            className="px-2 text-sm font-medium underline hover:opacity-70"
          >
            Replace
          </Link>
        </span>
      ) : (
        <input
          value={field.value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      )}
      {field.max && (
        <span
          className={cn(
            "mt-1 block text-right text-xs",
            over ? "text-danger" : "text-stone",
          )}
        >
          {field.value.length} / {field.max}
        </span>
      )}
    </Field>
  );
}

/** Full-screen section editor: live preview on the left, fields on the right, Discard / Save draft / Publish at the bottom. */
function SectionEditor({
  page,
  section,
  startSlide,
  original,
  onClose,
  onSave,
  onPublish,
}: {
  page: SitePage;
  section: Section;
  startSlide: number;
  original: Section | null;
  onClose: () => void;
  onSave: (s: Section) => void | Promise<void>;
  onPublish: (s: Section, at?: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Section>(() => structuredClone(section));
  const [phone, setPhone] = useState(false);
  const [slide, setSlide] = useState(() =>
    Math.min(startSlide, (section.slides?.length ?? 1) - 1),
  );
  const [confirm, setConfirm] = useState(false);
  const dirty = sectionText(draft) !== sectionText(section);
  useLeaveGuard(dirty);

  const close = useCallback(() => {
    if (
      dirty &&
      !window.confirm(
        "Leave without saving? Your changes to this section will be lost.",
      )
    )
      return;
    onClose();
  }, [dirty, onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !confirm && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close, confirm]);

  const setField = (key: string, value: string) => {
    if (draft.slides) {
      setDraft({
        ...draft,
        slides: draft.slides.map((sl, i) =>
          i === slide
            ? {
                ...sl,
                fields: sl.fields.map((x) =>
                  x.key === key ? { ...x, value } : x,
                ),
              }
            : sl,
        ),
      });
    } else
      setDraft({
        ...draft,
        fields: draft.fields.map((x) => (x.key === key ? { ...x, value } : x)),
      });
  };
  const fields = draft.slides
    ? (draft.slides[slide]?.fields ?? [])
    : draft.fields;
  const before = original
    ? original.slides
      ? (original.slides[slide]?.fields ?? [])
      : original.fields
    : [];
  const changes = fields
    .filter((x) => before.find((b) => b.key === x.key)?.value !== x.value)
    .map((x): [string, string] => [
      x.label,
      x.value.slice(0, 120) || "(empty)",
    ]);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[#f6f5f2]"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${draft.title}`}
    >
      <header className="flex items-center justify-between border-b border-black/10 bg-white px-6 py-3">
        <div>
          <p className="text-xs text-stone">
            {page.title} · {draft.slides ? "Hero carousel" : `Section`}
          </p>
          <h2 className="text-lg font-semibold">
            {draft.slides
              ? (draft.slides[slide]?.title ?? draft.title)
              : draft.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="p-1 text-stone hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </header>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[1fr_440px]">
        <div className="overflow-y-auto p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-stone">
              Live preview
            </span>
            <Segmented
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "phone", label: "Phone" },
              ]}
              value={phone ? "phone" : "desktop"}
              onChange={(v) => setPhone(v === "phone")}
            />
          </div>
          <LivePreview
            section={draft}
            phone={phone}
            slide={slide}
            onSlide={setSlide}
          />
          <p className="mt-3 flex items-center justify-center gap-1 text-xs text-stone">
            {phone ? (
              <Smartphone className="size-3.5" aria-hidden />
            ) : (
              <Monitor className="size-3.5" aria-hidden />
            )}{" "}
            Updates as you type
          </p>
        </div>
        <div className="space-y-5 overflow-y-auto border-l border-black/10 bg-white p-6">
          {draft.slides && (
            <Field label="Slide">
              <select
                value={slide}
                onChange={(e) => setSlide(Number(e.target.value))}
                className={inputClass}
              >
                {draft.slides.map((sl, i) => (
                  <option key={sl.id} value={i}>
                    Slide {i + 1} · {sl.title}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {!draft.slides && (
            <Field
              label="Section name"
              hint="Only you see this, on the page's list of sections."
            >
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className={inputClass}
              />
            </Field>
          )}
          {fields.map((x) => (
            <FieldInput
              key={x.key}
              field={x}
              onChange={(v) => setField(x.key, v)}
            />
          ))}
          {draft.slides && (
            <Card title="Carousel">
              {draft.fields.map((x) => (
                <label
                  key={x.key}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  {x.label}
                  <input
                    value={x.value}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        fields: draft.fields.map((y) =>
                          y.key === x.key ? { ...y, value: e.target.value } : y,
                        ),
                      })
                    }
                    className="h-8 w-20 rounded border border-black/15 px-2 text-right"
                  />
                </label>
              ))}
              <div className="flex gap-2 px-4 py-3">
                <Button
                  onClick={() =>
                    setDraft({
                      ...draft,
                      slides: draft.slides!.map((sl, i) =>
                        i === slide
                          ? {
                              ...sl,
                              state: sl.state === "hidden" ? "live" : "hidden",
                            }
                          : sl,
                      ),
                    })
                  }
                >
                  {draft.slides[slide]?.state === "hidden"
                    ? "Show this slide"
                    : "Hide this slide"}
                </Button>
                <Button
                  disabled={draft.slides.length < 2}
                  onClick={() => {
                    setDraft({
                      ...draft,
                      slides: draft.slides!.filter((_, i) => i !== slide),
                    });
                    setSlide(0);
                  }}
                >
                  Remove slide
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
      <footer className="flex items-center justify-between border-t border-black/10 bg-white px-6 py-3">
        <span className="text-sm text-stone">
          {dirty
            ? "● Unsaved changes"
            : `Published ${fmtAgo(page.publishedAt)} by ${page.publishedBy}`}
        </span>
        <span className="flex gap-2">
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => setDraft(structuredClone(section))}
          >
            Discard
          </Button>
          <Button
            disabled={!dirty}
            onClick={() =>
              onSave({
                ...draft,
                state: draft.state === "hidden" ? "hidden" : "draft",
              })
            }
          >
            Save draft
          </Button>
          <Button
            variant="primary"
            disabled={!dirty && section.state !== "draft"}
            onClick={() => setConfirm(true)}
          >
            Publish
          </Button>
        </span>
      </footer>
      {confirm && (
        <PublishDialog
          title={`Publish ${draft.slides ? (draft.slides[slide]?.title ?? draft.title) : draft.title}?`}
          changes={changes}
          issues={accessibilityIssues([draft])}
          onClose={() => setConfirm(false)}
          onConfirm={(at) =>
            onPublish(
              {
                ...draft,
                state: draft.state === "hidden" ? "hidden" : "live",
                slides: draft.slides?.map((sl) => ({
                  ...sl,
                  state: sl.state === "draft" ? "live" : sl.state,
                })),
              },
              at,
            )
          }
        />
      )}
    </div>
  );
}

/** Publish now or schedule, with the accessibility check's findings above the button. */
export function PublishDialog({
  title,
  changes,
  issues,
  onClose,
  onConfirm,
}: {
  title: string;
  changes: [string, string][];
  issues: string[];
  onClose: () => void;
  onConfirm: (at?: string) => Promise<void>;
}) {
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    d.setHours(9, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onConfirm(
        when === "later" ? new Date(at).toISOString() : undefined,
      );
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy} onClick={go}>
            {when === "now" ? "Publish now" : "Schedule"}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">
        Visitors see it as soon as it&apos;s published. You can go back to the
        old version from Version history.
      </p>
      {changes.length > 0 && (
        <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-black/10">
          {changes.map(([k, v], i) => (
            <div key={i} className="px-4 py-2.5 text-sm">
              <span className="block font-medium">{k}</span>
              <span className="line-clamp-2 text-stone">{v}</span>
            </div>
          ))}
        </div>
      )}
      <div
        className={cn(
          "mt-4 rounded-xl px-4 py-3 text-sm",
          issues.length ? "bg-amber-50 text-amber-900" : "bg-black/[0.03]",
        )}
      >
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck className="size-4" aria-hidden /> Accessibility check ·{" "}
          {issues.length ? `${issues.length} to look at` : "nothing to fix"}
        </p>
        {issues.length > 0 && (
          <ul className="mt-1.5 list-disc pl-6 text-[13px] leading-5">
            {issues.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm font-medium">When</span>
        <Segmented
          options={[
            { value: "now", label: "Now" },
            { value: "later", label: "Schedule" },
          ]}
          value={when}
          onChange={setWhen}
        />
      </div>
      {when === "later" && (
        <input
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
          className={cn(inputClass, "mt-3")}
          aria-label="Publish at"
        />
      )}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}

function PageSettingsDialog({
  page,
  onClose,
  onSaved,
}: {
  page: SitePage;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(page.title);
  const [path, setPath] = useState(page.path);
  const [description, setDescription] = useState(page.description);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog
      title="Page settings"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              (DEMO
                ? savePageSettings(page.id, {
                    title: title.trim() || page.title,
                    path,
                    description,
                  })
                : saveLiveSeo(page, { title: title.trim(), description })
              )
                .then(onSaved)
                .catch((e) => setErr(saveError(e)))
            }
          >
            Save
          </Button>
        </>
      }
    >
      <Field
        label={DEMO ? "Page title" : "Title in search results"}
        hint={DEMO ? undefined : "Leave empty to use the page's name."}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field
        label="Address"
        hint={
          !DEMO || page.path === "/"
            ? "This page's address is fixed."
            : "Changing it adds a redirect from the old address."
        }
      >
        <input
          value={path}
          disabled={!DEMO || page.path === "/"}
          onChange={(e) => setPath(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field
        label="Description for search and link previews"
        hint={`${description.length} / 160`}
      >
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={textareaClass}
        />
      </Field>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}

/** Lists published versions; pick one to compare with what you have now, then restore it if you want. */
function HistoryDialog({
  page,
  current,
  onClose,
  onRestore,
}: {
  page: SitePage;
  current: Section[];
  onClose: () => void;
  onRestore: (v: PageVersion) => void;
}) {
  const [pick, setPickRaw] = useState<PageVersion | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const setPick = (v: PageVersion | null) => {
    setLoadErr(null);
    if (!v || DEMO || v.sections.length || v.number === undefined)
      return setPickRaw(v);
    getLiveVersionSections(page.id, v.number)
      .then((sections) => setPickRaw({ ...v, sections }))
      .catch((e) => (setPickRaw(v), setLoadErr(errorText(e))));
  };
  const diff = useMemo(() => {
    if (!pick) return [];
    const rows: { section: string; field: string; was: string; now: string }[] =
      [];
    for (const s of current) {
      const old = pick.sections.find((o) => o.id === s.id);
      if (!old) {
        rows.push({
          section: s.title,
          field: "Section",
          was: "(not there)",
          now: "Added",
        });
        continue;
      }
      for (const x of s.fields) {
        const was = old.fields.find((o) => o.key === x.key)?.value ?? "";
        if (was !== x.value)
          rows.push({ section: s.title, field: x.label, was, now: x.value });
      }
      (s.slides ?? []).forEach((sl, n) => {
        const was = old.slides?.find((o) => o.id === sl.id);
        if (!was)
          return rows.push({
            section: s.title,
            field: `Slide ${n + 1}`,
            was: "(not there)",
            now: "Added",
          });
        for (const x of sl.fields) {
          const v = was.fields.find((o) => o.key === x.key)?.value ?? "";
          if (v !== x.value)
            rows.push({
              section: `${s.title} · Slide ${n + 1}`,
              field: x.label,
              was: v,
              now: x.value,
            });
        }
      });
      if (old.state !== s.state)
        rows.push({
          section: s.title,
          field: "Shown",
          was: old.state,
          now: s.state,
        });
    }
    for (const o of pick.sections)
      if (!current.some((s) => s.id === o.id))
        rows.push({
          section: o.title,
          field: "Section",
          was: "There",
          now: "(removed)",
        });
    return rows;
  }, [pick, current]);

  return (
    <Dialog
      title={pick ? `Compare with ${fmtDayTime(pick.at)}` : "Version history"}
      onClose={onClose}
      wide
      footer={
        pick ? (
          <>
            <Button variant="ghost" onClick={() => setPick(null)}>
              Back
            </Button>
            <Button variant="primary" onClick={() => onRestore(pick)}>
              {DEMO ? "Restore this version" : "Restore and publish"}
            </Button>
          </>
        ) : undefined
      }
    >
      {!pick ? (
        page.versions.length ? (
          <ul className="divide-y divide-black/[0.06] rounded-xl border border-black/10">
            {page.versions.map((v, i) => (
              <li
                key={v.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span>
                  <span className="block font-medium">
                    {fmtDayTime(v.at)}{" "}
                    {i === 0 && (
                      <span className="ml-1 text-xs font-normal text-stone">
                        · live now
                      </span>
                    )}
                  </span>
                  <span className="text-stone">
                    {v.by} · {v.note}
                  </span>
                </span>
                <Button onClick={() => setPick(v)}>Compare</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone">No published versions yet.</p>
        )
      ) : loadErr ? (
        <p className="text-sm text-danger">{loadErr}</p>
      ) : diff.length === 0 ? (
        <p className="text-sm text-stone">
          This version is the same as what you have now.
        </p>
      ) : (
        <ul className="space-y-3">
          {diff.map((d, i) => (
            <li
              key={i}
              className="rounded-xl border border-black/10 p-3 text-sm"
            >
              <p className="font-medium">
                {d.section} · {d.field}
              </p>
              <p className="mt-1.5 rounded bg-red-50 px-2 py-1 text-red-900 line-through decoration-red-300">
                {d.was || "(empty)"}
              </p>
              <p className="mt-1 rounded bg-green-50 px-2 py-1 text-green-900">
                {d.now || "(empty)"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function PreviewDialog({
  title,
  sections,
  onClose,
}: {
  title: string;
  sections: Section[];
  onClose: () => void;
}) {
  const [phone, setPhone] = useState(false);
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#f6f5f2]"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${title}`}
    >
      <header className="flex items-center justify-between border-b border-black/10 bg-white px-6 py-3">
        <h2 className="text-lg font-semibold">Preview · {title}</h2>
        <span className="flex items-center gap-3">
          <Segmented
            options={[
              { value: "desktop", label: "Desktop" },
              { value: "phone", label: "Phone" },
            ]}
            value={phone ? "phone" : "desktop"}
            onChange={(v) => setPhone(v === "phone")}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1 text-stone hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </span>
      </header>
      <div className="flex-1 overflow-y-auto p-6">
        <div
          className={cn(
            "mx-auto space-y-3",
            phone ? "w-[320px]" : "max-w-[900px]",
          )}
        >
          {sections
            .filter((s) => s.state !== "hidden")
            .map((s) =>
              s.items ? (
                <ItemsPreview key={s.id} section={s} />
              ) : s.shared || s.automatic || !s.fields.length ? (
                <div
                  key={s.id}
                  className="rounded-xl border border-black/10 bg-white p-4"
                >
                  <p className="mb-3 text-xs text-stone">{s.title}</p>
                  <Wire look={s.look} src={imageOf(s.fields)} />
                </div>
              ) : (
                <LivePreview key={s.id} section={s} phone={phone} />
              ),
            )}
        </div>
      </div>
    </div>
  );
}
