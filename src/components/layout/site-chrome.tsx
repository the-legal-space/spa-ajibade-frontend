import { connection } from "next/server";
import { Suspense } from "react";
import { getOffices, getPracticeAreas, getSite } from "@/lib/api/endpoints";
import { SITE_URL } from "@/lib/env";
import { TopBar } from "@/components/layout/top-bar";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { ChatButton, Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ActionsProvider } from "@/components/forms/actions-context";
import { MotionProvider } from "@/components/ui/motion-provider";
import { designNav } from "@/lib/nav";
import { cleanHtml } from "@/lib/sanitize";
import { isPending } from "@/lib/utils";
import { NavProgress } from "@/components/layout/nav-progress";

/**
 * The public site's frame: top bar, header, footer, chat button and the firm's structured data, around a
 * page. Used by the (site) route group and the root 404 page; the admin has its own frame.
 */
export async function SiteChrome({ children }: { children: React.ReactNode }) {
  // Content is cached, but pages should render per request so builds do not depend on API availability.
  await connection();
  const [site, offices, practiceAreas] = await Promise.all([
    getSite(),
    getOffices(),
    getPracticeAreas(),
  ]);
  const filteredNav = designNav(site.nav);
  // Plain-text FAQ for the chat panel (rendered as text, never as HTML).
  const chatFaqs = site.faqSection.items
    .filter((f) => !isPending(f.answer))
    .map((f) => ({
      question: f.question,
      answer: cleanHtml(f.answer)
        .replace(/<\/(p|li|h[2-4])>/g, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\n{2,}/g, "\n")
        .trim(),
    }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LegalService",
    name: site.settings.firmName,
    description: site.settings.tagline,
    url: SITE_URL,
    logo: site.settings.logo?.url,
    foundingDate: String(site.settings.foundedYear),
    email: site.settings.email ?? undefined,
    telephone: site.settings.phone ?? undefined,
    areaServed: "NG",
    address: offices.map((o) => ({
      "@type": "PostalAddress",
      streetAddress: o.address,
      addressLocality: o.name,
      addressCountry: "NG",
    })),
    sameAs: Object.values(site.settings.socials).filter(Boolean),
  };

  return (
    <>
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <MotionProvider>
        <ActionsProvider
          firmName={site.settings.firmName}
          phone={site.settings.phone}
          practiceAreas={practiceAreas}
          offices={offices}
          faqs={chatFaqs}
        >
          {site.announcement ? <AnnouncementBar announcement={site.announcement} /> : null}
          <TopBar
            settings={site.settings}
            email={offices.find((o) => /lagos/i.test(o.name))?.email}
            links={site.topBarLinks}
          />
          <Header
            nav={filteredNav}
            firmName={site.settings.firmName}
            descriptor={site.settings.legalDescriptor}
            // The header button the firm set (A3); "Discuss a Mandate" from the contact call-out until then.
            cta={site.menuButton ?? site.contactCallout.primaryCta}
            searchText={site.systemPages.search}
            logo={site.settings.logo?.url}
          />
          <main id="main" className="bg-white">
            {children}
          </main>
          <Footer site={site} offices={offices} />
          <ChatButton
            link={site.faqSection.stillHaveQuestions.actions.find(
              (l) => l.href === "action:chat",
            )}
          />
        </ActionsProvider>
      </MotionProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
    </>
  );
}
