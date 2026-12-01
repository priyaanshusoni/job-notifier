"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi, jobsApi } from "@/lib/api";
import {
  AppLogo,
  BriefcaseIcon,
  LogOutIcon,
  MenuIcon,
  SendIcon,
  SlidersIcon,
} from "@/app/_components/Svg";
import { Badge, ThemeToggle } from "@/app/_components/ui";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Matched Jobs", icon: BriefcaseIcon },
  { href: "/preferences", label: "AI Preferences", icon: SlidersIcon },
  { href: "/telegram", label: "Telegram Bot", icon: SendIcon },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: user, isError, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: authApi.me,
  });

  const { data: matchedJobs } = useQuery({
    queryKey: ["jobs", "history", true],
    queryFn: () => jobsApi.history({ matched: true }),
    enabled: Boolean(user?.isOnboarded),
  });

  useEffect(() => {
    if (isError) {
      authApi
        .logout()
        .catch(() => {})
        .finally(() => router.replace("/login"));
    } else if (user && !user.isOnboarded) {
      router.replace("/onboarding");
    }
  }, [isError, user, router]);

  async function handleLogout() {
    try {
      await authApi.logout();
    } finally {
      queryClient.clear();
      router.replace("/login");
    }
  }

  if (isLoading || !user || !user.isOnboarded) {
    return (
      <main className="grid min-h-screen place-items-center bg-app-bg">
        <div className="flex flex-col items-center gap-3">
          <AppLogo className="size-9 animate-pulse" />
          <p className="text-sm text-app-muted">Loading workspace...</p>
        </div>
      </main>
    );
  }

  const initials = user.email.slice(0, 2).toUpperCase();
  const matchedCount = matchedJobs?.length ?? 0;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <AppLogo className="size-8" />
            <span className="text-[15px] font-bold tracking-tight text-app-text">
              JobNotifier
            </span>
          </Link>
          <Badge variant="primary" className="px-2 py-0.5 text-[10px]">
            LIVE
          </Badge>
        </div>

        <nav className="space-y-1.5" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition ${
                  active
                    ? "border-app-border-active/70 bg-app-glow/75 font-semibold text-app-primary-text"
                    : "border-transparent text-app-muted hover:bg-app-hover hover:text-app-text"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="size-4" />
                  <span>{label}</span>
                </span>
                {href === "/dashboard" && matchedCount > 0 && (
                  <span className="rounded-full bg-app-primary px-2 py-0.5 text-[11px] font-bold text-[#052e16]">
                    {matchedCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-app-border pt-4">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-app-dim">Appearance</span>
          <ThemeToggle />
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-app-border bg-app-bg/60 p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-app-border bg-app-hover text-xs font-bold text-app-text">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-app-text">
                {user.email}
              </p>
              <p className="text-[11px] text-app-dim">Active</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="rounded-md p-1.5 text-app-muted transition hover:bg-app-hover hover:text-app-danger-text cursor-pointer"
          >
            <LogOutIcon className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-app-bg text-app-text">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-app-border bg-app-surface lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-app-border bg-app-surface">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-app-border bg-app-surface px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-md p-1.5 text-app-muted hover:bg-app-hover hover:text-app-text cursor-pointer"
            >
              <MenuIcon />
            </button>
            <AppLogo className="size-7" />
            <span className="text-sm font-bold text-app-text">JobNotifier</span>
          </div>
          <ThemeToggle />
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
