import { Bell, Building2, CalendarCheck, ChartNoAxesCombined, CreditCard, FileText, Heart, LayoutDashboard, List, LogOut, Menu, Plus, Settings, ShieldCheck, Star, Users, MessageSquare, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IdentityVerifiedBadge } from "@/components/site/IdentityVerifiedBadge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Role } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface NavItem {
  id: string;
  label: string;
  icon?: unknown;
  badge?: number | undefined;
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_ICONS: Record<string, LucideIcon> = { overview: LayoutDashboard, listings: Building2, new: Plus, requests: CalendarCheck, saved: Heart, agreements: FileText, payments: CreditCard, tenants: Users, reviews: Star, profile: Settings, notifications: Bell, support: MessageSquare, plans: ChartNoAxesCombined, users: Users, bookings: CalendarCheck, reports: ShieldCheck, categories: List, settings: Settings, audit: List, subscriptions: CreditCard };

const ROLE_LABEL: Record<Role, { en: string; am: string }> = {
  admin: { en: "Admin console", am: "የአስተዳደር ማዕከል" },
  owner: { en: "Owner workspace", am: "የባለቤት መቆጣጠሪያ" },
  renter: { en: "Renter hub", am: "የተከራይ ማዕከል" },
};

/** Redirects to the right dashboard when the signed-in role does not match. */
export function useRoleGate(role: Role) {
  const auth = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.session) void navigate({ to: "/signin", replace: true });
    else if (auth.role && auth.role !== role) void navigate({ to: "/dashboard", replace: true });
  }, [auth.loading, auth.session, auth.role, role, navigate]);
  return { ...auth, ready: !auth.loading && !!auth.session && auth.role === role };
}

export function DashShell({
  role,
  groups,
  active,
  onSelect,
  title,
  subtitle,
  actions,
  profileTabId,
  children,
}: {
  role: Role;
  groups: NavGroup[];
  active: string;
  onSelect: (id: string) => void;
  title: string;
  subtitle?: string | undefined;
  actions?: ReactNode;
  profileTabId?: string | undefined;
  children: ReactNode;
}) {
  const { name, email, userId, verified, signOut } = useAuth();
  const { lang, setLang, tr } = useI18n();
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications", "unread", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      return count ?? 0;
    },
  });

  const initials = (name || email || "U")
    .split(/[\s@]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");
  const activeLabel = groups.flatMap((g) => g.items).find((i) => i.id === active)?.label ?? tr("Overview", "አጠቃላይ እይታ");
  const roleTitle = lang === "am" ? ROLE_LABEL[role].am : ROLE_LABEL[role].en;

  const out = async () => {
    await qc.cancelQueries();
    qc.clear();
    await signOut();
    void navigate({ to: "/signin", replace: true });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const selectTab = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  const langToggle = (
    <div
      className="inline-flex h-9 shrink-0 items-center rounded-xl border border-border/80 bg-muted/60 p-0.5 text-xs font-semibold backdrop-blur-sm"
      role="group"
      aria-label={tr("Language switcher", "ቋንቋ መቀየሪያ")}
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={cn(
          "rounded-lg px-2.5 py-1 transition-all duration-150",
          lang === "en" ? "bg-card text-accent shadow-xs" : "text-muted-foreground hover:text-foreground",
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("am")}
        aria-pressed={lang === "am"}
        className={cn(
          "rounded-lg px-2.5 py-1 transition-all duration-150",
          lang === "am" ? "bg-card text-accent shadow-xs" : "text-muted-foreground hover:text-foreground",
        )}
      >
        አማ
      </button>
    </div>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-5 py-4">
        <Link to="/" onClick={() => setOpen(false)} className="block min-w-0 focus-visible:outline-none">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl bg-primary font-display text-xs font-extrabold tracking-tight text-accent shadow-xs ring-1 ring-inset ring-primary-foreground/10">
              FR
            </span>
            <div className="min-w-0">
              <span className="block font-display text-base font-bold tracking-tight text-foreground">
                Fayda<span className="text-accent">Rent</span>
              </span>
              <span className="block text-[11px] font-medium text-muted-foreground">{roleTitle}</span>
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
        >
          {tr("Close", "ዝጋ")}
        </button>
      </div>

      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label={`${role} navigation`}>
        {groups.map((g) => (
          <div key={g.title}>
            <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-muted-foreground/85 uppercase">
              {g.title}
            </p>
            <div className="space-y-0.5">
              {g.items.map((it) => {
                const isActive = active === it.id;
                const NavIcon = NAV_ICONS[it.id] ?? List;
                const badgeCount = it.id === "notifications" && !it.badge ? unread : it.badge;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => selectTab(it.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-10.5 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9 lg:py-2",
                      isActive
                        ? "border-accent/20 bg-accent-soft font-semibold text-accent"
                        : "border-transparent font-medium text-foreground/75 hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5"><NavIcon size={17} strokeWidth={1.7} className="shrink-0"/><span className="truncate text-left">{it.label}</span></span>
                    {!!badgeCount && badgeCount > 0 && (
                      <span
                        className={cn(
                          "inline-flex min-w-5 shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-price",
                          isActive
                            ? "bg-accent text-accent-foreground"
                            : "bg-muted text-foreground",
                        )}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1.5 border-t border-border p-3">
        <Link
          to="/rentals"
          onClick={() => setOpen(false)}
          className="flex min-h-10.5 items-center rounded-lg px-3 py-2.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground lg:min-h-9 lg:py-2"
        >
          {tr("Browse marketplace", "ገበያውን ያስሱ")}
        </Link>
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex min-h-10.5 items-center rounded-lg px-3 py-2.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground lg:min-h-9 lg:py-2"
        >
          {tr("Back to site", "ወደ ዋናው ገጽ ተመለስ")}
        </Link>

        <div className="mt-2 flex items-center gap-3 rounded-xl border border-border/80 bg-muted/35 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary font-display text-xs font-bold text-primary-foreground">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{name || tr("Account", "መለያ")}</p>
            <p className="truncate text-xs text-muted-foreground">
              {verified ? tr("Fayda verified", "ፋይዳ ተረጋግጧል") : email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void out()}
            className="shrink-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {tr("Out", "ውጣ")}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full min-w-0 bg-muted/35">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-border bg-card lg:block">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <div className="absolute inset-0 bg-foreground/30 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[86vw] border-r border-border bg-card shadow-lift">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-border/75 bg-card/80 px-4 backdrop-blur-xl supports-[backdrop-filter]:bg-card/72 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted lg:hidden"
            aria-label={tr("Open menu", "ምናሌ ክፈት")}
          >
            <Menu size={18}/>
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <span className="hidden capitalize sm:inline">{roleTitle}</span>
            <span className="hidden text-muted-foreground/50 sm:inline" aria-hidden="true">/</span>
            <span className="truncate font-semibold text-foreground">{activeLabel}</span>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {langToggle}

            <Link
              to="/rentals"
              className="hidden h-9 items-center rounded-lg border border-border bg-background px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
            >
              {tr("Explore rentals", "ኪራዮችን ይመልከቱ")}
            </Link>

            <button
              type="button"
              onClick={() => selectTab("notifications")}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active === "notifications"
                  ? "border-accent/30 bg-accent-soft text-accent"
                  : "border-border bg-background text-foreground hover:bg-muted",
              )}
              aria-label={unread > 0 ? tr(`Alerts (${unread} unread)`, `ማሳወቂያዎች (${unread} ያልተነበቡ)`) : tr("Alerts", "ማሳወቂያዎች")}
            >
              <Bell size={17} strokeWidth={1.7}/>
              {unread > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-destructive px-1 font-mono text-[10px] font-bold text-destructive-foreground tabular-price">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={tr("Account menu", "የመለያ ምናሌ")}
                >
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-primary font-display text-[11px] font-bold text-primary-foreground">
                    {initials}
                  </span>
                  <span className="hidden max-w-28 truncate text-xs font-semibold text-foreground md:inline">
                    {name ? name.split(" ")[0] : tr("Account", "መለያ")}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{name || tr("Account", "መለያ")}</p>
                      <IdentityVerifiedBadge verified={verified} variant="subtle" size="sm" />
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {profileTabId && (
                  <DropdownMenuItem onSelect={() => selectTab(profileTabId)} className="cursor-pointer">
                    <span>{tr("Profile & settings", "መገለጫ እና ቅንብሮች")}</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link to="/verify">
                    <span>{verified ? tr("Identity verified", "ማንነት ተረጋግጧል") : tr("Verify Fayda ID", "ፋይዳ መታወቂያ ያረጋግጡ")}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link to="/rentals">
                    <span>{tr("Marketplace", "ገበያ")}</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => void out()}
                  className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  <span>{tr("Sign out", "ውጣ")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-clip p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6">
            <div className="grid min-w-0 items-end gap-4 border-b border-border/80 pb-5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
                {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
              </div>
              {actions && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
            </div>
            <div className="min-w-0 space-y-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
