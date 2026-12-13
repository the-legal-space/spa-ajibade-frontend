// Loads what each sidebar screen needs in the background, after the admin has opened, so clicking a
// screen in the sidebar shows it straight away instead of a loading spinner.

import { getPage, listOtherPages, listPages } from "@/lib/admin/pages";
import { listOpenings } from "@/lib/admin/jobs";
import { listPosts } from "@/lib/admin/posts";
import { listBookings, listMedia, listMessages } from "@/lib/admin/data";
import { listUsers } from "@/lib/admin/team";
import { getGeneral, listBlocks, listChats } from "@/lib/admin/content";
import { hasScreenData, setScreenData } from "@/lib/admin/screen-data";

type Load = [key: string, load: () => Promise<unknown>];

// Sidebar address → what that screen loads first. The keys match the ones the screens pass to useAsync.
const SCREENS: Record<string, Load[]> = {
  "/admin/pages/home/": [["page:home", () => getPage("home")]],
  "/admin/pages/about/": [["page:about", () => getPage("about")]],
  "/admin/practice-areas/": [
    ["page:practice-landing", () => getPage("practice-landing")],
    ["pages:practice-area", () => listPages("practice-area")],
  ],
  "/admin/people/": [
    ["page:people-landing", () => getPage("people-landing")],
    ["pages:person", () => listPages("person")],
  ],
  "/admin/insights/": [
    ["page:insights-landing", () => getPage("insights-landing")],
    ["posts", () => listPosts({ filter: "all", page: 1 })],
  ],
  "/admin/careers/": [
    ["page:careers-landing", () => getPage("careers-landing")],
    ["openings", () => listOpenings()],
  ],
  "/admin/responsible-business/": [
    ["page:responsible-business", () => getPage("responsible-business")],
  ],
  "/admin/offices/": [["page:offices", () => getPage("offices")]],
  "/admin/legal/": [["pages:legal", () => listPages("legal")]],
  "/admin/pages/": [["pages:other", () => listOtherPages()]],
  "/admin/bookings/": [["bookings", () => listBookings()]],
  "/admin/messages/": [["messages", () => listMessages()]],
  "/admin/chats/": [["chats", () => listChats()]],
  "/admin/media/": [["media", () => listMedia()]],
  "/admin/blocks/": [["blocks", () => listBlocks()]],
  "/admin/users/": [["users", () => listUsers()]],
  "/admin/settings/": [["settings", () => getGeneral()]],
};

let started = false;

/**
 * Preloads the screens behind these sidebar links, one screen at a time so the API isn't flooded.
 * Runs once per visit. A screen that fails here simply loads as usual when it's opened.
 */
export async function preloadScreens(hrefs: string[]) {
  if (started) return;
  started = true;

  for (const href of hrefs) {
    const loads = SCREENS[href] ?? [];
    for (const [key, load] of loads) {
      // Already opened or preloaded: nothing to do.
      if (hasScreenData(key)) continue;
      try {
        setScreenData(key, await load());
      } catch {
        // Not connected yet, or no permission: the screen explains it when opened.
      }
    }
  }
}
