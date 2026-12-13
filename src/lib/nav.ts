import type { NavItem } from "@/lib/api/schemas";

/** The FAQ has no page of its own (it is a block on the other pages), so a menu item for it is left out. */
const HIDDEN = new Set(["/faq"]);

/**
 * The header menu as the CMS sends it (A3): editors control the items and both dropdowns. About Us lists the
 * page's section anchors and Insights the firm's own categories, so neither is written here.
 */
export function designNav(nav: NavItem[]): NavItem[] {
  return nav
    .filter((item) => !HIDDEN.has(item.href))
    .map((item) => ({
      ...item,
      children: item.children.map(withListingAnchor),
    }));
}

/** Category links open the Insights page scrolled to the filtered list, as the design's dropdown does. */
function withListingAnchor(link: NavItem["children"][number]) {
  return /^\/insights\?[^#]*$/.test(link.href)
    ? { ...link, href: `${link.href}#listing` }
    : link;
}
