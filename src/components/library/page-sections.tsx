import { Fragment, type ReactNode } from "react";
import type { LibrarySection as Block } from "@/lib/api/schemas";
import { LibrarySection } from "./library-section";

/**
 * Renders a fixed page's sections in the editor's order (A1): `layout` lists the shown sections, so a key
 * missing from it is hidden, and library sections follow the section their `after` names. Library sections
 * with no `after` (or one naming a hidden section) close the page. With no `layout` (an older payload) the
 * page keeps its own order, the order of `blocks`.
 */
export function PageSections({
  layout,
  sections = [],
  blocks,
}: {
  layout?: string[] | null;
  sections?: Block[];
  /** The page's own sections by layout key. A key the page doesn't know is skipped. */
  blocks: Record<string, ReactNode>;
}) {
  const order = layout && layout.length > 0 ? layout : Object.keys(blocks);
  const shown = new Set(order);
  const tail = sections.filter((s) => !s.after || !shown.has(s.after));
  return (
    <>
      {order.map((key) => (
        <Fragment key={key}>
          {blocks[key] ?? null}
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
