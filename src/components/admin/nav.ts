import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  FileText,
  Heart,
  History,
  Home,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutGrid,
  Mail,
  Newspaper,
  Scale,
  Settings2,
  Sparkles,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/admin/api";
import { DESIGN_ONLY } from "@/lib/admin/features";

export type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Built and reachable. Items still to come show in the sidebar but can't be opened yet. */
  ready?: boolean;
  /** Which inbox count to show as a badge. */
  badge?: "bookings" | "messages";
  /** Hidden from people who hold none of these (show and hide by permission, never by role). */
  needs?: Permission[];
};

export type AdminNavGroup = { label: string; items: AdminNavItem[] };

const AI_CHATS: AdminNavItem = {
  label: "AI chats",
  href: "/admin/chats/",
  icon: Sparkles,
  ready: true,
  needs: ["bookings_messages"],
};

/** The sidebar, in the order and grouping of the admin design. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Website",
    items: [
      {
        label: "Home",
        href: "/admin/pages/home/",
        icon: Home,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "About Us",
        href: "/admin/pages/about/",
        icon: Building2,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "Awards",
        href: "/admin/awards/",
        icon: Award,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "Practice Areas",
        href: "/admin/practice-areas/",
        icon: Scale,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "Our People",
        href: "/admin/people/",
        icon: Users,
        ready: true,
        needs: ["edit_any_profile", "edit_own_profile"],
      },
      {
        label: "Insights & News",
        href: "/admin/insights/",
        icon: Newspaper,
        ready: true,
        needs: ["write_insights", "approve_insights"],
      },
      {
        label: "Careers",
        href: "/admin/careers/",
        icon: Briefcase,
        ready: true,
        needs: ["careers"],
      },
    ],
  },
  {
    label: "More pages",
    items: [
      {
        label: "Discuss a Mandate",
        href: "/admin/discuss/",
        icon: Calendar,
        ready: true,
        // Bookings sit with messages on the server ("Bookings and messages"), so the COO can open it too.
        needs: ["edit_pages", "bookings_messages"],
      },
      {
        label: "Responsible Business",
        href: "/admin/responsible-business/",
        icon: Heart,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "Terms & Privacy",
        href: "/admin/legal/",
        icon: FileText,
        ready: true,
        needs: ["edit_pages"],
      },
      {
        label: "Other pages",
        href: "/admin/pages/",
        icon: LayoutGrid,
        ready: true,
        needs: ["edit_pages"],
      },
    ],
  },
  {
    label: "Inbox",
    items: [
      {
        label: "Messages",
        href: "/admin/messages/",
        icon: Mail,
        ready: true,
        needs: ["bookings_messages"],
        badge: "messages",
      },
      // The API has no chats yet, so they show with the sample data only.
      ...(DESIGN_ONLY ? [AI_CHATS] : []),
      {
        label: "Subscribers",
        href: "/admin/subscribers/",
        icon: Inbox,
        ready: true,
        needs: ["bookings_messages"],
      },
    ],
  },
  {
    label: "Library",
    items: [
      {
        label: "Media",
        href: "/admin/media/",
        icon: ImageIcon,
        ready: true,
        needs: ["media_library"],
      },
      {
        label: "Shared blocks",
        href: "/admin/blocks/",
        icon: Layers,
        ready: true,
        needs: ["edit_pages"],
      },
    ],
  },
  {
    label: "Admin",
    items: [
      {
        label: "Users & roles",
        href: "/admin/users/",
        icon: UserRound,
        ready: true,
        needs: ["users_roles_settings"],
      },
      {
        label: "Activity log",
        href: "/admin/activity/",
        icon: History,
        ready: true,
        needs: ["users_roles_settings"],
      },
      {
        label: "Site settings",
        href: "/admin/settings/",
        icon: Settings2,
        ready: true,
        // Only the IT manager: the other roles pick their pages, and settings are never one of them.
        needs: ["users_roles_settings"],
      },
    ],
  },
];

/** The sidebar as this person sees it: items they have no permission for are left out, and empty groups too. */
export function navFor(permissions: Permission[]) {
  return ADMIN_NAV.map((g) => ({
    ...g,
    items: g.items.filter(
      (i) => !i.needs || i.needs.some((p) => permissions.includes(p)),
    ),
  })).filter((g) => g.items.length);
}

/** The group and item for a path, for the breadcrumb ("Inbox › Subscribers"). */
export function findNav(pathname: string) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  for (const group of ADMIN_NAV) {
    const item = group.items.find(
      (i) => path === i.href || path.startsWith(i.href),
    );
    if (item) return { group, item };
  }
  return null;
}
