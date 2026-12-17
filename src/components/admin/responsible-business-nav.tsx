import Link from "next/link";
import { cn } from "@/lib/utils";

export type ResponsibleBusinessView =
  | "landing"
  | "stories"
  | "causes"
  | "partners"
  | "pro-bono"
  | "move";

type Counts = Partial<Record<ResponsibleBusinessView, number>>;

const TABS: {
  view: ResponsibleBusinessView;
  label: string;
  href: string;
}[] = [
  {
    view: "landing",
    label: "Landing page",
    href: "/admin/responsible-business/",
  },
  {
    view: "stories",
    label: "Stories",
    href: "/admin/responsible-business/stories/",
  },
  {
    view: "causes",
    label: "Causes",
    href: "/admin/responsible-business/causes/",
  },
  {
    view: "partners",
    label: "Partners",
    href: "/admin/responsible-business/partners/",
  },
  {
    view: "pro-bono",
    label: "Pro bono",
    href: "/admin/responsible-business/pro-bono/",
  },
  {
    view: "move",
    label: "Move from Insights",
    href: "/admin/responsible-business/stories/?move=1",
  },
];

export function ResponsibleBusinessTabs({
  active,
  counts,
}: {
  active: ResponsibleBusinessView;
  counts?: Counts;
}) {
  return (
    <nav
      aria-label="Responsible Business views"
      className="mt-6 flex gap-5 overflow-x-auto border-b border-black/10"
    >
      {TABS.map((tab) => {
        const count = counts?.[tab.view];
        const isActive = active === tab.view;
        return (
          <Link
            key={tab.view}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-medium",
              isActive
                ? "border-ink text-ink"
                : "border-transparent text-stone hover:border-black/20 hover:text-ink",
            )}
          >
            {tab.label}
            {count !== undefined ? ` (${count})` : ""}
          </Link>
        );
      })}
    </nav>
  );
}
