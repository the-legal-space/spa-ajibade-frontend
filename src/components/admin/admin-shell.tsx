"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, Loader2, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminAuthProvider, useAdminAuth } from "@/components/admin/auth";
import { LoginScreen } from "@/components/admin/login-screen";
import { findNav, navFor } from "@/components/admin/nav";
import { inboxCounts } from "@/lib/admin/data";
import { preloadScreens } from "@/lib/admin/preload";
import { GlobalSearch } from "@/components/admin/global-search";
import { DEMO } from "@/lib/admin/demo";

/** The admin frame from the design: grouped sidebar, top bar with breadcrumb, and a sign-in gate. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider>
      <Gate>{children}</Gate>
    </AdminAuthProvider>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const auth = useAdminAuth();
  if (auth.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f5f1]" role="status" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-stone" aria-hidden />
      </div>
    );
  }
  if (auth.status === "signedOut") return <LoginScreen />;
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const auth = useAdminAuth();
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const here = findNav(pathname);
  const [counts, setCounts] = useState<{ bookings: number; messages: number } | null>(null);

  const router = useRouter();
  const permissions = auth.user?.permissions;

  useEffect(() => setNavOpen(false), [pathname]);

  // Once the admin has opened, load every screen in the sidebar in the background, so a click shows it at once.
  useEffect(() => {
    if (!permissions) return;
    const hrefs = navFor(permissions).flatMap((group) => group.items.map((item) => item.href));
    const timer = setTimeout(() => {
      for (const href of hrefs) {
        router.prefetch(href);
      }
      void preloadScreens(hrefs);
    }, 1500);
    return () => clearTimeout(timer);
  }, [permissions, router]);
  // Inbox badges; refreshed on every navigation so they drop as things are handled.
  useEffect(() => {
    inboxCounts().then(setCounts, () => setCounts(null));
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-[#f9f8f5] font-sans text-ink lg:grid lg:grid-cols-[256px_1fr]">
      {/* Sidebar: fixed column on desktop, a drawer on small screens */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[256px] overflow-y-auto border-r border-black/[0.06] bg-[#f3f2ee] px-3 pb-8 pt-5 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
          navOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Admin"
      >
        <div className="flex items-center justify-between px-3">
          <Link href="/admin/" className="text-[15px] font-semibold hover:opacity-70">
            SPA Ajibade Admin
          </Link>
          <button className="lg:hidden rounded-md hover:bg-black/[0.05] hover:text-ink" onClick={() => setNavOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <nav className="mt-5 space-y-5">
          {navFor(auth.user?.permissions ?? []).map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[13px] text-stone">{group.label}</p>
              <ul className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const active = here?.item.href === item.href;
                  const Icon = item.icon;
                  const body = (
                    <>
                      <Icon className="size-[17px] shrink-0" strokeWidth={1.6} aria-hidden />
                      <span className="truncate">{item.label}</span>
                      {!item.ready && <span className="ml-auto text-[11px] text-stone-400">Soon</span>}
                      {item.badge && !!counts?.[item.badge] && (
                        <span className={cn("ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-medium", active ? "bg-white text-ink" : "bg-ink text-white")}>
                          {counts[item.badge]}
                        </span>
                      )}
                    </>
                  );
                  const cls = cn(
                    "flex h-9 items-center gap-3 rounded-lg px-3 text-[14.5px]",
                    active ? "bg-card-blue text-white" : "text-ink-700",
                  );
                  return (
                    <li key={item.href}>
                      {item.ready ? (
                        <Link href={item.href} className={cn(cls, !active && "hover:bg-black/[0.05]")} aria-current={active ? "page" : undefined}>
                          {body}
                        </Link>
                      ) : (
                        <span className={cn(cls, "cursor-default opacity-60")} aria-disabled="true" title="Not built yet">
                          {body}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      {navOpen && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setNavOpen(false)} aria-hidden />}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-black/[0.06] bg-[#f9f8f5]/95 px-4 backdrop-blur md:px-6">
          <button className="-ml-1 p-1 lg:hidden rounded-md hover:bg-black/[0.05] hover:text-ink" onClick={() => setNavOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[15px]">
            {here ? (
              <>
                <span className="text-stone">{here.group.label}</span>
                <ChevronRight className="size-4 text-stone-400" aria-hidden />
                <span className="truncate font-medium">{here.item.label}</span>
              </>
            ) : (
              <span className="font-medium">Overview</span>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {DEMO && (
              <span className="mr-1 rounded-full bg-[#fdf1dc] px-2.5 py-1 text-xs font-medium text-[#8a5a00]" title="Sample data. Nothing here is real, and changes reset on reload.">
                Demo data
              </span>
            )}
            <GlobalSearch />
            <IconButton label="Notifications (coming soon)">
              <Bell className="size-[18px]" />
            </IconButton>
            <AccountMenu />
          </div>
        </header>
        <main id="main" className="px-4 pb-16 pt-8 md:px-8 lg:px-12">
          <div className="mx-auto max-w-[1040px]">{children}</div>
        </main>
      </div>
    </div>
  );
}

function IconButton({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <button type="button" disabled aria-label={label} title={label} className="flex size-9 items-center justify-center rounded-full text-ink-700 disabled:opacity-70 hover:bg-black/[0.05]">
      {children}
    </button>
  );
}

function AccountMenu() {
  const { user, logout } = useAdminAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!user) return null;
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div ref={ref} className="relative ml-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Account: ${user.name}`}
        className="flex size-9 items-center justify-center rounded-full bg-card-blue text-[13px] font-medium text-white hover:opacity-85"
      >
        {initials || "?"}
      </button>
      {open && (
        <div className="absolute right-0 top-11 w-60 rounded-xl border border-black/10 bg-white p-2 shadow-lg">
          <div className="px-3 py-2">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-stone">{user.email ?? user.username}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-black/[0.04]"
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
