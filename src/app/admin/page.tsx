import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ADMIN_NAV } from "@/components/admin/nav";

export default function AdminHome() {
  const ready = ADMIN_NAV.flatMap((g) =>
    g.items.filter((i) => i.ready).map((i) => ({ ...i, group: g.label })),
  );
  return (
    <div>
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.01em]">
        Overview
      </h1>
      <p className="mt-2 text-[15px] text-stone">
        Pick a section from the menu. More sections are on the way.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {ready.map(({ href, label, group, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-4 rounded-xl border border-black/10 bg-white p-5 hover:border-black/25"
            >
              <Icon className="size-5 text-card-blue" aria-hidden />
              <span>
                <span className="block text-xs text-stone">{group}</span>
                <span className="block font-medium">{label}</span>
              </span>
              <ArrowRight className="ml-auto size-4 text-stone" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
