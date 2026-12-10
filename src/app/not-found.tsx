import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { SiteChrome } from "@/components/layout/site-chrome";
import { SmartLink } from "@/components/ui/smart-link";
import { RedirectCheck } from "@/components/layout/redirect-check";
import { getSite } from "@/lib/api/endpoints";

const DEFAULT_LINKS = [
  { label: "Practice areas", href: "/practice-areas" },
  { label: "Our people", href: "/people" },
];

export default async function NotFound() {
  // The firm's own 404 text and suggested links when set (A3); the site's copy until then.
  const text = await getSite()
    .then((site) => site.systemPages.notFound ?? null)
    .catch(() => null);

  return (
    <SiteChrome>
      {/* The server build checks for a CMS redirect before showing this page; the static export can only do it here. */}
      {process.env.NEXT_OUTPUT === "export" ? <RedirectCheck /> : null}
      <section className="relative -mt-[var(--header-h)] bg-ink pt-[var(--header-h)] text-white">
        <div className="container-site flex min-h-[60vh] flex-col items-start justify-center py-24">
          <p className="text-sm text-white/60">404</p>
          <h1 className="mt-3 font-serif text-4xl md:text-[3.25rem]">{text?.heading || "We couldn't find that page."}</h1>
          <p className="mt-4 max-w-xl text-lg leading-8 text-white/80">
            {text?.text || "It may have been moved, or it isn't published yet. Try one of these instead."}
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 md:w-auto md:flex-row md:flex-wrap">
            <Link href="/" className={buttonClass("light")}>
              Go to the homepage
            </Link>
            {text?.links.length
              ? text.links.map((link) => <SmartLink key={link.href} link={link} className={buttonClass("ghostDark")} />)
              : DEFAULT_LINKS.map((link) => (
                  <Link key={link.href} href={link.href} className={buttonClass("ghostDark")}>
                    {link.label}
                  </Link>
                ))}
          </div>
        </div>
      </section>
    </SiteChrome>
  );
}
