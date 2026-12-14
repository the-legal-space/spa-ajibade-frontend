"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { fieldText } from "@/lib/admin/fields";
import type { Section, SectionField, SitePage } from "@/lib/admin/pages";
import { sectionText } from "@/lib/admin/sections";
import { FieldInput, FieldList } from "@/components/admin/field-input";
import {
  PublishDialog,
  accessibilityIssues,
  useLeaveGuard,
} from "@/components/admin/page-dialogs";
import { LivePreview } from "@/components/admin/page-preview";
import { Button, Field, Segmented, inputClass } from "@/components/admin/ui";

type Change = Partial<SectionField>;

/** Full-screen section editor: a live preview on the left, the fields on the right. */
export function SectionEditor({
  page,
  section,
  startSlide,
  original,
  canPublish,
  otherChanges,
  onClose,
  onSave,
  onPublish,
  nextLabel,
  onNext,
  onPublishSuccess,
  onPublishError,
}: {
  page: SitePage;
  section: Section;
  startSlide: number;
  /** The section as it was last saved. */
  original: Section | null;
  canPublish: boolean;
  /** Other changes on the page go live with this one. */
  otherChanges: boolean;
  onClose: () => void;
  onSave: (section: Section) => Promise<void>;
  onPublish: (section: Section, at?: string) => Promise<void>;
  nextLabel?: string;
  onNext?: () => void;
  onPublishSuccess?: () => void;
  onPublishError?: (message: string) => void;
}) {
  const [draft, setDraft] = useState<Section>(() => structuredClone(section));
  const [phone, setPhone] = useState(false);
  const [slide, setSlide] = useState(startSlide);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = sectionText(draft) !== sectionText(section);
  useLeaveGuard(dirty);

  const close = useCallback(() => {
    const question =
      "Leave without saving? Your changes to this section will be lost.";
    if (!dirty || window.confirm(question)) onClose();
  }, [dirty, onClose]);

  const slides = draft.slides ?? [];
  const current = slides[slide];
  const fields = current ? current.fields : draft.fields;
  const title = current ? `Slide ${slide + 1}` : draft.title;

  const setFields = (next: SectionField[]) =>
    setDraft(
      current
        ? {
            ...draft,
            slides: slides.map((s, i) =>
              i === slide ? { ...s, fields: next } : s,
            ),
          }
        : { ...draft, fields: next },
    );
  const setField = (key: string, change: Change) =>
    setFields(fields.map((f) => (f.key === key ? { ...f, ...change } : f)));

  function moveSlide(by: number) {
    const next = [...slides];
    const [moved] = next.splice(slide, 1);
    next.splice(slide + by, 0, moved!);
    setDraft({ ...draft, slides: next });
    setSlide(slide + by);
  }

  async function save() {
    setBusy(true);
    try {
      await onSave(draft);
    } finally {
      setBusy(false);
    }
  }

  async function saveAndNext() {
    setBusy(true);
    try {
      await onSave(draft);
      onNext?.();
    } finally {
      setBusy(false);
    }
  }

  const before = original?.slides
    ? (original.slides.find((s) => s.id === current?.id)?.fields ?? [])
    : (original?.fields ?? []);
  const changes = fields
    .filter((f) => before.find((b) => b.key === f.key)?.value !== f.value)
    .map((f): [string, string] => [
      f.label,
      fieldText(f).slice(0, 120) || "(empty)",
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
            {current ? `${page.title} · ${draft.title}` : page.title}
          </p>
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="rounded-md p-1 text-stone hover:bg-black/[0.05] hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </header>
      <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1fr_460px] lg:overflow-visible">
        <div className="p-6 lg:overflow-y-auto">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm text-stone">
              Preview. Updates as you type
            </span>
            <Segmented
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "phone", label: "Phone" },
              ]}
              value={phone ? "phone" : "desktop"}
              onChange={(value) => setPhone(value === "phone")}
            />
          </div>
          <LivePreview
            section={draft}
            phone={phone}
            slide={slide}
            onSlide={setSlide}
          />
        </div>
        <div className="space-y-5 border-l border-black/10 bg-white p-6 lg:overflow-y-auto">
          {current && (
            <SlideControls
              slides={slides}
              slide={slide}
              onSlide={setSlide}
              onMove={moveSlide}
              onHide={() =>
                setDraft({
                  ...draft,
                  slides: slides.map((s, i) =>
                    i === slide
                      ? {
                          ...s,
                          state: s.state === "hidden" ? "live" : "hidden",
                        }
                      : s,
                  ),
                })
              }
              onRemove={() => {
                setDraft({
                  ...draft,
                  slides: slides.filter((_, i) => i !== slide),
                });
                setSlide(0);
              }}
            />
          )}
          {fields.map((field) => (
            <FieldInput
              key={`${current?.id ?? ""}${field.key}`}
              field={field}
              onChange={(change) => setField(field.key, change)}
            />
          ))}
          {current && draft.fields.length > 0 && (
            <details className="rounded-xl border border-black/10">
              <summary className="cursor-pointer px-4 py-3 text-sm font-semibold hover:bg-black/[0.02]">
                How the carousel moves
              </summary>
              <div className="border-t border-black/[0.06] p-4">
                <FieldList
                  fields={draft.fields}
                  onChange={(next) => setDraft({ ...draft, fields: next })}
                />
              </div>
            </details>
          )}
        </div>
      </div>
      <footer className="flex items-center justify-between gap-4 border-t border-black/10 bg-white px-6 py-3">
        <span className="text-sm text-stone">
          {dirty ? "Unsaved changes" : "No unsaved changes"}
        </span>
        <span className="flex gap-2">
          <Button
            variant="ghost"
            disabled={!dirty || busy}
            onClick={() => {
              setDraft(structuredClone(section));
              setSlide(Math.min(startSlide, (section.slides?.length ?? 1) - 1));
            }}
          >
            Undo changes
          </Button>
          {onNext && nextLabel ? (
            <Button
              variant={canPublish ? "secondary" : "primary"}
              disabled={!dirty || busy}
              onClick={saveAndNext}
            >
              {nextLabel}
            </Button>
          ) : (
            <Button
              variant={canPublish ? "secondary" : "primary"}
              disabled={!dirty || busy}
              onClick={save}
            >
              Save draft
            </Button>
          )}
          {canPublish && (
            <Button
              variant="primary"
              disabled={busy || (!dirty && section.state !== "draft")}
              onClick={() => setConfirm(true)}
            >
              Publish
            </Button>
          )}
        </span>
      </footer>
      {confirm && (
        <PublishDialog
          title={`Publish ${title}?`}
          changes={changes}
          issues={accessibilityIssues([draft])}
          note={
            otherChanges
              ? "The other saved changes on this page go live with it."
              : undefined
          }
          onClose={() => setConfirm(false)}
          onConfirm={(at) => onPublish(draft, at)}
          onSuccess={onPublishSuccess}
          onError={onPublishError}
        />
      )}
      {!confirm && <CloseOnEscape onClose={close} />}
    </div>
  );
}

/** Escape closes the editor, unless a picker or another box is open on top of it. */
function CloseOnEscape({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const boxes = document.querySelectorAll('[role="dialog"]').length;
      if (e.key === "Escape" && boxes === 1) onClose();
    };
    // Runs before the box on top closes itself, so it still counts.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return null;
}

function SlideControls({
  slides,
  slide,
  onSlide,
  onMove,
  onHide,
  onRemove,
}: {
  slides: NonNullable<Section["slides"]>;
  slide: number;
  onSlide: (index: number) => void;
  onMove: (by: number) => void;
  onHide: () => void;
  onRemove: () => void;
}) {
  const hidden = slides[slide]?.state === "hidden";
  return (
    <div>
      <Field label="Slide">
        <select
          value={slide}
          onChange={(e) => onSlide(Number(e.target.value))}
          className={inputClass}
        >
          {slides.map((s, i) => (
            <option key={s.id} value={i}>
              Slide {i + 1} · {s.title}
              {s.state === "hidden" ? " (hidden)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          className="h-9 text-sm"
          disabled={slide === 0}
          onClick={() => onMove(-1)}
        >
          <ArrowLeft className="size-4" aria-hidden /> Earlier
        </Button>
        <Button
          className="h-9 text-sm"
          disabled={slide === slides.length - 1}
          onClick={() => onMove(1)}
        >
          Later <ArrowRight className="size-4" aria-hidden />
        </Button>
        <Button className="h-9 text-sm" onClick={onHide}>
          {hidden ? "Show" : "Hide"}
        </Button>
        <Button
          className="h-9 text-sm"
          disabled={slides.length < 2}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
    </div>
  );
}
