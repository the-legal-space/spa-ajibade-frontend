"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { actionMeaning, fieldText, splitLink } from "@/lib/admin/fields";
import type { Section, SectionField } from "@/lib/admin/pages";
import { Segmented } from "@/components/admin/ui";

/** The first picture in a set of fields, for previews. */
/** A field as the card shows it. A button with an `action:` link says what it does rather than the code. */
function previewText(field: SectionField) {
  if (field.type === "link") {
    const { label, href } = splitLink(field.value);
    const meaning = actionMeaning(href);
    if (meaning) return `${label} → ${meaning}`;
  }
  return fieldText(field);
}

export function imageOf(fields: SectionField[]) {
  for (const field of fields) {
    if (field.type === "image" && field.value) {
      const url = field.refs?.[field.value]?.url ?? field.src;
      if (url) return url;
    }
    if (field.type === "images") {
      const [first] = JSON.parse(field.value || "[]") as string[];
      const url = first && field.refs?.[first]?.url;
      if (url) return url;
    }
  }
  return undefined;
}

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

/** Grey wireframe of a section, for one with nothing to show yet. */
export function Wire({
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
          dark || look === "cta" || src ? "bg-ink" : "bg-[#eaecf0]",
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
            "block overflow-hidden rounded-md bg-[#eaecf0]",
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
          <span key={n} className="h-14 rounded-md bg-[#eaecf0]" />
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

// Fields that only matter inside the editor, not worth repeating on the card.
const CARD_HIDDEN_KEYS = ["alt", "home"];

/** A short look at what a section really says, for its card on the page. */
export function SectionSummary({ section }: { section: Section }) {
  const image = imageOf(section.fields);
  const texts = section.fields.filter(
    (field) =>
      !["image", "images", "toggle", "choice", "number", "icon"].includes(
        field.type,
      ) &&
      !CARD_HIDDEN_KEYS.includes(field.key) &&
      fieldText(field),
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
            className="block size-12 shrink-0 overflow-hidden rounded-full bg-[#eaecf0]"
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
        <span className="block h-24 w-20 shrink-0 overflow-hidden rounded-md bg-[#eaecf0]">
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
                field.type === "text" || field.type === "link"
                  ? "truncate"
                  : "line-clamp-2",
              )}
            >
              {previewText(field)}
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
        {items.length > 4 && (
          <span className="text-stone">+{items.length - 4} more</span>
        )}
      </span>
    </span>
  );
}

/** Content the site fills in by itself, such as recent insights or the offices in the footer. */
function ItemsPreview({ section }: { section: Section }) {
  const items = section.items ?? [];
  const hasPhotos = items.some((item) => item.image);

  if (hasPhotos) {
    return (
      <div className="rounded-2xl border border-[#eceef2] bg-white p-6">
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
    <div className="rounded-2xl border border-[#eceef2] bg-white p-6">
      <p className="mb-4 text-xs text-stone">{section.title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-stone">Nothing to show yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3">
          {items.map((item, index) => (
            <li key={index} className="rounded-lg bg-[#f9fafb] p-4">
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

// Which field plays which part in the preview, by the last word of its key.
const HEADINGS = ["headline", "title", "name", "heading"];
const SMALL = ["eyebrow", "label", "role"];
const BODIES = [
  "paragraph",
  "subtitle",
  "heroIntro",
  "intro",
  "text",
  "paragraphs",
  "body",
  "blocks",
  "overview",
  "bio",
  "caption",
  "summary",
  "quote",
];
const lastWord = (key: string) => key.split(".").pop()!;

/** Splits a section's fields into its heading, its text, its buttons and everything else. */
function arrange(section: Section, fields: SectionField[]) {
  const filled = fields.filter((field) => fieldText(field));
  const find = (words: string[]) => {
    for (const word of words) {
      const field = filled.find((f) => lastWord(f.key) === word);
      if (field) return field;
    }
    return undefined;
  };
  const isPerson = fields.some((field) => field.key === "firstName");
  const personName = fields
    .filter((f) => ["honorific", "firstName", "lastName"].includes(f.key))
    .map((f) => f.value)
    .filter(Boolean)
    .join(" ");
  const heading = isPerson ? undefined : find(HEADINGS);
  const small = find(SMALL);
  const body = find(BODIES);
  const shown = [heading, small, body];
  return {
    heading: isPerson
      ? personName
      : heading
        ? fieldText(heading)
        : section.title,
    small: small && fieldText(small),
    body: body && fieldText(body),
    buttons: filled.filter((field) => field.type === "link"),
    details: filled.filter(
      (field) =>
        !shown.includes(field) &&
        !["link", "image", "images", "toggle", "icon"].includes(field.type) &&
        !["firstName", "lastName", "honorific", "alt"].includes(field.key) &&
        // Carousel settings (timing, arrows) change how it behaves, not what it shows.
        !field.key.includes("carousel."),
    ),
  };
}

/** A section as a rough version of the live page. */
export function LivePreview({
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
  const slides = section.slides ?? [];
  const fields = slides.length ? (slides[slide]?.fields ?? []) : section.fields;
  const { heading, small, body, buttons, details } = arrange(section, fields);
  const picture = imageOf(fields);
  const dark =
    slides.length > 0 || section.look === "hero" || section.look === "cta";
  const behind = dark && !!picture;
  const isProfile = section.look === "profile";

  return (
    <div className={cn("mx-auto", phone ? "w-[300px]" : "w-full")}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl",
          dark ? "bg-[#1f2328] text-white" : "border border-[#e4e7ec] bg-white",
        )}
      >
        {behind && (
          <>
            <Pic src={picture} className="absolute inset-0" />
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
          {small && <p className="text-xs opacity-70">{small}</p>}
          <p
            className={cn(
              "font-semibold leading-tight",
              phone ? "text-xl" : "text-[28px]",
            )}
          >
            {heading}
          </p>
          {body && (
            <p className="mt-3 whitespace-pre-line text-sm leading-6 opacity-80">
              {body}
            </p>
          )}
          {details.length > 0 && (
            <dl className="mt-4 space-y-2 text-sm">
              {details.map((field) => (
                <div key={field.key} className="flex gap-3">
                  <dt className="w-32 shrink-0 opacity-60">{field.label}</dt>
                  <dd className="min-w-0 whitespace-pre-line break-words">
                    {fieldText(field)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {buttons.map((field, i) => (
              <span
                key={field.key}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-xs font-medium",
                  i > 0
                    ? "border-current"
                    : dark
                      ? "border-white bg-white text-ink"
                      : "border-ink bg-ink text-white",
                )}
              >
                {splitLink(field.value).label}
              </span>
            ))}
          </div>
        </div>
        {picture && !behind && (
          <div
            className={cn(
              "relative",
              isProfile && "bg-[#e9ecef]",
              isProfile ? (phone ? "h-80" : "h-96") : phone ? "h-44" : "h-64",
            )}
          >
            {/* Portraits are shown whole, not cropped to a strip. */}
            <Pic src={picture} className="absolute inset-0" whole={isProfile} />
          </div>
        )}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-3 text-sm text-stone">
          <button
            type="button"
            onClick={() => setSlide(Math.max(0, slide - 1))}
            aria-label="Previous slide"
            className="rounded-md px-2 hover:bg-[#eaecf0] hover:text-ink"
          >
            ‹
          </button>
          Slide {slide + 1} of {slides.length}
          <button
            type="button"
            onClick={() => setSlide(Math.min(slides.length - 1, slide + 1))}
            aria-label="Next slide"
            className="rounded-md px-2 hover:bg-[#eaecf0] hover:text-ink"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

/** The whole page, section by section, before it goes live. */
export function PreviewDialog({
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
      className="fixed inset-0 z-50 flex flex-col bg-[#f5f7fa]"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${title}`}
    >
      <header className="flex items-center justify-between border-b border-[#e4e7ec] bg-white px-6 py-3">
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
              ) : s.shared || s.automatic || (!s.fields.length && !s.slides) ? (
                <div
                  key={s.id}
                  className="rounded-2xl border border-[#eceef2] bg-white p-4"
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
