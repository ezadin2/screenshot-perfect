import { confirmDialog, promptDialog } from "@/components/site/dialogs";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity, AlertTriangle, BadgeCheck, Banknote, Bell, Building2, CalendarCheck, FolderTree, LayoutDashboard,
  Crown, ListChecks, Percent, ScrollText, Settings, ShieldAlert, ShieldCheck, Star, Users, CheckCircle2, XCircle, ArrowRight,
  Camera, Landmark, Eye,
} from "lucide-react";
import { DashShell, useRoleGate, type NavGroup } from "@/components/dash/DashShell";
import {
  BarsChart, DonutChart, Empty, NotificationsPanel, Panel, StatCard, StatGrid, Status, Table, TrendChart,
  btn, btnAccent, btnDanger, fmtDate, input, seriesByMonth, td, useAction,
} from "@/components/dash/parts";
import { IdentityVerifiedBadge } from "@/components/site/IdentityVerifiedBadge";
import { VerificationBadge } from "@/components/site/VerificationBadge";
import { supabase } from "@/integrations/supabase/client";
import { categoryLabel, formatETB, type VerificationStatus } from "@/lib/listings";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { BookingChatModal } from "@/components/dash/BookingChatModal";
import { ListingReviewModal } from "@/components/dash/ListingReviewModal";
import { HandoverEvidenceModal } from "@/components/dash/HandoverEvidenceModal";
import { toast } from "sonner";

type Tab = "overview" | "users" | "listings" | "bookings" | "payments" | "reports" | "reviews" | "categories" | "settings" | "audit" | "subscriptions" | "notifications";

export const Route = createFileRoute("/admin")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => (typeof s["tab"] === "string" ? { tab: s["tab"] as Tab } : {}),
  head: () => ({
    meta: [
      { title: "Admin console — FaydaRent" },
      { name: "description", content: "Moderate listings, manage users, payments, reports and platform settings." },
      { property: "og:title", content: "Admin console — FaydaRent" },
      { property: "og:description", content: "FaydaRent platform administration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const q = <T,>(key: string, fn: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => ({
  queryKey: ["admin", key],
  queryFn: async () => { const { data, error } = await fn(); if (error) throw new Error(error.message); return data ?? []; },
});

function useAdminData() {
  const profiles = useQuery(q("profiles", () => supabase.from("profiles").select("*").order("created_at", { ascending: false })));
  const roles = useQuery(q("roles", () => supabase.from("user_roles").select("*")));
  const listings = useQuery(q("listings", () => supabase.from("listings").select("*").order("created_at", { ascending: false })));
  const bookings = useQuery({
    queryKey: ["admin", "bookings"],
    queryFn: async () => {
      try {
        return await api.getAdminBookings();
      } catch {
        const { data } = await supabase.from("bookings").select("*").order("created_at", { ascending: false });
        return (data as any[]) ?? [];
      }
    },
  });
  const payments = useQuery(q("payments", () => supabase.from("payments").select("*").order("created_at", { ascending: false })));
  const reports = useQuery(q("reports", () => supabase.from("reports").select("*").order("created_at", { ascending: false })));
  const reviews = useQuery(q("reviews", () => supabase.from("reviews").select("*").order("created_at", { ascending: false })));
  const audit = useQuery(q("audit", () => supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200)));
  const changeRequests = useQuery({
    queryKey: ["admin", "change_requests"],
    queryFn: async () => {
      try {
        return await api.getPendingChangeRequests();
      } catch {
        return [];
      }
    },
  });
  return {
    profiles: profiles.data ?? [], roles: roles.data ?? [], listings: listings.data ?? [], bookings: bookings.data ?? [],
    payments: payments.data ?? [], reports: reports.data ?? [], reviews: reviews.data ?? [], audit: audit.data ?? [],
    changeRequests: changeRequests.data ?? [],
  };
}
type D = ReturnType<typeof useAdminData>;

function AdminPage() {
  const gate = useRoleGate("admin");
  const { tr } = useI18n();
  const { tab = "overview" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const d = useAdminData();
  if (!gate.ready) return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">{tr("Loading admin console…", "የአስተዳደር ፓነል በመጫን ላይ…")}</div>;

  const pendingNewListings = d.listings.filter((l) => l.status === "pending").length;
  const pendingChangeRequests = d.changeRequests.length;
  const pendingListings = pendingNewListings + pendingChangeRequests;
  const pendingBookings = d.bookings.filter(
    (b) =>
      b.status === "pending_admin_review" ||
      b.status === "pending" ||
      b.status === "payment_submitted" ||
      b.status === "disputed",
  ).length;
  const openReports = d.reports.filter((r) => r.status === "open" || r.status === "reviewing").length;
  const pendingVerif = d.profiles.filter((p) => p.verification_status === "pending").length;
  const groups: NavGroup[] = [
    { title: tr("Main", "ዋና"), items: [
      { id: "overview", label: tr("Overview", "አጠቃላይ እይታ"), icon: LayoutDashboard },
      { id: "notifications", label: tr("Notifications", "ማሳወቂያዎች"), icon: Bell },
    ] },
    { title: tr("Marketplace", "ገበያ"), items: [
      { id: "listings", label: tr("Listing moderation", "የዝርዝር ቁጥጥር"), icon: ListChecks, badge: pendingListings },
      { id: "bookings", label: tr("Rental governance", "የኪራይ አስተዳደር"), icon: CalendarCheck, badge: pendingBookings },
      { id: "categories", label: tr("Categories", "ምድቦች"), icon: FolderTree },
      { id: "reviews", label: tr("Reviews", "ግምገማዎች"), icon: Star },
    ] },
    { title: tr("People & money", "ተጠቃሚዎች እና ክፍያ"), items: [
      { id: "users", label: tr("Users & verification", "ተጠቃሚዎች እና ማረጋገጫ"), icon: Users, badge: pendingVerif },
      { id: "payments", label: tr("Payments & commission", "ክፍያዎች እና ኮሚሽን"), icon: Banknote },
      { id: "subscriptions", label: tr("Subscriptions & featured", "ምዝገባዎች እና ተለይተው የቀረቡ"), icon: Crown },
      { id: "reports", label: tr("Reports & disputes", "ሪፖርቶች እና ክርክሮች"), icon: AlertTriangle, badge: openReports },
    ] },
    { title: tr("System", "ስርዓት"), items: [
      { id: "settings", label: tr("Platform settings", "የመድረክ ቅንብሮች"), icon: Settings },
      { id: "audit", label: tr("Audit log", "የኦዲት መዝገብ"), icon: ScrollText },
    ] },
  ];
  const firstName = gate.name.split(" ")[0] || tr("Admin", "አስተዳዳሪ");
  const titles: Record<Tab, [string, string]> = {
    overview: [tr(`Welcome back, ${firstName}`, `እንኳን ደህና መጡ፣ ${firstName}`), tr("Here's what's happening across FaydaRent today.", "ዛሬ በFaydaRent ላይ እየተከናወነ ያለው እነሆ።")],
    users: [tr("Users & verification", "ተጠቃሚዎች እና ማረጋገጫ"), tr("Manage roles, account status and identity verification.", "ሚናዎችን፣ የመለያ ሁኔታን እና የማንነት ማረጋገጫን ያስተዳድሩ።")],
    listings: [tr("Listing moderation", "የዝርዝር ቁጥጥር"), tr("Review new and edited listings before they go live.", "አዲስ እና የተሻሻሉ ዝርዝሮችን ከመታተማቸው በፊት ይገምግሙ።")],
    bookings: [tr("Bookings", "ቦታ ማስያዞች"), tr("Every rental and viewing request on the platform.", "በመድረኩ ላይ ያለ እያንዳንዱ የኪራይ እና የጉብኝት ጥያቄ።")],
    payments: [tr("Payments & commission", "ክፍያዎች እና ኮሚሽን"), tr("Recorded payments and platform commission earned.", "የተመዘገቡ ክፍያዎች እና የተገኘ የመድረክ ኮሚሽን።")],
    reports: [tr("Reports & disputes", "ሪፖርቶች እና ክርክሮች"), tr("Handle listing reports, rental disputes and support requests.", "የዝርዝር ሪፖርቶችን፣ የኪራይ ክርክሮችን እና የድጋፍ ጥያቄዎችን ይያዙ።")],
    reviews: [tr("Reviews", "ግምገማዎች"), tr("Moderate renter reviews.", "የተከራይ ግምገማዎችን ይቆጣጠሩ።")],
    categories: [tr("Categories", "ምድቦች"), tr("Control which rental categories appear on the site.", "በጣቢያው ላይ የትኞቹ የኪራይ ምድቦች እንደሚታዩ ይቆጣጠሩ።")],
    subscriptions: [tr("Subscriptions & featured", "ምዝገባዎች እና ተለይተው የቀረቡ"), tr("Activate business plans and featured placements after payment.", "ክፍያ ከተፈጸመ በኋላ የንግድ ዕቅዶችን እና ተለይተው የቀረቡ ማስታወቂያዎችን ያንቁ።")],
    settings: [tr("Platform settings", "የመድረክ ቅንብሮች"), tr("Commission, premium fees and support contact.", "ኮሚሽን፣ የፕሪሚየም ክፍያዎች እና የድጋፍ አድራሻ።")],
    audit: [tr("Audit log", "የኦዲት መዝገብ"), tr("Every admin action, recorded.", "እያንዳንዱ የአስተዳዳሪ እርምጃ ተመዝግቧል።")],
    notifications: [tr("Notifications", "ማሳወቂያዎች"), tr("Alerts sent to your account.", "ወደ መለያዎ የተላኩ ማንቂያዎች።")],
  };
  return (
    <DashShell role="admin" groups={groups} active={tab} onSelect={(t) => void navigate({ search: { tab: t as Tab } })}
      title={titles[tab][0]} subtitle={titles[tab][1]}
      actions={tab === "overview" && <>
        <button className={btn} onClick={() => void navigate({ search: { tab: "reports" } })}>{tr("Open reports", "ክፍት ሪፖርቶች")} ({openReports})</button>
        <button className={btnAccent} onClick={() => void navigate({ search: { tab: "listings" } })}>{tr("Review listings", "ዝርዝሮችን ይገምግሙ")} ({pendingListings})</button>
      </>}>
      {tab === "overview" && <Overview d={d} go={(t) => void navigate({ search: { tab: t } })} />}
      {tab === "users" && <UsersTab d={d} me={gate.userId!} />}
      {tab === "listings" && <ListingsTab d={d} />}
      {tab === "bookings" && <BookingsTab d={d} />}
      {tab === "payments" && <PaymentsTab d={d} />}
      {tab === "reports" && <ReportsTab d={d} />}
      {tab === "reviews" && <ReviewsTab d={d} />}
      {tab === "categories" && <CategoriesTab />}
      {tab === "subscriptions" && <SubscriptionsTab d={d} />}
      {tab === "settings" && <SettingsTab />}
      {tab === "audit" && <AuditTab d={d} />}
      {tab === "notifications" && <NotificationsPanel />}
    </DashShell>
  );
}

function Overview({ d, go }: { d: D; go: (t: Tab) => void }) {
  const { tr, kindLabel, agoLoc } = useI18n();
  const live = d.listings.filter((l) => l.status === "approved").length;
  const gmv = d.payments.reduce((s, p) => s + Number(p.amount), 0);
  const commission = d.payments.reduce((s, p) => s + Number(p.commission_amount), 0);
  const owners = d.roles.filter((r) => r.role === "owner").length;
  const renters = d.roles.filter((r) => r.role === "renter").length;
  const activeBookings = d.bookings.filter((b) => b.status === "approved").length;
  const byKind = [
    { name: kindLabel("property"), value: d.listings.filter((l) => l.kind === "property").length },
    { name: kindLabel("vehicle"), value: d.listings.filter((l) => l.kind === "vehicle").length },
    { name: kindLabel("equipment"), value: d.listings.filter((l) => l.kind === "equipment").length },
  ];
  const pending = d.listings.filter((l) => l.status === "pending").slice(0, 5);
  return (
    <>
      <StatGrid>
        <StatCard icon={Users} label={tr("Total users", "ጠቅላላ ተጠቃሚዎች")} value={d.profiles.length} hint={`${owners} ${tr("owners", "ባለቤቶች")} · ${renters} ${tr("renters", "ተከራዮች")}`} />
        <StatCard icon={Building2} label={tr("Live listings", "ቀጥታ ዝርዝሮች")} value={live} hint={`${d.listings.length - live} ${tr("not live", "ቀጥታ ያልሆኑ")}`} tone="primary" />
        <StatCard icon={CalendarCheck} label={tr("Active rentals", "ንቁ ኪራዮች")} value={activeBookings} hint={`${d.bookings.filter((b) => b.status === "pending").length} ${tr("pending requests", "በመጠባበቅ ላይ ያሉ ጥያቄዎች")}`} tone="warning" />
        <StatCard icon={Percent} label={tr("Commission earned", "የተገኘ ኮሚሽን")} value={formatETB(commission)} hint={tr(`on ${formatETB(gmv)} recorded`, `ከተመዘገበ ${formatETB(gmv)}`)} />
      </StatGrid>
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <Panel title={tr("New listings — last 6 months", "አዲስ ዝርዝሮች — ያለፉት 6 ወራት")}><TrendChart data={seriesByMonth(d.listings, (l) => l.created_at)} /></Panel>
        <Panel title={tr("Listings by type", "ዝርዝሮች በዓይነት")}><DonutChart data={byKind} /></Panel>
      </div>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title={tr("Awaiting approval", "ፈቃድ በመጠባበቅ ላይ")} action={<button className={btn} onClick={() => go("listings")}>{tr("View all", "ሁሉንም ይመልከቱ")}</button>}>
          {pending.length === 0 ? <Empty text={tr("No listings waiting for review.", "ለግምገማ የሚጠብቁ ዝርዝሮች የሉም።")} /> : (
            <ul className="-my-2 divide-y divide-border">
              {pending.map((l) => <PendingRow key={l.id} l={l} />)}
            </ul>
          )}
        </Panel>
        <Panel title={tr("Recent activity", "የቅርብ ጊዜ እንቅስቃሴ")} action={<button className={btn} onClick={() => go("audit")}>{tr("Audit log", "የኦዲት መዝገብ")}</button>}>
          {d.audit.length === 0 && d.bookings.length === 0 ? <Empty text={tr("No activity yet.", "እስካሁን ምንም እንቅስቃሴ የለም።")} /> : (
            <ul className="-my-2 divide-y divide-border">
              {[
                ...d.audit.slice(0, 6).map((a) => ({ t: a.created_at, title: a.action.replace(".", " · "), sub: `${a.entity} ${String((a.details as Record<string, unknown>)?.["title"] ?? "")}` })),
                ...d.bookings.slice(0, 4).map((b) => ({ t: b.created_at, title: tr(`New ${b.kind} request`, `አዲስ የ${kindLabel(b.kind)} ጥያቄ`), sub: `${b.renter_name || tr("Renter", "ተከራይ")} · ${formatETB(b.total)}` })),
              ].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 7).map((x, i) => (
                <li key={i} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Activity className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium capitalize">{x.title}</p><p className="truncate text-xs text-muted-foreground">{x.sub}</p></div>
                  <span className="text-xs text-muted-foreground">{agoLoc(x.t)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Panel title={tr("Bookings per month", "በወር የተደረጉ ቦታ ማስያዞች")}><BarsChart data={seriesByMonth(d.bookings, (b) => b.created_at)} /></Panel>
    </>
  );
}

function PendingRow({ l }: { l: D["listings"][number] }) {
  const act = useAction();
  const { tr, categoryLabelLoc, unitLabelLoc } = useI18n();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <Link to="/rentals/$id" params={{ id: l.id }} className="text-sm font-medium hover:text-accent">{l.title}</Link>
        <p className="text-xs text-muted-foreground">{categoryLabelLoc(l.category, categoryLabel(l.category))} · {l.neighborhood} · {formatETB(l.price)}/{unitLabelLoc(l.price_unit)} · {l.owner_name}</p>
      </div>
      <button className={btnAccent} onClick={() => void act(() => supabase.from("listings").update({ status: "approved" }).eq("id", l.id), tr("Listing approved", "ዝርዝሩ ጸድቋል"))}>{tr("Approve", "አጽድቅ")}</button>
      <button className={btnDanger} onClick={async () => {
        const reason = await promptDialog(tr("Reason for rejection (shown to the owner)", "ውድቅ የተደረገበት ምክንያት (ለባለቤቱ ይታያል)"));
        if (reason) void act(() => supabase.from("listings").update({ status: "rejected", rejection_reason: reason.slice(0, 300) }).eq("id", l.id), tr("Listing rejected", "ዝርዝሩ ውድቅ ተደርጓል"));
      }}>{tr("Reject", "ውድቅ አድርግ")}</button>
    </li>
  );
}

function UsersTab({ d, me }: { d: D; me: string }) {
  const act = useAction();
  const { tr, statusLabel } = useI18n();
  const [filter, setFilter] = useState("");
  const [verifFilter, setVerifFilter] = useState<string>("all");

  const verifiedCount = d.profiles.filter((p) => p.verification_status === "verified" || p.verified).length;
  const pendingCount = d.profiles.filter((p) => p.verification_status === "pending").length;
  const notVerifiedCount = d.profiles.filter((p) => p.verification_status === "not_verified" || (!p.verification_status && !p.verified)).length;
  const failedCount = d.profiles.filter((p) => p.verification_status === "failed" || p.verification_status === "revoked").length;

  const roleOf = (id: string) => {
    const rs = d.roles.filter((r) => r.user_id === id).map((r) => r.role);
    return rs.includes("admin") ? "admin" : rs.includes("owner") ? "owner" : "renter";
  };

  const rows = d.profiles.filter((p) => {
    const term = filter.toLowerCase().trim();
    const matchesText = !term || `${p.full_name} ${p.email} ${p.phone ?? ""}`.toLowerCase().includes(term);
    const matchesVerif =
      verifFilter === "all"
        ? true
        : verifFilter === "verified"
          ? p.verification_status === "verified" || p.verified
          : verifFilter === "not_verified"
            ? p.verification_status === "not_verified" || (!p.verification_status && !p.verified)
            : p.verification_status === verifFilter;
    return matchesText && matchesVerif;
  });

  const filterTitle =
    verifFilter === "all"
      ? tr(`${rows.length} users`, `${rows.length} ተጠቃሚዎች`)
      : verifFilter === "verified"
        ? tr(`${rows.length} Fayda-verified users`, `${rows.length} በፋይዳ የተረጋገጡ ተጠቃሚዎች`)
        : `${rows.length} ${statusLabel(verifFilter)} ${tr("users", "ተጠቃሚዎች")}`;

  return (
    <div className="space-y-6">
      {/* Fayda Identity Verification Metric Bar */}
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setVerifFilter("all")}
          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
            verifFilter === "all" ? "border-accent bg-accent-soft/40 shadow-xs" : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div>
            <p className="text-xs text-muted-foreground">{tr("All Registered Users", "ሁሉም የተመዘገቡ ተጠቃሚዎች")}</p>
            <p className="text-2xl font-bold">{d.profiles.length}</p>
          </div>
          <Users className="h-6 w-6 text-muted-foreground/50" />
        </button>

        <button
          type="button"
          onClick={() => setVerifFilter("verified")}
          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
            verifFilter === "verified" ? "border-accent bg-accent-soft/40 shadow-xs" : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div>
            <p className="text-xs font-medium text-accent">{tr("Fayda ID Verified", "በፋይዳ መታወቂያ የተረጋገጡ")}</p>
            <p className="text-2xl font-bold text-accent">{verifiedCount}</p>
          </div>
          <BadgeCheck className="h-6 w-6 text-accent" />
        </button>

        <button
          type="button"
          onClick={() => setVerifFilter("pending")}
          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
            verifFilter === "pending" ? "border-warning bg-warning-soft/40 shadow-xs" : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div>
            <p className="text-xs font-medium text-foreground">{tr("Pending Review", "ግምገማ በመጠባበቅ ላይ")}</p>
            <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
          </div>
          <ShieldAlert className="h-6 w-6 text-foreground/70" />
        </button>

        <button
          type="button"
          onClick={() => setVerifFilter("not_verified")}
          className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
            verifFilter === "not_verified" ? "border-border bg-muted/60 shadow-xs" : "border-border bg-card hover:bg-muted/40"
          }`}
        >
          <div>
            <p className="text-xs text-muted-foreground">{tr("Not Verified", "ያልተረጋገጡ")}</p>
            <p className="text-2xl font-bold text-muted-foreground">{notVerifiedCount}</p>
          </div>
          <ShieldCheck className="h-6 w-6 text-muted-foreground/40" />
        </button>
      </div>

      <Panel
        title={filterTitle}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={verifFilter}
              onChange={(e) => setVerifFilter(e.target.value)}
              className={input + " h-8 w-44 text-xs"}
            >
              <option value="all">{tr("All verifications", "ሁሉም ማረጋገጫዎች")} ({d.profiles.length})</option>
              <option value="verified">{tr("Fayda Verified", "በፋይዳ የተረጋገጡ")} ({verifiedCount})</option>
              <option value="pending">{tr("Pending Review", "ግምገማ በመጠባበቅ ላይ")} ({pendingCount})</option>
              <option value="not_verified">{tr("Not Verified", "ያልተረጋገጡ")} ({notVerifiedCount})</option>
              <option value="failed">{tr("Failed", "ያልተሳኩ")} ({failedCount})</option>
            </select>
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={tr("Search name, email, phone...", "በስም፣ ኢሜይል ወይም ስልክ ይፈልጉ...")}
              className={input + " h-8 w-56 text-xs"}
            />
          </div>
        }
      >
        <Table head={[tr("User", "ተጠቃሚ"), tr("Role", "ሚና"), tr("Fayda Verification Status", "የፋይዳ ማረጋገጫ ሁኔታ"), tr("Account", "መለያ"), tr("Joined", "የተቀላቀሉበት")]}>
          {rows.map((p) => {
            const vStatus = (p.verification_status as VerificationStatus) || (p.verified ? "verified" : "not_verified");
            return (
              <tr key={p.id}>
                <td className={td}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-medium text-foreground">{p.full_name || "—"}</p>
                    <IdentityVerifiedBadge verified={Boolean(p.verified)} variant="subtle" size="sm" />
                  </div>
                  <p className="text-xs text-muted-foreground">{p.email}</p>
                  {p.phone && <p className="text-xs text-muted-foreground">{p.phone}</p>}
                </td>
                <td className={td}>
                  <select
                    disabled={p.id === me}
                    value={roleOf(p.id)}
                    className={input + " h-8 w-28 text-xs"}
                    onChange={(e) =>
                      void act(
                        () =>
                          supabase.rpc("admin_set_role", {
                            _user_id: p.id,
                            _role: e.target.value as "admin" | "owner" | "renter",
                          }),
                        tr("Role updated", "ሚና ተዘምኗል")
                      )
                    }
                  >
                    <option value="renter">{tr("Renter", "ተከራይ")}</option>
                    <option value="owner">{tr("Owner", "ባለቤት")}</option>
                    <option value="admin">{tr("Admin", "አስተዳዳሪ")}</option>
                  </select>
                </td>
                <td className={td}>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <VerificationBadge status={vStatus} />
                    </div>
                    <div className="flex items-center gap-1">
                      <select
                        value={p.verification_status}
                        className={input + " h-7 w-36 text-xs"}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          const isVerified = newStatus === "verified";
                          void act(
                            () =>
                              supabase
                                .from("profiles")
                                .update({
                                  verification_status: newStatus,
                                  verified: isVerified,
                                })
                                .eq("id", p.id),
                            tr(`Verification set to ${statusLabel(newStatus)}`, `ማረጋገጫ ወደ ${statusLabel(newStatus)} ተቀይሯል`)
                          );
                        }}
                      >
                        <option value="not_verified">{tr("Not verified", "አልተረጋገጠም")}</option>
                        <option value="pending">{tr("Pending", "በመጠባበቅ ላይ")}</option>
                        <option value="verified">{tr("Verified (eSignet)", "ተረጋግጧል (eSignet)")}</option>
                        <option value="failed">{tr("Failed", "አልተሳካም")}</option>
                      </select>
                    </div>
                  </div>
                </td>
                <td className={td}>
                  <div className="flex items-center gap-2">
                    <Status s={p.account_status} />
                    {p.id !== me && (
                      <button
                        className={p.account_status === "active" ? btnDanger : btn}
                        onClick={() =>
                          void act(
                            () =>
                              supabase
                                .from("profiles")
                                .update({
                                  account_status: p.account_status === "active" ? "suspended" : "active",
                                })
                                .eq("id", p.id),
                            tr("Account updated", "መለያ ተዘምኗል")
                          )
                        }
                      >
                        {p.account_status === "active" ? tr("Suspend", "አግድ") : tr("Reactivate", "መልሰህ አንቃ")}
                      </button>
                    )}
                  </div>
                </td>
                <td className={td + " text-muted-foreground"}>{fmtDate(p.created_at)}</td>
              </tr>
            );
          })}
        </Table>
      </Panel>
    </div>
  );
}

function ListingsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, statusLabel, categoryLabelLoc, unitLabelLoc, agoLoc } = useI18n();
  const [activeQueue, setActiveQueue] = useState<"new_listings" | "change_requests">("new_listings");
  const [status, setStatus] = useState("pending");
  const [reviewing, setReviewing] = useState<any | null>(null);

  const pendingNewCount = d.listings.filter((l) => l.status === "pending").length;
  const pendingChangeCount = d.changeRequests.length;
  const rows = d.listings.filter((l) => !status || l.status === status);

  const handleModerate = async (id: string, newStatus: "approved" | "rejected") => {
    let rejectionReason: string | undefined = undefined;
    if (newStatus === "rejected") {
      const r = await promptDialog(tr("Reason for rejection:", "ውድቅ የተደረገበት ምክንያት:"));
      if (!r || !r.trim()) return;
      rejectionReason = r.trim().slice(0, 300);
    }

    await act(async () => {
      await api.moderateListing(id, newStatus, rejectionReason);
      void qc.invalidateQueries({ queryKey: ["admin", "listings"] });
    }, newStatus === "approved" ? tr("Listing approved", "ዝርዝሩ ጸድቋል") : tr("Listing rejected", "ዝርዝሩ ውድቅ ተደርጓል"));
  };

  const handleReviewChangeRequest = async (requestId: string, action: "approve" | "reject") => {
    let feedback: string | undefined = undefined;
    if (action === "reject") {
      const f = await promptDialog(tr("Rejection feedback for owner (optional):", "ለባለቤቱ የሚላክ የውድቅነት አስተያየት (አማራጭ):"));
      if (f) feedback = f.trim();
    }

    await act(async () => {
      await api.reviewListingChangeRequest(requestId, action, feedback);
      void qc.invalidateQueries({ queryKey: ["admin", "change_requests"] });
      void qc.invalidateQueries({ queryKey: ["admin", "listings"] });
    }, action === "approve" ? tr("Change request approved & applied", "የለውጥ ጥያቄ ጸድቆ ተተግብሯል") : tr("Change request rejected", "የለውጥ ጥያቄ ውድቅ ተደርጓል"));
  };

  const handleDeleteListing = async (id: string) => {
    if (!await confirmDialog(tr("Archive this listing? This will prevent new bookings.", "ይህን ዝርዝር ይመዝገብ/ያስቀምጥ? ይህ አዲስ ቦታ ማስያዞችን ይከላከላል።"))) return;
    await act(async () => {
      await api.deleteListing(id);
      void qc.invalidateQueries({ queryKey: ["admin", "listings"] });
    }, tr("Listing archived", "ዝርዝሩ ተቀምጧል"));
  };

  return (
    <div className="space-y-6">
      {reviewing && (
        <ListingReviewModal
          listing={reviewing}
          onClose={() => setReviewing(null)}
          onApprove={reviewing.status !== "approved" ? () => { const id = reviewing.id; setReviewing(null); void handleModerate(id, "approved"); } : undefined}
          onReject={reviewing.status !== "rejected" ? () => { const id = reviewing.id; setReviewing(null); void handleModerate(id, "rejected"); } : undefined}
        />
      )}
      {/* Moderation Queue Selector */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveQueue("new_listings")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "new_listings"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <ListChecks className="h-4 w-4" />
          {tr("New Listings Queue", "የአዲስ ዝርዝሮች ወረፋ")}
          {pendingNewCount > 0 && (
            <span className="rounded-full bg-accent px-1.5 py-0.2 text-xs font-semibold text-accent-foreground">
              {pendingNewCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveQueue("change_requests")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "change_requests"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          {tr("Change Requests Queue", "የለውጥ ጥያቄዎች ወረፋ")}
          {pendingChangeCount > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-xs font-semibold text-white">
              {pendingChangeCount}
            </span>
          )}
        </button>
      </div>

      {activeQueue === "new_listings" ? (
        <Panel
          title={`${rows.length} ${tr("listings", "ዝርዝሮች")}`}
          action={
            <div className="flex flex-wrap gap-1">
              {["pending", "approved", "rejected", "draft", ""].map((s) => (
                <button key={s} onClick={() => setStatus(s)} className={status === s ? btnAccent : btn}>
                  {s ? statusLabel(s) : tr("All", "ሁሉም")}
                </button>
              ))}
            </div>
          }
        >
          {rows.length === 0 ? (
            <Empty text={tr("No listings found matching this filter.", "ከዚህ ማጣሪያ ጋር የሚዛመድ ዝርዝር አልተገኘም።")} />
          ) : (
            <Table head={[tr("Listing", "ዝርዝር"), tr("Owner", "ባለቤት"), tr("Price", "ዋጋ"), tr("Status", "ሁኔታ"), tr("Premium", "ፕሪሚየም"), tr("Actions", "እርምጃዎች")]}>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className={td}>
                    <button type="button" onClick={() => setReviewing(l)} className="text-left font-medium hover:text-accent">
                      {l.title}
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {categoryLabelLoc(l.category, categoryLabel(l.category))} · {l.neighborhood}
                    </p>
                    {l.rejection_reason && (
                      <p className="text-xs text-destructive">{tr("Reason:", "ምክንያት:")} {l.rejection_reason}</p>
                    )}
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{l.owner_name}</span>
                      <IdentityVerifiedBadge verified={l.owner_verified} variant="subtle" size="sm" />
                    </div>
                  </td>
                  <td className={td + " whitespace-nowrap"}>
                    {formatETB(l.price)}/{unitLabelLoc(l.price_unit)}
                  </td>
                  <td className={td}>
                    <Status s={l.status} />
                  </td>
                  <td className={td}>
                    <input
                      type="checkbox"
                      checked={l.premium}
                      onChange={(e) =>
                        void act(async () => {
                          await api.updateListing(l.id, { premium: e.target.checked });
                          void qc.invalidateQueries({ queryKey: ["admin", "listings"] });
                        }, tr("Premium updated", "ፕሪሚየም ተዘምኗል"))
                      }
                      aria-label={tr("Premium", "ፕሪሚየም")}
                    />
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      <button className={btn} onClick={() => setReviewing(l)}>
                        {tr("View details", "ዝርዝሮችን ይመልከቱ")}
                      </button>
                      {l.status !== "approved" && (
                        <button className={btnAccent} onClick={() => void handleModerate(l.id, "approved")}>
                          {tr("Approve", "አጽድቅ")}
                        </button>
                      )}
                      {l.status !== "rejected" && (
                        <button className={btnDanger} onClick={() => void handleModerate(l.id, "rejected")}>
                          {tr("Reject", "ውድቅ አድርግ")}
                        </button>
                      )}
                      <button className={btnDanger} onClick={() => void handleDeleteListing(l.id)}>
                        {tr("Archive", "አስቀምጥ")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      ) : (
        <Panel title={`${d.changeRequests.length} ${tr("pending change requests", "በመጠባበቅ ላይ ያሉ የለውጥ ጥያቄዎች")}`}>
          {d.changeRequests.length === 0 ? (
            <Empty text={tr("No pending change requests right now.", "በአሁኑ ጊዜ በመጠባበቅ ላይ ያለ የለውጥ ጥያቄ የለም።")} />
          ) : (
            <div className="space-y-4">
              {d.changeRequests.map((cr: any) => {
                const liveListing = d.listings.find((l) => l.id === cr.listing_id);
                const changes = (cr.requested_changes as Record<string, any>) ?? {};
                return (
                  <div key={cr.id} className="rounded-xl border border-border bg-card p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-base">
                            {cr.listing_title || liveListing?.title || tr("Listing Change Request", "የዝርዝር ለውጥ ጥያቄ")}
                          </h4>
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                            {tr("Pending Review", "ግምገማ በመጠባበቅ ላይ")}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {tr("Submitted by", "የቀረበው በ")} <span className="font-medium text-foreground">{cr.owner_name || tr("Owner", "ባለቤት")}</span> ({cr.owner_email || tr("no email", "ኢሜይል የለም")}) · {agoLoc(cr.created_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          className={btnAccent}
                          onClick={() => void handleReviewChangeRequest(cr.id, "approve")}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {tr("Approve Changes", "ለውጦችን አጽድቅ")}
                        </button>
                        <button
                          className={btnDanger}
                          onClick={() => void handleReviewChangeRequest(cr.id, "reject")}
                        >
                          <XCircle className="h-4 w-4" />
                          {tr("Reject", "ውድቅ አድርግ")}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-border/60 text-muted-foreground">
                            <th className="py-1.5 pr-4 font-semibold w-32">{tr("Attribute", "ባህሪ")}</th>
                            <th className="py-1.5 px-4 font-semibold text-muted-foreground">{tr("Current Live Value", "የአሁኑ ቀጥታ ዋጋ")}</th>
                            <th className="py-1.5 px-4 font-semibold text-accent">{tr("Requested New Value", "የተጠየቀው አዲስ ዋጋ")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {Object.entries(changes).map(([field, newVal]) => {
                            const oldVal: any = (liveListing as any)?.[field];
                            let formattedOld = String(oldVal ?? "—");
                            let formattedNew = String(newVal ?? "—");

                            if (field === "price") {
                              formattedOld = formatETB(Number(oldVal || 0));
                              formattedNew = formatETB(Number(newVal || 0));
                            } else if (field === "specifications" && typeof newVal === "object") {
                              formattedOld = JSON.stringify((liveListing as any)?.specifications ?? {}, null, 1);
                              formattedNew = JSON.stringify(newVal, null, 1);
                            }

                            return (
                              <tr key={field} className="hover:bg-muted/20">
                                <td className="py-2 pr-4 font-medium uppercase tracking-wider text-[11px] text-muted-foreground">
                                  {field.replace(/_/g, " ")}
                                </td>
                                <td className="py-2 px-4 text-muted-foreground line-through decoration-destructive/50">
                                  {formattedOld}
                                </td>
                                <td className="py-2 px-4 font-medium text-accent bg-accent-soft/20 rounded">
                                  {formattedNew}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

function BookingFacts({ b }: { b: any }) {
  const { tr, unitLabelLoc } = useI18n();
  const rows: [string, string][] = [
    [tr("Renter", "ተከራይ"), b.renter_name || tr("Renter", "ተከራይ")],
    [tr("Phone", "ስልክ"), b.phone || tr("No phone", "ስልክ የለም")],
    [tr("Dates", "ቀናት"), `${fmtDate(b.start_date)} → ${fmtDate(b.end_date)}`],
    [tr("Duration", "ቆይታ"), `${b.duration_units ?? b.units ?? 1} ${unitLabelLoc(b.duration_unit ?? "days")}`],
    [tr("Base amount", "መሠረታዊ መጠን"), formatETB(b.base_amount ?? b.total)],
    [tr("Service fee", "የአገልግሎት ክፍያ"), formatETB(b.service_fee ?? 0)],
    [tr("Deposit", "ተቀማጭ ገንዘብ"), formatETB(b.deposit_amount ?? 0)],
    [tr("Total", "ጠቅላላ"), formatETB(b.total_amount ?? b.total)],
  ];
  return (
    <section className="rounded-xl border border-border bg-muted/40 p-3 sm:p-4">
      <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 shrink-0 text-accent" /> {tr("Rental request", "የኪራይ ጥያቄ")}</h4>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm min-[420px]:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-w-0 justify-between gap-3 border-b border-border/60 py-1">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 truncate text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 whitespace-pre-wrap text-sm italic text-muted-foreground [overflow-wrap:anywhere]">{b.message ? `“${b.message}”` : tr("No note from renter.", "ከተከራይ የተላከ ማስታወሻ የለም።")}</p>
    </section>
  );
}

function BookingsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, kindLabel, unitLabelLoc, methodLabel, statusLabel, agoLoc } = useI18n();
  const [activeQueue, setActiveQueue] = useState<"rental_requests" | "payment_verification" | "disputes" | "all">("rental_requests");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [chatBooking, setChatBooking] = useState<any | null>(null);
  const [evidenceBooking, setEvidenceBooking] = useState<any | null>(null);
  const [reviewBooking, setReviewBooking] = useState<any | null>(null);

  const title = (id: string) => d.listings.find((l) => l.id === id)?.title ?? tr("Listing", "ዝርዝር");

  const requestsQueue = d.bookings.filter(
    (b) => b.status === "pending_admin_review" || b.status === "pending",
  );
  const paymentQueue = d.bookings.filter((b) => b.status === "payment_submitted");
  const disputesQueue = d.bookings.filter((b) => b.status === "disputed");
  const allRows = filterStatus ? d.bookings.filter((b) => b.status === filterStatus) : d.bookings;

  const handleAdminReview = async (id: string, action: "approve" | "reject") => {
    let reason = "";
    if (action === "reject") {
      const res = await promptDialog(tr("Reason for rejecting this rental request (communicated to renter):", "ይህንን የኪራይ ጥያቄ ውድቅ የተደረገበት ምክንያት (ለተከራይ ይላካል):"));
      if (res === null) return;
      if (!res.trim()) {
        toast.error(tr("A rejection reason is required.", "የውድቅነት ምክንያት ያስፈልጋል።"));
        return;
      }
      reason = res.trim();
    }

    await act(async () => {
      await api.adminReviewBooking(id, action, reason);
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
    }, action === "approve" ? tr("Rental request approved and forwarded to owner", "የኪራይ ጥያቄ ጸድቆ ለባለቤቱ ተላልፏል") : tr("Rental request rejected", "የኪራይ ጥያቄ ውድቅ ተደርጓል"));
  };

  const handleVerifyPayment = async (id: string, action: "verify" | "reject") => {
    let notes = "";
    if (action === "reject") {
      const res = await promptDialog(tr("Explanation for payment rejection (communicated to renter):", "ክፍያ ውድቅ የተደረገበት ማብራሪያ (ለተከራይ ይላካል):"));
      if (res === null) return;
      notes = res.trim();
    }

    await act(async () => {
      await api.verifyBookingPayment(id, action, notes);
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
    }, action === "verify" ? tr("Payment verified! Booking confirmed and in-app chat unlocked.", "ክፍያ ተረጋግጧል! ቦታ ማስያዝ ጸድቋል እና የውስጠ-መተግበሪያ ውይይት ተከፍቷል።") : tr("Payment rejected", "ክፍያ ውድቅ ተደርጓል"));
  };

  const handleApproveHandover = async (bookingId: string) => {
    if (
      !await confirmDialog(
        tr(
          "Approve physical handover? This confirms the renter received the asset and schedules the owner payout for disbursement within 24 hours.",
          "አካላዊ ርክክብን ያጸድቁ? ይህ ተከራዩ ንብረቱን መቀበሉን ያረጋግጣል እና የባለቤቱን ክፍያ በ24 ሰዓት ውስጥ እንዲከፈል ያዘጋጃል።",
        ),
      )
    )
      return;
    await act(async () => {
      await api.approveHandoverPayout(bookingId);
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void qc.invalidateQueries({ queryKey: ["admin", "payouts"] });
    }, tr("Physical handover approved! Owner payout scheduled for disbursement within 24 hours.", "አካላዊ ርክክብ ጸድቋል! የባለቤቱ ክፍያ በ24 ሰዓት ውስጥ እንዲላክ ተይዟል።"));
  };

  const handleResolveDispute = async (
    bookingId: string,
    action: "resolved" | "dismissed",
    payoutAction?: "eligible" | "refund_renter" | "split",
    depositAction?: "refund_full" | "forfeit_to_owner" | "split",
  ) => {
    const notes = await promptDialog(tr("Enter dispute resolution notes for platform records and parties:", "ለመድረኩ መዝገብ እና ለባለድርሻዎች የክርክር መፍቻ ማስታወሻ ያስገቡ:")) || "Admin dispute adjudication completed.";
    await act(async () => {
      await api.resolveDispute(bookingId, {
        action: action === "resolved" ? "resolve" : "dismiss",
        notes,
        ...(payoutAction ? { payoutAction: payoutAction === "eligible" ? "release" : "hold" } : {}),
        ...(depositAction
          ? { depositAction: depositAction === "refund_full" ? "refund" : depositAction === "forfeit_to_owner" ? "retain" : "partial" }
          : {}),
      });
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void qc.invalidateQueries({ queryKey: ["admin", "payouts"] });
    }, tr("Dispute successfully adjudicated and settlement instructions updated.", "ክርክሩ በተሳካ ሁኔታ ተፈቷል እና የክፍያ መመሪያዎች ተዘምነዋል።"));
  };

  const reviewListing = reviewBooking ? d.listings.find((l) => l.id === reviewBooking.listing_id) : undefined;

  return (
    <div className="space-y-6">
      {reviewBooking && reviewListing && (
        <ListingReviewModal
          listing={reviewListing as any}
          label={tr("Rental request review", "የኪራይ ጥያቄ ግምገማ")}
          approveLabel={tr("Approve for Owner", "ለባለቤቱ አጽድቅ")}
          onClose={() => setReviewBooking(null)}
          onApprove={() => { const id = reviewBooking.id; setReviewBooking(null); void handleAdminReview(id, "approve"); }}
          onReject={() => { const id = reviewBooking.id; setReviewBooking(null); void handleAdminReview(id, "reject"); }}
          extra={<BookingFacts b={reviewBooking} />}
        />
      )}
      {reviewBooking && !reviewListing && (
        <ListingReviewModal
          listing={{ ...(reviewBooking.listing ?? {}), id: reviewBooking.listing_id, title: reviewBooking.listing?.title || tr("Listing", "ዝርዝር"), status: reviewBooking.status } as any}
          label={tr("Rental request review", "የኪራይ ጥያቄ ግምገማ")}
          approveLabel={tr("Approve for Owner", "ለባለቤቱ አጽድቅ")}
          onClose={() => setReviewBooking(null)}
          onApprove={() => { const id = reviewBooking.id; setReviewBooking(null); void handleAdminReview(id, "approve"); }}
          onReject={() => { const id = reviewBooking.id; setReviewBooking(null); void handleAdminReview(id, "reject"); }}
          extra={<BookingFacts b={reviewBooking} />}
        />
      )}
      {/* Queue Selectors */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveQueue("rental_requests")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "rental_requests"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          {tr("Rental Requests Review", "የኪራይ ጥያቄዎች ግምገማ")}
          {requestsQueue.length > 0 && (
            <span className="rounded-full bg-accent px-1.5 py-0.2 text-xs font-semibold text-accent-foreground">
              {requestsQueue.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveQueue("payment_verification")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "payment_verification"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <Banknote className="h-4 w-4" />
          {tr("Payment Verification", "የክፍያ ማረጋገጫ")}
          {paymentQueue.length > 0 && (
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.2 text-xs font-semibold text-white">
              {paymentQueue.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveQueue("disputes")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "disputes"
              ? "bg-destructive text-destructive-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          {tr("Rental Disputes", "የኪራይ ክርክሮች")}
          {disputesQueue.length > 0 && (
            <span className="rounded-full bg-destructive px-1.5 py-0.2 text-xs font-semibold text-white">
              {disputesQueue.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveQueue("all")}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            activeQueue === "all"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          {tr("All Bookings", "ሁሉም ቦታ ማስያዞች")} ({d.bookings.length})
        </button>
      </div>

      {activeQueue === "rental_requests" && (
        <Panel title={`${requestsQueue.length} ${tr("rental requests awaiting admin review", "የአስተዳዳሪ ግምገማ የሚጠብቁ የኪራይ ጥያቄዎች")}`}>
          {requestsQueue.length === 0 ? (
            <Empty text={tr("No rental requests currently waiting for admin review.", "በአሁኑ ጊዜ የአስተዳዳሪ ግምገማ የሚጠብቅ የኪራይ ጥያቄ የለም።")} />
          ) : (
            <div className="grid min-w-0 gap-3 p-1 md:grid-cols-2 2xl:grid-cols-3">
              {requestsQueue.map((b) => (
                <article key={b.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{b.listing?.title || title(b.listing_id)}</p>
                    <p className="text-xs text-muted-foreground">{b.listing?.city || tr("Listing", "ዝርዝር")} · {kindLabel(b.kind)}</p>
                  </div>
                  <dl className="grid grid-cols-1 gap-2 text-sm min-[420px]:grid-cols-2">
                    <div className="min-w-0"><dt className="text-xs text-muted-foreground">{tr("Renter", "ተከራይ")}</dt><dd className="truncate font-medium">{b.renter_name || tr("Renter", "ተከራይ")}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted-foreground">{tr("Dates", "ቀናት")}</dt><dd className="font-medium">{fmtDate(b.start_date)} → {fmtDate(b.end_date)}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted-foreground">{tr("Total", "ጠቅላላ")}</dt><dd className="font-bold text-accent">{formatETB(b.total_amount ?? b.total)}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted-foreground">{tr("Duration", "ቆይታ")}</dt><dd className="font-medium">{b.duration_units ?? b.units ?? 1} {unitLabelLoc(b.duration_unit ?? "days")}</dd></div>
                  </dl>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <button className={btnAccent} onClick={() => setReviewBooking(b)}>
                      {tr("Review details", "ዝርዝሮችን ይገምግሙ")}
                    </button>
                    <button className={btnDanger} onClick={() => void handleAdminReview(b.id, "reject")}>
                      {tr("Reject", "ውድቅ አድርግ")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>
      )}

      {activeQueue === "payment_verification" && (
        <Panel title={`${paymentQueue.length} ${tr("payments awaiting verification", "ማረጋገጫ የሚጠብቁ ክፍያዎች")}`}>
          {paymentQueue.length === 0 ? (
            <Empty text={tr("No payments currently waiting for verification.", "በአሁኑ ጊዜ ማረጋገጫ የሚጠብቅ ክፍያ የለም።")} />
          ) : (
            <Table head={[tr("Listing", "ዝርዝር"), tr("Renter", "ተከራይ"), tr("Total Amount", "ጠቅላላ መጠን"), tr("Method & Reference", "ዘዴ እና ማጣቀሻ"), tr("Submitted", "የቀረበበት"), tr("Actions", "እርምጃዎች")]}>
              {paymentQueue.map((b) => (
                <tr key={b.id}>
                  <td className={td}>
                    <Link to="/rentals/$id" params={{ id: b.listing_id }} className="font-semibold hover:text-accent">
                      {b.listing?.title || title(b.listing_id)}
                    </Link>
                  </td>
                  <td className={td}>
                    <p className="font-medium">{b.renter_name || tr("Renter", "ተከራይ")}</p>
                    <p className="text-xs text-muted-foreground">{b.phone}</p>
                  </td>
                  <td className={td}>
                    <p className="font-bold text-base text-accent">{formatETB(b.total_amount ?? b.total)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {tr("Deposit:", "ተቀማጭ:")} {formatETB(b.deposit_amount ?? 0)} · {tr("Fee:", "ክፍያ:")} {formatETB(b.service_fee ?? 0)}
                    </p>
                  </td>
                  <td className={td}>
                    <span className="rounded bg-muted px-2 py-0.5 text-xs font-semibold uppercase">
                      {b.payment?.method ? methodLabel(b.payment.method) : tr("Telebirr / Transfer", "ቴሌብር / ዝውውር")}
                    </span>
                    <p className="text-xs font-mono font-medium mt-1">
                      {tr("Ref:", "ማጣቀሻ:")} {b.payment?.reference || tr("Pending ref", "ማጣቀሻ በመጠባበቅ ላይ")}
                    </p>
                  </td>
                  <td className={td + " whitespace-nowrap text-xs text-muted-foreground"}>
                    {agoLoc(b.payment_submitted_at || b.created_at)}
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      <button
                        className={btnAccent}
                        onClick={() => void handleVerifyPayment(b.id, "verify")}
                      >
                        {tr("Verify & Confirm", "አረጋግጥ እና አጽድቅ")}
                      </button>
                      <button
                        className={btnDanger}
                        onClick={() => void handleVerifyPayment(b.id, "reject")}
                      >
                        {tr("Reject Payment", "ክፍያ ውድቅ አድርግ")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}

      {activeQueue === "disputes" && (
        <Panel title={`${disputesQueue.length} ${tr("rental disputes awaiting resolution", "መፍትሄ የሚጠብቁ የኪራይ ክርክሮች")}`}>
          {disputesQueue.length === 0 ? (
            <Empty text={tr("No open rental disputes right now.", "በአሁኑ ጊዜ ክፍት የኪራይ ክርክር የለም።")} />
          ) : (
            <Table head={[tr("Listing & Parties", "ዝርዝር እና ወገኖች"), tr("Financials in Custody", "በጥበቃ ላይ ያለ ገንዘብ"), tr("Dispute Claims", "የክርክር ነጥቦች"), tr("Actions", "እርምጃዎች")]}>
              {disputesQueue.map((b) => (
                <tr key={b.id}>
                  <td className={td}>
                    <p className="font-semibold">{b.listing?.title || title(b.listing_id)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {tr("Renter:", "ተከራይ:")} <span className="font-medium text-foreground">{b.renter_name}</span> · {tr("Owner ID:", "የባለቤት መለያ:")} <span className="font-mono">{b.owner_id?.slice(0, 8)}…</span>
                    </p>
                    <span className="mt-1 inline-block rounded bg-destructive/15 px-2 py-0.5 text-xs font-bold text-destructive">
                      {tr("Disputed by", "ክርክር ያነሳው")} {b.dispute_raised_by || tr("Party", "ወገን")}
                    </span>
                  </td>
                  <td className={td}>
                    <p className="font-bold text-foreground">{tr("Base:", "መሠረታዊ:")} {formatETB(b.base_amount ?? b.total)}</p>
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      {tr("Deposit:", "ተቀማጭ:")} {formatETB(b.deposit_amount ?? 0)}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {tr("Payout status:", "የክፍያ ሁኔታ:")} <span className="font-semibold uppercase text-destructive">{statusLabel(b.payout_status || "on_hold")}</span>
                    </p>
                  </td>
                  <td className={td}>
                    <div className="max-w-xs space-y-1">
                      <p className="text-xs font-semibold text-foreground">
                        {b.dispute_status ? statusLabel(b.dispute_status) : tr("Damage / Breach Report", "የጉዳት / የውል ጥሰት ሪፖርት")}
                      </p>
                      {b.notes && (
                        <p className="text-xs text-muted-foreground italic line-clamp-3">
                          “{b.notes}”
                        </p>
                      )}
                    </div>
                  </td>
                  <td className={td}>
                    <div className="flex flex-col gap-1.5">
                      <button
                        className={btn}
                        onClick={() => setEvidenceBooking(b)}
                      >
                        {tr("Check Evidence", "ማስረጃ ይመልከቱ")}
                      </button>
                      <button
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                        onClick={() => void handleResolveDispute(b.id, "resolved", "eligible", "forfeit_to_owner")}
                        title={tr("Release rent and deposit to owner due to confirmed damage", "በተረጋገጠ ጉዳት ምክንያት ኪራይ እና ተቀማጭ ገንዘብ ለባለቤቱ ይልቀቁ")}
                      >
                        {tr("Award to Owner", "ለባለቤቱ ወስን")}
                      </button>
                      <button
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
                        onClick={() => void handleResolveDispute(b.id, "resolved", "refund_renter", "refund_full")}
                        title={tr("Refund rental payment and deposit to renter", "የኪራይ ክፍያ እና ተቀማጭ ገንዘብ ለተከራይ ይመልሱ")}
                      >
                        {tr("Refund Renter", "ለተከራይ መልስ")}
                      </button>
                      <button
                        className={btnDanger}
                        onClick={() => void handleResolveDispute(b.id, "dismissed")}
                      >
                        {tr("Dismiss Dispute", "ክርክሩን ዝጋ")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}

      {activeQueue === "all" && (
        <Panel
          title={`${allRows.length} ${tr("bookings", "ቦታ ማስያዞች")}`}
          action={
            <div className="flex flex-wrap gap-1">
              {["", "pending_admin_review", "pending_owner_approval", "accepted_awaiting_payment", "payment_submitted", "confirmed", "active", "completed", "cancelled", "disputed"].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className={filterStatus === s ? btnAccent : btn}
                >
                  {s ? statusLabel(s) : tr("All", "ሁሉም")}
                </button>
              ))}
            </div>
          }
        >
          {allRows.length === 0 ? (
            <Empty text={tr("No bookings found matching filter.", "ከማጣሪያው ጋር የሚዛመድ ቦታ ማስያዝ አልተገኘም።")} />
          ) : (
            <Table head={[tr("Listing", "ዝርዝር"), tr("Renter", "ተከራይ"), tr("Dates", "ቀናት"), tr("Total", "ጠቅላላ"), tr("Status", "ሁኔታ"), tr("Actions", "እርምጃዎች")]}>
              {allRows.map((b) => (
                <tr key={b.id}>
                  <td className={td + " font-medium"}>
                    <Link to="/rentals/$id" params={{ id: b.listing_id }} className="hover:text-accent">
                      {b.listing?.title || title(b.listing_id)}
                    </Link>
                  </td>
                  <td className={td}>{b.renter_name || "—"}</td>
                  <td className={td + " whitespace-nowrap"}>{fmtDate(b.start_date)} → {fmtDate(b.end_date)}</td>
                  <td className={td}>{formatETB(b.total_amount ?? b.total)}</td>
                  <td className={td}><Status s={b.status} /></td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {["confirmed", "active", "disputed", "completed"].includes(b.status) && (
                        <button
                          className={btn}
                          onClick={() => setChatBooking(b)}
                        >
                          {tr("Chat", "ውይይት")}
                        </button>
                      )}
                      {["active", "completed", "disputed"].includes(b.status) && (
                        <button
                          className={btn}
                          onClick={() => setEvidenceBooking(b)}
                        >
                          {tr("Evidence", "ማስረጃ")}
                        </button>
                      )}
                      {b.status === "active" && (
                        b.payout_status === "eligible" ? (
                          <span className="inline-flex items-center rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {tr("Payout in 24h", "ክፍያ በ24 ሰዓት ውስጥ")}
                          </span>
                        ) : (
                          <button
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                            onClick={() => void handleApproveHandover(b.id)}
                            title={tr("Approve physical check-in and release owner payout within 24 hours", "አካላዊ ርክክብን ያጽድቁ እና የባለቤቱን ክፍያ በ24 ሰዓት ውስጥ ይልቀቁ")}
                          >
                            {tr("Approve Handover (24h)", "ርክክብን አጽድቅ (24ሰ)")}
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      )}

      {chatBooking && (
        <BookingChatModal
          bookingId={chatBooking.id}
          listingTitle={chatBooking.listing?.title || title(chatBooking.listing_id)}
          onClose={() => setChatBooking(null)}
          viewer="admin"
        />
      )}

      {evidenceBooking && (
        <HandoverEvidenceModal
          bookingId={evidenceBooking.id}
          onClose={() => setEvidenceBooking(null)}
        />
      )}
    </div>
  );
}

function PaymentsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, statusLabel, methodLabel } = useI18n();

  const { data: payouts = [] } = useQuery({
    queryKey: ["admin", "payouts"],
    queryFn: () => api.getAdminPayouts().catch(() => []),
  });

  const handleDisburse = async (payoutId: string) => {
    if (!await confirmDialog(tr("Confirm payout disbursement to owner's registered bank account?", "ወደ ባለቤቱ የተመዘገበ የባንክ ሂሳብ ክፍያ መላኩን ያረጋግጡ?"))) return;
    await act(async () => {
      await api.disbursePayout(payoutId);
      void qc.invalidateQueries({ queryKey: ["admin", "payouts"] });
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
    }, tr("Payout marked as disbursed to owner.", "ክፍያው ለባለቤቱ እንደተላለፈ ተመዝግቧል።"));
  };

  const handleApproveHandover = async (bookingId: string) => {
    if (
      !await confirmDialog(
        tr(
          "Approve physical handover? This confirms the renter received the asset and schedules the owner payout for disbursement within 24 hours.",
          "አካላዊ ርክክብን ያጸድቁ? ይህ ተከራዩ ንብረቱን መቀበሉን ያረጋግጣል እና የባለቤቱን ክፍያ በ24 ሰዓት ውስጥ እንዲከፈል ያዘጋጃል።",
        ),
      )
    )
      return;
    await act(async () => {
      await api.approveHandoverPayout(bookingId);
      void qc.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void qc.invalidateQueries({ queryKey: ["admin", "payouts"] });
    }, tr("Handover approved! Owner payout scheduled for disbursement within 24 hours.", "ርክክብ ጸድቋል! የባለቤቱ ክፍያ በ24 ሰዓት ውስጥ እንዲላክ ተይዟል።"));
  };

  const gmv = d.payments.reduce((s, p) => s + Number(p.amount), 0);
  const com = d.payments.reduce((s, p) => s + Number(p.commission_amount), 0);
  const eligiblePayouts = payouts.filter((p: any) => p.status === "eligible");
  const onHoldPayouts = payouts.filter((p: any) => p.status === "on_hold");

  return (
    <div className="space-y-6">
      <StatGrid>
        <StatCard icon={Banknote} label={tr("Total recorded", "ጠቅላላ የተመዘገበ")} value={formatETB(gmv)} />
        <StatCard icon={Percent} label={tr("Platform service fees", "የመድረክ አገልግሎት ክፍያ")} value={formatETB(com)} tone="primary" />
        <StatCard icon={Landmark} label={tr("Eligible for Payout", "ለክፍያ ብቁ")} value={eligiblePayouts.length} hint={`${formatETB(eligiblePayouts.reduce((s: number, p: any) => s + Number(p.net_payout), 0))}`} tone="warning" />
        <StatCard icon={AlertTriangle} label={tr("Payouts on Hold", "በእገዳ ላይ ያሉ ክፍያዎች")} value={onHoldPayouts.length} {...(onHoldPayouts.length > 0 ? { tone: "destructive" as const } : {})} />
      </StatGrid>

      {/* Custody & Payout Settlements Panel */}
      <Panel title={`${payouts.length} ${tr("platform escrow & settlement payouts", "የመድረክ ጥበቃ እና የባለቤት ክፍያዎች")}`}>
        {payouts.length === 0 ? (
          <Empty text={tr("No payout records created yet. Payout records are generated upon admin payment verification.", "እስካሁን የክፍያ መዝገብ አልተፈጠረም። የክፍያ መዝገቦች የሚፈጠሩት አስተዳዳሪ ክፍያውን ሲያረጋግጥ ነው።")} />
        ) : (
          <Table head={[tr("Payout ID & Booking", "የክፍያ መለያ እና ቦታ ማስያዝ"), tr("Owner & Bank Account", "ባለቤት እና የባንክ ሂሳብ"), tr("Gross / Service Fee", "ጠቅላላ / የአገልግሎት ክፍያ"), tr("Net Owner Payout", "የባለቤት የተጣራ ክፍያ"), tr("Dispute Window & Status", "የክርክር ጊዜ እና ሁኔታ"), tr("Action", "እርምጃ")]}>
            {payouts.map((p: any) => {
              const isEligible = p.status === "eligible";
              const isOnHold = p.status === "on_hold";
              const isDisbursed = p.status === "disbursed";

              return (
                <tr key={p.id}>
                  <td className={td}>
                    <p className="font-mono text-xs font-semibold">{p.id.slice(0, 10)}…</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{tr("Booking:", "ቦታ ማስያዝ:")} {p.booking_id?.slice(0, 8)}…</p>
                  </td>
                  <td className={td}>
                    <p className="font-medium text-xs">{tr("Owner:", "ባለቤት:")} {p.owner_id?.slice(0, 8)}…</p>
                    {p.payout_method ? (
                      <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                        {p.payout_method.bank_name} · {p.payout_method.account_number_masked}
                      </p>
                    ) : (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">{tr("Default CBE Transfer", "ነባሪ CBE ዝውውር")}</p>
                    )}
                  </td>
                  <td className={td}>
                    <p className="font-semibold text-xs">{formatETB(p.gross_amount)}</p>
                    <p className="text-[10px] text-muted-foreground">{tr("Fee:", "ክፍያ:")} {formatETB(p.service_fee)}</p>
                  </td>
                  <td className={td}>
                    <p className="font-bold text-accent">{formatETB(p.net_payout)}</p>
                  </td>
                  <td className={td}>
                    <div className="space-y-1">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isEligible
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : isOnHold
                          ? "bg-destructive/15 text-destructive"
                          : isDisbursed
                          ? "bg-muted text-muted-foreground"
                          : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                      }`}>
                        {statusLabel(p.status ?? "")}
                      </span>
                      {p.eligible_at && (
                        <p className="text-[10px] text-muted-foreground">
                          {tr("Eligible:", "ብቁ የሚሆንበት:")} {fmtDate(p.eligible_at)}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className={td}>
                    {isEligible && (
                      <button
                        className={btnAccent}
                        onClick={() => void handleDisburse(p.id)}
                      >
                        {tr("Disburse", "ክፍያ ላክ")}
                      </button>
                    )}
                    {!isEligible && !isOnHold && !isDisbursed && (
                      <button
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                        onClick={() => void handleApproveHandover(p.booking_id)}
                        title={tr("Approve physical check-in and release owner payout within 24 hours", "አካላዊ ርክክብን ያጽድቁ እና የባለቤቱን ክፍያ በ24 ሰዓት ውስጥ ይልቀቁ")}
                      >
                        {tr("Approve (24h)", "አጽድቅ (24ሰ)")}
                      </button>
                    )}
                    {isOnHold && (
                      <span className="text-xs text-destructive font-medium">{tr("Frozen in Dispute", "በክርክር ምክንያት ታግዷል")}</span>
                    )}
                    {isDisbursed && (
                      <span className="text-xs text-muted-foreground">{tr("Disbursed", "ተላልፏል")} {p.disbursed_at ? fmtDate(p.disbursed_at) : ""}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Panel title={tr("Commission per month", "በወር የተገኘ ኮሚሽን")}><BarsChart data={seriesByMonth(d.payments, (p) => p.created_at, (p) => Number(p.commission_amount))} /></Panel>
      <Panel title={tr("All payments", "ሁሉም ክፍያዎች")}>
        {d.payments.length === 0 ? <Empty text={tr("No payments recorded yet.", "እስካሁን የተመዘገበ ክፍያ የለም።")} /> : (
          <Table head={[tr("Date", "ቀን"), tr("Amount", "መጠን"), tr("Method", "ዘዴ"), tr("Reference", "ማጣቀሻ"), tr("Commission", "ኮሚሽን")]}>
            {d.payments.map((p) => (
              <tr key={p.id}><td className={td}>{fmtDate(p.created_at)}</td><td className={td + " font-medium"}>{formatETB(p.amount)}</td><td className={td + " capitalize"}>{methodLabel(p.method)}</td><td className={td}>{p.reference || "—"}</td><td className={td}>{formatETB(p.commission_amount)} ({p.commission_rate}%)</td></tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

function ReportsTab({ d }: { d: D }) {
  const act = useAction();
  const { tr, reportKindLabel, agoLoc } = useI18n();
  return (
    <Panel title={`${d.reports.length} ${tr("reports", "ሪፖርቶች")}`}>
      {d.reports.length === 0 ? <Empty text={tr("No reports filed.", "ምንም ሪፖርት አልቀረበም።")} /> : (
        <ul className="-my-2 divide-y divide-border">
          {d.reports.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><Status s={r.status} /><span className="text-xs uppercase text-muted-foreground">{reportKindLabel(r.kind)}</span><span className="text-xs text-muted-foreground">{agoLoc(r.created_at)}</span></div>
                <p className="mt-1 font-medium">{r.reason}</p>
                {r.details && <p className="text-sm text-muted-foreground">{r.details}</p>}
                {r.admin_note && <p className="mt-1 text-xs">{tr("Note:", "ማስታወሻ:")} {r.admin_note}</p>}
              </div>
              <select value={r.status} className={input + " h-8 w-36"} onChange={async (e) => {
                const value = e.target.value;
                const note = value === "resolved" || e.target.value === "dismissed" ? await promptDialog(tr("Note for the reporter (optional)", "ለሪፖርት አቅራቢው የሚላክ ማስታወሻ (አማራጭ)")) ?? "" : r.admin_note;
                void act(() => supabase.from("reports").update({ status: value, admin_note: note.slice(0, 500) }).eq("id", r.id), tr("Report updated", "ሪፖርቱ ተዘምኗል"));
              }}>
                <option value="open">{tr("Open", "ክፍት")}</option><option value="reviewing">{tr("Reviewing", "በግምገማ ላይ")}</option><option value="resolved">{tr("Resolved", "ተፈቷል")}</option><option value="dismissed">{tr("Dismissed", "ተዘግቷል")}</option>
              </select>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ReviewsTab({ d }: { d: D }) {
  const act = useAction();
  const { tr } = useI18n();
  return (
    <Panel title={`${d.reviews.length} ${tr("reviews", "ግምገማዎች")}`}>
      {d.reviews.length === 0 ? <Empty text={tr("No reviews yet.", "እስካሁን ምንም ግምገማ የለም።")} /> : (
        <Table head={[tr("Reviewer", "ገምጋሚ"), tr("Rating", "ደረጃ"), tr("Comment", "አስተያየት"), tr("Status", "ሁኔታ"), ""]}>
          {d.reviews.map((r) => (
            <tr key={r.id}>
              <td className={td}>{r.reviewer_name}</td><td className={td}>{"★".repeat(r.rating)}</td>
              <td className={td + " max-w-sm"}>{r.comment || "—"}</td>
              <td className={td}><Status s={r.hidden ? "hidden" : "active"} /></td>
              <td className={td}><button className={btn} onClick={() => void act(() => supabase.from("reviews").update({ hidden: !r.hidden }).eq("id", r.id), tr("Review updated", "ግምገማው ተዘምኗል"))}>{r.hidden ? tr("Show", "አሳይ") : tr("Hide", "ደብቅ")}</button></td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

function CategoriesTab() {
  const act = useAction();
  const { tr, kindLabel, categoryLabelLoc } = useI18n();
  const { data = [] } = useQuery(q("categories", () => supabase.from("categories").select("*").order("sort")));
  const [form, setForm] = useState({ id: "", label: "", blurb: "", kind: "property" });
  return (
    <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <Panel title={tr("Categories", "ምድቦች")}>
        <Table head={[tr("Category", "ምድብ"), tr("Type", "ዓይነት"), tr("Visible", "የሚታይ")]}>
          {data.map((c) => (
            <tr key={c.id}>
              <td className={td}><p className="font-medium">{categoryLabelLoc(c.id, c.label)}</p><p className="text-xs text-muted-foreground">{c.blurb}</p></td>
              <td className={td + " capitalize"}>{kindLabel(c.kind)}</td>
              <td className={td}><input type="checkbox" checked={c.active} onChange={(e) => void act(() => supabase.from("categories").update({ active: e.target.checked }).eq("id", c.id), tr("Category updated", "ምድቡ ተዘምኗል"))} aria-label={tr("Visible", "የሚታይ")} /></td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title={tr("Add category", "ምድብ ያክሉ")}>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const id = form.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
          if (!id || !form.label.trim()) return;
          void act(() => supabase.from("categories").insert({ id, label: form.label.trim(), blurb: form.blurb.trim(), kind: form.kind, sort: data.length + 1 }), tr("Category added", "ምድብ ታክሏል"))
            .then((ok) => ok && setForm({ id: "", label: "", blurb: "", kind: "property" }));
        }}>
          <input required placeholder={tr("ID (e.g. motorbike)", "መለያ (ለምሳሌ motorbike)")} value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} className={input} />
          <input required placeholder={tr("Label", "ስም")} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={input} />
          <input placeholder={tr("Short description", "አጭር መግለጫ")} value={form.blurb} onChange={(e) => setForm({ ...form, blurb: e.target.value })} className={input} />
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className={input}>
            <option value="property">{tr("Property", "ንብረት")}</option><option value="vehicle">{tr("Vehicle", "ተሽከርካሪ")}</option><option value="equipment">{tr("Equipment", "መሳሪያ")}</option>
          </select>
          <button className={btnAccent + " h-9 w-full justify-center"}>{tr("Add category", "ምድብ ያክሉ")}</button>
        </form>
      </Panel>
    </div>
  );
}

function SettingsTab() {
  const act = useAction();
  const { tr } = useI18n();
  const { data } = useQuery({ queryKey: ["admin", "settings"], queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data });
  if (!data) return null;
  return (
    <Panel title={tr("Platform settings", "የመድረክ ቅንብሮች")} className="max-w-xl">
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void act(() => supabase.from("platform_settings").update({
          commission_rate: Number(f.get("commission_rate")), premium_fee: Number(f.get("premium_fee")), support_email: String(f.get("support_email")),
        }).eq("id", 1), tr("Settings saved", "ቅንብሮች ተቀምጠዋል"));
      }}>
        <label className="block text-sm font-medium">{tr("Commission rate (%) — between 2 and 5", "የኮሚሽን መጠን (%) — ከ2 እስከ 5 መካከል")}
          <input name="commission_rate" type="number" step="0.5" min={2} max={5} defaultValue={data.commission_rate} className={input + " mt-1"} /></label>
        <label className="block text-sm font-medium">{tr("Premium listing fee (ETB)", "የፕሪሚየም ዝርዝር ክፍያ (ብር)")}
          <input name="premium_fee" type="number" min={0} defaultValue={data.premium_fee} className={input + " mt-1"} /></label>
        <label className="block text-sm font-medium">{tr("Support email", "የድጋፍ ኢሜይል")}
          <input name="support_email" type="email" defaultValue={data.support_email} className={input + " mt-1"} /></label>
        <p className="text-xs text-muted-foreground">{tr("Last updated", "መጨረሻ የተዘመነው")} {fmtDate(data.updated_at)}</p>
        <button className={btnAccent + " h-9"}>{tr("Save settings", "ቅንብሮችን አስቀምጥ")}</button>
      </form>
    </Panel>
  );
}

function AuditTab({ d }: { d: D }) {
  const { tr, agoLoc } = useI18n();
  const who = (id: string | null) => d.profiles.find((p) => p.id === id)?.full_name || tr("System", "ስርዓት");
  return (
    <Panel title={tr("Audit log", "የኦዲት መዝገብ")}>
      {d.audit.length === 0 ? <Empty text={tr("No admin actions recorded yet.", "እስካሁን የተመዘገበ የአስተዳዳሪ እርምጃ የለም።")} /> : (
        <Table head={[tr("When", "መቼ"), tr("Who", "ማን"), tr("Action", "እርምጃ"), tr("Target", "ዒላማ")]}>
          {d.audit.map((a) => (
            <tr key={a.id}><td className={td + " whitespace-nowrap text-muted-foreground"}>{agoLoc(a.created_at)}</td><td className={td}>{who(a.actor_id)}</td><td className={td + " font-medium"}>{a.action}</td><td className={td + " text-muted-foreground"}>{a.entity} {String((a.details as Record<string, unknown>)?.["title"] ?? "")}</td></tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

const PLAN_NAMES: Record<string, string> = { business_basic: "Business Basic", business_pro: "Business Pro" };

function SubscriptionsTab({ d }: { d: D }) {
  const act = useAction();
  const { tr, agoLoc, planLabel } = useI18n();
  const { data: subs = [] } = useQuery(q("subscriptions", () => supabase.from("subscriptions").select("*").order("created_at", { ascending: false })));
  const owners = d.profiles.filter((p) => d.roles.some((r) => r.user_id === p.id && r.role === "owner"));
  const name = (id: string) => d.profiles.find((p) => p.id === id)?.full_name || tr("Owner", "ባለቤት");
  const billing = d.reports.filter((r) => r.reason.startsWith("Billing:") && (r.status === "open" || r.status === "reviewing"));
  const featured = d.listings.filter((l) => l.premium);
  return (
    <div className="space-y-6">
      <Panel title={`${tr("Open billing requests", "ክፍት የክፍያ ጥያቄዎች")} (${billing.length})`}>
        {billing.length === 0 ? <Empty text={tr("No pending plan or featured requests.", "በመጠባበቅ ላይ ያለ የዕቅድ ወይም የተለየ ማስታወቂያ ጥያቄ የለም።")} /> : (
          <ul className="-my-2 divide-y divide-border">{billing.map((r) => {
            const listing = d.listings.find((l) => l.id === r.listing_id);
            const plan = r.reason.includes("Business Pro") ? "business_pro" : r.reason.includes("Business Basic") ? "business_basic" : null;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{r.reason.replace("Billing: ", "")}</p><p className="text-xs text-muted-foreground">{name(r.reporter_id)} · {agoLoc(r.created_at)}</p></div>
                {listing && <button className={btnAccent} onClick={() => void act(async () => {
                  const res = await supabase.from("listings").update({ premium: true }).eq("id", listing.id);
                  if (res.error) return res;
                  return supabase.from("reports").update({ status: "resolved", admin_note: "Payment confirmed — your listing is now featured." }).eq("id", r.id);
                }, tr("Listing featured", "ዝርዝሩ ተለይቶ ቀርቧል"))}>{tr("Confirm & feature", "አረጋግጥ እና ለይ")}</button>}
                {plan && <button className={btnAccent} onClick={() => void act(async () => {
                  const ends = new Date(); ends.setMonth(ends.getMonth() + 1);
                  const res = await supabase.from("subscriptions").insert({ owner_id: r.reporter_id, plan, ends_at: ends.toISOString(), notes: "Activated from owner request" });
                  if (res.error) return res;
                  return supabase.from("reports").update({ status: "resolved", admin_note: `Payment confirmed — ${PLAN_NAMES[plan]} is active.` }).eq("id", r.id);
                }, tr("Plan activated", "ዕቅዱ ነቅቷል"))}>{tr("Confirm & activate", "አረጋግጥ እና አንቃ")}</button>}
                <button className={btnDanger} onClick={async () => { const n = await promptDialog(tr("Reason for declining", "ውድቅ የተደረገበት ምክንያት")); if (n) void act(() => supabase.from("reports").update({ status: "dismissed", admin_note: n.slice(0, 300) }).eq("id", r.id), tr("Request declined", "ጥያቄው ውድቅ ተደርጓል")); }}>{tr("Decline", "ውድቅ አድርግ")}</button>
              </li>
            );
          })}</ul>
        )}
      </Panel>
      <Panel title={tr("Grant a business plan", "የንግድ ዕቅድ ይስጡ")}>
        <form className="grid gap-2 sm:grid-cols-[2fr_1.5fr_0.7fr_1.5fr_auto]" onSubmit={(e) => {
          e.preventDefault(); const f = new FormData(e.currentTarget);
          const months = Number(f.get("months") || 1); const ends = new Date(); ends.setMonth(ends.getMonth() + months);
          void act(() => supabase.from("subscriptions").insert({ owner_id: String(f.get("owner")), plan: String(f.get("plan")), ends_at: ends.toISOString(), notes: String(f.get("notes") ?? "") }), tr("Plan activated", "ዕቅዱ ነቅቷል"));
        }}>
          <select name="owner" required className={input}><option value="">{tr("Choose owner", "ባለቤት ይምረጡ")}</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.full_name || o.id.slice(0, 8)}</option>)}</select>
          <select name="plan" className={input}><option value="business_basic">{planLabel("business_basic")}</option><option value="business_pro">{planLabel("business_pro")}</option></select>
          <input name="months" type="number" min={1} max={24} defaultValue={1} className={input} aria-label={tr("Months", "ወራት")} />
          <input name="notes" placeholder={tr("Payment reference", "የክፍያ ማጣቀሻ")} className={input} />
          <button className={btnAccent + " h-9"}>{tr("Activate", "አንቃ")}</button>
        </form>
      </Panel>
      <Panel title={`${subs.length} ${tr("subscriptions", "ምዝገባዎች")}`}>
        {subs.length === 0 ? <Empty text={tr("No subscriptions yet.", "እስካሁን ምንም ምዝገባ የለም።")} /> : (
          <Table head={[tr("Owner", "ባለቤት"), tr("Plan", "ዕቅድ"), tr("Status", "ሁኔታ"), tr("Started", "የተጀመረበት"), tr("Ends", "የሚያበቃበት"), ""]}>
            {subs.map((s) => (
              <tr key={s.id}>
                <td className={td}>{name(s.owner_id)}</td><td className={td + " font-medium"}>{planLabel(s.plan)}</td><td className={td}><Status s={s.status} /></td>
                <td className={td}>{fmtDate(s.starts_at)}</td><td className={td}>{s.ends_at ? fmtDate(s.ends_at) : "—"}</td>
                <td className={td}>{s.status === "active" && <button className={btnDanger} onClick={async () => { if (await confirmDialog(tr("Cancel this plan?", "ይህ ዕቅድ ይሰረዝ?"))) void act(() => supabase.from("subscriptions").update({ status: "cancelled" }).eq("id", s.id), tr("Plan cancelled", "ዕቅዱ ተሰርዟል")); }}>{tr("Cancel", "ሰርዝ")}</button>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title={`${featured.length} ${tr("featured listings", "ተለይተው የቀረቡ ዝርዝሮች")}`}>
        {featured.length === 0 ? <Empty text={tr("No featured listings.", "ተለይቶ የቀረበ ዝርዝር የለም።")} /> : (
          <ul className="-my-2 divide-y divide-border">{featured.map((l) => (
            <li key={l.id} className="flex items-center gap-2 py-2"><span className="flex-1 text-sm font-medium">{l.title}</span><span className="text-xs text-muted-foreground">{l.owner_name}</span>
              <button className={btn} onClick={() => void act(() => supabase.from("listings").update({ premium: false }).eq("id", l.id), tr("Removed from featured", "ከተለዩት ተወግዷል"))}>{tr("Unfeature", "ከተለዩት አውጣ")}</button></li>
          ))}</ul>
        )}
      </Panel>
    </div>
  );
}
