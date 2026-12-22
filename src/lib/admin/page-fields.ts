// What can be edited in each section of each website page, and in the sections of the library that can be
// added to any page. Keys are written from the top of the page's record, such as "hero.title".

import type { FieldDef } from "@/lib/admin/fields";

const text = (
  key: string,
  label: string,
  extra: Partial<FieldDef> = {},
): FieldDef => ({ key, label, type: "text", ...extra });
const long = (
  key: string,
  label: string,
  extra: Partial<FieldDef> = {},
): FieldDef => ({ key, label, type: "long", ...extra });
const link = (key: string, label: string): FieldDef => ({
  key,
  label,
  type: "link",
});
const image = (key: string, label: string, hint?: string): FieldDef => ({
  key,
  label,
  type: "image",
  hint,
});
const toggle = (key: string, label: string, hint?: string): FieldDef => ({
  key,
  label,
  type: "toggle",
  fallback: true,
  hint,
});
const when = (key: string, label: string, hint?: string): FieldDef => ({
  key,
  label: `${label} (Lagos time)`,
  type: "datetime",
  hint,
});

const eyebrow = (section: string) =>
  text(`${section}.eyebrow`, "Small heading above the title");
const title = (section: string) =>
  text(`${section}.title`, "Title", { required: true });
const header = (section: string): FieldDef[] => [
  eyebrow(section),
  title(section),
  link(`${section}.cta`, "Button"),
];
const hero = (): FieldDef[] => [
  title("hero"),
  long("hero.subtitle", "Intro"),
  { key: "hero.images", label: "Pictures", type: "images", limit: 8 },
  link("hero.primaryCta", "Main button"),
  link("hero.secondaryCta", "Second button"),
];
// About's sections build the About Us menu.
const menu = (section: string): FieldDef[] => [
  toggle(`${section}.showInMenu`, "Show in the About Us menu"),
  text(`${section}.menuName`, "Name in the menu", {
    max: 60,
    hint: "Leave empty to use the title.",
  }),
];

const PAGES: Record<string, Record<string, FieldDef[]>> = {
  home: {
    hero: [
      ...hero(),
      toggle("hero.carousel.autoplay", "Change slides by itself"),
      {
        key: "hero.carousel.intervalSeconds",
        label: "Seconds on each slide",
        type: "number",
        fallback: 6,
      },
      toggle("hero.carousel.pauseOnHover", "Pause while the mouse is on it"),
      toggle("hero.carousel.showArrows", "Show the arrows"),
      toggle("hero.carousel.showDots", "Show the dots"),
    ],
    aboutFirm: [
      eyebrow("aboutFirm"),
      title("aboutFirm"),
      long("aboutFirm.paragraphs", "Text", {
        paragraphs: true,
        hint: "Leave an empty line between paragraphs.",
      }),
      link("aboutFirm.cta", "Button"),
    ],
    eventFeature: [
      text("eventFeature.label", "Small heading"),
      text("eventFeature.title", "Title", { required: true }),
      long("eventFeature.caption", "Text"),
      image("eventFeature.flyer", "Flyer"),
      link("eventFeature.cta", "Button"),
      when(
        "eventFeature.hideAfter",
        "Take it down after",
        "It comes off Home by itself.",
      ),
    ],
    videoShowcase: [
      text("videoShowcase.videoUrl", "Video link", {
        hint: "Paste the YouTube or Vimeo address. Without one the site plays its built-in default video.",
      }),
      image("videoShowcase.poster", "Picture before it plays"),
      long("videoShowcase.caption", "Caption"),
    ],
    recognitionSection: [
      ...header("recognitionSection"),
      image("recognitionSection.image", "Picture"),
      {
        key: "recognitionSection.badges",
        label: "Awards to show, in order",
        type: "pick",
        from: "awards",
        hint: "With none chosen, it shows the awards marked for Home.",
      },
    ],
    practiceSection: [
      ...header("practiceSection"),
      {
        key: "practiceSection.areas",
        label: "Practice areas to show, in order",
        type: "pick",
        from: "areas",
        limit: 6,
        hint: "With none chosen, it shows the areas marked for Home.",
      },
    ],
    leadershipSection: [
      ...header("leadershipSection"),
      {
        key: "leadershipSection.people",
        label: "People to show, in order",
        type: "pick",
        from: "people",
        limit: 4,
        hint: "With none chosen, it shows the people marked for Home.",
      },
    ],
    whyChooseUs: [
      eyebrow("whyChooseUs"),
      title("whyChooseUs"),
      long("whyChooseUs.text", "Text", { required: true }),
      image("whyChooseUs.image", "Picture"),
      {
        key: "whyChooseUs.points",
        label: "Reasons",
        type: "rows",
        rowName: "reason",
        columns: [
          text("title", "Title", { required: true }),
          long("text", "Text"),
          { key: "icon", label: "Icon", type: "icon", fallback: "award" },
        ],
      },
    ],
    insightsSection: [
      ...header("insightsSection"),
      {
        key: "insightsSection.mode",
        label: "Which posts",
        type: "choice",
        fallback: "latest",
        options: [
          ["latest", "The latest ones"],
          ["pick", "Ones I choose"],
        ],
      },
      {
        key: "insightsSection.count",
        label: "How many",
        type: "choice",
        fallback: 3,
        options: ["1", "2", "3", "4", "5", "6"].map((n) => [n, n]),
      },
      {
        key: "insightsSection.categories",
        label: "Only from these categories",
        type: "pick",
        from: "categories",
        hint: "With none chosen, posts come from every category.",
      },
      {
        key: "insightsSection.pinned",
        label: "Posts to show first, in order",
        type: "pick",
        from: "posts",
        limit: 6,
      },
    ],
  },
  about: {
    hero: hero(),
    story: [
      eyebrow("story"),
      title("story"),
      long("story.paragraphs", "Text", {
        paragraphs: true,
        hint: "Leave an empty line between paragraphs.",
      }),
      long("story.quote", "Quote"),
      {
        key: "story.quotePerson",
        label: "Who said it",
        type: "pick",
        from: "people",
        single: true,
      },
      text("story.profileDownload.leadText", "Line above the firm profile", {
        required: true,
      }),
      text("story.profileDownload.linkLabel", "Firm profile link", {
        required: true,
      }),
      {
        key: "story.profileDownload.document",
        label: "Firm profile (PDF)",
        type: "document",
      },
      ...menu("story"),
    ],
    stats: [
      title("stats"),
      {
        key: "stats.items",
        label: "Numbers",
        type: "rows",
        rowName: "number",
        columns: [
          text("value", "Number", {
            required: true,
            hint: "For example 59 or 500+.",
          }),
          text("label", "What it counts", { required: true }),
          text("caption", "Line under it", { required: true }),
        ],
      },
      ...menu("stats"),
    ],
    missionSection: [
      eyebrow("missionSection"),
      title("missionSection"),
      image("missionSection.image", "Picture"),
      {
        key: "missionSection.items",
        label: "Mission, vision and values",
        type: "rows",
        rowName: "item",
        columns: [
          text("title", "Title", { required: true }),
          long("body", "Text", { required: true }),
        ],
      },
      ...menu("missionSection"),
    ],
    principles: [
      eyebrow("principles"),
      title("principles"),
      image("principles.image", "Picture"),
      {
        key: "principles.items",
        label: "Principles",
        type: "rows",
        rowName: "principle",
        columns: [
          text("title", "Title", { required: true }),
          long("text", "Text"),
          { key: "icon", label: "Icon", type: "icon", fallback: "award" },
        ],
      },
      ...menu("principles"),
    ],
    awardsList: [
      eyebrow("awardsList"),
      title("awardsList"),
      long("awardsList.paragraph", "Text"),
      image("awardsList.image", "Picture"),
      ...menu("awardsList"),
    ],
  },
  "practice-areas": {
    hero: hero(),
    gridSection: header("gridSection"),
    csrBanner: [
      title("csrBanner"),
      long("csrBanner.text", "Text", { required: true }),
      { key: "csrBanner.images", label: "Pictures", type: "images", limit: 8 },
      link("csrBanner.cta", "Button"),
    ],
  },
  people: {
    hero: hero(),
    directorySection: [
      ...header("directorySection"),
      toggle("directoryCard.showTitle", "Show titles on the cards"),
      toggle(
        "directoryCard.showPracticeAreas",
        "Show practice areas on the cards",
      ),
    ],
  },
  insights: {
    hero: [
      ...hero(),
      {
        key: "featuredCarousel.mode",
        label: "Featured posts",
        type: "choice",
        fallback: "latest",
        options: [
          ["latest", "The latest ones"],
          ["pick", "Ones I choose"],
        ],
      },
      {
        key: "featuredCarousel.posts",
        label: "Featured posts, in order",
        type: "pick",
        from: "posts",
        limit: 3,
      },
    ],
    listingSection: [
      ...header("listingSection"),
      {
        key: "listing.pageSize",
        label: "Posts on each page",
        type: "number",
        fallback: 9,
      },
      toggle("listing.filters.search", "Show the search box"),
      toggle("listing.filters.category", "Show the category tabs"),
      toggle("listing.filters.practiceArea", "Show the practice area filter"),
    ],
  },
  careers: {
    hero: hero(),
    jobsSection: [
      ...header("jobsSection"),
      text("jobsSection.emptyState.title", "Heading when no roles are open", {
        required: true,
      }),
      {
        key: "jobsSection.emptyState.body",
        label: "Message when no roles are open",
        type: "rich",
        required: true,
      },
      text("jobsSection.emptyState.ctaLabel", "Its button", { required: true }),
      text("jobsSection.emptyState.email", "CVs go to", {
        hint: "Leave empty to use the HR address.",
      }),
    ],
  },
  offices: {
    hero: hero(),
    officesSection: [
      {
        key: "officesSection.layout",
        label: "Show the offices as",
        type: "choice",
        fallback: "cards",
        options: [
          ["cards", "Cards"],
          ["list", "A list"],
        ],
      },
      toggle("officesSection.showMap", "Show the map"),
      toggle("officesSection.showHours", "Show opening hours"),
      toggle("officesSection.showPhoto", "Show office photos"),
    ],
    contactsSection: [
      {
        key: "contactsSection.contacts",
        label: "Contacts to show, in order",
        type: "pick",
        from: "contacts",
        limit: 10,
        hint: "The list itself is in Shared blocks, under Footer and offices.",
      },
    ],
  },
  faq: { hero: hero() },
  "responsible-business": {
    title: [text("title", "Title", { required: true })],
    images: [{ key: "images", label: "Pictures", type: "images", limit: 10 }],
    intro: [long("intro", "Intro")],
    impactSummary: [
      {
        key: "impactSummary.measures",
        label: "What to count",
        type: "list",
        hint: "One per line, for example People helped. Stories give the numbers, and the site adds them up.",
      },
    ],
    featuredStory: [
      {
        key: "featuredStory.story",
        label: "The story that leads the page",
        type: "pick",
        from: "stories",
        single: true,
      },
      {
        key: "featuredStory.showOnHome",
        label: "Show it on Home too",
        type: "toggle",
      },
    ],
    partnerWithUs: [
      text("partnerWithUs.headline", "Title", { required: true }),
      long("partnerWithUs.text", "Text"),
      link("partnerWithUs.cta", "Button"),
    ],
    backLink: [link("backLink", "Link back")],
  },
  recognition: {
    directoryPage: [
      text("directoryPage.awardsEyebrow", "Small heading above the awards", {
        required: true,
      }),
      link("directoryPage.primaryCta", "Main button"),
      link("directoryPage.secondaryCta", "Second button"),
    ],
  },
};

/** The fields of one section of a page, or null for one this list doesn't know. */
export function pageSectionFields(page: string, section: string) {
  return PAGES[page]?.[section] ?? null;
}

/** One slide of Home's carousel. */
export const SLIDE_FIELDS: FieldDef[] = [
  image("image", "Picture"),
  text("alt", "What the picture shows", {
    hint: "Read out to people who can't see it. Leave empty to use the one in Media.",
  }),
  text("headline", "Headline", { required: true }),
  long("paragraph", "Text"),
  { ...link("primaryButton", "Main button"), linkStyle: "solid" },
  { ...link("secondaryButton", "Second button"), linkStyle: "outline" },
  when("showFrom", "Show from", "Leave empty to show it now."),
  when("hideAfter", "Hide after", "Leave empty to keep it."),
];
export const MAX_SLIDES = 8;

/** Sections that can be added to any page, and how each is described in the picker. */
export const LIBRARY: Record<
  string,
  { name: string; about: string; fields: FieldDef[] }
> = {
  text: {
    name: "Text",
    about: "A heading and formatted text",
    fields: [
      text("heading", "Heading"),
      { key: "body", label: "Text", type: "rich", required: true },
    ],
  },
  imageText: {
    name: "Picture and text",
    about: "A picture beside the text",
    fields: [
      text("heading", "Heading"),
      { key: "body", label: "Text", type: "rich", required: true },
      image("image", "Picture"),
      {
        key: "imageSide",
        label: "Picture on the",
        type: "choice",
        fallback: "left",
        options: [
          ["left", "Left"],
          ["right", "Right"],
        ],
      },
    ],
  },
  hero: {
    name: "Big header",
    about: "A title over a picture, with buttons",
    fields: [
      text("title", "Title", { required: true }),
      long("text", "Text"),
      image("image", "Picture"),
      link("primaryButton", "Main button"),
      link("secondaryButton", "Second button"),
    ],
  },
  cta: {
    name: "Call to action",
    about: "A short line and a button",
    fields: [
      text("title", "Title", { required: true }),
      long("text", "Text"),
      link("button", "Button"),
    ],
  },
  gallery: {
    name: "Gallery",
    about: "Photos in a grid",
    fields: [
      text("heading", "Heading"),
      long("text", "Text"),
      { key: "images", label: "Photos", type: "images", limit: 60 },
    ],
  },
  video: {
    name: "Video",
    about: "A YouTube or Vimeo video, or one from Media",
    fields: [
      text("title", "Title"),
      long("text", "Text"),
      text("videoUrl", "Video link", {
        hint: "Paste the YouTube or Vimeo address, or choose a file below.",
      }),
      { key: "video", label: "Video from Media", type: "video" },
      image("poster", "Picture before it plays"),
    ],
  },
  faqs: {
    name: "Questions and answers",
    about: "Questions picked from the FAQs",
    fields: [
      text("heading", "Heading"),
      {
        key: "faqs",
        label: "Questions, in order",
        type: "pick",
        from: "faqs",
        limit: 20,
      },
    ],
  },
  eventDetails: {
    name: "Event details",
    about: "Date, place, dress code and a button",
    fields: [
      when("startsAt", "Starts"),
      when("endsAt", "Ends"),
      text("venue", "Place"),
      text("dressCode", "Dress code"),
      link("button", "Button"),
    ],
  },
  agenda: {
    name: "Agenda",
    about: "What happens, and when",
    fields: [
      text("heading", "Heading"),
      {
        key: "items",
        label: "Agenda",
        type: "rows",
        rowName: "item",
        limit: 30,
        columns: [
          text("title", "What happens", { required: true }),
          text("time", "Time", { required: true, hint: "For example 10:00." }),
          long("text", "More about it"),
        ],
      },
    ],
  },
  speakers: {
    name: "Speakers",
    about: "Our people and guests",
    fields: [
      text("heading", "Heading"),
      {
        key: "speakers",
        label: "Speakers",
        type: "rows",
        rowName: "speaker",
        limit: 20,
        columns: [
          {
            key: "person",
            label: "From Our People",
            type: "pick",
            from: "people",
            single: true,
          },
          text("name", "Or a guest's name"),
          text("role", "What they do"),
          image("photo", "Guest's photo"),
        ],
      },
    ],
  },
  logos: {
    name: "Logos",
    about: "Partner or sponsor logos in a row",
    fields: [
      text("heading", "Heading"),
      {
        key: "logos",
        label: "Logos",
        type: "rows",
        rowName: "logo",
        limit: 40,
        columns: [
          text("name", "Name"),
          image("image", "Logo"),
          text("url", "Their website"),
        ],
      },
    ],
  },
  form: {
    name: "Form",
    about: "A sign-up or RSVP form",
    fields: [
      {
        key: "kind",
        label: "Form",
        type: "choice",
        fallback: "signup",
        options: [
          ["signup", "Newsletter sign-up"],
          ["rsvp", "RSVP"],
        ],
      },
      text("heading", "Heading"),
      long("text", "Text"),
    ],
  },
};
