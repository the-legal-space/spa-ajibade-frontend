import { Fragment, type ReactNode } from "react";
import type { FaqPlace, LibrarySection as Block } from "@/lib/api/schemas";
import { ClosingBanner, PageFaqs } from "@/components/sections/page-end";
import { LibrarySection } from "./library-section";

/**
 * Renders a fixed page's sections in the editor's order (A1): `layout` lists the shown sections, the shared
 * FAQ block (`faqs`) and contact call-out (`closingBanner`) included, so a key missing from it is hidden.
 * Library sections follow the section their `after` names; one with no `after` (or naming a hidden section)
 * ends the page. With no `layout` (an older payload) the page keeps its own order, then the two shared blocks.
 *
 * Each section is wrapped in an element whose id is its name in kebab case, the anchors editors link to
 * (`/#why-choose-us`). Sections in `ownAnchors` already carry the anchor the API offers for them (About).
 */
export function PageSections({
  layout,
  sections = [],
  blocks,
  place,
  ownAnchors = [],
}: {
  layout?: string[] | null;
  sections?: Block[];
  /** The page's own sections by layout key. A key the page doesn't know is skipped. */
  blocks: Record<string, ReactNode>;
  /** Where this page is, for the FAQs the firm placed by page. */
  place?: FaqPlace;
  ownAnchors?: string[];
}) {
  const all: Record<string, ReactNode> = {
    ...blocks,
    faqs: <PageFaqs place={place} />,
    closingBanner: <ClosingBanner />,
  };
  const order = layout && layout.length > 0 ? layout : Object.keys(all);
  const shown = new Set(order);
  const tail = sections.filter((s) => !s.after || !shown.has(s.after));
  return (
    <>
      {order.map((key) => (
        <Fragment key={key}>
          {!all[key] ? null : ownAnchors.includes(key) ? (
            all[key]
          ) : (
            <div id={kebab(key)}>{all[key]}</div>
          )}
          {sections
            .filter((s) => s.after === key)
            .map((s, i) => (
              <LibrarySection key={i} section={s} />
            ))}
        </Fragment>
      ))}
      {tail.map((s, i) => (
        <LibrarySection key={`end-${i}`} section={s} />
      ))}
    </>
  );
}

/** "whyChooseUs" → "why-choose-us" */
const kebab = (name: string) =>
  name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/**
 * Adds sections the API sends without a place of their own in `layout` (Home's featured story, the stories grid)
 * before the first of `anchors` the page shows, else at the end. A key the layout already has stays where it is.
 */
export function placeBefore(
  layout: string[] | undefined,
  keys: string[],
  anchors: string[],
) {
  if (!layout?.length) return layout;
  const missing = keys.filter((key) => !layout.includes(key));
  const at =
    anchors.map((key) => layout.indexOf(key)).find((i) => i >= 0) ??
    layout.length;
  return [...layout.slice(0, at), ...missing, ...layout.slice(at)];
}
