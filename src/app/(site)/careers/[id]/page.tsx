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
import { ApplicationForm } from "@/components/forms/application-form";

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
  const applyLink = applyHref(job.apply);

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
            {applyLink ? (
              // The firm chose how to apply for this role (A8): by email to an address, or on another site.
              <>
                <p className="mt-1 text-sm text-stone">
                  {job.apply?.by === "email" ? `Email your CV and a short cover note to ${job.apply.email}.` : "Applications for this role are taken on the firm's application form."}
                </p>
                <a
                  href={applyLink}
                  {...(job.apply?.by === "form" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className={buttonClass("dark", "mt-6")}
                >
                  {job.apply?.by === "email" ? "Apply by email" : "Apply for this role"}
                </a>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-stone">PDF or Word (.docx), up to 5 MB.</p>
                <div className="mt-6">
                  <ApplicationForm jobId={job.id} jobTitle={job.title} />
                </div>
              </>
            )}
          </div>
        </div>
      </Section>

      <ContactCallout callout={site.contactCallout} />
    </>
  );
}

/** mailto:{email}?subject={subject} for `by: "email"`, the form's URL for `by: "form"` (A8); null keeps the site's own form. */
function applyHref(apply: Job["apply"]) {
  if (apply?.by === "email" && apply.email) {
    return `mailto:${apply.email}${apply.subject ? `?subject=${encodeURIComponent(apply.subject)}` : ""}`;
  }
  if (apply?.by === "form" && apply.url && /^https?:\/\//i.test(apply.url)) return apply.url;
  return null;
}
