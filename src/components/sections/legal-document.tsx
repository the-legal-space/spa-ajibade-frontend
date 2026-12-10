import type { LegalBlock, LegalPage } from "@/lib/api/schemas";
import { cleanHtml } from "@/lib/sanitize";
import { LegalHero } from "@/components/sections/legal-hero";
import { LegalTableOfContents, type TocItem } from "@/components/sections/privacy-toc";
import { PageEnd } from "@/components/sections/page-end";

const prose =
  "[&_a]:font-medium [&_a]:text-cobalt [&_a]:underline [&_a]:underline-offset-2 [&_strong]:font-semibold [&_strong]:text-ink";

/** "Last updated: 8 December 2026" from the date the live version was published (A10). */
export function legalUpdated(updatedAt: string | null | undefined) {
  if (!updatedAt) return null;
  const d = new Date(updatedAt);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }).format(d);
}

/**
 * A legal page from the CMS (A10). `sections` come numbered with cross-references resolved, so they drive
 * the contents list; a page without them falls back to `body`, with the contents list taken from its
 * headings.
 */
export function LegalDocument({ page }: { page: LegalPage }) {
  const updated = legalUpdated(page.updatedAt);
  const fromBody = page.sections.length === 0 ? bodyWithAnchors(page.body) : null;
  const contents: TocItem[] = fromBody
    ? fromBody.contents
    : page.sections.map((s) => ({ label: `${s.number}. ${s.heading}`, href: `#${s.anchor}` }));

  return (
    <>
      <LegalHero title={page.title} />
      <section className="bg-white py-12 md:py-17">
        <div
          className={`container-site grid gap-12 ${contents.length > 0 ? "lg:grid-cols-[220px_minmax(0,760px)] lg:gap-20" : "max-w-[760px]"}`}
        >
          {contents.length > 0 ? <LegalTableOfContents contents={contents} label={`${page.title} contents`} /> : null}

          <div className={`min-w-0 text-[15px] leading-8 text-ink-800 md:text-base md:leading-8 ${prose}`}>
            {updated ? <p className="mb-8 text-sm text-stone">Last updated: {updated}.</p> : null}
            {fromBody ? (
              <div
                className="[&_h2]:mt-12 [&_h2]:font-serif [&_h2]:text-3xl [&_h2]:leading-tight [&_h2]:text-ink [&_h2:first-child]:mt-0 md:[&_h2]:text-4xl [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-medium [&_h3]:text-ink [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6"
                dangerouslySetInnerHTML={{ __html: fromBody.html }}
              />
            ) : (
              page.sections.map((section, i) => (
                <section key={section.id} aria-labelledby={`${section.anchor}-title`}>
                  <h2 id={section.anchor} className={`font-serif text-3xl leading-tight text-ink md:text-4xl ${i === 0 ? "" : "mt-12"}`}>
                    <span id={`${section.anchor}-title`}>
                      {section.number}. {section.heading}
                    </span>
                  </h2>
                  {section.blocks.map((block, j) => (
                    <Block key={j} block={block} first={j === 0} />
                  ))}
                </section>
              ))
            )}
          </div>
        </div>
      </section>
      <PageEnd faq={false} place={page.key === "privacy" ? "privacy" : undefined} />
    </>
  );
}

function Block({ block, first }: { block: LegalBlock; first: boolean }) {
  const gap = first ? "mt-5" : "mt-4";
  switch (block.type) {
    case "paragraph":
      return <p className={gap} dangerouslySetInnerHTML={{ __html: cleanHtml(block.html) }} />;
    case "bullets":
      return (
        <ul className={`${gap} list-disc space-y-2 pl-6`}>
          {block.items.map((item, i) => (
            <li key={i} dangerouslySetInnerHTML={{ __html: cleanHtml(item) }} />
          ))}
        </ul>
      );
    case "table":
      return (
        <div className={`${gap} overflow-x-auto`}>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                {block.columns.map((c, i) => (
                  <th key={i} className="border-b border-ink/15 px-3 py-2 font-medium text-ink">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className="border-b border-ink/10 px-3 py-2 align-top" dangerouslySetInnerHTML={{ __html: cleanHtml(cell) }} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "clause":
      return (
        <div id={block.anchor} className={`${gap} flex gap-4`}>
          <span className="w-10 shrink-0 font-medium text-ink">{block.number}</span>
          <div className="min-w-0">
            {block.heading ? <p className="font-medium text-ink">{block.heading}</p> : null}
            {block.blocks.map((b, i) => (
              <Block key={i} block={b} first={i === 0 && !block.heading} />
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}

/** Sanitised body HTML with an id on every h2, and a contents list built from those headings. */
function bodyWithAnchors(body: string) {
  const contents: TocItem[] = [];
  const used = new Set<string>();
  const html = cleanHtml(body).replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    let id = text
      .toLowerCase()
      .replace(/^\d+(\.\d+)*\.?\s*/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "section";
    while (used.has(id)) id += "-2";
    used.add(id);
    contents.push({ label: text, href: `#${id}` });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html, contents };
}
