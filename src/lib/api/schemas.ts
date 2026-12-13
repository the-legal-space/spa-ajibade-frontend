import { z } from "zod";
import { withPersonOverrides } from "@/lib/person-overrides";

/**
 * Zod schemas for the public SPA Ajibade content API.
 * Mirrors https://spaaco-m9cs.onrender.com/docs (OpenAPI 1.0.0).
 * Every response is parsed at the boundary so a shape change on the backend
 * fails loudly in one place instead of rendering `undefined` across the site.
 */

const nullableString = z.string().nullable();
const ObjectId = z.string().regex(/^[0-9a-f]{24}$/);
const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140);

export const ImageSchema = z.object({
  url: z.string(),
  alt: z.string(),
  width: z.number(),
  height: z.number(),
  sizes: z
    .object({ sm: z.string(), md: z.string(), lg: z.string() })
    .partial()
    .optional(),
  focalPoint: z.object({ x: z.number(), y: z.number() }).optional(),
});
export type ApiImage = z.infer<typeof ImageSchema>;
export const NullableImage = ImageSchema.nullable();

export const LinkKind = z.enum(["internal", "external", "action"]);
export const LinkSchema = z.object({
  label: z.string(),
  href: z.string(),
  kind: LinkKind,
});
export type ApiLink = z.infer<typeof LinkSchema>;
export const NullableLink = LinkSchema.nullable();

/** Link that tolerates the API's `{ href: null, kind: null }` (and `cta: null`) placeholders. */
export const OptionalLooseLink = z
  .object({
    label: z.string(),
    href: nullableString.optional(),
    kind: LinkKind.nullable().optional(),
  })
  .nullable()
  .optional();

/**
 * CTA on insight cards. Its `kind` uses a card vocabulary ("read_more"…) rather than the nav
 * `LinkKind`, and the whole object is `null` on some articles — callers only read `label`.
 */
export const InsightCta = z
  .object({
    label: z.string(),
    href: nullableString.optional(),
    kind: z.string().nullable().optional(),
  })
  .nullable()
  .optional();

export const SectionHeader = z.object({
  eyebrow: nullableString.optional(),
  title: z.string(),
  cta: NullableLink.optional(),
});
export type SectionHeader = z.infer<typeof SectionHeader>;

export const IconItem = z.object({
  icon: z.string(),
  title: z.string(),
  text: nullableString,
});
export type IconItem = z.infer<typeof IconItem>;

export const SeoSchema = z
  .object({
    title: nullableString,
    description: nullableString,
    ogImage: NullableImage.optional(),
  })
  .partial();
export type Seo = z.infer<typeof SeoSchema>;
export const SeoBasicSchema = z.object({ title: nullableString, description: nullableString });
export type SeoBasic = z.infer<typeof SeoBasicSchema>;

export const HeroSchema = z.object({
  title: z.string(),
  subtitle: nullableString.optional(),
  image: NullableImage.optional(),
  /**
   * Extra slides for the auto-advancing home hero. Not in the API yet (backend request:
   * `hero.images: Image[]`); optional so the site works before and after it ships.
   */
  images: z.array(ImageSchema).optional(),
  primaryCta: NullableLink.optional(),
  secondaryCta: NullableLink.optional(),
});
export type Hero = z.infer<typeof HeroSchema>;

export const FilterOption = z.object({ value: z.string(), label: z.string() });
export type FilterOption = z.infer<typeof FilterOption>;

export const PersonRole = z.enum([
  "managing_partner",
  "partner",
  // Management who are not lawyers (e.g. the COO): their roleLabel is their job title.
  "executive",
  "associate_partner",
  "senior_associate",
  "associate",
  "trainee_associate",
  "nysc_associate",
  "consultant",
]);
export type PersonRole = z.infer<typeof PersonRole>;

/* ---------- Responsible Business stories (A13) ---------- */

export const StoryCard = z.object({
  slug: z.string(),
  title: z.string(),
  startDate: nullableString,
  /** Set for a story over several days. */
  endDate: nullableString,
  location: nullableString,
  summary: nullableString,
  cover: NullableImage,
  causes: z.array(z.object({ slug: z.string(), name: z.string() })),
});
export type StoryCard = z.infer<typeof StoryCard>;

/** The firm's own insight categories. Known keys are listed for reference; any other key the firm adds is accepted. */
export const KNOWN_INSIGHT_CATEGORIES = [
  "firm_news",
  "articles",
  "insights",
  "regulatory_updates",
  "news_updates",
  "media_coverage",
  "webinar_resources",
  // Added by the API after launch ("inside the 2025 annual business luncheon…" is categorised this way).
  "events",
  // "Pro Bono & Community Commitment": the stories behind the Responsible Business page.
  "pro_bono",
] as const;
export const InsightCategory = z.string();
export type InsightCategory = string;

export const PracticeAreaRef = z.object({
  /**
   * Person profiles and insight refs send only `slug` + `title`; the full card payloads add
   * `id` and `shortLabel`. Both are optional so either variant parses.
   */
  id: z.string().optional(),
  slug: z.string(),
  title: z.string(),
  shortLabel: z.string().optional(),
});
export type PracticeAreaRef = z.infer<typeof PracticeAreaRef>;
export const PracticeAreaLink = z.object({ slug: Slug, title: z.string() });

export const PracticeAreaCard = PracticeAreaRef.extend({
  summary: z.string(),
  image: NullableImage,
});
export type PracticeAreaCard = z.infer<typeof PracticeAreaCard>;

const PersonSummaryBase = z.object({
  id: z.string(),
  slug: z.string(),
  displayName: z.string(),
  role: PersonRole,
  roleLabel: z.string(),
  photo: NullableImage,
  linkedinUrl: nullableString,
  cardBio: nullableString,
  practiceAreas: z.array(PracticeAreaLink),
});
export const PersonSummary = PersonSummaryBase.transform(withPersonOverrides);
export type PersonSummary = z.infer<typeof PersonSummary>;

export const OfficeRef = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
});
export type OfficeRef = z.infer<typeof OfficeRef>;
export const FooterOffice = z.object({ id: ObjectId, slug: Slug, name: z.string(), address: z.string(), phone: nullableString, email: nullableString });
export const SiteNewsletter = z.object({
  title: z.string(),
  note: z.string(),
  enabled: z.boolean().optional().default(true),
  successMessage: nullableString.optional(),
});

export const InsightAuthor = z.discriminatedUnion("type", [
  // An attorney with a profile on the site.
  z.object({ type: z.literal("person"), person: PersonSummary }),
  // A named writer with no profile (former staff, guest authors). The photo can be missing.
  z.object({ type: z.literal("writer"), name: z.string(), label: z.string(), photo: NullableImage }),
  // The firm itself.
  z.object({ type: z.literal("firm"), name: z.string(), label: z.string() }),
]);
export type InsightAuthor = z.infer<typeof InsightAuthor>;

export const InsightType = z
  .enum(["article", "announcement", "regulatory_update", "event", "gallery", "newsletter", "external_publication", "video", "essay"])
  .or(z.string());
export const InsightEvent = z.object({
  startsAt: nullableString,
  endsAt: nullableString,
  venue: nullableString,
  registrationUrl: nullableString,
  isPast: z.boolean(),
});
export type InsightEvent = z.infer<typeof InsightEvent>;

export const DocumentSchema = z.object({ url: z.string(), title: z.string(), bytes: z.number(), mimeType: z.string() });
export type ApiDocument = z.infer<typeof DocumentSchema>;

export const VideoFileSchema = z.object({
  url: z.string(),
  posterUrl: nullableString,
  alt: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  mimeType: z.string(),
});
export type ApiVideoFile = z.infer<typeof VideoFileSchema>;

export const GalleryItem = z.discriminatedUnion("type", [
  z.object({ type: z.literal("image"), image: ImageSchema }),
  z.object({ type: z.literal("video"), video: VideoFileSchema }),
]);
export type GalleryItem = z.infer<typeof GalleryItem>;

export const InsightCard = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: nullableString,
  format: z.enum(["article", "video"]),
  /** Post type (A7). Older payloads have none. */
  type: InsightType.optional(),
  event: InsightEvent.nullable().optional(),
  categories: z.array(InsightCategory),
  categoryLabels: z.array(z.string()),
  practiceAreas: z.array(PracticeAreaRef),
  chips: z.array(z.string()),
  author: InsightAuthor,
  coverImage: NullableImage,
  publishedAt: nullableString,
  featured: z.boolean(),
  cta: InsightCta,
});
export type InsightCard = z.infer<typeof InsightCard>;

export const InsightDetail = InsightCard.extend({
  cta: z.object({ label: z.string(), url: z.string() }).nullable(),
  backLink: LinkSchema,
  body: nullableString,
  videoUrl: nullableString,
  related: z.array(InsightCard),
  // Co-authors, in display order (only on the detail response; cards show the main author alone).
  coAuthors: z.array(InsightAuthor).default([]),
  /** Type blocks (A7): gallery and video posts use `gallery` and `videoUrl`. */
  gallery: z.array(GalleryItem).optional(),
  newsletter: z.object({ issue: nullableString, contents: z.array(z.string()) }).nullable().optional(),
  publication: z.object({ publisher: nullableString, url: nullableString, document: DocumentSchema.nullable() }).nullable().optional(),
  seo: SeoSchema.optional(),
});
export type InsightDetail = z.infer<typeof InsightDetail>;

export const PracticeAreaDetail = PracticeAreaCard.extend({
  /** Long-form HTML intro (the API renamed the old `body` to `overview`). */
  overview: nullableString.optional(),
  body: nullableString.optional(),
  /** The API replaced `keyServices: string[]` with titled `coreServices[{ title, description }]`. */
  coreServices: z
    .array(
      z.object({ title: z.string(), description: nullableString.optional(), icon: nullableString.optional() }),
    )
    .optional(),
  keyServices: z.array(z.string()).optional(),
  /** A single lead contact replaces the old `contacts` list. */
  lead: PersonSummary.nullable().optional(),
  /** Key contacts in the firm's order; the first is also `lead` (A5). */
  keyContacts: z.array(PersonSummary).optional(),
  contacts: z.array(PersonSummary).optional(),
  /** The API now names this list `recentPublications`. */
  recentPublications: z.array(InsightCard).optional(),
  relatedInsights: z.array(InsightCard).optional(),
  homeSummary: z.string().optional(),
  heroIntro: z.string().optional(),
  heroImages: z.array(ImageSchema).optional(),
  approach: z.object({ text: z.string(), points: z.array(z.string()) }).nullable().optional(),
  industries: z.array(z.object({ name: z.string(), slug: Slug })).optional(),
  siblings: z.array(PracticeAreaLink).optional(),
  seo: SeoBasicSchema.optional(),
});
export type PracticeAreaDetail = z.infer<typeof PracticeAreaDetail>;

export const PersonDetail = PersonSummaryBase.extend({
  firstName: z.string(),
  lastName: z.string(),
  honorific: nullableString,
  postNominals: nullableString,
  instagramUrl: nullableString.optional(),
  email: nullableString.optional(),
  bio: nullableString,
  quote: nullableString,
  education: z.object({ intro: nullableString, entries: z.array(z.object({ qualification: z.string(), year: z.number().nullable() })) }).optional(),
  memberships: z.array(z.string()).optional(),
  /** Listed publications for the profile accordion, in display order; `insightSlug` links the title when set. */
  publications: z
    .array(
      z.object({
        title: z.string(),
        date: nullableString,
        label: nullableString,
        insightSlug: nullableString,
        publisher: nullableString.optional(),
        url: nullableString.optional(),
        year: z.number().nullable().optional(),
        document: DocumentSchema.nullable().optional(),
      }),
    )
    .optional(),
  office: OfficeRef.nullable(),
  /** Quotes about the attorney from the directories (A6). */
  recognition: z.array(z.object({ quote: z.string(), source: z.string(), year: z.number().nullable() })).optional(),
  /** The API now names this list `recentPublications`; both keys are accepted. */
  insights: z.array(InsightCard).optional(),
  recentPublications: z.array(InsightCard).optional(),
  /** Responsible Business stories they took part in, newest first (A6). */
  community: z.array(StoryCard).optional().default([]),
}).transform(withPersonOverrides);
export type PersonDetail = z.infer<typeof PersonDetail>;

export const OfficeSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  address: z.string(),
  hours: z.string(),
  phone: nullableString,
  email: nullableString,
  coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  directionsUrl: nullableString,
  photo: NullableImage.optional(),
});
export type Office = z.infer<typeof OfficeSchema>;

export const RecognitionDirectory = z.object({
  name: z.string(),
  slug: z.string(),
});
export type RecognitionDirectory = z.infer<typeof RecognitionDirectory>;

/**
 * A recognition badge. The API now nests the awarding body under `directory`
 * (`{ name: "IFLR 1000", slug: "iflr-1000" }`) and no longer sends `organization`/`tab`;
 * those two stay optional so older payloads keep parsing.
 */
export const Recognition = z.object({
  id: z.string(),
  title: z.string(),
  year: z.number().nullable().optional(),
  badge: NullableImage.optional(),
  url: nullableString.optional(),
  directory: RecognitionDirectory.nullable().optional(),
  organization: nullableString.optional(),
  tab: z.string().optional(),
});
export type Recognition = z.infer<typeof Recognition>;

export const RecognitionDirectoryRef = z.object({
  id: ObjectId,
  name: z.string(),
  slug: Slug,
  logo: NullableImage,
});

export const RecognitionAward = z.object({
  id: ObjectId,
  title: z.string(),
  year: z.number().int(),
  badge: NullableImage,
  directory: RecognitionDirectory,
  /** The person the award went to (A4); null for the firm. */
  awardedTo: z.object({ name: z.string(), slug: z.string() }).nullable().optional(),
});

export const RecognitionDirectoryPage = z.object({
  directory: RecognitionDirectoryRef,
  hero: HeroSchema,
  awardsEyebrow: z.string(),
  awards: z.array(RecognitionAward),
});
export type RecognitionDirectoryPage = z.infer<typeof RecognitionDirectoryPage>;

export const FaqSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  /** The pages this FAQ shows on; null (or absent) means everywhere. */
  showOn: z.array(z.string()).nullable().optional(),
});
/** Where a FAQ block can show (`showOn` values). */
export type FaqPlace =
  | "home"
  | "about"
  | "practice-areas"
  | "people"
  | "insights"
  | "careers"
  | "offices"
  | "faq"
  | "discuss-a-mandate"
  | "privacy";
export type Faq = z.infer<typeof FaqSchema>;

export const JobSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  practiceArea: PracticeAreaRef.nullable(),
  description: z.string(),
  experience: nullableString,
  employmentType: z.string(),
  employmentTypeLabel: z.string(),
  workMode: z.string(),
  workModeLabel: z.string(),
  office: OfficeRef.nullable(),
  closingDate: nullableString,
  chips: z.array(z.string()),
  /** HTML (A8). */
  requirements: nullableString.optional(),
  apply: z
    .object({ by: z.enum(["email", "form"]), email: nullableString, subject: nullableString, url: nullableString })
    .nullable()
    .optional(),
});
export type Job = z.infer<typeof JobSchema>;

export const Socials = z.object({
  instagram: nullableString,
  facebook: nullableString,
  x: nullableString,
  linkedin: nullableString,
  youtube: nullableString,
});
export type Socials = z.infer<typeof Socials>;

export const NavItem = LinkSchema.extend({ children: z.array(LinkSchema) });
export type NavItem = z.infer<typeof NavItem>;

export const Announcement = z.object({
  text: z.string(),
  link: NullableLink.optional(),
  colour: z.string().optional(),
  dismissible: z.boolean().optional().default(false),
  endsAt: nullableString.optional(),
});
export type Announcement = z.infer<typeof Announcement>;

/** Editable text for the 404, unsubscribe, search and Discuss a Mandate screens. Each is null until set. */
export const SystemPages = z.object({
  notFound: z.object({ heading: z.string(), text: z.string(), links: z.array(LinkSchema) }).nullable().optional(),
  unsubscribe: z
    .object({ heading: z.string(), text: z.string(), fieldLabel: z.string(), buttonLabel: z.string(), successMessage: z.string() })
    .nullable()
    .optional(),
  search: z.object({ helperText: z.string(), noResultsMessage: z.string(), links: z.array(LinkSchema) }).nullable().optional(),
  mandate: z
    .object({
      stepNames: z.array(z.string()),
      fieldLabels: z.record(z.string(), nullableString.optional()),
      consentText: z.string(),
      confirmationTitle: z.string(),
      confirmationText: z.string(),
    })
    .nullable()
    .optional(),
});
export type SystemPages = z.infer<typeof SystemPages>;
export type MandateText = NonNullable<SystemPages["mandate"]>;

export const SiteSchema = z.object({
  topBarLinks: z.array(LinkSchema).optional().default([]),
  menuButton: NullableLink.optional(),
  announcement: Announcement.nullable().optional(),
  systemPages: SystemPages.optional().default({}),
  settings: z.object({
    firmName: z.string(),
    legalDescriptor: z.string(),
    tagline: z.string(),
    foundedYear: z.number(),
    phone: nullableString,
    email: nullableString,
    socials: Socials,
    copyright: z.string(),
    /** Site identity set by the firm (A3); null keeps the site's own files and wording. */
    logo: NullableImage.optional(),
    favicon: NullableImage.optional(),
    shareImage: NullableImage.optional(),
    seoDefaults: z.object({ title: nullableString, description: nullableString }).nullable().optional(),
  }),
  nav: z.array(NavItem),
  footer: z.object({
    tagline: z.string(),
    links: z.array(LinkSchema),
    practiceAreas: z.array(PracticeAreaRef),
    offices: z.array(FooterOffice),
    legalLinks: z.array(LinkSchema),
    newsletter: SiteNewsletter,
    socials: Socials,
    copyright: z.string(),
  }),
  faqSection: z.object({
    eyebrow: nullableString,
    title: z.string(),
    items: z.array(FaqSchema),
    stillHaveQuestions: z.object({
      title: z.string(),
      text: z.string(),
      actions: z.array(LinkSchema),
    }),
  }),
  contactCallout: z.object({
    title: z.string(),
    text: z.string(),
    primaryCta: NullableLink,
    secondaryCta: NullableLink,
  }),
});
export type Site = z.infer<typeof SiteSchema>;

/* ---------- Library sections (A1) ---------- */

const after = { after: nullableString.optional().default(null) };
const PersonSummaryLoose = z.lazy(() => PersonSummary);
export const LibrarySectionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hero"), ...after, title: z.string(), text: nullableString, image: NullableImage, primaryButton: NullableLink, secondaryButton: NullableLink }),
  z.object({ type: z.literal("text"), ...after, heading: nullableString, body: z.string() }),
  z.object({ type: z.literal("imageText"), ...after, heading: nullableString, body: z.string(), image: NullableImage, imageSide: z.enum(["left", "right"]).catch("left") }),
  z.object({
    type: z.literal("eventDetails"),
    ...after,
    startsAt: nullableString,
    endsAt: nullableString,
    venue: nullableString,
    dressCode: nullableString,
    button: NullableLink,
  }),
  z.object({ type: z.literal("agenda"), ...after, heading: nullableString, items: z.array(z.object({ time: z.string(), title: z.string(), text: nullableString })) }),
  z.object({
    type: z.literal("speakers"),
    ...after,
    heading: nullableString,
    speakers: z.array(z.object({ person: PersonSummaryLoose.nullable(), name: nullableString, role: nullableString, photo: NullableImage })),
  }),
  z.object({ type: z.literal("gallery"), ...after, heading: nullableString, text: nullableString, items: z.array(GalleryItem) }),
  z.object({
    type: z.literal("video"),
    ...after,
    title: nullableString,
    text: nullableString,
    videoUrl: nullableString,
    video: VideoFileSchema.nullable(),
    poster: NullableImage,
  }),
  z.object({ type: z.literal("faqs"), ...after, heading: nullableString, faqs: z.array(FaqSchema) }),
  z.object({ type: z.literal("cta"), ...after, title: z.string(), text: nullableString, button: NullableLink }),
  z.object({
    type: z.literal("logos"),
    ...after,
    heading: nullableString,
    logos: z.array(z.object({ image: NullableImage, name: nullableString, url: nullableString })),
  }),
  z.object({ type: z.literal("form"), ...after, kind: z.string(), heading: nullableString, text: nullableString }),
]);
export type LibrarySection = z.infer<typeof LibrarySectionSchema>;

/** Library sections: one the site can't read (a new type, a changed shape) is left out rather than failing the page. */
export const LibrarySections = z
  .array(z.unknown())
  .optional()
  .default([])
  .transform((items) =>
    items.flatMap((item) => {
      const parsed = LibrarySectionSchema.safeParse(item);
      if (!parsed.success) console.warn("[api] Skipping a library section the site can't read", (item as { type?: unknown })?.type);
      return parsed.success ? [parsed.data] : [];
    }),
  );

/* ---------- Composed pages ---------- */

const seo = {
  seo: SeoSchema.optional(),
  /** The page's sections in order (A1); hidden sections are left out. Absent on older payloads. */
  layout: z.array(z.string()).optional(),
  sections: LibrarySections,
};

export const ButtonLink = LinkSchema.extend({ style: z.enum(["solid", "outline"]).catch("solid").optional() });
export type ButtonLink = z.infer<typeof ButtonLink>;

export const HeroSlide = z.object({
  image: NullableImage,
  headline: z.string(),
  paragraph: nullableString,
  primaryButton: ButtonLink.nullable(),
  secondaryButton: ButtonLink.nullable(),
});
export type HeroSlide = z.infer<typeof HeroSlide>;

export const HeroCarousel = z.object({
  autoplay: z.boolean(),
  intervalSeconds: z.number(),
  pauseOnHover: z.boolean(),
  showArrows: z.boolean(),
  showDots: z.boolean(),
});
export type HeroCarousel = z.infer<typeof HeroCarousel>;

export const EventFeature = z.object({
  flyer: NullableImage,
  label: nullableString,
  title: z.string(),
  caption: nullableString,
  cta: NullableLink,
});
export type EventFeature = z.infer<typeof EventFeature>;

export const HomePage = z.object({
  key: z.literal("home"),
  hero: HeroSchema.extend({
    /** The slides to show now, already filtered by the API (A2). Empty: use title, subtitle and images. */
    slides: z.array(HeroSlide).optional().default([]),
    carousel: HeroCarousel.nullable().optional(),
  }),
  eventFeature: EventFeature.nullable().optional(),
  /** The next event post, shown while there is no hand-made `eventFeature` (A2). */
  upcomingEvent: InsightCard.nullable().optional(),
  /** The Responsible Business story the editor chose to show on Home too, or null (A2). */
  featuredStory: StoryCard.nullable().optional(),
  aboutFirm: z.object({
    eyebrow: nullableString.optional(),
    title: z.string(),
    paragraphs: z.array(z.string()),
    cta: NullableLink,
  }),
  videoShowcase: z.object({
    videoUrl: nullableString,
    poster: NullableImage,
    caption: nullableString.optional(),
  }),
  /**
   * Recognition band. The API replaced `recognitionTabs` + `recognitions{achievements,recognizedBy}`
   * with one `recognitionSection` carrying a single `badges` list.
   */
  recognitionSection: z.object({
    eyebrow: nullableString.optional(),
    title: nullableString.optional(),
    cta: OptionalLooseLink,
    image: NullableImage.optional(),
    badges: z.array(Recognition),
  }),
  practiceSection: SectionHeader,
  practiceAreas: z.array(PracticeAreaCard),
  leadershipSection: SectionHeader,
  leadership: z.array(PersonSummary),
  whyChooseUs: z.object({
    eyebrow: nullableString,
    title: z.string(),
    text: z.string(),
    points: z.array(IconItem),
    image: NullableImage,
  }),
  insightsSection: SectionHeader,
  latestInsights: z.array(InsightCard),
  ...seo,
});
export type HomePage = z.infer<typeof HomePage>;

export const AboutPage = z.object({
  key: z.literal("about"),
  hero: HeroSchema,
  story: z.object({
    eyebrow: nullableString,
    title: z.string(),
    paragraphs: z.array(z.string()),
    quote: nullableString,
    quotePerson: PersonSummary.nullable(),
    profileDownload: z.object({ leadText: z.string(), linkLabel: z.string(), document: z.object({ url: z.string(), title: z.string(), bytes: z.number(), mimeType: z.literal("application/pdf") }).nullable() }).nullable().optional(),
  }),
  stats: z.object({
    title: z.string(),
    items: z.array(
      z.object({ value: z.string(), caption: z.string(), label: z.string() }),
    ),
  }),
  missionSection: z.object({
    eyebrow: nullableString,
    title: z.string(),
    image: NullableImage,
    items: z.array(z.object({ title: z.string(), body: z.string() })),
  }),
  principles: z.object({
    eyebrow: nullableString,
    title: z.string(),
    image: NullableImage,
    items: z.array(IconItem),
  }),
  awardsList: z.object({
    eyebrow: nullableString,
    title: z.string(),
    paragraph: nullableString.optional(),
    image: NullableImage,
    items: z.array(
      z.object({
        name: z.string(),
        slug: z.string().optional(),
        // The API stopped sending `url` on every award; only linked ones carry it.
        url: nullableString.optional(),
      }),
    ),
  }),
  ...seo,
});
export type AboutPage = z.infer<typeof AboutPage>;

export const PracticeAreasPage = z.object({
  key: z.literal("practice-areas"),
  hero: HeroSchema,
  gridSection: SectionHeader,
  practiceAreas: z.array(PracticeAreaCard),
  csrBanner: z
    .object({
      title: z.string(),
      text: z.string(),
      /** The API now sends `images: Image[]`; `image` is kept for older payloads. */
      image: NullableImage.optional(),
      images: z.array(ImageSchema).optional(),
      cta: NullableLink,
    })
    .nullable(),
  ...seo,
});
export type PracticeAreasPage = z.infer<typeof PracticeAreasPage>;

export const PeoplePage = z.object({
  key: z.literal("people"),
  hero: HeroSchema,
  directorySection: SectionHeader,
  roleFilters: z.array(FilterOption),
  practiceAreaFilters: z.array(FilterOption),
  /** What the directory cards show (A6). */
  directoryCard: z.object({ showTitle: z.boolean(), showPracticeAreas: z.boolean() }).nullable().optional(),
  ...seo,
});
export type PeoplePage = z.infer<typeof PeoplePage>;

export const InsightsPage = z.object({
  key: z.literal("insights"),
  hero: HeroSchema.nullable(),
  featured: z.array(InsightCard),
  categoryFilters: z.array(FilterOption),
  practiceAreaFilters: z.array(FilterOption),
  listingSection: SectionHeader,
  /** Listing options (A7): page size and which filters show. */
  listing: z
    .object({
      pageSize: z.number().int().min(1),
      filters: z.object({ category: z.boolean(), practiceArea: z.boolean(), search: z.boolean() }).partial(),
    })
    .nullable()
    .optional(),
  ...seo,
});
export type InsightsPage = z.infer<typeof InsightsPage>;

export const CareersPage = z.object({
  key: z.literal("careers"),
  hero: HeroSchema,
  jobsSection: z.object({
    eyebrow: nullableString.optional(),
    title: z.string(),
    cta: NullableLink.optional(),
    emptyState: z.object({ title: z.string(), body: z.string(), ctaLabel: z.string(), email: nullableString.optional() }).nullable().optional(),
  }),
  jobs: z.array(JobSchema),
  ...seo,
});
export type CareersPage = z.infer<typeof CareersPage>;

export const FaqPage = z.object({
  key: z.literal("faq"),
  hero: HeroSchema,
  ...seo,
});
export type FaqPage = z.infer<typeof FaqPage>;

export const OfficesPage = z.object({
  key: z.literal("offices"),
  hero: HeroSchema,
  offices: z.array(OfficeSchema),
  /** Display options for the offices list (A9). */
  officesSection: z
    .object({ layout: z.enum(["cards", "list"]).catch("cards"), showMap: z.boolean(), showHours: z.boolean(), showPhoto: z.boolean() })
    .nullable()
    .optional(),
  generalContacts: z.array(z.object({ key: z.string(), label: z.string(), email: nullableString, phone: nullableString })).optional().default([]),
  ...seo,
});
export type OfficesPage = z.infer<typeof OfficesPage>;

export const Cause = z.object({ slug: z.string(), name: z.string(), icon: nullableString, description: nullableString });
export type Cause = z.infer<typeof Cause>;

export const Partner = z.object({ slug: z.string(), name: z.string(), logo: NullableImage, website: nullableString, description: nullableString });
export type Partner = z.infer<typeof Partner>;

export const ProBonoHighlight = z.object({
  title: z.string(),
  practiceArea: PracticeAreaLink.nullable(),
  summary: z.string(),
  beneficiary: nullableString,
  year: z.number(),
});
export type ProBonoHighlight = z.infer<typeof ProBonoHighlight>;

/** One story, the page at /responsible-business/{slug} (A13). Empty sections are empty lists or null, and hidden. */
export const StoryDetail = StoryCard.extend({
  /** HTML; a `<blockquote>` is a pull quote. */
  body: nullableString,
  gallery: z.array(z.object({ image: ImageSchema, caption: nullableString })),
  /** Exactly one of `video` (uploaded) and `url` (YouTube, Instagram, LinkedIn or Facebook) is set. */
  videos: z.array(z.object({ video: VideoFileSchema.nullable(), url: nullableString, poster: NullableImage, caption: nullableString })),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  partners: z.array(Partner),
  impact: z.array(z.object({ label: z.string(), value: z.number() })),
  people: z.array(PersonSummary),
  downloads: z.array(DocumentSchema),
  seo: SeoSchema.optional(),
});
export type StoryDetail = z.infer<typeof StoryDetail>;

/** "Responsible Business" (CSR). The stories grid itself is `GET /stories`, filtered by cause and year. */
export const ResponsibleBusinessPage = z.object({
  key: z.literal("responsible-business"),
  title: z.string(),
  images: z.array(ImageSchema),
  backLink: LinkSchema,
  intro: nullableString.optional(),
  /** Figures totalled by the API over the live stories. */
  impactSummary: z.object({ items: z.array(z.object({ label: z.string(), total: z.number() })) }).nullable().optional(),
  causes: z.array(Cause).optional().default([]),
  featuredStory: StoryCard.nullable().optional(),
  proBono: z.array(ProBonoHighlight).optional().default([]),
  partners: z.array(Partner).optional().default([]),
  partnerWithUs: z.object({ headline: z.string(), text: nullableString, cta: NullableLink }).nullable().optional(),
  ...seo,
});
export type ResponsibleBusinessPage = z.infer<typeof ResponsibleBusinessPage>;

/** The sections every /recognitions/{slug} page shares; the directory's own content comes from `GET /recognitions/{slug}`. */
export const RecognitionPage = z.object({ key: z.literal("recognition"), ...seo });

export const PageSchemas = {
  home: HomePage,
  about: AboutPage,
  "practice-areas": PracticeAreasPage,
  people: PeoplePage,
  insights: InsightsPage,
  careers: CareersPage,
  faq: FaqPage,
  offices: OfficesPage,
  "responsible-business": ResponsibleBusinessPage,
  recognition: RecognitionPage,
} as const;
export type PageKey = keyof typeof PageSchemas;
export type PageOf<K extends PageKey> = z.infer<(typeof PageSchemas)[K]>;

/* ---------- Envelopes ---------- */

export const PaginationMeta = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
export type PaginationMeta = z.infer<typeof PaginationMeta>;

export const SearchResults = z.object({
  practiceAreas: z.array(PracticeAreaCard),
  people: z.array(PersonSummary),
  insights: z.array(InsightCard),
});
export type SearchResults = z.infer<typeof SearchResults>;

export const ApiErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;

export const SubmissionReceipt = z.object({ reference: z.string() });

/* ---------- Custom pages, legal pages, redirects (A10 to A12) ---------- */

export const CustomPage = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  template: z.string(),
  sections: LibrarySections,
  seo: SeoSchema.optional(),
});
export type CustomPage = z.infer<typeof CustomPage>;

const LegalInline = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), html: z.string() }),
  z.object({ type: z.literal("bullets"), items: z.array(z.string()) }),
]);
export const LegalBlock = z.union([
  LegalInline,
  z.object({ type: z.literal("table"), columns: z.array(z.string()), rows: z.array(z.array(z.string())) }),
  z.object({
    type: z.literal("clause"),
    id: z.string(),
    number: z.string(),
    anchor: z.string(),
    heading: nullableString,
    blocks: z.array(LegalInline),
  }),
]);
export type LegalBlock = z.infer<typeof LegalBlock>;

export const LegalPageSchema = z.object({
  key: z.string(),
  title: z.string(),
  body: z.string(),
  sections: z
    .array(z.object({ id: z.string(), number: z.string(), anchor: z.string(), heading: z.string(), blocks: z.array(LegalBlock) }))
    .optional()
    .default([]),
  noindex: z.boolean().optional().default(true),
  updatedAt: nullableString.optional(),
});
export type LegalPage = z.infer<typeof LegalPageSchema>;

export const RedirectTarget = z.object({ to: z.string(), type: z.union([z.literal(301), z.literal(302)]) });
export type RedirectTarget = z.infer<typeof RedirectTarget>;

/* ---------- Bookings (A13) ---------- */

export const BookableLawyer = z.object({
  id: z.string(),
  person: PersonSummaryBase,
  office: OfficeRef.nullable(),
  meetingModes: z.array(z.string()),
});
export type BookableLawyer = z.infer<typeof BookableLawyer>;

export const BookingSlots = z.object({
  lawyer: z.string(),
  meetingMinutes: z.number(),
  slots: z.array(z.object({ start: z.string(), end: z.string() })),
});
export type BookingSlots = z.infer<typeof BookingSlots>;

export const BookingReceipt = z.object({ reference: z.string(), confirmationMessage: z.string().optional() });
