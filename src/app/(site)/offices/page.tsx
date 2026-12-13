import type { Metadata } from "next";
import { Clock, Mail, MapPin, Navigation, PhoneCall } from "lucide-react";
import { getPage } from "@/lib/api/endpoints";
import type { Office, OfficesPage as OfficesContent } from "@/lib/api/schemas";
import { pageMetadata } from "@/lib/seo";
import { cn, telHref } from "@/lib/utils";
import { PageSections } from "@/components/library/page-sections";
import { PageHero } from "@/components/sections/page-hero";
import { buttonClass } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { MotionList, MotionListItem } from "@/components/ui/motion-primitives";
import { Heading, Section } from "@/components/ui/primitives";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("offices");
  return pageMetadata(page.seo, {
    title: "Our Offices",
    description: page.hero.subtitle,
    path: "/offices",
  });
}

type Display = NonNullable<OfficesContent["officesSection"]>;
const DEFAULT_DISPLAY: Display = {
  layout: "cards",
  showMap: false,
  showHours: true,
  showPhoto: false,
};

/** Our Offices (A9). The page isn't in the Figma, so it uses the same cards as Careers. */
export default async function OfficesPage() {
  const page = await getPage("offices");
  const display = page.officesSection ?? DEFAULT_DISPLAY;
  const contacts = page.generalContacts.filter(
    (contact) => contact.email || contact.phone,
  );

  const blocks = {
    hero: <PageHero hero={page.hero} />,
    officesSection: (
      <Section tone="mist">
        <MotionList
          className={cn(
            "grid gap-5",
            display.layout === "cards" && "lg:grid-cols-3",
          )}
        >
          {page.offices.map((office) => (
            <MotionListItem key={office.id}>
              <OfficeCard office={office} display={display} />
            </MotionListItem>
          ))}
        </MotionList>
      </Section>
    ),
    contactsSection:
      contacts.length > 0 ? (
        <Section tone="white" labelledBy="contacts-heading">
          <Heading>
            <span id="contacts-heading">General Contacts</span>
          </Heading>
          <ul className="mt-4 grid gap-4 md:mt-10 sm:grid-cols-2 lg:grid-cols-3">
            {contacts.map((contact) => (
              <li
                key={contact.key}
                className="rounded-[var(--radius-card)] bg-mist p-6"
              >
                <h3 className="font-serif text-xl">{contact.label}</h3>
                <div className="mt-4 space-y-3 text-[15px] leading-6">
                  {contact.phone ? <PhoneLine phone={contact.phone} /> : null}
                  {contact.email ? <EmailLine email={contact.email} /> : null}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null,
  };

  return (
    <PageSections
      layout={page.layout}
      sections={page.sections}
      blocks={blocks}
      place="offices"
    />
  );
}

function OfficeCard({ office, display }: { office: Office; display: Display }) {
  const isList = display.layout === "list";
  return (
    <article
      id={office.slug}
      aria-labelledby={`office-${office.slug}`}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-sm",
        isList && "md:flex-row",
      )}
    >
      {display.showPhoto && office.photo ? (
        <div
          className={cn(
            "aspect-[4/3] shrink-0 overflow-hidden",
            isList && "md:w-80",
          )}
        >
          <Media image={office.photo} sizes="(min-width:1024px) 33vw, 100vw" />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col p-6 md:p-7">
        <Heading as="h2" size="h3">
          <span id={`office-${office.slug}`}>{office.name}</span>
        </Heading>
        <div className="mt-5 flex-1 space-y-4 text-[15px] leading-6">
          <p className="flex gap-3">
            <MapPin className="mt-0.5 size-4 shrink-0 text-stone" aria-hidden />
            {office.address}
          </p>
          {display.showHours && office.hours ? (
            <p className="flex gap-3">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-stone"
                aria-hidden
              />
              {office.hours}
            </p>
          ) : null}
          {office.phone ? <PhoneLine phone={office.phone} /> : null}
          {office.email ? <EmailLine email={office.email} /> : null}
        </div>
        {display.showMap ? (
          // Closed until asked for, so Google's map (and its cookies) only loads for visitors who want it.
          <details className="mt-5">
            <summary className="cursor-pointer text-sm underline underline-offset-4">
              Show map
            </summary>
            <iframe
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery(office))}&output=embed`}
              title={`Map of the ${office.name} office`}
              loading="lazy"
              className="mt-3 aspect-[4/3] w-full rounded-lg border-0"
            />
          </details>
        ) : null}
        <a
          href={directions(office)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass(
            "dark",
            cn("mt-6", isList ? "self-start" : "w-full"),
          )}
        >
          <Navigation className="size-4" aria-hidden /> Get directions
        </a>
      </div>
    </article>
  );
}

function PhoneLine({ phone }: { phone: string }) {
  const tel = telHref(phone);
  return (
    <p className="flex gap-3">
      <PhoneCall className="mt-0.5 size-4 shrink-0 text-stone" aria-hidden />
      {tel ? (
        <a href={tel} className="hover:underline">
          {phone}
        </a>
      ) : (
        phone
      )}
    </p>
  );
}

function EmailLine({ email }: { email: string }) {
  return (
    <p className="flex min-w-0 gap-3">
      <Mail className="mt-0.5 size-4 shrink-0 text-stone" aria-hidden />
      <a
        href={`mailto:${email}`}
        className="min-w-0 break-words hover:underline"
      >
        {email}
      </a>
    </p>
  );
}

function mapQuery(office: Office) {
  return office.coordinates
    ? `${office.coordinates.lat},${office.coordinates.lng}`
    : `${office.address}, ${office.name}, Nigeria`;
}

function directions(office: Office) {
  return (
    office.directionsUrl ??
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery(office))}`
  );
}
