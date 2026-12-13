import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { getCustomPage, getLegalPage } from "@/lib/api/endpoints";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { pageMetadata } from "@/lib/seo";
import { LibrarySection } from "@/components/library/library-section";
import { LegalDocument } from "@/components/sections/legal-document";
import { PageEnd } from "@/components/sections/page-end";

/**
 * Every path no other route claims:
 *   /{key}        a legal page (A10), else an editor-built custom page (A11)
 *   /legal/{key}  the footer's legal links: sent on to /{key}
 *   anything else a CMS redirect (A12), else the 404 page
 */
type Props = { params: Promise<{ slug: string[] }> };

async function resolve(slug: string[]) {
  const [first, second] = slug.map((s) => decodeURIComponent(s).toLowerCase());
  if (slug.length === 1 && first) {
    const legal = await getLegalPage(first);
    if (legal) return { kind: "legal" as const, page: legal };
    const custom = await getCustomPage(first);
    if (custom) return { kind: "custom" as const, page: custom };
  }
  if (slug.length === 2 && first === "legal" && second && (await getLegalPage(second))) {
    permanentRedirect(`/${second}`);
  }
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await resolve(slug);
  if (!found) return {};
  const path = `/${slug.join("/")}`;
  if (found.kind === "legal") {
    return {
      ...(await pageMetadata(undefined, { title: found.page.title, path })),
      // Legal pages stay out of search engines unless the firm says otherwise (A10).
      ...(found.page.noindex ? { robots: { index: false, follow: true } } : {}),
    };
  }
  return pageMetadata(found.page.seo, { title: found.page.name, path });
}

export default async function CatchAllPage({ params }: Props) {
  const { slug } = await params;
  const found = await resolve(slug);
  if (!found) return notFoundUnlessRedirected(`/${slug.join("/")}`);

  if (found.kind === "legal") return <LegalDocument page={found.page} />;

  const { sections } = found.page;
  return (
    <>
      {/* A page that doesn't open with a hero still needs its title as the page heading. */}
      {sections[0]?.type === "hero" ? null : <h1 className="sr-only">{found.page.name}</h1>}
      {sections.map((section, i) => (
        <LibrarySection key={i} section={section} first={i === 0} />
      ))}
      <PageEnd faq={false} />
    </>
  );
}
