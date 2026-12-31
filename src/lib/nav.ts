import type { NavItem } from "@/lib/api/schemas";

/**
 * Menu items left out: the FAQ is a block on the other pages, and the firm's office details are in the
 * footer, so neither has a page of its own.
 */
const HIDDEN = new Set(["/faq", "/offices"]);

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
