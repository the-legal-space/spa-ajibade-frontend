import {
  Briefcase,
  Building2,
  Calendar,
  FileText,
  Globe,
  Heart,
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

export type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Built and reachable. Items still to come show in the sidebar but can't be opened yet. */
  ready?: boolean;
  /** Which inbox count to show as a badge. */
  badge?: "bookings" | "messages";
};

export type AdminNavGroup = { label: string; items: AdminNavItem[] };

/** The sidebar, in the order and grouping of the admin design. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Website",
    items: [
      { label: "Home", href: "/admin/pages/home/", icon: Home },
      { label: "About Us", href: "/admin/pages/about/", icon: Building2 },
      { label: "Practice Areas", href: "/admin/practice-areas/", icon: Scale },
      { label: "Our People", href: "/admin/people/", icon: Users },
      { label: "Insights & News", href: "/admin/insights/", icon: Newspaper },
      { label: "Careers", href: "/admin/careers/", icon: Briefcase },
    ],
  },
  {
    label: "More pages",
    items: [
      { label: "Responsible Business", href: "/admin/responsible-business/", icon: Heart },
      { label: "Our Offices", href: "/admin/offices/", icon: Globe },
      { label: "Terms & Privacy", href: "/admin/legal/", icon: FileText },
      { label: "Other pages", href: "/admin/pages/", icon: LayoutGrid },
    ],
  },
  {
    label: "Inbox",
    items: [
      { label: "Bookings", href: "/admin/bookings/", icon: Calendar, ready: true, badge: "bookings" },
      { label: "Messages", href: "/admin/messages/", icon: Mail, ready: true, badge: "messages" },
      { label: "AI chats", href: "/admin/chats/", icon: Sparkles, ready: true },
      { label: "Subscribers", href: "/admin/subscribers/", icon: Inbox, ready: true },
    ],
  },
  {
    label: "Library",
    items: [
      { label: "Media", href: "/admin/media/", icon: ImageIcon, ready: true },
      { label: "Shared blocks", href: "/admin/blocks/", icon: Layers, ready: true },
    ],
  },
  {
    label: "Admin",
    items: [
      { label: "Users & roles", href: "/admin/users/", icon: UserRound, ready: true },
      { label: "Site settings", href: "/admin/settings/", icon: Settings2, ready: true },
    ],
  },
];

/** The group and item for a path, for the breadcrumb ("Inbox › Subscribers"). */
export function findNav(pathname: string) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  for (const group of ADMIN_NAV) {
    const item = group.items.find((i) => path === i.href || path.startsWith(i.href));
    if (item) return { group, item };
  }
  return null;
}
