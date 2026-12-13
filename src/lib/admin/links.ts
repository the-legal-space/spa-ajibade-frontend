// The link picker's choices: every place on this site a link can go.

import { adminJson } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";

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
