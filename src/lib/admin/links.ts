// The link picker's choices: every place on this site a link can go.

import { adminJson } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";
import { PAGE_KEYS } from "@/lib/admin/pages-live";

export type LinkTarget = {
  group: "Pages" | "Sections" | "Practice areas" | "People" | "Insights";
  title: string;
  path: string;
  /** Why someone might not want to link there yet. */
  warning?: string;
};

type ApiTarget = {
  title: string;
  path: string;
  status: "draft" | "published";
  isEmpty: boolean;
};

const GROUPS: [string, LinkTarget["group"]][] = [
  ["pages", "Pages"],
  ["sections", "Sections"],
  ["practiceAreas", "Practice areas"],
  ["people", "People"],
  ["insights", "Insights"],
];

const DEMO_TARGETS: LinkTarget[] = [
  { group: "Pages", title: "Home", path: "/" },
  { group: "Pages", title: "About Us", path: "/about-us" },
  { group: "Pages", title: "Our People", path: "/our-people" },
  { group: "Pages", title: "Insights & News", path: "/insights" },
  { group: "Pages", title: "Careers", path: "/careers" },
  { group: "Sections", title: "About Us: Our story", path: "/about-us#story" },
  {
    group: "Practice areas",
    title: "Tax",
    path: "/practice-areas/tax",
  },
  {
    group: "People",
    title: "Dr. John Onyido",
    path: "/our-people/john-onyido",
  },
];

/** Pages, page sections, practice areas, people and posts that match. Everything common when `q` is empty. */
export async function findLinkTargets(q: string): Promise<LinkTarget[]> {
  if (DEMO) {
    const needle = q.toLowerCase();
    return DEMO_TARGETS.filter((t) => t.title.toLowerCase().includes(needle));
  }
  const { data } = await adminJson<{ data: Record<string, ApiTarget[]> }>(
    "/admin/link-targets",
    { query: { q: q || undefined } },
  );
  return GROUPS.flatMap(([key, group]) =>
    (data[key] ?? []).map((t) => ({
      group,
      title: t.title,
      path: t.path,
      warning:
        t.status === "draft"
          ? "Not published yet"
          : t.isEmpty
            ? "Nothing on it yet"
            : undefined,
    })),
  );
}

// The API's own dashboard addresses (in the bell and in search) as this admin's.
const SCREENS: Record<string, string> = {
  bookings: "/admin/bookings/",
  enquiries: "/admin/bookings/",
  messages: "/admin/messages/",
  subscribers: "/admin/subscribers/",
  applications: "/admin/careers/",
  media: "/admin/media/",
  settings: "/admin/settings/",
  users: "/admin/users/",
  legal: "/admin/legal/",
  jobs: "/admin/careers/",
  faqs: "/admin/blocks/faqs/",
  offices: "/admin/offices/",
};

const EDITORS: Record<string, (id: string) => string> = {
  bookings: (id) => `/admin/bookings/view/?id=${id}`,
  messages: (id) => `/admin/messages/view/?id=${id}`,
  insights: (id) => `/admin/insights/post/?id=${id}`,
  people: (id) => `/admin/people/edit/?id=person-${id}`,
  "practice-areas": (id) =>
    `/admin/practice-areas/edit/?id=practice-area-${id}`,
  "custom-pages": (id) => `/admin/pages/edit/?id=custom-${id}`,
  legal: (id) => `/admin/legal/edit/?id=legal-${id}`,
  pages: pageEditor,
};

function pageEditor(key: string) {
  if (key === "home" || key === "about") return `/admin/pages/${key}/`;
  if (key === "responsible-business") return "/admin/responsible-business/";
  if (key === "offices") return "/admin/offices/";
  const id = Object.entries(PAGE_KEYS).find(([, k]) => k === key)?.[0] ?? key;
  return `/admin/pages/edit/?id=${id}`;
}

/** "/content/people/123" or "/pages/home#heroSlides" as the screen here that opens it. */
export function dashboardHref(path: string) {
  const [screen = "", id] = path
    .replace(/[#?].*$/, "")
    .replace(/^\/(admin\/)?(content\/)?/, "")
    .split("/");
  const editor = EDITORS[screen];
  if (id && editor) return editor(id);
  return SCREENS[screen] ?? "/admin/";
}
