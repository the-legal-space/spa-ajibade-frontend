import type { NavItem } from "@/lib/api/schemas";

/**
 * Dropdowns from the Figma main navigation, used only while the CMS sends none for that item. Editors now
 * control the menu (A3): the About Us dropdown links to the page's section anchors and the Insights one
 * lists the firm's own categories, so the CMS's children win whenever there are any.
 */
const DROPDOWNS: Record<string, NavItem["children"]> = {
  "/about": [
    { label: "Our Story", href: "/about#story", kind: "internal" },
    { label: "Mission, Vision & Values", href: "/about#mission", kind: "internal" },
    { label: "Our Principles", href: "/about#principles", kind: "internal" },
    { label: "Recognition", href: "/about#recognition", kind: "internal" },
  ],
  "/insights": [
    { label: "Firm News", href: "/insights?category=firm_news#listing", kind: "internal" },
    { label: "Articles", href: "/insights?category=articles#listing", kind: "internal" },
    { label: "Insights", href: "/insights?category=insights#listing", kind: "internal" },
    { label: "Regulatory Updates", href: "/insights?category=regulatory_updates#listing", kind: "internal" },
    { label: "Events", href: "/insights?category=webinar_resources#listing", kind: "internal" },
  ],
};

const HIDDEN = new Set(["/faq", "/offices"]);

export function designNav(nav: NavItem[]): NavItem[] {
  return nav
    .filter((item) => !HIDDEN.has(item.href))
    .map((item) => ({
      ...item,
      children: item.children.length > 0 ? item.children.map(withListingAnchor) : (DROPDOWNS[item.href] ?? []),
    }));
}

/** Category links open the Insights page scrolled to the filtered list, as the design's dropdown does. */
function withListingAnchor(link: NavItem["children"][number]) {
  return /^\/insights\?[^#]*$/.test(link.href) ? { ...link, href: `${link.href}#listing` } : link;
}
