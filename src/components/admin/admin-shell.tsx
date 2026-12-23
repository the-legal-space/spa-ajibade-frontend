"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, LayoutDashboard, Loader2, LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminAuthProvider, useAdminAuth } from "@/components/admin/auth";
import { FirstPasswordScreen, LoginScreen } from "@/components/admin/login-screen";
import { findNav, navFor } from "@/components/admin/nav";
import { inboxCounts } from "@/lib/admin/data";
import { preloadScreens } from "@/lib/admin/preload";
import { NotificationBell } from "@/components/admin/bell";
import { GlobalSearch } from "@/components/admin/global-search";
import { DEMO } from "@/lib/admin/demo";
import { TrailProvider, useTrail } from "@/components/admin/trail";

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
  const pathname = usePathname();
  // The emailed reset link opens for anyone, signed in or not.
  if (pathname.startsWith("/admin/reset-password")) return children;
  if (auth.status === "loading") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f5f7fa]" role="status" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-stone" aria-hidden />
      </div>
    );
  }
  if (auth.status === "signedOut") return <LoginScreen />;
  // Still on a one-time password (a new account, or the first IT manager sign-in): choose your own first.
  if (auth.user.mustChangePassword) return <FirstPasswordScreen />;
  return (
    <TrailProvider>
      <Frame>{children}</Frame>
    </TrailProvider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const auth = useAdminAuth();
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const here = findNav(pathname);
  const { title: pageTitle, back } = useTrail();
  // Inside a section (one activity, one post), the section's name is the way back.
  const inside =
    !!here && pathname.replace(/\/+$/, "") !== here.item.href.replace(/\/+$/, "");
  const onOverview = pathname.replace(/\/+$/, "") === "/admin";
  const [counts, setCounts] = useState<{ messages: number } | null>(null);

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
    <div className="min-h-dvh bg-[#f5f7fa] font-sans text-ink lg:grid lg:grid-cols-[264px_1fr]">
      {/* Sidebar: fixed column on desktop, a drawer on small screens */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[264px] overflow-y-auto border-r border-[#eceef2] bg-white px-4 pb-8 pt-6 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
          navOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Admin"
      >
        <div className="flex items-center justify-between px-3">
          <Link href="/admin/" aria-label="SPA Ajibade & Co. admin home" className="block min-w-0 hover:opacity-70">
            <img src="/admin/logo.png" alt="SPA Ajibade & Co." width={200} height={29} className="h-auto w-[200px] max-w-full" />
          </Link>
          <button className="lg:hidden rounded-md hover:bg-[#eaecf0] hover:text-ink" onClick={() => setNavOpen(false)} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>
        <nav className="mt-8 space-y-6">
          {/* Overview: the launch screen, kept outside the permission-based groups so everyone sees it. */}
          <Link
            href="/admin/"
            aria-current={onOverview ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors",
              onOverview
                ? "bg-cobalt-50 font-medium text-cobalt ring-1 ring-inset ring-cobalt-100"
                : "text-[#475467] hover:bg-[#f5f7fa] hover:text-ink",
            )}
          >
            <LayoutDashboard className="size-[18px] shrink-0" strokeWidth={1.7} aria-hidden />
            <span className="truncate">Overview</span>
          </Link>
          {navFor(auth.user?.permissions ?? []).map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#98a2b3]">{group.label}</p>
              <ul className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const active = here?.item.href === item.href;
                  const Icon = item.icon;
                  const body = (
                    <>
                      <Icon className="size-[18px] shrink-0" strokeWidth={1.7} aria-hidden />
                      <span className="truncate">{item.label}</span>
                      {!item.ready && <span className="ml-auto text-[11px] text-stone-400">Soon</span>}
                      {item.badge && !!counts?.[item.badge] && (
                        <span className={cn("ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-medium", active ? "bg-cobalt text-white" : "bg-cobalt-50 text-cobalt")}>
                          {counts[item.badge]}
                        </span>
                      )}
                    </>
                  );
                  const cls = cn(
                    "flex h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors",
                    active ? "bg-cobalt-50 font-medium text-cobalt ring-1 ring-inset ring-cobalt-100" : "text-[#475467]",
                  );
                  return (
                    <li key={item.href}>
                      {item.ready ? (
                        <Link href={item.href} className={cn(cls, !active && "hover:bg-[#f5f7fa] hover:text-ink")} aria-current={active ? "page" : undefined}>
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
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-[#eceef2] bg-white/95 px-4 backdrop-blur md:px-8">
          <button className="-ml-1 p-1 lg:hidden rounded-md hover:bg-[#eaecf0] hover:text-ink" onClick={() => setNavOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[15px]">
            {here ? (
              <>
                <span className="shrink-0 whitespace-nowrap text-[#98a2b3]">{here.group.label}</span>
                <ChevronRight className="size-4 shrink-0 text-[#d0d5dd]" aria-hidden />
                {inside ? (
                  <Link href={back ?? here.item.href} className="shrink-0 whitespace-nowrap text-[#667085] hover:text-cobalt hover:underline">
                    {here.item.label}
                  </Link>
                ) : (
                  <span className="truncate font-medium">{here.item.label}</span>
                )}
                {inside && pageTitle && (
                  <>
                    <ChevronRight className="size-4 shrink-0 text-[#d0d5dd]" aria-hidden />
                    <span className="truncate font-medium" title={pageTitle}>
                      {pageTitle}
                    </span>
                  </>
                )}
              </>
            ) : (
              <span className="font-medium">Overview</span>
            )}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {DEMO && (
              <span className="mr-1 shrink-0 whitespace-nowrap rounded-full bg-[#fdf1dc] px-2.5 py-1 text-xs font-medium text-[#8a5a00]" title="Sample data. Nothing here is real, and changes reset on reload.">
                Demo data
              </span>
            )}
            <GlobalSearch />
            <NotificationBell />
            <AccountMenu />
          </div>
        </header>
        <main id="main" className="p-4">
          <div className="max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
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
    <div ref={ref} className="relative ml-2 border-l border-[#eceef2] pl-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Account: ${user.name}`}
        className="flex items-center gap-3 rounded-full text-left hover:opacity-85"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cobalt text-[13px] font-medium text-white">
          {initials || "?"}
        </span>
        <span className="hidden min-w-0 md:block">
          <span className="block max-w-[180px] truncate text-[14px] font-medium leading-tight">{user.name}</span>
          <span className="block max-w-[180px] truncate text-[12.5px] text-[#667085]">{user.email ?? user.username}</span>
        </span>
        <ChevronDown className={cn("hidden size-4 text-[#98a2b3] transition-transform md:block", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-60 rounded-2xl border border-[#eceef2] bg-white p-2 shadow-[0_12px_32px_-12px_rgba(16,24,40,0.18)]">
          <div className="px-3 py-2">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-stone">{user.email ?? user.username}</p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f5f7fa]"
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
