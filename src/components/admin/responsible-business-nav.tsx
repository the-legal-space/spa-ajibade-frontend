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

// Causes, partners and pro bono aren't on the website, so they have no tab. Their screens still exist.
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
    label: "Activities",
    href: "/admin/responsible-business/stories/",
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
      className="mt-4 inline-flex rounded-xl border border-[#eceef2] bg-[#f2f4f7] p-1"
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
              "flex h-8 items-center whitespace-nowrap rounded-lg px-3.5 text-sm transition-colors",
              isActive
                ? "bg-white font-medium text-cobalt shadow-[0_1px_2px_rgba(16,24,40,0.08)]"
                : "text-[#667085] hover:text-ink",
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
