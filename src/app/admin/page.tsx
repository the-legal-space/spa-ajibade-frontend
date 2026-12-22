import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ADMIN_NAV } from "@/components/admin/nav";

export default function AdminHome() {
  const ready = ADMIN_NAV.flatMap((g) =>
    g.items.filter((i) => i.ready).map((i) => ({ ...i, group: g.label })),
  );
  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.015em]">
        Overview
      </h1>
      <p className="mt-2 text-[15px] text-[#667085]">
        Pick a section from the menu. More sections are on the way.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {ready.map(({ href, label, group, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex items-center gap-4 rounded-2xl border border-[#eceef2] bg-white p-5 transition-all hover:border-cobalt-100 hover:shadow-[0_8px_24px_-12px_color-mix(in_srgb,var(--color-cobalt)_35%,transparent)]"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
                <Icon className="size-5" strokeWidth={1.7} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[12px] uppercase tracking-[0.06em] text-[#98a2b3]">{group}</span>
                <span className="block truncate text-[15.5px] font-medium">{label}</span>
              </span>
              <ArrowRight className="ml-auto size-4 shrink-0 text-[#98a2b3] transition-transform group-hover:translate-x-0.5 group-hover:text-cobalt" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
