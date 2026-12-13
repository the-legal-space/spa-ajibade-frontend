import { getSite } from "@/lib/api/endpoints";
import type { FaqPlace } from "@/lib/api/schemas";
import { FaqSection } from "./faq-section";
import { ContactCallout } from "./contact-callout";

type FaqProps = { faq?: boolean; place?: FaqPlace };

/**
 * The shared FAQ block. FAQs are filtered by `showOn` (A3): one with none shows everywhere, one with places
 * only there. A page without the FAQ block in the design (`faq={false}`) still shows the FAQs the firm
 * placed on it by name.
 */
export async function PageFaqs({ faq = true, place }: FaqProps) {
  const site = await getSite();
  const items = site.faqSection.items.filter((f) =>
    f.showOn == null ? faq : place !== undefined && f.showOn.includes(place),
  );
  return items.length > 0 ? (
    <FaqSection section={{ ...site.faqSection, items }} />
  ) : null;
}

export async function ClosingBanner() {
  const site = await getSite();
  return <ContactCallout callout={site.contactCallout} />;
}

/**
 * The FAQ block and contact call-out that close a page with no layout of its own (an article, a profile, a
 * legal page). Pages with a `layout` place the two through PageSections instead.
 */
export function PageEnd(props: FaqProps) {
  return (
    <>
      <PageFaqs {...props} />
      <ClosingBanner />
    </>
  );
}
