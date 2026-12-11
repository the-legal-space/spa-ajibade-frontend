import { getSite } from "@/lib/api/endpoints";
import type { FaqPlace } from "@/lib/api/schemas";
import { FaqSection } from "./faq-section";
import { ContactCallout } from "./contact-callout";

/**
 * The FAQ block and contact call-out that close every page in the designs. FAQs are filtered by `showOn`
 * (A3): a FAQ with none shows everywhere, one with places only there. A page without the FAQ block in the
 * design (`faq={false}`) still shows the FAQs the firm placed on it by name.
 */
export async function PageEnd({ faq = true, place }: { faq?: boolean; place?: FaqPlace }) {
  const site = await getSite();
  const items = site.faqSection.items.filter((f) =>
    f.showOn == null ? faq : place !== undefined && f.showOn.includes(place),
  );
  return (
    <>
      {items.length > 0 ? <FaqSection section={{ ...site.faqSection, items }} /> : null}
      <ContactCallout callout={site.contactCallout} />
    </>
  );
}
