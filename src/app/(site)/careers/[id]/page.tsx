import type { Metadata } from "next";
import type { Job } from "@/lib/api/schemas";
import { buttonClass } from "@/components/ui/button";
import Link from "next/link";
import { notFoundUnlessRedirected } from "@/lib/redirects";
import { getJob } from "@/lib/api/endpoints";
import { ApiNotFoundError } from "@/lib/api/client";
import { cleanHtml } from "@/lib/sanitize";
import { pageMetadata } from "@/lib/seo";
import { formatLongDate, navLabel } from "@/lib/utils";
import { DetailHero } from "@/components/sections/page-hero";
import { ContactCallout } from "@/components/sections/contact-callout";
import { getSite } from "@/lib/api/endpoints";
import { Section } from "@/components/ui/primitives";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^[0-9a-f]{24}$/.test(id)) await notFoundUnlessRedirected(`/careers/${id}`);
  try {
    return await getJob(id);
  } catch (e) {
    if (e instanceof ApiNotFoundError) await notFoundUnlessRedirected(`/careers/${id}`);
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [job, site] = await Promise.all([load(id), getSite()]);
  return pageMetadata(undefined, { title: job.title, description: [job.title, job.office?.name, site.settings.firmName].filter(Boolean).join(", "), path: `/careers/${id}` });
}

export default async function JobPage({ params }: Props) {
  const { id } = await params;
  const [job, site] = await Promise.all([load(id), getSite()]);
  const apply = howToApply(job.apply);

  return (
    <>
      <DetailHero
        eyebrow={
          navLabel(site.nav, "/careers") ? (
            <Link href="/careers" className="hover:text-white">
              ← {navLabel(site.nav, "/careers")}
            </Link>
          ) : undefined
        }
        title={job.title}
      >
        <ul className="mt-6 flex flex-wrap gap-2">
          {job.chips.map((c) => (
            <li key={c} className="rounded-[4px] border border-white/20 px-3 py-1.5 text-xs">
              {c}
            </li>
          ))}
          {job.closingDate ? <li className="rounded-[4px] border border-white/20 px-3 py-1.5 text-xs">Closes {formatLongDate(job.closingDate)}</li> : null}
        </ul>
      </DetailHero>

      <Section tone="mist">
        <div className="grid gap-10 lg:grid-cols-[1fr_520px]">
          <div>
            {job.practiceArea ? <p className="text-sm font-semibold">{job.practiceArea.title}</p> : null}
            <div className="prose-firm mt-4" dangerouslySetInnerHTML={{ __html: cleanHtml(job.description) }} />
            {job.requirements ? (
              <>
                <h2 className="mt-10 font-serif text-2xl">Requirements</h2>
                <div className="prose-firm mt-4" dangerouslySetInnerHTML={{ __html: cleanHtml(job.requirements) }} />
              </>
            ) : null}
          </div>
          <div className="self-start rounded-[var(--radius-card)] bg-white p-6 md:p-8">
            <h2 className="font-serif text-2xl">Send your CV</h2>
            {/* The firm chooses how to apply for each role (A8): by email, or on another site. */}
            <p className="mt-1 text-sm text-stone">
              {apply.by === "form" ? "Applications for this role are taken on the firm's application form." : `Email your CV and a short cover note to ${apply.email}.`}
            </p>
            <a
              href={apply.href}
              {...(apply.by === "form" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={buttonClass("dark", "mt-6")}
            >
              {apply.by === "form" ? "Apply for this role" : "Apply by email"}
            </a>
          </div>
        </div>
      </Section>

      <ContactCallout callout={site.contactCallout} />
    </>
  );
}

/** Where applications go when a role has no address of its own. */
const HR_EMAIL = "hr@spaajibade.com";

/** The outside form for `by: "form"` (A8), else an email to the role's address with its subject filled in. */
function howToApply(apply: Job["apply"]) {
  if (apply?.by === "form" && apply.url && /^https?:\/\//i.test(apply.url)) {
    return { by: "form" as const, href: apply.url };
  }
  const email = apply?.email || HR_EMAIL;
  const subject = apply?.subject ? `?subject=${encodeURIComponent(apply.subject)}` : "";
  return { by: "email" as const, email, href: `mailto:${email}${subject}` };
}
