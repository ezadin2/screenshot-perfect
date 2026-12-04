import { confirmDialog, promptDialog } from "@/components/site/dialogs";
import { AgreementModal } from "@/components/dash/AgreementModal";
import { AgreementQR } from "@/components/dash/AgreementQR";
import { BookingChatModal } from "@/components/dash/BookingChatModal";
import { BookingStageTracker } from "@/components/dash/BookingTimeline";
import { DashShell, useRoleGate, type NavGroup } from "@/components/dash/DashShell";
import { DisputeModal } from "@/components/dash/DisputeModal";
import { HandoverEvidenceModal } from "@/components/dash/HandoverEvidenceModal";
import { HandoverModal } from "@/components/dash/HandoverModal";
import { ProfileSettingsPanel } from "@/components/dash/ProfileSettingsPanel";
import {
  BarsChart,
  DonutChart,
  Empty,
  NotificationsPanel,
  Pagination,
  Panel,
  StarRow,
  StatCard,
  StatGrid,
  Status,
  Table,
  TrendChart,
  btn,
  btnAccent,
  btnDanger,
  fmtDate,
  input,
  seriesByMonth,
  td,
  useAction,
} from "@/components/dash/parts";
import { VerificationBadge } from "@/components/site/VerificationBadge";
import { supabase } from "@/integrations/supabase/client";
import { agreementRef, ensureAutomatedAgreement, finalizeAgreement, generateAgreementPdf } from "@/lib/agreements";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { isPendingOwnerRequest } from "@/lib/booking-conflicts";
import { useI18n } from "@/lib/i18n";
import {
  canFeatureListing,
  hasListingPhotos,
  isContactPhoneProvided,
  isValidEthiopianPhone,
  priceLimitError,
  validateListingForm,
  validateOfflinePayment,
  validatePayoutAccount,
} from "@/lib/listing-validation";
import {
  AMENITIES_BY_KIND,
  CATEGORIES,
  NEIGHBORHOODS,
  categoryLabel,
  fallbackImage,
  formatETB,
  imageUrl,
  listingImages,
  type Kind,
  type Listing,
} from "@/lib/listings";
import { MAX_PHOTOS, compressPhoto } from "@/lib/photos";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type Tab =
  | "overview"
  | "listings"
  | "new"
  | "requests"
  | "tenants"
  | "agreements"
  | "payments"
  | "reviews"
  | "plans"
  | "notifications"
  | "profile";

const VALID_TABS = new Set<string>([
  "overview",
  "listings",
  "new",
  "requests",
  "tenants",
  "agreements",
  "payments",
  "reviews",
  "plans",
  "notifications",
  "profile",
]);

export const Route = createFileRoute("/owner")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } =>
    typeof s["tab"] === "string" && VALID_TABS.has(s["tab"]) ? { tab: s["tab"] as Tab } : {},
  head: () => ({
    meta: [
      { title: "Owner workspace - FaydaRent" },
      { name: "description", content: "Manage your listings, rental applications, tenants, agreements and payouts." },
      { property: "og:title", content: "Owner workspace - FaydaRent" },
      { property: "og:description", content: "Everything an owner needs to rent out homes, vehicles and equipment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OwnerPage,
});

function useOwnerData(uid: string | null) {
  const opt = <T,>(key: string, fn: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => ({
    queryKey: ["owner", key, uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await fn();
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const listings = useQuery({ queryKey: ["owner", "listings", uid], enabled: !!uid, queryFn: () => api.getOwnerListings() });
  const bookings = useQuery({ queryKey: ["owner", "bookings", uid], enabled: !!uid, queryFn: () => api.getOwnerBookings() });
  const agreements = useQuery({ queryKey: ["owner", "agreements", uid], enabled: !!uid, queryFn: () => api.getOwnerAgreements() });
  const payouts = useQuery({
    queryKey: ["owner", "payouts", uid],
    enabled: !!uid,
    queryFn: () => api.getOwnerPayouts().catch(() => []),
  });
  const payments = useQuery(
    opt("payments", () => supabase.from("payments").select("*").eq("owner_id", uid!).order("created_at", { ascending: false })),
  );
  const profile = useQuery({
    queryKey: ["owner", "profile", uid],
    enabled: !!uid,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", uid!).single()).data,
  });
  const ids = (listings.data ?? []).map((l) => l.id);
  const reviews = useQuery({
    queryKey: ["owner", "reviews", ids.join()],
    enabled: ids.length > 0,
    queryFn: async () => {
      const results = await Promise.all(ids.map((id) => api.getListingReviews(id).catch(() => [])));
      return results.flat();
    },
  });
  return {
    listings: listings.data ?? [],
    bookings: bookings.data ?? [],
    agreements: agreements.data ?? [],
    payouts: payouts.data ?? [],
    payments: payments.data ?? [],
    reviews: reviews.data ?? [],
    profile: profile.data,
    loading: listings.isPending || bookings.isPending,
  };
}
type D = ReturnType<typeof useOwnerData>;

function OwnerPage() {
  const gate = useRoleGate("owner");
  const { tr } = useI18n();
  const { tab = "overview" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const d = useOwnerData(gate.userId);
  if (!gate.ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-muted/35 p-6">
        <div className="w-full max-w-sm space-y-3 rounded-xl border border-border bg-card p-6 text-center shadow-card">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground">
            {tr("Loading your owner workspace...", "የባለቤት መቆጣጠሪያዎ በመጫን ላይ...")}
          </p>
        </div>
      </div>
    );
  }
  const go = (t: Tab) => void navigate({ search: { tab: t } });
  const pending = d.bookings.filter(isPendingOwnerRequest).length;
  const activeTenants = d.bookings.filter((b: any) => ["confirmed", "active"].includes(b.status)).length;

  const groups: NavGroup[] = [
    {
      title: tr("Main", "ዋና"),
      items: [
        { id: "overview", label: tr("Overview", "አጠቃላይ እይታ") },
        { id: "notifications", label: tr("Notifications", "ማሳወቂያዎች") },
      ],
    },
    {
      title: tr("My rentals", "የእኔ ኪራዮች"),
      items: [
        { id: "listings", label: tr("My listings", "የእኔ ዝርዝሮች") },
        { id: "new", label: tr("Add listing", "ዝርዝር ጨምር") },
        { id: "requests", label: tr("Requests", "ጥያቄዎች"), badge: pending },
        { id: "tenants", label: tr("Tenants & stays", "ተከራዮች እና ቆይታዎች"), badge: activeTenants },
      ],
    },
    {
      title: tr("Business", "ንግድ"),
      items: [
        { id: "agreements", label: tr("Agreements", "ውሎች") },
        { id: "payments", label: tr("Payments & earnings", "ክፍያዎች እና ገቢ") },
        { id: "reviews", label: tr("Reviews", "ግምገማዎች") },
        { id: "plans", label: tr("Featured & plans", "ተለይተው የቀረቡ እና ዕቅዶች") },
      ],
    },
    {
      title: tr("Account", "መለያ"),
      items: [{ id: "profile", label: tr("Profile & settings", "መገለጫ እና ቅንብሮች") }],
    },
  ];

  const titles: Record<Tab, [string, string]> = {
    overview: [
      tr(
        `Welcome back, ${gate.name ? gate.name.split(" ")[0] : "Owner"}`,
        `እንኳን ደህና መጡ፣ ${gate.name ? gate.name.split(" ")[0] : "ባለቤት"}`,
      ),
      tr(
        "Monitor portfolio performance, incoming applications, active stays, and rental payouts.",
        "የንብረት አፈጻጸምን፣ ገቢ ጥያቄዎችን፣ ንቁ ቆይታዎችን እና ክፍያዎችን ይከታተሉ።",
      ),
    ],
    listings: [
      tr("My listings", "የእኔ ዝርዝሮች"),
      tr("Manage availability, verification status, pricing, and listing updates.", "ዝግጁነትን፣ የማረጋገጫ ሁኔታን፣ ዋጋን እና ማሻሻያዎችን ያስተዳድሩ።"),
    ],
    new: [
      tr("Add listing", "ዝርዝር ጨምር"),
      tr("Publish a property, vehicle, or equipment asset after verification.", "ንብረት፣ ተሽከርካሪ ወይም መሳሪያ ከተረጋገጠ በኋላ ያትሙ።"),
    ],
    requests: [
      tr("Requests", "ጥያቄዎች"),
      tr("Review rental applications, approve qualified renters, and manage check-ins.", "የኪራይ ጥያቄዎችን ይገምግሙ፣ ብቁ ተከራዮችን ያጽድቁ እና ርክክቦችን ያስተዳድሩ።"),
    ],
    tenants: [
      tr("Tenants & active stays", "ተከራዮች እና ንቁ ቆይታዎች"),
      tr("Track active leases, upcoming check-ins, handover chat, and return inspections.", "ንቁ ኪራዮችን፣ መጪ ርክክቦችን፣ የውይይት መልዕክቶችን እና የመመለሻ ፍተሻዎችን ይከታተሉ።"),
    ],
    agreements: [
      tr("Agreements", "ውሎች"),
      tr("Automatically generated digital contracts and verification QR certificates.", "በራስ-ሰር የተዘጋጁ ዲጂታል ውሎች እና የማረጋገጫ QR የምስክር ወረቀቶች።"),
    ],
    payments: [
      tr("Payments & earnings", "ክፍያዎች እና ገቢ"),
      tr("Configure settlement bank details, track escrow releases, and review revenue.", "የባንክ መረጃዎን ያዋቅሩ፣ የኤስክሮ ክፍያዎችን ይከታተሉ እና ገቢዎን ይመልከቱ።"),
    ],
    reviews: [
      tr("Reviews", "ግምገማዎች"),
      tr("Feedback left by verified renters after completed stays.", "ከተጠናቀቁ ቆይታዎች በኋላ በተረጋገጡ ተከራዮች የተሰጡ አስተያየቶች።"),
    ],
    plans: [
      tr("Featured & plans", "ተለይተው የቀረቡ እና ዕቅዶች"),
      tr("Promote approved listings or upgrade your monthly host capacity.", "የጸደቁ ዝርዝሮችን ያስተዋውቁ ወይም የወርሃዊ ዕቅድዎን ያሳድጉ።"),
    ],
    notifications: [
      tr("Notifications", "ማሳወቂያዎች"),
      tr("Real-time updates about your listings, renters, and settlements.", "ስለ ዝርዝሮችዎ፣ ተከራዮችዎ እና ክፍያዎችዎ ወቅታዊ መረጃዎች።"),
    ],
    profile: [
      tr("Profile & settings", "መገለጫ እና ቅንብሮች"),
      tr("Keep your personal, business, and verification details up to date.", "የግል፣ የንግድ እና የማረጋገጫ መረጃዎን ወቅታዊ ያድርጉ።"),
    ],
  };

  return (
    <DashShell
      role="owner"
      groups={groups}
      active={tab}
      onSelect={(t) => go(t as Tab)}
      profileTabId="profile"
      title={titles[tab]?.[0] ?? tr("Owner workspace", "የባለቤት መቆጣጠሪያ")}
      subtitle={titles[tab]?.[1] ?? ""}
      actions={
        <>
          {tab !== "listings" && d.listings.length > 0 && (
            <button type="button" className={btn} onClick={() => go("listings")}>
              {tr("My listings", "የእኔ ዝርዝሮች")}
            </button>
          )}
          {tab !== "new" && (
            <button type="button" className={btnAccent} onClick={() => go("new")}>
              {tr("Add listing", "ዝርዝር ጨምር")}
            </button>
          )}
        </>
      }
    >
      {tab === "overview" && <Overview d={d} go={go} />}
      {tab === "listings" && <ListingsTab d={d} go={go} uid={gate.userId!} />}
      {tab === "new" && <NewListing uid={gate.userId!} done={() => go("listings")} />}
      {tab === "requests" && <RequestsTab d={d} />}
      {tab === "tenants" && <TenantsTab d={d} go={go} />}
      {tab === "agreements" && <AgreementsTab d={d} />}
      {tab === "payments" && <PaymentsTab d={d} />}
      {tab === "reviews" && <ReviewsTab d={d} />}
      {tab === "plans" && <PlansTab d={d} uid={gate.userId!} />}
      {tab === "notifications" && <NotificationsPanel />}
      {tab === "profile" && <ProfileSettingsPanel uid={gate.userId!} allowBusiness />}
    </DashShell>
  );
}

function Overview({ d, go }: { d: D; go: (t: Tab) => void }) {
  const { tr, statusLabel, categoryLabelLoc } = useI18n();
  const live = d.listings.filter((l) => l.status === "approved").length;
  const pendingReview = d.listings.filter((l) => l.status === "pending").length;
  const draftCount = d.listings.filter((l) => l.status === "draft").length;
  const earned = d.payments.reduce((s, p) => s + Number(p.amount) - Number(p.commission_amount), 0);
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const monthEarned = d.payments
    .filter((p) => p.created_at.startsWith(currentMonthKey))
    .reduce((s, p) => s + Number(p.amount) - Number(p.commission_amount), 0);
  const availablePayout = d.payouts
    .filter((p: any) => p.status === "eligible")
    .reduce((s: number, p: any) => s + Number(p.amount ?? 0), 0);
  const escrowHeldCount = d.payouts.filter((p: any) => p.status !== "transferred").length;
  const views = d.listings.reduce((s, l) => s + l.views, 0);
  const avg = d.reviews.length ? (d.reviews.reduce((s, r) => s + r.rating, 0) / d.reviews.length).toFixed(1) : "0.0";
  const pendingRequests = d.bookings.filter(isPendingOwnerRequest);
  const activeCheckins = d.bookings.filter((b: any) => b.status === "confirmed").length;
  const activeRentals = d.bookings.filter((b: any) => b.status === "active").length;
  const recentProperties = [...d.listings].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
  const listingById = (id: string) => d.listings.find((l) => l.id === id);
  const statusMix = ["approved", "pending", "draft", "rejected"].map((s) => ({
    name: statusLabel(s),
    value: d.listings.filter((l) => l.status === s).length,
  }));

  return (
    <>
      {d.profile && d.profile.verification_status !== "verified" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning-soft p-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-amber-800 uppercase dark:text-amber-300">
              {tr("Identity check", "የማንነት ማረጋገጫ")}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              {tr("Complete Fayda identity verification", "የፋይዳ መታወቂያ ማረጋገጫውን ያጠናቅቁ")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tr(
                "Verified owners unlock listing submission, faster moderation approvals, and verified trust tags on every asset.",
                "የተረጋገጡ ባለቤቶች ዝርዝሮችን መላክ፣ ፈጣን ማረጋገጫ ማግኘት እና በሁሉም ንብረቶች ላይ የታማኝነት ምልክት ማግኘት ይችላሉ።",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <VerificationBadge status={d.profile.verification_status as "not_verified"} />
            <Link to="/verify" className={btnAccent}>
              {tr("Start verification", "ማረጋገጫ ይጀምሩ")}
            </Link>
          </div>
        </div>
      )}

      <StatGrid>
        <StatCard
          featured
          label={tr("Net earnings", "የተጣራ ገቢ")}
          kicker={tr("After fees", "ከክፍያ በኋላ")}
          value={formatETB(earned)}
          hint={tr(`${formatETB(monthEarned)} this month`, `በዚህ ወር ${formatETB(monthEarned)}`)}
        />
        <StatCard
          label={tr("Active listings", "ንቁ ዝርዝሮች")}
          kicker={tr(`${d.listings.length} total`, `ጠቅላላ ${d.listings.length}`)}
          value={live}
          hint={tr(`${pendingReview} in review, ${draftCount} drafts`, `${pendingReview} በግምገማ ላይ፣ ${draftCount} ረቂቆች`)}
        />
        <StatCard
          label={tr("Booking requests", "የኪራይ ጥያቄዎች")}
          kicker={activeCheckins > 0 ? tr(`${activeCheckins} check-in ready`, `${activeCheckins} ለርክክብ ዝግጁ`) : tr("Queue", "ወረፋ")}
          value={pendingRequests.length}
          hint={
            activeCheckins > 0
              ? tr(`${activeCheckins} ready for physical handover`, `${activeCheckins} ለአካል ርክክብ ዝግጁ`)
              : tr("Awaiting your decision", "ውሳኔዎን በመጠባበቅ ላይ")
          }
          tone="warning"
        />
        <StatCard
          label={tr("Available payouts", "ዝግጁ ክፍያዎች")}
          kicker={tr(`${escrowHeldCount} in escrow`, `${escrowHeldCount} በኤስክሮ`)}
          value={formatETB(availablePayout)}
          hint={tr(`${views.toLocaleString()} views / Rating ${avg} (${d.reviews.length})`, `${views.toLocaleString()} እይታዎች / ደረጃ ${avg} (${d.reviews.length})`)}
          tone="primary"
        />
      </StatGrid>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5 shadow-card">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {tr("Quick actions", "ፈጣን እርምጃዎች")}
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            {tr("Jump directly to your most common owner workflows", "ወደ ተደጋጋሚ የባለቤት ተግባራት በቀጥታ ይሂዱ")}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnAccent} onClick={() => go("new")}>
            {tr("Add listing", "ዝርዝር ጨምር")}
          </button>
          <button type="button" className={btn} onClick={() => go("requests")}>
            {tr("Requests", "ጥያቄዎች")} ({pendingRequests.length})
          </button>
          <button type="button" className={btn} onClick={() => go("tenants")}>
            {tr("Tenants & stays", "ተከራዮች እና ቆይታዎች")} ({activeCheckins + activeRentals})
          </button>
          <button type="button" className={btn} onClick={() => go("payments")}>
            {tr("Payout settings", "የክፍያ ቅንብሮች")}
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={tr("Revenue overview", "የገቢ አጠቃላይ እይታ")} subtitle={tr("Net rental payouts over the last 6 months (ETB)", "ባለፉት 6 ወራት የተጣራ የኪራይ ገቢ (ብር)")}>
          <TrendChart
            data={seriesByMonth(
              d.payments,
              (p) => p.created_at,
              (p) => Number(p.amount) - Number(p.commission_amount),
            )}
          />
        </Panel>
        <Panel title={tr("Portfolio status", "የንብረቶች ሁኔታ")} subtitle={tr("Listing verification breakdown across all categories", "በሁሉም ምድቦች የዝርዝር ማረጋገጫ ክፍፍል")}>
          <DonutChart data={statusMix} />
        </Panel>
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel
          title={tr("Pending booking requests", "በመጠባበቅ ላይ ያሉ የኪራይ ጥያቄዎች")}
          subtitle={tr("Approved by screening and awaiting your decision", "በማጣሪያ የጸደቁ እና ውሳኔዎን የሚጠባበቁ")}
          action={
            <button type="button" className={btn} onClick={() => go("requests")}>
              {tr("View all requests", "ሁሉንም ጥያቄዎች ይመልከቱ")}
            </button>
          }
        >
          {pendingRequests.length === 0 ? (
            <Empty
              eyebrow={tr("Up to date", "ወቅታዊ")}
              title={tr("No pending applications", "በመጠባበቅ ላይ ያሉ ጥያቄዎች የሉም")}
              text={tr(
                "New renter requests forwarded from screening will appear here for immediate acceptance or decline.",
                "ከማጣሪያ የተላኩ አዲስ የተከራይ ጥያቄዎች ለውሳኔ እዚህ ይታያሉ።",
              )}
            />
          ) : (
            <ul className="-my-2 divide-y divide-border">
              {pendingRequests.slice(0, 5).map((b) => (
                <RequestRow
                  key={b.id}
                  b={b}
                  title={listingById(b.listing_id)?.title ?? tr("Listing", "ዝርዝር")}
                  listing={listingById(b.listing_id)}
                />
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title={tr("Recent properties & listings", "የቅርብ ጊዜ ንብረቶች እና ዝርዝሮች")}
          subtitle={tr("Latest listings, verification status, and marketplace views", "የቅርብ ጊዜ ዝርዝሮች፣ የማረጋገጫ ሁኔታ እና እይታዎች")}
          action={
            <button type="button" className={btn} onClick={() => go("listings")}>
              {tr("Manage all", "ሁሉንም አስተዳድር")}
            </button>
          }
        >
          {recentProperties.length === 0 ? (
            <Empty
              eyebrow={tr("Get started", "ይጀምሩ")}
              title={tr("No listings published yet", "ገና የታተመ ዝርዝር የለም")}
              text={tr(
                "Create your first apartment, house, vehicle, or equipment listing to start receiving verified applications.",
                "የተረጋገጡ ጥያቄዎችን መቀበል ለመጀመር የመጀመሪያውን አፓርታማ፣ ቤት፣ ተሽከርካሪ ወይም መሳሪያ ይመዝግቡ።",
              )}
            >
              <button type="button" className={btnAccent} onClick={() => go("new")}>
                {tr("Add your first listing", "የመጀመሪያውን ዝርዝር ጨምር")}
              </button>
            </Empty>
          ) : (
            <ul className="-my-2 divide-y divide-border">
              {recentProperties.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3.5 py-3.5">
                  <img
                    src={listingImages(l)[0]}
                    alt=""
                    onError={(e) => {
                      const fb = fallbackImage(l.kind);
                      if (e.currentTarget.src !== new URL(fb, window.location.href).href) e.currentTarget.src = fb;
                    }}
                    className="h-12 w-16 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                  />
                  <div className="min-w-0 flex-1 basis-36">
                    <Link
                      to="/rentals/$id"
                      params={{ id: l.id }}
                      className="block truncate text-sm font-semibold text-foreground hover:text-accent"
                    >
                      {l.title}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-price">
                      {categoryLabelLoc(l.category, categoryLabel(l.category))} / {l.neighborhood} / {formatETB(l.price)}/
                      {l.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Status s={l.status} />
                    <span className="font-mono text-[11px] text-muted-foreground tabular-price">
                      {l.views} {tr("views", "እይታዎች")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <Panel title={tr("Application volume", "የጥያቄዎች ብዛት")} subtitle={tr("Monthly rental requests submitted across your portfolio", "በየወሩ የቀረቡ የኪራይ ጥያቄዎች")}>
          <BarsChart data={seriesByMonth(d.bookings, (b) => b.created_at)} />
        </Panel>
        <Panel title={tr("Operational highlights", "የስራ ማጠቃለያ")} subtitle={tr("Live activity summary requiring attention", "ትኩረት የሚሹ ወቅታዊ ተግባራት")}>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">{tr("Applications to review", "የሚገመገሙ ጥያቄዎች")}</p>
                <p className="text-xs text-muted-foreground">{tr("Approve or decline before 24h expiry", "ከ 24 ሰዓት በፊት ያጽድቁ ወይም ውድቅ ያድርጉ")}</p>
              </div>
              <button type="button" onClick={() => go("requests")} className="font-mono text-sm font-bold text-accent hover:underline">
                {pendingRequests.length}
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">{tr("Upcoming check-ins", "መጪ ርክክቦች")}</p>
                <p className="text-xs text-muted-foreground">{tr("Escrow paid, waiting for 6-digit passcode", "ክፍያ ተፈጽሟል፣ ባለ 6-አሃዝ ሚስጥር ቁጥር በመጠባበቅ ላይ")}</p>
              </div>
              <button type="button" onClick={() => go("tenants")} className="font-mono text-sm font-bold text-accent hover:underline">
                {activeCheckins}
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">{tr("Active stays", "ንቁ ቆይታዎች")}</p>
                <p className="text-xs text-muted-foreground">{tr("Currently checked in with digital contract", "በዲጂታል ውል በአሁኑ ጊዜ በኪራይ ላይ ያሉ")}</p>
              </div>
              <button type="button" onClick={() => go("tenants")} className="font-mono text-sm font-bold text-foreground hover:underline">
                {activeRentals}
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
              <div>
                <p className="font-semibold text-foreground">{tr("Signed agreements", "የተፈረሙ ውሎች")}</p>
                <p className="text-xs text-muted-foreground">{tr("Digital contracts and QR certificates", "ዲጂታል ውሎች እና QR የምስክር ወረቀቶች")}</p>
              </div>
              <button type="button" onClick={() => go("agreements")} className="font-mono text-sm font-bold text-foreground hover:underline">
                {d.agreements.length}
              </button>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}

function RequestRow({
  b,
  title,
  listing,
}: {
  b: D["bookings"][number];
  title: string;
  listing?: Listing | undefined;
}) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, kindLabel } = useI18n();
  const set = async (action: "accept" | "decline") => {
    const declined = action === "decline";
    const note = await promptDialog(
      declined ? tr("Add an optional reason for the renter.", "ለተከራዩ አማራጭ ምክንያት ያስገቡ።") : tr("Add an optional message for the renter.", "ለተከራዩ አማራጭ መልዕክት ያስገቡ።"),
      "",
      {
        title: declined ? tr("Decline request?", "ጥያቄውን ውድቅ ያድርጉ?") : tr("Accept request?", "ጥያቄውን ይቀበሉ?"),
        confirmLabel: declined ? tr("Decline request", "ጥያቄውን ውድቅ አድርግ") : tr("Accept request", "ጥያቄውን ተቀበል"),
        destructive: declined,
        maxLength: 300,
        placeholder: declined ? tr("For example: those dates are unavailable", "ለምሳሌ፡ በእነዚያ ቀናት ዝግጁ አይደለም") : tr("For example: see you at handover", "ለምሳሌ፡ በርክክብ ሰዓት እንገናኝ"),
      },
    );
    if (note === null) return;
    await act(async () => {
      await api.ownerDecisionBooking(b.id, action, note.slice(0, 300));
      void qc.invalidateQueries({ queryKey: ["owner", "bookings"] });
    }, declined ? tr("Request declined", "ጥያቄው ውድቅ ተደርጓል") : tr("Request accepted! Dates reserved for 24h while renter completes payment.", "ጥያቄው ተቀባይነት አግኝቷል! ተከራዩ ክፍያ እስኪያጠናቅቅ ድረስ ቀናቱ ለ 24 ሰዓት ተይዘዋል።"));
  };

  return (
    <li className="flex flex-wrap items-center gap-3 py-3.5">
      {listing && (
        <img
          src={listingImages(listing)[0]}
          alt=""
          className="h-11 w-14 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
        />
      )}
      <div className="min-w-0 flex-1 basis-44">
        <p className="text-sm font-semibold text-foreground">
          {b.renter_name || tr("Verified Renter", "የተረጋገጠ ተከራይ")}{" "}
          <span className="font-normal text-muted-foreground">/ {kindLabel(b.kind)}</span>
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-price">
          {title} / {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)} /{" "}
          {formatETB(b.base_amount ?? b.total_amount ?? b.total)}
        </p>
        {b.message && <p className="mt-1 line-clamp-1 text-xs italic text-muted-foreground">"{b.message}"</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" className={btnAccent} onClick={() => void set("accept")}>
          {tr("Accept", "ተቀበል")}
        </button>
        <button type="button" className={btnDanger} onClick={() => void set("decline")}>
          {tr("Decline", "ውድቅ አድርግ")}
        </button>
      </div>
    </li>
  );
}

function ChangeRequestModal({
  listing,
  onClose,
  onSubmitted,
}: {
  listing: Listing;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { lang, tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(listing.title);
  const [price, setPrice] = useState(listing.price);
  const [description, setDescription] = useState(listing.description ?? "");
  const [neighborhood, setNeighborhood] = useState(listing.neighborhood ?? "");
  const [contactPhone, setContactPhone] = useState(listing.contact_phone ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const specs = (listing.specifications ?? {}) as Record<string, unknown>;
  const [areaSqm, setAreaSqm] = useState<number>(Number(specs["areaSqm"] ?? listing.size_sqm ?? 0));
  const [bedrooms, setBedrooms] = useState<number>(Number(specs["bedrooms"] ?? listing.bedrooms ?? 0));
  const [bathrooms, setBathrooms] = useState<number>(Number(specs["bathrooms"] ?? listing.bathrooms ?? 0));
  const [make, setMake] = useState<string>(String(specs["make"] ?? listing.make ?? ""));
  const [model, setModel] = useState<string>(String(specs["model"] ?? listing.model ?? ""));
  const [year, setYear] = useState<number>(Number(specs["year"] ?? listing.year ?? new Date().getFullYear()));
  const [brand, setBrand] = useState<string>(String(specs["brand"] ?? listing.make ?? ""));

  const clearErr = (k: string) =>
    setFieldErrors((prev) => {
      if (!prev[k]) return prev;
      const next = { ...prev };
      delete next[k];
      return next;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [busy, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const t = title.trim();
    if (t.length < 5) {
      errs["title"] = tr("Title must be at least 5 characters.", "ርዕሱ ቢያንስ 5 ፊደላት መሆን አለበት።");
    } else if (t.length > 120) {
      errs["title"] = tr("Title must be 120 characters or less.", "ርዕሱ ከ 120 ፊደላት መብለጥ የለበትም።");
    }
    const nb = neighborhood.trim();
    if (nb.length < 2) {
      errs["neighborhood"] = tr("Enter a neighborhood (at least 2 characters).", "ሰፈር ወይም አካባቢ ያስገቡ (ቢያንስ 2 ፊደላት)።");
    }
    if (description.trim().length > 2000) {
      errs["description"] = tr("Description must be 2000 characters or less.", "መግለጫው ከ 2000 ፊደላት መብለጥ የለበትም።");
    }
    if (!isContactPhoneProvided(contactPhone)) {
      errs["contactPhone"] = tr("Enter a contact phone number before saving.", "የመገናኛ ስልክ ቁጥር ያስገቡ።");
    } else if (!isValidEthiopianPhone(contactPhone)) {
      errs["contactPhone"] = tr(
        "Enter a valid Ethiopian phone number, e.g. 0912345678 or 0712345678.",
        "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0912345678 ወይም 0712345678)።",
      );
    }
    const pErr = priceLimitError(Number(price), listing.price_unit === "month" ? "month" : "day", lang);
    if (pErr) errs["price"] = pErr;

    if (listing.kind === "property") {
      if (bedrooms < 0 || bedrooms > 50) errs["bedrooms"] = tr("Bedrooms must be between 0 and 50.", "የመኝታ ክፍሎች ከ 0 እስከ 50 መሆን አለባቸው።");
      if (bathrooms < 0 || bathrooms > 50) errs["bathrooms"] = tr("Bathrooms must be between 0 and 50.", "የመታጠቢያ ክፍሎች ከ 0 እስከ 50 መሆን አለባቸው።");
      if (areaSqm < 0 || areaSqm > 100_000) errs["areaSqm"] = tr("Size must be 100,000 m² or less.", "ስፋቱ ከ 100,000 ካ.ሜ መብለጥ የለበትም።");
    } else if (listing.kind === "vehicle") {
      if (!make.trim()) errs["make"] = tr("Enter the vehicle make.", "የተሽከርካሪውን አምራች ያስገቡ።");
      if (!model.trim()) errs["model"] = tr("Enter the vehicle model.", "የተሽከርካሪውን ሞዴል ያስገቡ።");
      const maxYear = new Date().getFullYear() + 1;
      if (year < 1980 || year > maxYear) errs["year"] = tr(`Year must be between 1980 and ${maxYear}.`, `ዓመቱ ከ 1980 እስከ ${maxYear} መሆን አለበት።`);
    } else if (listing.kind === "equipment") {
      if (!brand.trim()) errs["brand"] = tr("Enter the equipment brand.", "የመሳሪያውን ብራንድ ያስገቡ።");
      if (!model.trim()) errs["model"] = tr("Enter the equipment model.", "የመሳሪያውን ሞዴል ያስገቡ።");
    }

    setFieldErrors(errs);
    const firstErr = Object.values(errs)[0];
    if (firstErr) {
      toast.error(firstErr);
      return;
    }

    const changes: Record<string, unknown> = {};
    if (t && t !== listing.title) changes["title"] = t;
    if (Number(price) !== listing.price) changes["price"] = Number(price);
    if (description.trim() !== (listing.description ?? "")) changes["description"] = description.trim();
    if (nb !== (listing.neighborhood ?? "")) changes["neighborhood"] = nb;
    if (contactPhone.trim() !== (listing.contact_phone ?? "")) changes["contact_phone"] = contactPhone.trim();

    const newSpecs: Record<string, unknown> = { ...specs };
    let specsChanged = false;

    if (listing.kind === "property") {
      if (areaSqm > 0 && areaSqm !== specs["areaSqm"]) {
        newSpecs["areaSqm"] = areaSqm;
        specsChanged = true;
      }
      if (bedrooms !== specs["bedrooms"]) {
        newSpecs["bedrooms"] = bedrooms;
        specsChanged = true;
      }
      if (bathrooms !== specs["bathrooms"]) {
        newSpecs["bathrooms"] = bathrooms;
        specsChanged = true;
      }
    } else if (listing.kind === "vehicle") {
      if (make.trim() && make.trim() !== specs["make"]) {
        newSpecs["make"] = make.trim();
        specsChanged = true;
      }
      if (model.trim() && model.trim() !== specs["model"]) {
        newSpecs["model"] = model.trim();
        specsChanged = true;
      }
      if (year && year !== specs["year"]) {
        newSpecs["year"] = Number(year);
        specsChanged = true;
      }
    } else if (listing.kind === "equipment") {
      if (brand.trim() && brand.trim() !== specs["brand"]) {
        newSpecs["brand"] = brand.trim();
        specsChanged = true;
      }
      if (model.trim() && model.trim() !== specs["model"]) {
        newSpecs["model"] = model.trim();
        specsChanged = true;
      }
    }

    if (specsChanged) changes["specifications"] = newSpecs;

    if (Object.keys(changes).length === 0) {
      toast.info(tr("No modifications detected to submit.", "ለመላክ የተደረገ ለውጥ የለም።"));
      return;
    }

    setBusy(true);
    try {
      await api.submitListingChangeRequest(listing.id, changes);
      toast.success(tr("Change request submitted for admin review.", "የለውጥ ጥያቄው ለአስተዳደር ግምገማ ተልኳል።"));
      onSubmitted();
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { data?: { error?: string }; message?: string };
      if (apiErr?.data?.error === "PENDING_CHANGE_REQUEST_EXISTS") {
        toast.error(tr("A change request is already pending review for this listing.", "ለዚህ ዝርዝር ቀድሞውኑ በግምገማ ላይ ያለ የለውጥ ጥያቄ አለ።"));
      } else {
        toast.error(apiErr?.message || tr("Failed to submit change request.", "የለውጥ ጥያቄውን መላክ አልተቻለም።"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${tr("Request changes for", "ለውጥ ይጠይቁ ለ")} ${listing.title}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Moderation edit", "የማረጋገጫ ማስተካከያ")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-lg font-bold text-foreground">
              {tr("Request listing changes", "የዝርዝር ለውጥ ጠይቅ")}
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{listing.title}</p>
          </div>
          <button type="button" disabled={busy} onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
          <p className="rounded-lg border border-border bg-muted/35 p-3 text-xs text-muted-foreground">
            {tr(
              "Approved listings are moderated. Updates are reviewed by our team before replacing the live listing.",
              "የጸደቁ ዝርዝሮች ይገመገማሉ። ማሻሻያዎች ቀጥታ ከመተካታቸው በፊት በቡድናችን ይታያሉ።",
            )}
          </p>

          <div>
            <label className="block text-xs font-semibold text-foreground">{tr("Title", "ርዕስ")}</label>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                clearErr("title");
              }}
              className={input + " mt-1" + (fieldErrors["title"] ? " border-destructive" : "")}
              maxLength={120}
              required
            />
            {fieldErrors["title"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["title"]}</p>}
          </div>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-foreground">
                {tr("Price", "ዋጋ")} (ETB/{listing.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")})
              </label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => {
                  setPrice(Number(e.target.value));
                  clearErr("price");
                }}
                className={input + " mt-1 tabular-price" + (fieldErrors["price"] ? " border-destructive" : "")}
                required
              />
              {fieldErrors["price"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["price"]}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">{tr("Neighborhood", "ሰፈር / አካባቢ")}</label>
              <input
                value={neighborhood}
                onChange={(e) => {
                  setNeighborhood(e.target.value);
                  clearErr("neighborhood");
                }}
                className={input + " mt-1" + (fieldErrors["neighborhood"] ? " border-destructive" : "")}
              />
              {fieldErrors["neighborhood"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["neighborhood"]}</p>}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground">{tr("Contact phone", "የመገናኛ ስልክ")}</label>
            <input
              value={contactPhone}
              required
              maxLength={20}
              onChange={(e) => {
                setContactPhone(e.target.value);
                clearErr("contactPhone");
              }}
              className={input + " mt-1" + (fieldErrors["contactPhone"] ? " border-destructive" : "")}
            />
            {fieldErrors["contactPhone"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["contactPhone"]}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground">{tr("Description", "መግለጫ")}</label>
            <textarea
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearErr("description");
              }}
              rows={3}
              className={input + " mt-1 h-auto py-2 text-xs" + (fieldErrors["description"] ? " border-destructive" : "")}
              maxLength={2000}
            />
            {fieldErrors["description"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["description"]}</p>}
          </div>

          {listing.kind === "property" && (
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 min-[400px]:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Bedrooms", "መኝታ ክፍሎች")}</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={bedrooms}
                  onChange={(e) => {
                    setBedrooms(Number(e.target.value));
                    clearErr("bedrooms");
                  }}
                  className={input + " mt-1 h-8 text-xs tabular-price"}
                />
                {fieldErrors["bedrooms"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["bedrooms"]}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Bathrooms", "መታጠቢያ ክፍሎች")}</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={bathrooms}
                  onChange={(e) => {
                    setBathrooms(Number(e.target.value));
                    clearErr("bathrooms");
                  }}
                  className={input + " mt-1 h-8 text-xs tabular-price"}
                />
                {fieldErrors["bathrooms"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["bathrooms"]}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Size (m2)", "ስፋት (ካ.ሜ)")}</label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={areaSqm}
                  onChange={(e) => {
                    setAreaSqm(Number(e.target.value));
                    clearErr("areaSqm");
                  }}
                  className={input + " mt-1 h-8 text-xs tabular-price"}
                />
                {fieldErrors["areaSqm"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["areaSqm"]}</p>}
              </div>
            </div>
          )}

          {listing.kind === "vehicle" && (
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 min-[400px]:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Make", "አምራች")}</label>
                <input
                  value={make}
                  onChange={(e) => {
                    setMake(e.target.value);
                    clearErr("make");
                  }}
                  className={input + " mt-1 h-8 text-xs"}
                />
                {fieldErrors["make"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["make"]}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Model", "ሞዴል")}</label>
                <input
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    clearErr("model");
                  }}
                  className={input + " mt-1 h-8 text-xs"}
                />
                {fieldErrors["model"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["model"]}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Year", "ዓመት")}</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => {
                    setYear(Number(e.target.value));
                    clearErr("year");
                  }}
                  className={input + " mt-1 h-8 text-xs tabular-price"}
                />
                {fieldErrors["year"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["year"]}</p>}
              </div>
            </div>
          )}

          {listing.kind === "equipment" && (
            <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 min-[400px]:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Brand", "ብራንድ")}</label>
                <input
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    clearErr("brand");
                  }}
                  className={input + " mt-1 h-8 text-xs"}
                />
                {fieldErrors["brand"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["brand"]}</p>}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-muted-foreground">{tr("Model", "ሞዴል")}</label>
                <input
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    clearErr("model");
                  }}
                  className={input + " mt-1 h-8 text-xs"}
                />
                {fieldErrors["model"] && <p className="mt-1 text-[11px] text-destructive">{fieldErrors["model"]}</p>}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <button type="button" disabled={busy} onClick={onClose} className={btn}>
              {tr("Cancel", "ሰርዝ")}
            </button>
            <button type="submit" disabled={busy} className={btnAccent}>
              {busy ? tr("Submitting...", "በመላክ ላይ...") : tr("Submit change request", "የለውጥ ጥያቄ ላክ")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ListingsTab({ d, go, uid }: { d: D; go: (t: Tab) => void; uid: string }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, categoryLabelLoc } = useI18n();
  const [editing, setEditing] = useState<Listing | null>(null);
  const [changeRequestListing, setChangeRequestListing] = useState<Listing | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "price_desc" | "price_asc" | "views">("newest");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = d.listings.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (kindFilter !== "all" && l.kind !== kindFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.neighborhood} ${l.city} ${categoryLabel(l.category)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "price_desc") return b.price - a.price;
      if (sortBy === "price_asc") return a.price - b.price;
      if (sortBy === "views") return b.views - a.views;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [d.listings, search, statusFilter, kindFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, kindFilter, sortBy, viewMode]);

  const pageSize = viewMode === "grid" ? 9 : 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (editing) return <NewListing uid={uid} existing={editing} done={() => setEditing(null)} />;
  if (d.listings.length === 0) {
    return (
      <Panel title={tr("My listings", "የእኔ ዝርዝሮች")}>
        <Empty
          eyebrow={tr("Portfolio empty", "ዝርዝር የለም")}
          title={tr("No properties or assets listed yet", "ገና የተመዘገቡ ንብረቶች ወይም ዕቃዎች የሉም")}
          text={tr(
            "Create your first property, vehicle, or equipment listing to start receiving verified applications.",
            "የተረጋገጡ ጥያቄዎችን መቀበል ለመጀመር የመጀመሪያውን ንብረት፣ ተሽከርካሪ ወይም መሳሪያ ይመዝግቡ።",
          )}
        >
          <button type="button" className={btnAccent} onClick={() => go("new")}>
            {tr("Add listing", "ዝርዝር ጨምር")}
          </button>
        </Empty>
      </Panel>
    );
  }

  const handleArchive = async (l: Listing) => {
    if (
      !(await confirmDialog(
        tr(
          `Archive "${l.title}"? This listing will no longer accept new booking requests.`,
          `"${l.title}"ን ወደ መዝገብ ያስገቡ? ይህ ዝርዝር ከአሁን በኋላ አዲስ የኪራይ ጥያቄዎችን አይቀበልም።`,
        ),
      ))
    )
      return;
    try {
      const res = await api.deleteListing(l.id);
      toast.success(res?.message || tr("Listing archived successfully", "ዝርዝሩ በተሳካ ሁኔታ ተቀምጧል"));
      void qc.invalidateQueries({ queryKey: ["owner", "listings"] });
    } catch (err: unknown) {
      const apiErr = err as { data?: { error?: string }; message?: string };
      if (apiErr?.data?.error === "LISTING_HAS_ACTIVE_BOOKINGS" || apiErr?.message?.includes("active or upcoming bookings")) {
        toast.error(
          tr("Cannot archive listing: active or upcoming bookings exist.", "ዝርዝሩን ማስቀመጥ አይቻልም፤ ንቁ ወይም መጪ ኪራዮች አሉት።"),
        );
      } else {
        toast.error(apiErr?.message || tr("Failed to archive listing", "ዝርዝሩን ማስቀመጥ አልተቻለም"));
      }
    }
  };

  const handleQuickSubmit = (l: Listing) => {
    if (!hasListingPhotos(l.images)) {
      toast.error(
        tr(
          "Upload at least 1 photo before submitting this listing for review.",
          "ይህን ዝርዝር ለግምገማ ከመላክዎ በፊት ቢያንስ 1 ፎቶ ይጫኑ።",
        ),
      );
      setEditing(l);
      return;
    }
    void act(async () => {
      await api.updateListing(l.id, { status: "pending" });
      void qc.invalidateQueries({ queryKey: ["owner", "listings"] });
    }, tr("Submitted for review", "ለግምገማ ተልኳል"));
  };

  const toggleAvail = (l: Listing, nextVal: boolean) =>
    void act(async () => {
      await api.toggleListingAvailability(l.id, nextVal);
      void qc.invalidateQueries({ queryKey: ["owner", "listings"] });
    }, nextVal ? tr("Listing marked available", "ዝርዝሩ ለኪራይ ክፍት ተደርጓል") : tr("Listing paused", "ዝርዝሩ ለጊዜው ቆሟል"));

  const statusTabs = [
    { id: "all", label: `${tr("All", "ሁሉም")} (${d.listings.length})` },
    { id: "approved", label: `${tr("Approved", "የጸደቁ")} (${d.listings.filter((l) => l.status === "approved").length})` },
    { id: "pending", label: `${tr("In review", "በግምገማ ላይ")} (${d.listings.filter((l) => l.status === "pending").length})` },
    { id: "draft", label: `${tr("Drafts", "ረቂቆች")} (${d.listings.filter((l) => l.status === "draft").length})` },
  ];

  return (
    <>
      {changeRequestListing && (
        <ChangeRequestModal
          listing={changeRequestListing}
          onClose={() => setChangeRequestListing(null)}
          onSubmitted={() => {
            void qc.invalidateQueries({ queryKey: ["owner", "listings"] });
          }}
        />
      )}

      <Panel
        title={tr(`${d.listings.length} ${d.listings.length === 1 ? "listing" : "listings"}`, `${d.listings.length} ዝርዝሮች`)}
        subtitle={tr(
          "Manage live inventory, availability toggles, pricing updates, and featured promotions",
          "ንቁ ዝርዝሮችን፣ የዝግጁነት ሁኔታን፣ ዋጋን እና ማስተዋወቂያዎችን ያስተዳድሩ",
        )}
        action={
          <div className="inline-flex rounded-lg border border-input bg-background p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "grid" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("Cards", "ካርዶች")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "table" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("Table", "ሰንጠረዥ")}
            </button>
          </div>
        }
      >
        <div className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {statusTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors tabular-price",
                    statusFilter === t.id
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                aria-label={tr("Filter by asset category", "በንብረት ምድብ አጣራ")}
                className={input + " h-9 w-full text-xs sm:w-36"}
              >
                <option value="all">{tr("All categories", "ሁሉም ምድቦች")}</option>
                <option value="property">{tr("Properties", "ንብረቶች")}</option>
                <option value="vehicle">{tr("Vehicles", "ተሽከርካሪዎች")}</option>
                <option value="equipment">{tr("Equipment", "መሳሪያዎች")}</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label={tr("Sort listings", "ዝርዝሮችን ደርድር")}
                className={input + " h-9 w-full text-xs sm:w-40"}
              >
                <option value="newest">{tr("Sort: Newest", "ቅደም ተከተል፡ አዲስ")}</option>
                <option value="price_desc">{tr("Price: High to low", "ዋጋ፡ ከከፍተኛ ወደ ዝቅተኛ")}</option>
                <option value="price_asc">{tr("Price: Low to high", "ዋጋ፡ ከዝቅተኛ ወደ ከፍተኛ")}</option>
                <option value="views">{tr("Most viewed", "ብዙ የታዩ")}</option>
              </select>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("Search title or area...", "ርዕስ ወይም አካባቢ ይፈልጉ...")}
                className={input + " h-9 w-full text-xs sm:w-52"}
                aria-label={tr("Filter your listings", "ዝርዝሮችዎን ያጣሩ")}
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <Empty
            eyebrow={tr("No matches", "ምንም አልተገኘም")}
            title={tr("No matching listings", "ተዛማጅ ዝርዝሮች የሉም")}
            text={tr(
              "Try clearing your search term or selecting a different status or category filter.",
              "የፍለጋ ቃሉን ያጽዱ ወይም ሌላ ሁኔታ ወይም ምድብ ይምረጡ።",
            )}
          />
        ) : viewMode === "grid" ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {paged.map((l) => (
              <article
                key={l.id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-150 hover:shadow-card"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                  <img
                    src={listingImages(l)[0]}
                    alt={l.title}
                    onError={(e) => {
                      const fb = fallbackImage(l.kind);
                      if (e.currentTarget.src !== new URL(fb, window.location.href).href) e.currentTarget.src = fb;
                    }}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                    <Status s={l.status} />
                    {l.premium && (
                      <span className="rounded-md border border-accent/30 bg-card/95 px-2 py-0.5 text-[11px] font-semibold text-accent shadow-xs">
                        {tr("Featured", "ተለይቶ የቀረበ")}
                      </span>
                    )}
                  </div>
                  <span className="absolute bottom-2.5 right-3 rounded-md bg-primary/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground uppercase">
                    {categoryLabelLoc(l.category, categoryLabel(l.category))}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <Link
                    to="/rentals/$id"
                    params={{ id: l.id }}
                    className="line-clamp-1 font-display text-base font-bold text-foreground hover:text-accent"
                  >
                    {l.title}
                  </Link>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {l.neighborhood}
                    {l.city ? `, ${l.city}` : ""}
                  </p>

                  {l.kind === "property" && (
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-center text-xs tabular-price">
                      <div>
                        <span className="block font-semibold text-foreground">{l.bedrooms || "-"}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Beds", "መኝታ")}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-foreground">{l.bathrooms || "-"}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Baths", "መታጠቢያ")}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-foreground">{l.size_sqm ?? "-"}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Sq m", "ካ.ሜ")}</span>
                      </div>
                    </div>
                  )}

                  {l.kind === "vehicle" && (
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-center text-xs tabular-price">
                      <div>
                        <span className="block font-semibold text-foreground">{l.year ?? "-"}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Year", "ዓመት")}</span>
                      </div>
                      <div>
                        <span className="block font-semibold text-foreground">{l.seats ?? "-"}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Seats", "መቀመጫ")}</span>
                      </div>
                      <div>
                        <span className="block truncate font-semibold capitalize text-foreground">
                          {l.transmission ?? "-"}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{tr("Gearbox", "ማርሽ")}</span>
                      </div>
                    </div>
                  )}

                  {l.kind === "equipment" && (
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="block truncate font-semibold text-foreground">{l.make || tr("Standard", "መደበኛ")}</span>
                        <span className="text-[11px] text-muted-foreground">{tr("Brand", "ብራንድ")}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="block truncate font-semibold text-foreground">
                          {l.with_operator ? tr("Included", "ተካቷል") : tr("Self-operated", "በራሱ የሚሰራ")}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{tr("Operator", "ኦፕሬተር")}</span>
                      </div>
                    </div>
                  )}

                  {l.rejection_reason && (
                    <p className="mt-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-2.5 py-1.5 text-xs text-destructive">
                      {tr("Rejected:", "ውድቅ የተደረገበት:")} {l.rejection_reason}
                    </p>
                  )}
                  {l.change_request_pending && (
                    <p className="mt-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                      {tr("Change request pending admin review", "የለውጥ ጥያቄ በአስተዳደር ግምገማ ላይ ነው")}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm tabular-price">
                    <p className="font-display text-base font-bold text-foreground">
                      {formatETB(l.price)}
                      <span className="text-xs font-normal text-muted-foreground">
                        /{l.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")}
                      </span>
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono">
                        {l.views} {tr("views", "እይታዎች")}
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
                        <input
                          type="checkbox"
                          checked={l.available}
                          disabled={l.status === "archived"}
                          onChange={(e) => toggleAvail(l, e.target.checked)}
                          className="h-4 w-4 rounded accent-accent"
                        />
                        {tr("Available", "ዝግጁ")}
                      </label>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(l.status === "draft" || l.status === "rejected") && (
                      <button type="button" className={btnAccent} onClick={() => handleQuickSubmit(l)}>
                        {tr("Submit", "ላክ")}
                      </button>
                    )}
                    {l.status === "approved" ? (
                      <button
                        type="button"
                        className={btn}
                        disabled={l.change_request_pending}
                        onClick={() => setChangeRequestListing(l)}
                        title={
                          l.change_request_pending
                            ? tr("A change request is already pending review", "የለውጥ ጥያቄ ቀድሞውኑ በግምገማ ላይ ነው")
                            : tr("Request changes to live listing", "ለቀጥታ ዝርዝሩ ለውጥ ይጠይቁ")
                        }
                      >
                        {tr("Request changes", "ለውጥ ጠይቅ")}
                      </button>
                    ) : (
                      <button type="button" className={btn} onClick={() => setEditing(l)}>
                        {tr("Edit", "አስተካክል")}
                      </button>
                    )}
                    <Link to="/rentals/$id" params={{ id: l.id }} className={btn}>
                      {tr("Preview", "ቅድመ እይታ")}
                    </Link>
                    {canFeatureListing(l) && (
                      <button type="button" className={btn} onClick={() => go("plans")}>
                        {tr("Feature", "አስተዋውቅ")}
                      </button>
                    )}
                    {l.status !== "archived" && (
                      <button type="button" className={btnDanger} onClick={() => void handleArchive(l)}>
                        {tr("Archive", "አስቀምጥ")}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Table
            head={[
              tr("Listing", "ዝርዝር"),
              tr("Price", "ዋጋ"),
              tr("Status", "ሁኔታ"),
              tr("Available", "ዝግጁ"),
              tr("Views", "እይታዎች"),
              tr("Actions", "እርምጃዎች"),
            ]}
          >
            {paged.map((l) => (
              <tr key={l.id}>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <img
                      src={listingImages(l)[0]}
                      alt=""
                      className="h-11 w-15 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                    />
                    <div className="min-w-0">
                      <Link
                        to="/rentals/$id"
                        params={{ id: l.id }}
                        className="font-semibold text-foreground hover:text-accent"
                      >
                        {l.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {categoryLabelLoc(l.category, categoryLabel(l.category))} / {l.neighborhood}
                      </p>
                      {l.rejection_reason && (
                        <p className="mt-0.5 text-xs text-destructive">
                          {tr("Rejected:", "ውድቅ:")} {l.rejection_reason}
                        </p>
                      )}
                      {l.change_request_pending && (
                        <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                          {tr("Change request pending", "የለውጥ ጥያቄ በመጠባበቅ ላይ")}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className={td + " whitespace-nowrap font-mono font-semibold text-foreground"}>
                  {formatETB(l.price)}/{l.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")}
                </td>
                <td className={td}>
                  <div className="flex flex-col items-start gap-1">
                    <Status s={l.status} />
                    {l.premium && <span className="text-[11px] font-semibold text-accent">{tr("Featured", "ተለይቶ የቀረበ")}</span>}
                  </div>
                </td>
                <td className={td}>
                  <input
                    type="checkbox"
                    checked={l.available}
                    disabled={l.status === "archived"}
                    onChange={(e) => toggleAvail(l, e.target.checked)}
                    aria-label={`${tr("Availability for", "ዝግጁነት ለ")} ${l.title}`}
                    className="h-4 w-4 rounded accent-accent"
                  />
                </td>
                <td className={td + " font-mono"}>{l.views}</td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1.5">
                    {(l.status === "draft" || l.status === "rejected") && (
                      <button type="button" className={btnAccent} onClick={() => handleQuickSubmit(l)}>
                        {tr("Submit", "ላክ")}
                      </button>
                    )}
                    {l.status === "approved" ? (
                      <button
                        type="button"
                        className={btn}
                        disabled={l.change_request_pending}
                        onClick={() => setChangeRequestListing(l)}
                      >
                        {tr("Request changes", "ለውጥ ጠይቅ")}
                      </button>
                    ) : (
                      <button type="button" className={btn} onClick={() => setEditing(l)}>
                        {tr("Edit", "አስተካክል")}
                      </button>
                    )}
                    {canFeatureListing(l) && (
                      <button type="button" className={btn} onClick={() => go("plans")}>
                        {tr("Feature", "አስተዋውቅ")}
                      </button>
                    )}
                    {l.status !== "archived" && (
                      <button type="button" className={btnDanger} onClick={() => void handleArchive(l)}>
                        {tr("Archive", "አስቀምጥ")}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </Panel>
    </>
  );
}

const PLANS = [
  {
    id: "business_basic",
    name: "Business Basic",
    nameAm: "ቢዝነስ ቤዚክ",
    price: 1500,
    perks: [
      ["Up to 15 active listings", "እስከ 15 ንቁ ዝርዝሮች"],
      ["Bulk application management", "የጥያቄዎች ጅምላ አስተዳደር"],
      ["Monthly payout & earnings breakdown", "ወርሃዊ የክፍያ እና የገቢ ዝርዝር"],
    ],
  },
  {
    id: "business_pro",
    name: "Business Pro",
    nameAm: "ቢዝነስ ፕሮ",
    price: 4000,
    perks: [
      ["Unlimited active listings", "ያልተገደቡ ንቁ ዝርዝሮች"],
      ["2 featured placements included", "2 ተለይተው የቀረቡ ማስታወቂያዎች ተካተዋል"],
      ["Priority moderation & dedicated support", "ቅድሚያ ግምገማ እና ልዩ ድጋፍ"],
    ],
  },
] as const;

function PlansTab({ d, uid }: { d: D; uid: string }) {
  const act = useAction();
  const { tr, agoLoc } = useI18n();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await supabase.from("platform_settings").select("*").eq("id", 1).single()).data,
  });
  const { data: subs = [] } = useQuery({
    queryKey: ["owner", "subs", uid],
    queryFn: async () =>
      (await supabase.from("subscriptions").select("*").eq("owner_id", uid).order("created_at", { ascending: false }))
        .data ?? [],
  });
  const { data: requests = [] } = useQuery({
    queryKey: ["owner", "billing", uid],
    queryFn: async () => {
      const all = await api.getRenterReports();
      return all.filter((r) => r.kind === "support" && r.reason.startsWith("Billing:"));
    },
  });
  const active = subs.find((s) => s.status === "active");
  const request = (reason: string, details: string, listingId: string | null = null) =>
    act(
      () => api.createReport({ kind: "support", reason, details, listingId }),
      tr("Request sent - our team will confirm payment and activate it", "ጥያቄው ተልኳል - ቡድናችን ክፍያውን አረጋግጦ ያነቃዋል"),
    );
  const featurable = d.listings.filter(canFeatureListing);

  return (
    <div className="space-y-6">
      <Panel
        title={tr("Featured listings", "ተለይተው የቀረቡ ዝርዝሮች")}
        subtitle={tr(
          `Promoted placement at the top of homepage and search results (${formatETB(settings?.premium_fee ?? 0)} / month per listing)`,
          `በዋናው ገጽ እና በፍለጋ ውጤቶች አናት ላይ የሚታይ ማስታወቂያ (በወር ${formatETB(settings?.premium_fee ?? 0)} ለእያንዳንዱ ዝርዝር)`,
        )}
      >
        {featurable.length === 0 ? (
          <Empty
            eyebrow={tr("Featured eligibility", "የብቁነት መስፈርት")}
            title={tr("No eligible listings", "ብቁ የሆኑ ዝርዝሮች የሉም")}
            text={tr(
              "Only approved, available listings that are not already featured can be promoted.",
              "ማስተዋወቅ የሚቻለው የጸደቁ፣ ዝግጁ የሆኑ እና ገና ያልተዋወቁ ዝርዝሮችን ብቻ ነው።",
            )}
          />
        ) : (
          <ul className="-my-2 divide-y divide-border">
            {featurable.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 py-3.5">
                <img
                  src={listingImages(l)[0]}
                  alt=""
                  className="h-11 w-14 shrink-0 rounded-lg border border-border/60 object-cover"
                />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-semibold text-foreground">{l.title}</p>
                  <p className="text-xs text-muted-foreground tabular-price">
                    {l.neighborhood} / {formatETB(l.price)}/{l.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")}
                  </p>
                </div>
                <button
                  type="button"
                  className={btnAccent}
                  onClick={() =>
                    void request(
                      `Billing: Feature "${l.title.slice(0, 150)}"`,
                      `Owner requests featured placement. Fee ${settings?.premium_fee ?? 0} ETB/month.`,
                      l.id,
                    )
                  }
                >
                  {tr("Request featured", "ተለይቶ እንዲቀርብ ጠይቅ")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title={tr("Business subscriptions", "የንግድ የደንበኝነት ዕቅዶች")}
        subtitle={tr(
          "Scale your portfolio with agency tools and included featured placements",
          "በኤጀንሲ መሳሪያዎች እና በተካተቱ ማስታወቂያዎች ንብረቶችዎን ያሳድጉ",
        )}
      >
        {active && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm">
            <span className="font-medium text-foreground">
              {tr("Active plan:", "ንቁ ዕቅድ:")}{" "}
              <strong className="font-semibold">
                {tr(
                  PLANS.find((p) => p.id === active.plan)?.name ?? "",
                  PLANS.find((p) => p.id === active.plan)?.nameAm ?? "",
                )}
              </strong>{" "}
              / {tr("since", "ከ")} {fmtDate(active.starts_at)}
              {active.ends_at ? ` ${tr("until", "እስከ")} ${fmtDate(active.ends_at)}` : ""}
            </span>
            <Status s={active.status} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {PLANS.map((p) => (
            <div key={p.id} className="flex flex-col rounded-xl border border-border bg-background/50 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-base font-bold text-foreground">{tr(p.name, p.nameAm)}</p>
                {active?.plan === p.id && <Status s="active" />}
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-foreground tabular-price">
                {formatETB(p.price)}
                <span className="text-xs font-medium text-muted-foreground"> / {tr("month", "ወር")}</span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 border-t border-border/70 pt-4 text-sm text-muted-foreground">
                {p.perks.map(([en, am]) => (
                  <li key={en} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    <span>{tr(en, am)}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={active?.plan === p.id}
                className={btnAccent + " mt-5 h-9 w-full justify-center"}
                onClick={() =>
                  void request(
                    `Billing: Subscribe to ${p.name}`,
                    `Owner requests the ${p.id} plan at ${p.price} ETB/month.`,
                  )
                }
              >
                {active?.plan === p.id ? tr("Current plan", "የአሁኑ ዕቅድ") : tr("Request this plan", "ይህን ዕቅድ ጠይቅ")}
              </button>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          {tr(
            "Payment is settled via bank transfer or Telebirr. Administration activates your subscription once payment is verified.",
            "ክፍያው በባንክ ዝውውር ወይም በቴሌብር ይፈጸማል። ክፍያው ከተረጋገጠ በኋላ አስተዳደሩ ዕቅድዎን ያነቃል።",
          )}
        </p>
      </Panel>

      {requests.length > 0 && (
        <Panel title={tr("Billing requests", "የክፍያ ጥያቄዎች")}>
          <ul className="-my-2 divide-y divide-border">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2.5 py-3">
                <Status s={r.status} />
                <span className="text-sm font-medium text-foreground">{r.reason.replace("Billing: ", "")}</span>
                <span className="font-mono text-xs text-muted-foreground tabular-price">{agoLoc(r.created_at)}</span>
                {r.admin_note && (
                  <p className="w-full text-xs text-muted-foreground">
                    {tr("Team:", "ቡድን:")} {r.admin_note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function FieldError({ msg }: { msg?: string | undefined }) {
  if (!msg) return null;
  return (
    <p className="mt-1 text-xs font-medium text-destructive" role="alert">
      {msg}
    </p>
  );
}

function PhotoPicker({
  photos,
  setPhotos,
  error,
  onClearError,
}: {
  photos: string[];
  setPhotos: (p: string[]) => void;
  error?: string | undefined;
  onClearError?: (() => void) | undefined;
}) {
  const [busy, setBusy] = useState(false);
  const { tr, lang } = useI18n();
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-foreground">
        {tr("Photos", "ፎቶዎች")} <span className="text-destructive">*</span>{" "}
        <span className="font-normal text-muted-foreground tabular-price">
          ({photos.length}/{MAX_PHOTOS}) -{" "}
          {tr(
            "Minimum 1, up to 6 photos · first photo is your cover",
            "ቢያንስ 1፣ እስከ 6 ፎቶዎች · የመጀመሪያው ፎቶ ሽፋን ይሆናል",
          )}
        </span>
      </legend>
      <div
        className={cn(
          "mt-3 grid grid-cols-2 gap-3 min-[420px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6",
          error && "rounded-xl border border-destructive/60 bg-destructive/5 p-2.5",
        )}
      >
        {photos.map((p, i) => (
          <div key={i} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted">
            <img src={imageUrl(p)} alt={`${tr("Photo", "ፎቶ")} ${i + 1}`} className="h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-card/92 px-2 py-1 text-[11px] backdrop-blur-xs">
              {i > 0 ? (
                <button
                  type="button"
                  className="font-medium text-foreground hover:text-accent"
                  onClick={() => {
                    onClearError?.();
                    setPhotos([p, ...photos.filter((_, j) => j !== i)]);
                  }}
                >
                  {tr("Set cover", "ሽፋን አድርግ")}
                </button>
              ) : (
                <span className="font-semibold text-accent">{tr("Cover", "ሽፋን")}</span>
              )}
              <button
                type="button"
                className="font-medium text-destructive hover:underline"
                onClick={() => {
                  onClearError?.();
                  setPhotos(photos.filter((_, j) => j !== i));
                }}
              >
                {tr("Remove", "አስወግድ")}
              </button>
            </div>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <label
            className={cn(
              "grid aspect-[4/3] cursor-pointer place-items-center rounded-lg border-2 border-dashed bg-muted/20 p-2 text-center text-xs text-muted-foreground transition-colors hover:border-accent hover:bg-accent-soft/30",
              error ? "border-destructive/70" : "border-input",
            )}
          >
            <span className="font-semibold text-foreground">
              {busy ? tr("Processing...", "በማዘጋጀት ላይ...") : tr("+ Add photos", "+ ፎቶ ጨምር")}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/*"
              multiple
              className="sr-only"
              disabled={busy}
              onChange={async (e) => {
                const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - photos.length);
                e.target.value = "";
                if (!files.length) return;
                setBusy(true);
                try {
                  const compressed = await Promise.all(files.map((f) => compressPhoto(f, 1200, 0.78, lang)));
                  setPhotos([...photos, ...compressed]);
                  onClearError?.();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : tr("Could not read photo", "ፎቶውን ማንበብ አልተቻለም"));
                }
                setBusy(false);
              }}
            />
          </label>
        )}
      </div>
      <FieldError msg={error} />
    </fieldset>
  );
}

const WIZARD_STEPS = [
  { id: 0, titleEn: "Category & photos", titleAm: "ምድብ እና ፎቶዎች" },
  { id: 1, titleEn: "Core details & pricing", titleAm: "ዋና ዝርዝሮች እና ዋጋ" },
  { id: 2, titleEn: "Specifications & terms", titleAm: "መግለጫዎች እና ውሎች" },
  { id: 3, titleEn: "Amenities & publish", titleAm: "አገልግሎቶች እና ማተም" },
] as const;

function NewListing({ uid: _uid, done, existing }: { uid: string; done: () => void; existing?: Listing }) {
  const act = useAction();
  const qc = useQueryClient();
  const { verified } = useAuth();
  const { tr, lang, categoryLabelLoc, amenityLabel } = useI18n();
  const [kind, setKind] = useState<Kind>((existing?.kind as Kind) ?? "property");
  const [photos, setPhotos] = useState<string[]>(
    Array.isArray(existing?.images) ? existing.images.filter((i) => typeof i === "string" && i.trim()) : [],
  );
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const v = existing;
  const existingSpecs = (v?.specifications ?? {}) as Record<string, unknown>;

  const clearErr = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const errClass = (field: string) => (errors[field] ? " border-destructive focus:border-destructive" : "");

  const submit = async (e: React.FormEvent<HTMLFormElement>, status: "draft" | "pending") => {
    e.preventDefault();
    if (status === "pending" && !verified) {
      toast.error(
        tr(
          "Fayda verification is required before submitting listings for review.",
          "ዝርዝሮችን ለግምገማ ከመላክዎ በፊት የፋይዳ ማረጋገጫ ያስፈልጋል።",
        ),
        {
          description: tr(
            "Please verify your Ethiopian National ID under Trust & Verification.",
            "እባክዎ በእምነት እና ማረጋገጫ ስር የኢትዮጵያ ብሔራዊ መታወቂያዎን ያረጋግጡ።",
          ),
        },
      );
      return;
    }
    const form = (e.currentTarget as HTMLElement & { form?: HTMLFormElement })["form"] ?? e.currentTarget;
    const f = new FormData(form);
    const n = (k: string) => {
      const raw = f.get(k);
      if (raw === null || String(raw).trim() === "") return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const s = (k: string) => (f.get(k) ? String(f.get(k)).trim() : null);

    const validation = validateListingForm(
      {
        kind,
        photos,
        category: s("category"),
        neighborhood: s("neighborhood"),
        title: s("title"),
        description: s("description"),
        price: n("price"),
        contact_phone: s("contact_phone"),
        bedrooms: n("bedrooms"),
        bathrooms: n("bathrooms"),
        size_sqm: n("size_sqm"),
        min_term: n("min_term"),
        make: s("make"),
        brand: s("brand"),
        model: s("model"),
        year: n("year"),
        seats: n("seats"),
        mileage_limit: n("mileage_limit"),
      },
      status,
      lang,
    );

    if (!validation.valid) {
      setErrors(validation.errors);
      setStep(validation.firstStep);
      toast.error(
        validation.firstMessage ?? tr("Please complete the highlighted fields.", "እባክዎ የደመቁትን መስኮች በትክክል ይሙሉ።"),
      );
      return;
    }
    setErrors({});

    const priceVal = n("price")!;
    let specifications: Record<string, unknown> = {};
    if (kind === "property") {
      specifications = {
        bedrooms: n("bedrooms") ?? 0,
        bathrooms: n("bathrooms") ?? 0,
        areaSqm: n("size_sqm") ?? 0,
        furnished: s("furnishing") === "furnished",
        propertyType: s("property_type") ?? s("category") ?? "apartment",
        utilitiesIncluded: f.getAll("utilities").map(String),
      };
    } else if (kind === "vehicle") {
      specifications = {
        make: s("make") ?? "",
        model: s("model") ?? "",
        year: n("year") ?? new Date().getFullYear(),
        transmission: s("transmission") ?? "automatic",
        fuelType: s("fuel") ?? "petrol",
        seatingCapacity: n("seats") ?? 5,
        mileageLimitDailyKm: n("mileage_limit"),
      };
    } else if (kind === "equipment") {
      specifications = {
        brand: s("brand") ?? s("make") ?? "",
        model: s("model") ?? "",
        equipmentType: s("equipment_type") ?? s("category") ?? "construction",
        powerSource: s("power_source") ?? "electric_cord",
        operatorRequired: f.get("with_operator") === "on",
        accessoriesIncluded: (s("accessories") ?? "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      };
    }

    const row = {
      kind,
      category: s("category")!,
      title: s("title")!.slice(0, 120),
      description: (s("description") ?? "").slice(0, 2000),
      neighborhood: s("neighborhood") ?? "",
      price: priceVal,
      price_unit: kind === "property" ? "month" : "day",
      bedrooms: n("bedrooms") ?? 0,
      bathrooms: n("bathrooms") ?? 0,
      size_sqm: n("size_sqm"),
      furnishing: s("furnishing"),
      min_term: n("min_term") ?? 1,
      deposit: s("deposit"),
      make: s("make") ?? s("brand"),
      model: s("model"),
      year: n("year"),
      seats: n("seats"),
      transmission: s("transmission"),
      fuel: s("fuel"),
      with_operator: f.get("with_operator") === "on",
      contact_phone: s("contact_phone"),
      amenities: f.getAll("amenities").map(String),
      images: photos,
      specifications,
    };

    setBusy(true);
    const ok = await act(
      () => (v ? api.updateListing(v.id, { ...row, status }) : api.createListing({ ...row, status })),
      status === "draft"
        ? tr("Saved as draft", "እንደ ረቂቅ ተቀምጧል")
        : v
          ? tr("Changes submitted for review", "ለውጦቹ ለግምገማ ተልከዋል")
          : tr("Submitted for review", "ለግምገማ ተልኳል"),
    );
    setBusy(false);
    if (ok) {
      void qc.invalidateQueries({ queryKey: ["listings"] });
      void qc.invalidateQueries({ queryKey: ["owner", "listings"] });
      done();
    }
  };

  const lbl = "block text-xs font-semibold text-foreground";
  const kindOptions: { id: Kind; code: string; label: string; desc: string }[] = [
    {
      id: "property",
      code: "01",
      label: tr("Property", "ንብረት"),
      desc: tr("Homes, apartments & offices", "ቤቶች፣ አፓርታማዎች እና ቢሮዎች"),
    },
    {
      id: "vehicle",
      code: "02",
      label: tr("Vehicle", "ተሽከርካሪ"),
      desc: tr("Cars, SUVs, vans & trucks", "መኪናዎች፣ ኤስዩቪዎች፣ ቫኖች እና የጭነት መኪናዎች"),
    },
    {
      id: "equipment",
      code: "03",
      label: tr("Equipment", "መሳሪያ"),
      desc: tr("Generators, gear & machinery", "ጀነሬተሮች፣ መሳሪያዎች እና ማሽነሪዎች"),
    },
  ];

  const utilitiesOptions = [
    { value: "water", en: "Water", am: "ውሃ" },
    { value: "electricity", en: "Electricity", am: "መብራት" },
    { value: "internet", en: "Internet", am: "ኢንተርኔት" },
    { value: "backup generator", en: "Backup Generator", am: "ተጠባባቂ ጀነሬተር" },
  ];

  return (
    <Panel
      title={v ? `${tr("Edit:", "አርትዕ:")} ${v.title}` : tr("Create new listing", "አዲስ ዝርዝር ፍጠር")}
      subtitle={tr(
        "Step through each section below to publish a verified asset on FaydaRent",
        "በፋይዳሬንት ላይ የተረጋገጠ ንብረት ለማተም እያንዳንዱን ክፍል በቅደም ተከተል ይሙሉ",
      )}
      className="max-w-4xl"
    >
      {!verified && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-300">
          <span className="text-xs sm:text-sm">
            {tr(
              "Fayda National ID verification is required to submit listings for review. You may still save drafts.",
              "ዝርዝሮችን ለግምገማ ለመላክ የፋይዳ ብሔራዊ መታወቂያ ማረጋገጫ ያስፈልጋል። ረቂቆችን ግን ማስቀመጥ ይችላሉ።",
            )}
          </span>
          <Link to="/verify" className="text-xs font-semibold underline whitespace-nowrap">
            {tr("Verify now", "አሁን ያረጋግጡ")}
          </Link>
        </div>
      )}

      <div
        className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4"
        role="tablist"
        aria-label={tr("Listing creation steps", "የዝርዝር መፍጠሪያ ደረጃዎች")}
      >
        {WIZARD_STEPS.map((s) => {
          const isCurrent = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => setStep(s.id)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-left transition-colors",
                isCurrent
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <span className="block font-mono text-[10px] font-bold tracking-wider uppercase">
                {tr(`Step ${s.id + 1}`, `ደረጃ ${s.id + 1}`)}
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold">{tr(s.titleEn, s.titleAm)}</span>
            </button>
          );
        })}
      </div>

      <form key={kind} noValidate className="space-y-6" onSubmit={(e) => void submit(e, "pending")}>
        {/* Step 1: Asset type & Photos (kept mounted in DOM so FormData collects all values) */}
        <div className={step === 0 ? "space-y-6" : "hidden"}>
          <div>
            <p className="mb-2.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {tr("Asset category", "የንብረት ዓይነት")}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {kindOptions.map(({ id, code, label, desc }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    setKind(id);
                    setErrors({});
                  }}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    kind === id
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-input bg-background text-foreground hover:bg-muted/50",
                  )}
                >
                  <span className="font-mono text-[11px] font-bold opacity-75">{code}</span>
                  <span className="mt-1 block font-display text-sm font-bold">{label}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <PhotoPicker
              photos={photos}
              setPhotos={setPhotos}
              error={errors["photos"]}
              onClearError={() => clearErr("photos")}
            />
          </div>
        </div>

        {/* Step 2: Core details & pricing */}
        <div className={step === 1 ? "space-y-4" : "hidden"}>
          <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {tr("Core details & pricing", "ዋና ዝርዝሮች እና ዋጋ")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={lbl}>
              {tr("Category", "ምድብ")} <span className="text-destructive">*</span>
              <select
                name="category"
                defaultValue={v?.category}
                onChange={() => clearErr("category")}
                className={input + " mt-1.5" + errClass("category")}
              >
                {CATEGORIES.filter((c) => c.kind === kind).map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryLabelLoc(c.id, c.label)}
                  </option>
                ))}
              </select>
              <FieldError msg={errors["category"]} />
            </label>
            <label className={lbl}>
              {tr("Neighborhood / location", "ሰፈር / አካባቢ")} <span className="text-destructive">*</span>
              <input
                name="neighborhood"
                defaultValue={v?.neighborhood}
                list="owner-neighborhoods"
                maxLength={80}
                onChange={() => clearErr("neighborhood")}
                placeholder={tr("Pick or type, e.g. Bole", "ይምረጡ ወይም ይጻፉ፣ ለምሳሌ ቦሌ")}
                className={input + " mt-1.5" + errClass("neighborhood")}
              />
              <datalist id="owner-neighborhoods">
                {NEIGHBORHOODS.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <FieldError msg={errors["neighborhood"]} />
            </label>
            <label className={lbl + " sm:col-span-2"}>
              {tr("Listing title", "የዝርዝር ርዕስ")} <span className="text-destructive">*</span>
              <input
                name="title"
                defaultValue={v?.title}
                maxLength={120}
                onChange={() => clearErr("title")}
                placeholder={tr(
                  "e.g. Modern 2-bedroom apartment near Edna Mall",
                  "ለምሳሌ ከኤድና ሞል አጠገብ ዘመናዊ ባለ 2 መኝታ አፓርታማ",
                )}
                className={input + " mt-1.5" + errClass("title")}
              />
              <FieldError msg={errors["title"]} />
            </label>
            <label className={lbl + " sm:col-span-2"}>
              {tr("Description", "መግለጫ")} <span className="text-destructive">*</span>
              <textarea
                name="description"
                defaultValue={v?.description}
                rows={4}
                maxLength={2000}
                onChange={() => clearErr("description")}
                placeholder={tr(
                  "Highlight condition, nearby landmarks, access, and house rules...",
                  "ሁኔታውን፣ የአካባቢውን ምልክቶች፣ መዳረሻውን እና የቤት ህጎችን ይግለጹ...",
                )}
                className={input + " mt-1.5 h-auto py-2.5" + errClass("description")}
              />
              <FieldError msg={errors["description"]} />
            </label>
            <label className={lbl}>
              {kind === "property" ? tr("Monthly rent (ETB)", "ወርሃዊ ኪራይ (ብር)") : tr("Price per day (ETB)", "የቀን ዋጋ (ብር)")}{" "}
              <span className="text-destructive">*</span>
              <input
                name="price"
                type="number"
                min={kind === "property" ? 500 : 100}
                max={kind === "property" ? 1000000 : 200000}
                defaultValue={v?.price}
                onChange={() => clearErr("price")}
                className={input + " mt-1.5 tabular-price" + errClass("price")}
              />
              <FieldError msg={errors["price"]} />
            </label>
            <label className={lbl}>
              {tr("Contact phone", "የመገናኛ ስልክ")} <span className="text-destructive">*</span>
              <input
                name="contact_phone"
                defaultValue={v?.contact_phone ?? ""}
                maxLength={20}
                onChange={() => clearErr("contact_phone")}
                placeholder={tr("e.g. 0912345678", "ለምሳሌ 0912345678")}
                className={input + " mt-1.5 font-mono" + errClass("contact_phone")}
              />
              <FieldError msg={errors["contact_phone"]} />
            </label>
          </div>
        </div>

        {/* Step 3: Specifications & terms */}
        <div className={step === 2 ? "space-y-4" : "hidden"}>
          <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {tr("Specifications & terms", "መግለጫዎች እና ውሎች")}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {kind === "property" && (
              <>
                <label className={lbl}>
                  {tr("Property type", "የንብረት ዓይነት")}
                  <select
                    name="property_type"
                    defaultValue={String(existingSpecs["propertyType"] ?? v?.category ?? "apartment")}
                    className={input + " mt-1.5"}
                  >
                    <option value="apartment">{tr("Apartment", "አፓርታማ")}</option>
                    <option value="house">{tr("House / Villa", "ቤት / ቪላ")}</option>
                    <option value="commercial">{tr("Commercial Space", "የንግድ ቦታ")}</option>
                    <option value="room">{tr("Room / Shared", "ክፍል / የጋራ")}</option>
                  </select>
                </label>
                <label className={lbl}>
                  {tr("Furnishing", "የቤት ዕቃ ሁኔታ")}
                  <select name="furnishing" defaultValue={v?.furnishing ?? "unfurnished"} className={input + " mt-1.5"}>
                    <option value="unfurnished">{tr("Unfurnished", "ያልተሟላ")}</option>
                    <option value="semi-furnished">{tr("Semi-furnished", "በከፊል የተሟላ")}</option>
                    <option value="furnished">{tr("Furnished", "ሙሉ በሙሉ የተሟላ")}</option>
                  </select>
                </label>
                <label className={lbl}>
                  {tr("Bedrooms", "መኝታ ክፍሎች")}
                  <input
                    name="bedrooms"
                    type="number"
                    min={0}
                    max={50}
                    defaultValue={v?.bedrooms ?? 1}
                    onChange={() => clearErr("bedrooms")}
                    className={input + " mt-1.5 tabular-price" + errClass("bedrooms")}
                  />
                  <FieldError msg={errors["bedrooms"]} />
                </label>
                <label className={lbl}>
                  {tr("Bathrooms", "መታጠቢያ ክፍሎች")}
                  <input
                    name="bathrooms"
                    type="number"
                    min={0}
                    max={50}
                    defaultValue={v?.bathrooms ?? 1}
                    onChange={() => clearErr("bathrooms")}
                    className={input + " mt-1.5 tabular-price" + errClass("bathrooms")}
                  />
                  <FieldError msg={errors["bathrooms"]} />
                </label>
                <label className={lbl}>
                  {tr("Size (m2)", "ስፋት (ካሬ ሜትር)")}
                  <input
                    name="size_sqm"
                    type="number"
                    min={5}
                    max={100000}
                    defaultValue={v?.size_sqm ?? ""}
                    onChange={() => clearErr("size_sqm")}
                    className={input + " mt-1.5 tabular-price" + errClass("size_sqm")}
                  />
                  <FieldError msg={errors["size_sqm"]} />
                </label>
                <label className={lbl}>
                  {tr("Minimum term (months)", "ዝቅተኛ የኪራይ ጊዜ (ወራት)")}
                  <input
                    name="min_term"
                    type="number"
                    min={1}
                    max={60}
                    defaultValue={v?.min_term ?? 1}
                    onChange={() => clearErr("min_term")}
                    className={input + " mt-1.5 tabular-price" + errClass("min_term")}
                  />
                  <FieldError msg={errors["min_term"]} />
                </label>
                <label className={lbl + " sm:col-span-2"}>
                  {tr("Security deposit", "የዋስትና ማስያዣ")}
                  <input
                    name="deposit"
                    defaultValue={v?.deposit ?? ""}
                    placeholder={tr("e.g. 20000 ETB or 1 month rent", "ለምሳሌ 20000 ብር ወይም የ1 ወር ኪራይ")}
                    className={input + " mt-1.5"}
                  />
                </label>
                <div className="sm:col-span-2 space-y-2 rounded-xl border border-border bg-muted/25 p-3.5">
                  <span className="block text-xs font-semibold text-foreground">
                    {tr("Utilities included", "የተካተቱ አገልግሎቶች")}
                  </span>
                  <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-4">
                    {utilitiesOptions.map((u) => (
                      <label key={u.value} className="flex items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          name="utilities"
                          value={u.value}
                          defaultChecked={
                            Array.isArray(existingSpecs["utilitiesIncluded"]) &&
                            existingSpecs["utilitiesIncluded"].includes(u.value)
                          }
                          className="h-4 w-4 rounded accent-accent"
                        />
                        {tr(u.en, u.am)}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {kind === "vehicle" && (
              <>
                <label className={lbl}>
                  {tr("Make", "አምራች (Make)")} <span className="text-destructive">*</span>
                  <input
                    name="make"
                    defaultValue={v?.make ?? String(existingSpecs["make"] ?? "")}
                    onChange={() => clearErr("make")}
                    className={input + " mt-1.5" + errClass("make")}
                    placeholder={tr("e.g. Toyota", "ለምሳሌ ቶዮታ")}
                  />
                  <FieldError msg={errors["make"]} />
                </label>
                <label className={lbl}>
                  {tr("Model", "ሞዴል (Model)")} <span className="text-destructive">*</span>
                  <input
                    name="model"
                    defaultValue={v?.model ?? String(existingSpecs["model"] ?? "")}
                    onChange={() => clearErr("model")}
                    className={input + " mt-1.5" + errClass("model")}
                    placeholder="e.g. RAV4"
                  />
                  <FieldError msg={errors["model"]} />
                </label>
                <label className={lbl}>
                  {tr("Year", "የተመረተበት ዓመት")} <span className="text-destructive">*</span>
                  <input
                    name="year"
                    type="number"
                    min={1980}
                    max={2030}
                    defaultValue={v?.year ?? Number(existingSpecs["year"] ?? new Date().getFullYear())}
                    onChange={() => clearErr("year")}
                    className={input + " mt-1.5 tabular-price" + errClass("year")}
                  />
                  <FieldError msg={errors["year"]} />
                </label>
                <label className={lbl}>
                  {tr("Seats", "መቀመጫዎች")} <span className="text-destructive">*</span>
                  <input
                    name="seats"
                    type="number"
                    min={1}
                    max={80}
                    defaultValue={v?.seats ?? Number(existingSpecs["seatingCapacity"] ?? 5)}
                    onChange={() => clearErr("seats")}
                    className={input + " mt-1.5 tabular-price" + errClass("seats")}
                  />
                  <FieldError msg={errors["seats"]} />
                </label>
                <label className={lbl}>
                  {tr("Transmission", "ማርሽ (Transmission)")}
                  <select
                    name="transmission"
                    defaultValue={v?.transmission ?? String(existingSpecs["transmission"] ?? "automatic")}
                    className={input + " mt-1.5"}
                  >
                    <option value="automatic">{tr("Automatic", "አውቶማቲክ")}</option>
                    <option value="manual">{tr("Manual", "ማንዋል")}</option>
                  </select>
                </label>
                <label className={lbl}>
                  {tr("Fuel", "ነዳጅ")}
                  <select
                    name="fuel"
                    defaultValue={v?.fuel ?? String(existingSpecs["fuelType"] ?? "petrol")}
                    className={input + " mt-1.5"}
                  >
                    <option value="petrol">{tr("Petrol", "ቤንዚን")}</option>
                    <option value="diesel">{tr("Diesel", "ናፍጣ")}</option>
                    <option value="electric">{tr("Electric", "ኤሌክትሪክ")}</option>
                    <option value="hybrid">{tr("Hybrid", "ሃይብሪድ")}</option>
                  </select>
                </label>
                <label className={lbl}>
                  {tr("Daily mileage limit (km)", "የቀን ኪሎ ሜትር ገደብ (ኪ.ሜ)")}
                  <input
                    name="mileage_limit"
                    type="number"
                    min={10}
                    max={5000}
                    onChange={() => clearErr("mileage_limit")}
                    placeholder={tr("Leave blank for unlimited", "ያልተገደበ ከሆነ ባዶ ይተዉት")}
                    defaultValue={existingSpecs["mileageLimitDailyKm"] != null ? String(existingSpecs["mileageLimitDailyKm"]) : ""}
                    className={input + " mt-1.5 tabular-price" + errClass("mileage_limit")}
                  />
                  <FieldError msg={errors["mileage_limit"]} />
                </label>
                <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium text-foreground">
                  <input type="checkbox" name="with_operator" defaultChecked={v?.with_operator} className="h-4 w-4 rounded accent-accent" />
                  {tr("Driver included", "ከሹፌር ጋር")}
                </label>
              </>
            )}

            {kind === "equipment" && (
              <>
                <label className={lbl}>
                  {tr("Brand / manufacturer", "ብራንድ / አምራች")} <span className="text-destructive">*</span>
                  <input
                    name="brand"
                    defaultValue={String(existingSpecs["brand"] ?? v?.make ?? "")}
                    onChange={() => clearErr("brand")}
                    className={input + " mt-1.5" + errClass("brand")}
                    placeholder={tr("e.g. Caterpillar, Sony, Honda", "ለምሳሌ ካተርፒላር፣ ሶኒ፣ ሆንዳ")}
                  />
                  <FieldError msg={errors["brand"]} />
                </label>
                <label className={lbl}>
                  {tr("Model", "ሞዴል")} <span className="text-destructive">*</span>
                  <input
                    name="model"
                    defaultValue={v?.model ?? String(existingSpecs["model"] ?? "")}
                    onChange={() => clearErr("model")}
                    className={input + " mt-1.5" + errClass("model")}
                    placeholder="e.g. 320D, FX3, EU2200i"
                  />
                  <FieldError msg={errors["model"]} />
                </label>
                <label className={lbl}>
                  {tr("Equipment type", "የመሳሪያ ዓይነት")}
                  <select
                    name="equipment_type"
                    defaultValue={String(existingSpecs["equipmentType"] ?? "construction")}
                    className={input + " mt-1.5"}
                  >
                    <option value="construction">{tr("Heavy Construction", "ከባድ የግንባታ መሳሪያ")}</option>
                    <option value="generator">{tr("Power & Generator", "ኃይል እና ጀነሬተር")}</option>
                    <option value="camera_audio">{tr("Camera & Production", "ካሜራ እና ፕሮዳክሽን")}</option>
                    <option value="power_tools">{tr("Power Tools & Handheld", "የኤሌክትሪክ እና የእጅ መሳሪያዎች")}</option>
                    <option value="events">{tr("Sound & Event Gear", "የድምጽ እና የዝግጅት ዕቃዎች")}</option>
                  </select>
                </label>
                <label className={lbl}>
                  {tr("Power source", "የኃይል ምንጭ")}
                  <select
                    name="power_source"
                    defaultValue={String(existingSpecs["powerSource"] ?? "electric_cord")}
                    className={input + " mt-1.5"}
                  >
                    <option value="electric_cord">{tr("Electric Cord", "የኤሌክትሪክ ገመድ")}</option>
                    <option value="battery">{tr("Battery Powered", "በባትሪ የሚሰራ")}</option>
                    <option value="petrol">{tr("Petrol / Diesel Engine", "የቤንዚን / ናፍጣ ሞተር")}</option>
                    <option value="solar">{tr("Solar", "ሶላር")}</option>
                    <option value="manual">{tr("Manual / Hydraulic", "ማንዋል / ሃይድሮሊክ")}</option>
                  </select>
                </label>
                <label className={lbl + " sm:col-span-2"}>
                  {tr("Accessories included", "የተካተቱ ተጨማሪ ዕቃዎች")}
                  <input
                    name="accessories"
                    placeholder={tr("e.g. Tripod, 2 Batteries, Carry Case, Cables", "ለምሳሌ ትራይፖድ፣ 2 ባትሪዎች፣ መያዣ ቦርሳ፣ ኬብሎች")}
                    defaultValue={Array.isArray(existingSpecs["accessoriesIncluded"]) ? existingSpecs["accessoriesIncluded"].join(", ") : ""}
                    className={input + " mt-1.5"}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm font-medium text-foreground sm:col-span-2">
                  <input
                    type="checkbox"
                    name="with_operator"
                    defaultChecked={v?.with_operator ?? Boolean(existingSpecs["operatorRequired"])}
                    className="h-4 w-4 rounded accent-accent"
                  />
                  {tr("Operator / technician included", "ኦፕሬተር / ቴክኒሻን ተካቷል")}
                </label>
              </>
            )}
          </div>
        </div>

        {/* Step 4: Amenities & publish */}
        <div className={step === 3 ? "space-y-4" : "hidden"}>
          <fieldset>
            <legend className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {tr("Amenities & features", "አገልግሎቶች እና ባህሪያት")}
            </legend>
            <div className="mt-3 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {AMENITIES_BY_KIND[kind].map((a) => (
                <label
                  key={a}
                  className="flex items-center gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground hover:bg-muted/40"
                >
                  <input
                    type="checkbox"
                    name="amenities"
                    value={a}
                    defaultChecked={Array.isArray(v?.amenities) && v.amenities.includes(a)}
                    className="h-4 w-4 rounded accent-accent"
                  />
                  <span className="truncate">{amenityLabel(a)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {v?.status === "approved" && (
            <p className="rounded-lg border border-border bg-muted/35 p-3 text-xs text-muted-foreground">
              {tr(
                "Changing the title, description, price, photos, or category sends the listing back for a quick moderation check.",
                "ርዕሱን፣ መግለጫውን፣ ዋጋውን፣ ፎቶዎቹን ወይም ምድቡን መቀየር ዝርዝሩን ለፈጣን ግምገማ ይመልሰዋል።",
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <div className="flex flex-wrap items-center gap-2">
            {step > 0 && (
              <button type="button" disabled={busy} className={btn} onClick={() => setStep((s) => s - 1)}>
                {tr("Previous", "ቀዳሚ")}
              </button>
            )}
            {step < WIZARD_STEPS.length - 1 && (
              <button type="button" disabled={busy} className={btnAccent} onClick={() => setStep((s) => s + 1)}>
                {tr(
                  `Continue to ${WIZARD_STEPS[step + 1]!.titleEn}`,
                  `ወደ ${WIZARD_STEPS[step + 1]!.titleAm} ቀጥል`,
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {v && (
              <button type="button" disabled={busy} className={btn} onClick={done}>
                {tr("Cancel", "ሰርዝ")}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={(e) => {
                const form = (e.currentTarget as HTMLButtonElement).form!;
                void submit({ preventDefault() {}, currentTarget: form } as unknown as React.FormEvent<HTMLFormElement>, "draft");
              }}
            >
              {tr("Save as draft", "እንደ ረቂቅ አስቀምጥ")}
            </button>
            <button type="submit" disabled={busy} className={btnAccent + " px-4"}>
              {busy
                ? tr("Saving...", "በማስቀመጥ ላይ...")
                : v
                  ? tr("Save & submit", "አስቀምጥ እና ላክ")
                  : tr("Submit for review", "ለግምገማ ላክ")}
            </button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

function RequestsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { name: ownerFullName } = useAuth();
  const { tr, agoLoc, unitLabelLoc } = useI18n();
  const [filter, setFilter] = useState<"all" | "pending" | "confirmed" | "active" | "past">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [chatBooking, setChatBooking] = useState<any | null>(null);
  const [handoverBooking, setHandoverBooking] = useState<{ booking: any; stage: "check_in" | "check_out" } | null>(null);
  const [evidenceBooking, setEvidenceBooking] = useState<any | null>(null);
  const [disputeBooking, setDisputeBooking] = useState<any | null>(null);
  const [activeAgreement, setActiveAgreement] = useState<{ agreement: any; title: string; initialView: "agreement" | "qr" } | null>(null);
  const [retryingAgreement, setRetryingAgreement] = useState<string | null>(null);

  const finalizing = useRef(new Set<string>());
  useEffect(() => {
    const drafts = d.agreements.filter((a: any) => String(a.status ?? "").toLowerCase() === "draft" && !finalizing.current.has(a.id));
    if (!drafts.length) return;
    drafts.forEach((a: any) => finalizing.current.add(a.id));
    void Promise.allSettled(drafts.map((a: any) => finalizeAgreement(a.id, a.terms))).then(() => {
      void qc.invalidateQueries({ queryKey: ["owner", "agreements"] });
      void qc.invalidateQueries({ queryKey: ["renter", "agreements"] });
    });
  }, [d.agreements, qc]);

  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  const title = (id: string) => d.listings.find((l) => l.id === id)?.title ?? tr("Listing", "ዝርዝር");

  const retryAgreement = async (booking: any) => {
    setRetryingAgreement(booking.id);
    try {
      const result = await ensureAutomatedAgreement({
        booking,
        ...(ownerFullName ? { ownerName: ownerFullName } : {}),
        listingTitle: booking.listing_title || title(booking.listing_id),
      });
      await qc.invalidateQueries({ queryKey: ["owner", "agreements"] });
      void qc.invalidateQueries({ queryKey: ["renter", "agreements"] });
      setActiveAgreement({
        agreement: result.agreement,
        title: booking.listing_title || title(booking.listing_id),
        initialView: "agreement",
      });
      toast.success(tr("Agreement saved for both owner and renter.", "ውሉ ለባለቤቱም ለተከራዩም ተቀምጧል።"));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : tr("Could not save the agreement. Please retry.", "ውሉን ማስቀመጥ አልተቻለም። እባክዎ እንደገና ይሞክሩ።"),
      );
    } finally {
      setRetryingAgreement(null);
    }
  };

  const handleDecision = async (id: string, action: "accept" | "decline") => {
    let declineReason = "";
    if (action === "decline") {
      const res = await promptDialog(
        tr("Tell the renter why this request is being declined (optional).", "ይህ ጥያቄ ለምን ውድቅ እንደተደረገ ለተከራዩ ይንገሩ (አማራጭ)።"),
        "",
        {
          title: tr("Decline request?", "ጥያቄውን ውድቅ ያድርጉ?"),
          confirmLabel: tr("Decline request", "ጥያቄውን ውድቅ አድርግ"),
          destructive: true,
          placeholder: tr("For example: the item is unavailable on those dates", "ለምሳሌ: በእነዚህ ቀናት ንብረቱ ዝግጁ አይደለም"),
        },
      );
      if (res === null) return;
      declineReason = res.trim();
    }

    await act(async () => {
      await api.ownerDecisionBooking(id, action, declineReason);
      void qc.invalidateQueries({ queryKey: ["owner", "bookings"] });
    }, action === "accept"
      ? tr("Request accepted! Dates reserved for 24h while renter completes payment.", "ጥያቄው ተቀባይነት አግኝቷል! ተከራዩ ክፍያ እስኪፈጽም ቀናቱ ለ24 ሰዓት ተይዘዋል።")
      : tr("Request declined", "ጥያቄው ውድቅ ተደርጓል"));
  };

  const visibleBookings = d.bookings.filter(
    (b: any) => b.status !== "pending_admin_review" && b.status !== "pending" && b.status !== "rejected_by_admin",
  );

  const filteredBookings = visibleBookings.filter((b: any) => {
    if (filter === "pending" && !isPendingOwnerRequest(b)) return false;
    if (filter === "confirmed" && !["accepted_awaiting_payment", "payment_submitted", "confirmed"].includes(b.status))
      return false;
    if (filter === "active" && b.status !== "active") return false;
    if (filter === "past" && !["completed", "declined_by_owner", "cancelled", "disputed"].includes(b.status))
      return false;
    const q = search.trim().toLowerCase();
    if (q) {
      const itemTitle = b.listing_title || title(b.listing_id);
      const renterName = b.renter_display_name || b.renter_name || "";
      const hay = `${itemTitle} ${renterName} ${b.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));
  const pagedBookings = filteredBookings.slice((page - 1) * pageSize, page * pageSize);

  if (visibleBookings.length === 0) {
    return (
      <Panel title={tr("Rental applications", "የኪራይ ጥያቄዎች")}>
        <Empty
          eyebrow={tr("Inbox clear", "ሳጥኑ ባዶ ነው")}
          title={tr("No applications assigned yet", "እስካሁን የተመደቡ ጥያቄዎች የሉም")}
          text={tr(
            "All incoming rental applications undergo platform screening before reaching your workspace.",
            "ሁሉም የሚመጡ የኪራይ ጥያቄዎች ወደ እርስዎ ከመድረሳቸው በፊት በመድረኩ ማጣሪያ ያልፋሉ።",
          )}
        />
      </Panel>
    );
  }

  const filterChips: { id: typeof filter; label: string }[] = [
    { id: "all", label: `${tr("All", "ሁሉም")} (${visibleBookings.length})` },
    { id: "pending", label: `${tr("Needs decision", "ውሳኔ የሚፈልጉ")} (${visibleBookings.filter(isPendingOwnerRequest).length})` },
    {
      id: "confirmed",
      label: `${tr("Payment & check-in", "ክፍያ እና መረከቢያ")} (${visibleBookings.filter((b: any) => ["accepted_awaiting_payment", "payment_submitted", "confirmed"].includes(b.status)).length})`,
    },
    { id: "active", label: `${tr("Active", "ንቁ")} (${visibleBookings.filter((b: any) => b.status === "active").length})` },
    {
      id: "past",
      label: `${tr("Completed & closed", "የተጠናቀቁ እና የተዘጉ")} (${visibleBookings.filter((b: any) => ["completed", "declined_by_owner", "cancelled", "disputed"].includes(b.status)).length})`,
    },
  ];

  return (
    <>
      <Panel
        title={tr(`${visibleBookings.length} rental applications`, `${visibleBookings.length} የኪራይ ጥያቄዎች`)}
        subtitle={tr("Manage approvals, physical handovers, and digital contracts", "ፈቃዶችን፣ የአካል ርክክቦችን እና ዲጂታል ውሎችን ያስተዳድሩ")}
      >
        <div className="mb-4 rounded-xl border border-border bg-muted/35 p-3.5 text-xs text-muted-foreground">
          <strong className="text-foreground">{tr("Privacy & Escrow Protection:", "የግላዊነት እና የኢስክሮ ጥበቃ:")}</strong>{" "}
          {tr(
            "Renter contact details remain shielded to protect against off-platform transactions. Coordinate handover logistics in the built-in chat once payment is verified.",
            "ከመድረክ ውጭ ከሚደረጉ ግብይቶች ለመጠበቅ የተከራይ የመገናኛ ዝርዝሮች የተሸፈኑ ናቸው። ክፍያው ከተረጋገጠ በኋላ የርክክብ ዝርዝሮችን በውስጥ ውይይት ያስተባብሩ።",
          )}
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {filterChips.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilter(c.id)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors tabular-price",
                  filter === c.id
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr("Search renter or listing...", "ተከራይ ወይም ዝርዝር ይፈልጉ...")}
            className={input + " h-9 w-full text-xs sm:w-56"}
            aria-label={tr("Search applications", "ጥያቄዎችን ይፈልጉ")}
          />
        </div>

        {filteredBookings.length === 0 ? (
          <Empty
            eyebrow={tr("No matches", "ተመሳሳይ የለም")}
            title={tr("No applications in this view", "በዚህ እይታ ውስጥ ጥያቄዎች የሉም")}
            text={tr("Adjust your search query or switch filters above to see other applications.", "ሌሎች ጥያቄዎችን ለማየት ፍለጋውን ወይም ማጣሪያውን ይቀይሩ።")}
          />
        ) : (
          <div className="pt-2">
            <Table
              head={[
                tr("Verified Renter", "የተረጋገጠ ተከራይ"),
                tr("Listing", "ዝርዝር"),
                tr("Dates", "ቀናት"),
                tr("Your Payout", "የእርስዎ ክፍያ"),
                tr("Status", "ሁኔታ"),
                tr("Actions", "ድርጊቶች"),
              ]}
            >
              {pagedBookings.map((b: any) => {
                const isPendingOwner = b.status === "pending_owner_approval";
                const canChat = ["confirmed", "active", "disputed", "completed"].includes(b.status);
                const hasHandover = ["active", "completed", "disputed"].includes(b.status);
                const listing = d.listings.find((l) => l.id === b.listing_id);
                const ag = d.agreements.find((a) => (a.booking_id ?? a.bookingId) === b.id);
                const itemTitle = b.listing_title || title(b.listing_id);

                return (
                  <tr key={b.id}>
                    <td className={td}>
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                        <span className="truncate">{b.renter_display_name || b.renter_name || tr("Verified Renter", "የተረጋገጠ ተከራይ")}</span>
                        {(b.renter_fayda_verified || b.status !== "declined_by_owner") && (
                          <span className="rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent uppercase">
                            {tr("Verified", "ተረጋግጧል")}
                          </span>
                        )}
                      </div>
                      {b.renter_note && (
                        <p className="mt-1 max-w-xs line-clamp-2 text-xs italic text-muted-foreground">"{b.renter_note}"</p>
                      )}
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-price">{agoLoc(b.created_at)}</p>
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-2.5">
                        {listing && (
                          <img
                            src={listingImages(listing)[0]}
                            alt=""
                            className="h-9 w-12 shrink-0 rounded-md border border-border/60 object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">{itemTitle}</p>
                          <p className="text-xs capitalize text-muted-foreground tabular-price">
                            {b.duration_units ?? b.units ?? 1}{" "}
                            {unitLabelLoc(b.duration_unit ?? "days")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={td + " whitespace-nowrap"}>
                      <p className="font-medium">
                        {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)}
                      </p>
                    </td>
                    <td className={td}>
                      <p className="font-mono font-bold text-foreground">{formatETB(b.base_amount ?? b.total)}</p>
                      {Number(b.deposit_amount) > 0 && (
                        <p className="text-[11px] text-muted-foreground">
                          +{formatETB(b.deposit_amount)} {tr("deposit held", "ማስያዣ ተይዟል")}
                        </p>
                      )}
                      {b.payout_status === "eligible" && (
                        <p className="mt-1 text-[11px] font-semibold text-accent">
                          {tr("Handover approved / Payout <24h", "ርክክብ ጸድቋል / ክፍያ <24 ሰዓት")}
                        </p>
                      )}
                      {b.payout_status === "transferred" && (
                        <p className="mt-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                          {tr("Payout disbursed", "ክፍያ ተላልፏል")}
                        </p>
                      )}
                      {b.payout_status === "not_eligible" && b.status === "active" && (
                        <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                          {tr("Handover pending admin check", "ርክክብ የአስተዳደር ፍተሻ በመጠባበቅ ላይ")}
                        </p>
                      )}
                    </td>
                    <td className={td}>
                      <div className="min-w-[8.5rem] space-y-1.5">
                        <Status s={b.status} />
                        <BookingStageTracker status={b.status} compact />
                        {b.status === "accepted_awaiting_payment" && (
                          <p className="text-[11px] text-blue-600 dark:text-blue-400">{tr("Awaiting payment (24h)", "ክፍያ በመጠባበቅ ላይ (24 ሰዓት)")}</p>
                        )}
                        {b.status === "payment_submitted" && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300">{tr("Payment in verification", "ክፍያ በማረጋገጥ ላይ")}</p>
                        )}
                        {b.status === "confirmed" && <p className="text-[11px] font-medium text-accent">{tr("Ready for check-in", "ለመረከብ ዝግጁ")}</p>}
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex w-full flex-wrap items-center gap-1.5 sm:min-w-[15rem] sm:max-w-[22rem]">
                        {isPendingOwner && (
                          <>
                            <button type="button" className={btnAccent} onClick={() => void handleDecision(b.id, "accept")}>
                              {tr("Accept", "ተቀበል")}
                            </button>
                            <button type="button" className={btnDanger} onClick={() => void handleDecision(b.id, "decline")}>
                              {tr("Decline", "ውድቅ አድርግ")}
                            </button>
                          </>
                        )}

                        {canChat && (
                          <button type="button" className={btn} onClick={() => setChatBooking(b)}>
                            {tr("Chat", "ውይይት")}
                          </button>
                        )}

                        {b.status === "confirmed" && (
                          <button type="button" className={btnAccent} onClick={() => setHandoverBooking({ booking: b, stage: "check_in" })}>
                            {tr("Physical Check-in", "የአካል መረከቢያ")}
                          </button>
                        )}

                        {b.status === "active" && (
                          <>
                            <button type="button" className={btnAccent} onClick={() => setHandoverBooking({ booking: b, stage: "check_out" })}>
                              {tr("Return Check-out", "የመመለሻ ፍተሻ")}
                            </button>
                            <button type="button" className={btnDanger} onClick={() => setDisputeBooking(b)}>
                              {tr("Dispute", "ቅሬታ")}
                            </button>
                          </>
                        )}

                        {hasHandover && (
                          <button type="button" className={btn} onClick={() => setEvidenceBooking(b)}>
                            {tr("Evidence", "ማስረጃ")}
                          </button>
                        )}

                        {!ag && hasHandover ? (
                          <div className="mt-1 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-2">
                            <span className="text-xs font-medium text-destructive">{tr("Agreement pending", "ውል በመጠባበቅ ላይ")}</span>
                            <button
                              type="button"
                              className={btn}
                              disabled={retryingAgreement !== null}
                              onClick={() => void retryAgreement(b)}
                            >
                              {retryingAgreement === b.id ? tr("Saving...", "በማስቀመጥ ላይ...") : tr("Retry agreement", "ውል እንደገና ሞክር")}
                            </button>
                          </div>
                        ) : ag ? (
                          <div className="mt-1 flex w-full flex-wrap items-center gap-1.5 border-t border-border pt-2">
                            <button
                              type="button"
                              className={btn}
                              onClick={() => setActiveAgreement({ agreement: ag, title: itemTitle, initialView: "agreement" })}
                            >
                              {tr("Agreement", "ውል")}
                            </button>
                            <button
                              type="button"
                              className={btn}
                              onClick={() =>
                                void generateAgreementPdf({ id: ag.id, terms: ag.terms, status: ag.status, title: itemTitle })
                              }
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              className={btnAccent}
                              onClick={() => setActiveAgreement({ agreement: ag, title: itemTitle, initialView: "qr" })}
                            >
                              QR
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={filteredBookings.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        )}
      </Panel>

      {chatBooking && (
        <BookingChatModal
          bookingId={chatBooking.id}
          listingTitle={chatBooking.listing_title || title(chatBooking.listing_id)}
          onClose={() => setChatBooking(null)}
          viewer="owner"
        />
      )}

      {handoverBooking && (
        <HandoverModal
          booking={handoverBooking.booking}
          bookingId={handoverBooking.booking.id}
          stage={handoverBooking.stage}
          itemTitle={handoverBooking.booking.listing_title || title(handoverBooking.booking.listing_id)}
          {...(ownerFullName ? { ownerName: ownerFullName } : {})}
          isOwner={true}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["owner", "bookings"] });
            void qc.invalidateQueries({ queryKey: ["owner", "agreements"] });
            setHandoverBooking(null);
          }}
          onClose={() => setHandoverBooking(null)}
        />
      )}

      {activeAgreement && (
        <AgreementModal
          agreement={activeAgreement.agreement}
          title={activeAgreement.title}
          initialView={activeAgreement.initialView}
          onClose={() => setActiveAgreement(null)}
        />
      )}

      {evidenceBooking && <HandoverEvidenceModal bookingId={evidenceBooking.id} onClose={() => setEvidenceBooking(null)} />}

      {disputeBooking && (
        <DisputeModal
          bookingId={disputeBooking.id}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["owner", "bookings"] });
            setDisputeBooking(null);
          }}
          onClose={() => setDisputeBooking(null)}
        />
      )}
    </>
  );
}

function TenantsTab({ d, go }: { d: D; go: (t: Tab) => void }) {
  const qc = useQueryClient();
  const { name: ownerFullName } = useAuth();
  const { tr } = useI18n();
  const [scope, setScope] = useState<"current" | "completed">("current");
  const [chatBooking, setChatBooking] = useState<any | null>(null);
  const [handoverBooking, setHandoverBooking] = useState<{ booking: any; stage: "check_in" | "check_out" } | null>(null);
  const [evidenceBooking, setEvidenceBooking] = useState<any | null>(null);
  const [activeAgreement, setActiveAgreement] = useState<{ agreement: any; title: string; initialView: "agreement" | "qr" } | null>(null);

  const currentStays = d.bookings.filter((b: any) => ["confirmed", "active", "disputed"].includes(b.status));
  const completedStays = d.bookings.filter((b: any) => b.status === "completed");
  const rows = scope === "current" ? currentStays : completedStays;
  const title = (id: string) => d.listings.find((l) => l.id === id)?.title ?? tr("Listing", "ዝርዝር");

  return (
    <>
      <Panel
        title={tr("Tenants & active stays", "ተከራዮች እና ንቁ ቆይታዎች")}
        subtitle={tr("Manage renters currently moving in, staying, or completing checkout", "አሁን የሚገቡ፣ የሚቆዩ ወይም የሚወጡ ተከራዮችን ያስተዳድሩ")}
        action={
          <div className="flex w-full flex-wrap gap-1.5 sm:w-auto">
            <button
              type="button"
              onClick={() => setScope("current")}
              className={(scope === "current" ? btnAccent : btn) + " flex-1 sm:flex-none"}
            >
              {tr("Active & check-in", "ንቁ እና መረከቢያ")} ({currentStays.length})
            </button>
            <button
              type="button"
              onClick={() => setScope("completed")}
              className={(scope === "completed" ? btnAccent : btn) + " flex-1 sm:flex-none"}
            >
              {tr("Past tenants", "ቀደምት ተከራዮች")} ({completedStays.length})
            </button>
          </div>
        }
      >
        {rows.length === 0 ? (
          <Empty
            eyebrow={scope === "current" ? tr("No active stays", "ንቁ ቆይታ የለም") : tr("History empty", "ታሪክ ባዶ ነው")}
            title={scope === "current" ? tr("No active tenants right now", "አሁን ንቁ ተከራዮች የሉም") : tr("No completed stays yet", "ገና የተጠናቀቁ ቆይታዎች የሉም")}
            text={
              scope === "current"
                ? tr(
                    "Once a renter completes payment, they will appear here ready for physical check-in and handover.",
                    "ተከራይ ክፍያ ከፈጸመ በኋላ ለአካል መረከቢያ እና ርክክብ ዝግጁ ሆነው እዚህ ይታያሉ።",
                  )
                : tr("Completed rentals and their digital agreements will stay archived here.", "የተጠናቀቁ ኪራዮች እና ዲጂታል ውሎቻቸው እዚህ ተቀምጠው ይቆያሉ።")
            }
          >
            <button type="button" className={btnAccent} onClick={() => go("requests")}>
              {tr("View applications", "ጥያቄዎችን ይመልከቱ")}
            </button>
          </Empty>
        ) : (
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {rows.map((b: any) => {
              const listing = d.listings.find((l) => l.id === b.listing_id);
              const itemTitle = b.listing_title || title(b.listing_id);
              const ag = d.agreements.find((a) => (a.booking_id ?? a.bookingId) === b.id);

              return (
                <div key={b.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background/50 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <img
                      src={listing ? listingImages(listing)[0] : fallbackImage(b.kind)}
                      alt={itemTitle}
                      onError={(e) => {
                        const fb = fallbackImage(b.kind);
                        if (e.currentTarget.src !== new URL(fb, window.location.href).href) e.currentTarget.src = fb;
                      }}
                      className="h-14 w-16 shrink-0 rounded-lg border border-border/60 bg-muted object-cover sm:h-16 sm:w-20"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <div className="flex min-w-0 flex-1 basis-36 flex-wrap items-center gap-1.5">
                          <p className="truncate font-display text-sm font-bold text-foreground">
                            {b.renter_display_name || b.renter_name || tr("Verified Renter", "የተረጋገጠ ተከራይ")}
                          </p>
                          {(b.renter_fayda_verified || b.status !== "declined_by_owner") && (
                            <span className="rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent uppercase">
                              {tr("Verified", "ተረጋግጧል")}
                            </span>
                          )}
                        </div>
                        <Status s={b.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-medium text-foreground/85 sm:truncate">{itemTitle}</p>
                      <p className="mt-1.5 text-xs text-muted-foreground tabular-price">
                        {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-1 gap-2.5 rounded-lg border border-border/70 bg-card p-3 text-xs tabular-price min-[380px]:grid-cols-2">
                    <div className="min-w-0">
                      <p className="text-muted-foreground">{tr("Base payout", "ዋና ክፍያ")}</p>
                      <p className="mt-0.5 truncate font-mono font-semibold text-foreground">
                        {formatETB(b.base_amount ?? b.total)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground">{tr("Agreement", "ውል")}</p>
                      <p className="mt-0.5 truncate font-mono font-semibold text-foreground">
                        {ag ? agreementRef(ag.id) : tr("Pending check-in", "መረከቢያ በመጠባበቅ ላይ")}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto grid grid-cols-1 gap-2 pt-3.5 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap sm:gap-1.5">
                    <button type="button" className={btn + " w-full sm:w-auto"} onClick={() => setChatBooking(b)}>
                      {tr("Handover chat", "የርክክብ ውይይት")}
                    </button>
                    {b.status === "confirmed" && (
                      <button
                        type="button"
                        className={btnAccent + " w-full sm:w-auto"}
                        onClick={() => setHandoverBooking({ booking: b, stage: "check_in" })}
                      >
                        {tr("Check-in passcode", "የመረከቢያ ኮድ")}
                      </button>
                    )}
                    {b.status === "active" && (
                      <button
                        type="button"
                        className={btnAccent + " w-full sm:w-auto"}
                        onClick={() => setHandoverBooking({ booking: b, stage: "check_out" })}
                      >
                        {tr("Return check-out", "የመመለሻ ፍተሻ")}
                      </button>
                    )}
                    {["active", "completed", "disputed"].includes(b.status) && (
                      <button type="button" className={btn + " w-full sm:w-auto"} onClick={() => setEvidenceBooking(b)}>
                        {tr("Evidence", "ማስረጃ")}
                      </button>
                    )}
                    {ag && (
                      <button
                        type="button"
                        className={btn + " w-full sm:w-auto"}
                        onClick={() => setActiveAgreement({ agreement: ag, title: itemTitle, initialView: "agreement" })}
                      >
                        {tr("Contract", "ውል")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {chatBooking && (
        <BookingChatModal
          bookingId={chatBooking.id}
          listingTitle={chatBooking.listing_title || title(chatBooking.listing_id)}
          onClose={() => setChatBooking(null)}
          viewer="owner"
        />
      )}
      {handoverBooking && (
        <HandoverModal
          booking={handoverBooking.booking}
          bookingId={handoverBooking.booking.id}
          stage={handoverBooking.stage}
          itemTitle={handoverBooking.booking.listing_title || title(handoverBooking.booking.listing_id)}
          {...(ownerFullName ? { ownerName: ownerFullName } : {})}
          isOwner={true}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["owner", "bookings"] });
            void qc.invalidateQueries({ queryKey: ["owner", "agreements"] });
            setHandoverBooking(null);
          }}
          onClose={() => setHandoverBooking(null)}
        />
      )}
      {evidenceBooking && <HandoverEvidenceModal bookingId={evidenceBooking.id} onClose={() => setEvidenceBooking(null)} />}
      {activeAgreement && (
        <AgreementModal
          agreement={activeAgreement.agreement}
          title={activeAgreement.title}
          initialView={activeAgreement.initialView}
          onClose={() => setActiveAgreement(null)}
        />
      )}
    </>
  );
}

function AgreementsTab({ d }: { d: D }) {
  const { tr } = useI18n();
  const title = (id: string) => d.listings.find((l) => l.id === id)?.title ?? tr("Listing", "ዝርዝር");
  const [selected, setSelected] = useState<{ agreement: any; title: string; initialView: "agreement" | "qr" } | null>(null);

  return (
    <>
      <Panel
        title={tr("Rental agreements", "የኪራይ ውሎች")}
        subtitle={tr(
          "Automatically generated upon payment confirmation and check-in passcode verification",
          "ክፍያ ሲረጋገጥ እና የመረከቢያ ኮድ ሲጣራ በራስ-ሰር የሚዘጋጁ ውሎች",
        )}
      >
        {d.agreements.length === 0 ? (
          <Empty
            eyebrow={tr("No contracts", "ውሎች የሉም")}
            title={tr("No agreements generated yet", "ገና የተዘጋጁ ውሎች የሉም")}
            text={tr(
              "Agreements are created automatically once a renter completes payment and you verify their check-in passcode.",
              "ተከራይ ክፍያ ከፈጸመ እና የመረከቢያ ኮዳቸውን ካረጋገጡ በኋላ ውሎች በራስ-ሰር ይፈጠራሉ።",
            )}
          />
        ) : (
          <div className="space-y-4">
            {d.agreements.map((a) => (
              <div key={a.id} className="rounded-xl border border-border bg-background/50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-bold text-foreground">{title(a.listing_id)}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {tr("Ref:", "መለያ:")} {agreementRef(a.id)}
                    </p>
                  </div>
                  <Status s={a.status} />
                </div>
                <pre className="mt-3 max-h-44 overflow-auto whitespace-pre-wrap rounded-lg border border-border/70 bg-card p-3.5 font-sans text-xs leading-relaxed text-foreground">
                  {a.terms}
                </pre>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={btn}
                    onClick={() => setSelected({ agreement: a, title: title(a.listing_id), initialView: "agreement" })}
                  >
                    {tr("View agreement", "ውሉን ይመልከቱ")}
                  </button>
                  <button
                    type="button"
                    className={btn}
                    onClick={() => void generateAgreementPdf({ id: a.id, terms: a.terms, status: a.status, title: title(a.listing_id) })}
                  >
                    {tr("Download PDF", "PDF አውርድ")}
                  </button>
                  <button
                    type="button"
                    className={btnAccent}
                    onClick={() => setSelected({ agreement: a, title: title(a.listing_id), initialView: "qr" })}
                  >
                    {tr("View QR code", "QR ኮድ ይመልከቱ")}
                  </button>
                </div>
                {(a.status === "shared" || a.status === "accepted") && (
                  <AgreementQR id={a.id} title={title(a.listing_id)} status={a.status} date={a.accepted_at ?? a.shared_at ?? a.created_at} />
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>
      {selected && (
        <AgreementModal
          agreement={selected.agreement}
          title={selected.title}
          initialView={selected.initialView}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}

function PaymentsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, lang, methodLabel } = useI18n();
  const [bankName, setBankName] = useState("Commercial Bank of Ethiopia (CBE)");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutErrors, setPayoutErrors] = useState<Record<string, string>>({});
  const [offlineErrors, setOfflineErrors] = useState<Record<string, string>>({});

  const { data: payoutMethods = [] } = useQuery({
    queryKey: ["owner", "payout_methods"],
    queryFn: () => api.getOwnerPayoutMethods().catch(() => []),
  });

  const ownerPayouts = d.payouts;
  const defaultPayout = payoutMethods.find((p: any) => p.is_default) || payoutMethods[0];

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validatePayoutAccount(
      {
        bankName,
        accountNumber: accountNumber.trim(),
        accountHolderName: accountName.trim(),
      },
      lang,
    );
    if (!res.valid) {
      setPayoutErrors(res.errors);
      toast.error(res.firstMessage ?? tr("Check payout account fields.", "የክፍያ ሂሳብ መረጃዎን ያረጋግጡ።"));
      return;
    }
    setPayoutErrors({});
    setSavingPayout(true);
    try {
      await api.saveOwnerPayoutMethod({
        bankName,
        accountNumber: accountNumber.replace(/[\s-]/g, ""),
        accountHolderName: accountName.trim(),
        isDefault: true,
      });
      toast.success(tr("Payout bank account saved and securely encrypted.", "የክፍያ ባንክ ሂሳብ ተቀምጧል እና በሚስጥር ተጠብቋል።"));
      setAccountNumber("");
      void qc.invalidateQueries({ queryKey: ["owner", "payout_methods"] });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : tr("Failed to save payout method", "የክፍያ ዘዴውን ማስቀመጥ አልተቻለም"));
    } finally {
      setSavingPayout(false);
    }
  };

  const payable = d.bookings.filter((b) => ["accepted", "approved", "confirmed", "active", "completed"].includes(b.status));
  const gross = d.payments.reduce((s, p) => s + Number(p.amount), 0);
  const fee = d.payments.reduce((s, p) => s + Number(p.commission_amount), 0);
  const availableEscrow = ownerPayouts
    .filter((p: any) => p.status === "eligible")
    .reduce((s: number, p: any) => s + Number(p.amount ?? 0), 0);
  const title = (bid: string) => {
    const b = d.bookings.find((x) => x.id === bid);
    return d.listings.find((l) => l.id === b?.listing_id)?.title ?? tr("Rental", "ኪራይ");
  };

  return (
    <div className="space-y-6">
      <StatGrid>
        <StatCard
          featured
          label={tr("Net earnings", "የተጣራ ገቢ")}
          kicker={tr("Disbursed", "የተከፈለ")}
          value={formatETB(gross - fee)}
          hint={tr("After platform commission", "የመድረክ ክፍያ ከተቀነሰ በኋላ")}
        />
        <StatCard label={tr("Gross received", "ጠቅላላ የተቀበለ")} kicker={tr("Total volume", "ጠቅላላ መጠን")} value={formatETB(gross)} />
        <StatCard label={tr("Platform commission", "የመድረክ ኮሚሽን")} kicker={tr("Service fee", "የአገልግሎት ክፍያ")} value={formatETB(fee)} tone="warning" />
        <StatCard
          label={tr("Eligible escrow", "ለመልቀቅ ዝግጁ ኢስክሮ")}
          kicker={tr("<24h release", "<24 ሰዓት ይለቀቃል")}
          value={formatETB(availableEscrow)}
          hint={`${d.bookings.filter((b) => ["accepted", "approved", "confirmed", "active"].includes(b.status)).length} ${tr("active leases", "ንቁ ውሎች")}`}
        />
      </StatGrid>

      <Panel
        title={tr("Monthly revenue trend", "ወርሃዊ የገቢ አዝማሚያ")}
        subtitle={tr("Net owner proceeds over the last 6 months (ETB)", "ባለፉት 6 ወራት የተጣራ የባለቤት ገቢ (ብር)")}
      >
        <TrendChart
          data={seriesByMonth(
            d.payments,
            (p) => p.created_at,
            (p) => Number(p.amount) - Number(p.commission_amount),
          )}
        />
      </Panel>

      <Panel
        title={tr("Payout settlement account", "የክፍያ መቀበያ ባንክ ሂሳብ")}
        subtitle={tr(
          "Where FaydaRent releases rental proceeds after physical handover verification",
          "የአካል ርክክብ ከተረጋገጠ በኋላ ፋይዳሬንት የኪራይ ገንዘቡን የሚልክበት ሂሳብ",
        )}
      >
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <h4 className="font-display text-sm font-bold text-foreground">{tr("Direct bank settlement", "ቀጥተኛ የባንክ ክፍያ")}</h4>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {tr(
                  "Rental proceeds remain protected in platform custody. Once physical check-in is verified and approved, your net payout is released within 24 hours.",
                  "የኪራይ ገቢው በመድረኩ ጥበቃ ውስጥ ይቆያል። የአካል መረከቢያው ከተረጋገጠ እና ከጸደቀ በኋላ የተጣራ ክፍያዎ በ24 ሰዓት ውስጥ ይለቀቃል።",
                )}
              </p>
            </div>

            {defaultPayout ? (
              <div className="space-y-2.5 rounded-xl border border-accent/25 bg-accent-soft/45 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 text-sm font-semibold text-foreground">{defaultPayout.bank_name}</span>
                  <Status s="active" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{tr("Account", "ሂሳብ")}</span>
                  <span className="font-mono font-semibold text-foreground">{defaultPayout.account_number_masked}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{tr("Beneficiary", "ተቀባይ")}</span>
                  <span className="min-w-0 break-words font-medium text-foreground">{defaultPayout.account_name}</span>
                </div>
                <p className="border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
                  {tr(
                    "Encrypted with AES-256-GCM. Unmasked account numbers are never exposed.",
                    "በAES-256-GCM የተመሰጠረ ነው። ሙሉ የሂሳብ ቁጥሮች በፍጹም አይጋለጡም።",
                  )}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-semibold">{tr("No payout bank account configured", "ምንም የክፍያ ባንክ ሂሳብ አልተዋቀረም")}</p>
                <p className="mt-1">
                  {tr(
                    "Add your bank account or Telebirr details to enable automated settlement disbursements.",
                    "አውቶማቲክ ክፍያዎችን ለማግኘት የባንክ ሂሳብዎን ወይም የቴሌብር ዝርዝሮችዎን ያስገቡ።",
                  )}
                </p>
              </div>
            )}
          </div>

          <form noValidate onSubmit={(e) => void handleSavePayout(e)} className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <h5 className="font-display text-sm font-semibold text-foreground">
              {defaultPayout ? tr("Update payout account", "የክፍያ ሂሳብ አዘምን") : tr("Add payout account", "የክፍያ ሂሳብ ጨምር")}
            </h5>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">{tr("Bank / provider", "ባንክ / አቅራቢ")}</label>
              <select
                value={bankName}
                onChange={(e) => {
                  setBankName(e.target.value);
                  setPayoutErrors((prev) => ({ ...prev, accountNumber: "" }));
                }}
                className={input}
              >
                <option value="Commercial Bank of Ethiopia (CBE)">Commercial Bank of Ethiopia (CBE)</option>
                <option value="Telebirr">Telebirr SuperApp</option>
                <option value="Awash Bank">Awash Bank</option>
                <option value="Dashen Bank">Dashen Bank</option>
                <option value="Bank of Abyssinia (BOA)">Bank of Abyssinia (BOA)</option>
                <option value="Cooperative Bank of Oromia (Coop)">Cooperative Bank of Oromia (Coop)</option>
                <option value="Zemen Bank">Zemen Bank</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {tr("Account number / phone", "የሂሳብ ቁጥር / ስልክ")} <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                placeholder={tr("e.g. 1000123456789 or 0911223344", "ለምሳሌ 1000123456789 ወይም 0911223344")}
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value);
                  setPayoutErrors((prev) => ({ ...prev, accountNumber: "" }));
                }}
                className={input + " font-mono" + (payoutErrors["accountNumber"] ? " border-destructive" : "")}
              />
              <FieldError msg={payoutErrors["accountNumber"]} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {tr("Account holder full name", "የሂሳብ ባለቤት ሙሉ ስም")} <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                placeholder={tr("Must match your Fayda verified name", "ከተረጋገጠው የፋይዳ ስምዎ ጋር መመሳሰል አለበት")}
                value={accountName}
                onChange={(e) => {
                  setAccountName(e.target.value);
                  setPayoutErrors((prev) => ({ ...prev, accountHolderName: "" }));
                }}
                className={input + (payoutErrors["accountHolderName"] ? " border-destructive" : "")}
              />
              <FieldError msg={payoutErrors["accountHolderName"]} />
            </div>
            <button type="submit" disabled={savingPayout} className={btnAccent + " h-9 w-full justify-center"}>
              {savingPayout ? tr("Encrypting & saving...", "በማስቀመጥ ላይ...") : tr("Save payout method", "የክፍያ ዘዴን አስቀምጥ")}
            </button>
          </form>
        </div>
      </Panel>

      <Panel
        title={tr("Settlement schedule", "የክፍያ መርሃ ግብር")}
        subtitle={tr("Escrow releases tied to completed renter check-ins", "ከተጠናቀቁ የተከራይ መረከቢያዎች ጋር የተያያዙ ክፍያዎች")}
      >
        {ownerPayouts.length === 0 ? (
          <Empty
            eyebrow={tr("Escrow schedule", "የኢስክሮ መርሃ ግብር")}
            title={tr("No payout settlements yet", "ገና የክፍያ ማስተላለፎች የሉም")}
            text={tr(
              "Settlement records are created automatically once a renter completes verified escrow payment.",
              "ተከራይ የተረጋገጠ የኢስክሮ ክፍያ ከፈጸመ በኋላ የክፍያ መዝገቦች በራስ-ሰር ይፈጠራሉ።",
            )}
          />
        ) : (
          <Table
            head={[
              tr("Rental asset", "የኪራይ ንብረት"),
              tr("Amount", "መጠን"),
              tr("Settlement status", "የክፍያ ሁኔታ"),
              tr("Bank account", "የባንክ ሂሳብ"),
              tr("Release window", "የመልቀቂያ ጊዜ"),
            ]}
          >
            {ownerPayouts.map((p: any) => {
              const isEligible = p.status === "eligible";
              const isDisbursed = p.status === "transferred";
              return (
                <tr key={p.id}>
                  <td className={td}>
                    <p className="font-semibold text-foreground">{p.listing_title}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {tr("Ref:", "መለያ:")} {p.booking_id?.substring(0, 8)}
                    </p>
                  </td>
                  <td className={td + " font-mono font-bold text-foreground"}>{formatETB(p.amount)}</td>
                  <td className={td}>
                    <Status s={isEligible ? "approved" : isDisbursed ? "verified" : "pending"} />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isEligible
                        ? tr("Handover approved / Payout <24h", "ርክክብ ጸድቋል / ክፍያ <24 ሰዓት")
                        : isDisbursed
                          ? tr("Disbursed to bank", "ወደ ባንክ ተላልፏል")
                          : tr("Pending check-in & approval", "መረከቢያ እና ማጽደቂያ በመጠባበቅ ላይ")}
                    </p>
                  </td>
                  <td className={td}>
                    <p className="text-xs font-medium text-foreground">
                      {p.account_bank_name || defaultPayout?.bank_name || tr("Bank account", "የባንክ ሂሳብ")}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {p.account_number_masked || defaultPayout?.account_number_masked || tr("On file", "ተመዝግቧል")}
                    </p>
                  </td>
                  <td className={td}>
                    {isEligible && p.eligible_at ? (
                      <div>
                        <p className="text-xs font-semibold text-accent">
                          {tr("Release:", "መልቀቂያ:")} {fmtDate(p.eligible_at)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{tr("Within 24h of admin approval", "ከአስተዳደር ማጽደቂያ በኋላ በ24 ሰዓት ውስጥ")}</p>
                      </div>
                    ) : isDisbursed && p.transferred_at ? (
                      <div>
                        <p className="text-xs font-medium text-foreground">
                          {tr("Disbursed", "ተላልፏል")} {fmtDate(p.transferred_at)}
                        </p>
                        {p.provider_tx_reference && (
                          <p className="max-w-[150px] truncate font-mono text-[11px] text-muted-foreground">
                            {p.provider_tx_reference}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">{tr("Held in platform custody", "በመድረኩ ጥበቃ ስር ተይዟል")}</p>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] [&>*]:min-w-0">
        <Panel
          title={tr("Record offline payment", "ከመድረክ ውጭ ክፍያ መዝግብ")}
          subtitle={tr("Log cash or direct payments for approved agreements", "ለጸደቁ ውሎች በጥሬ ገንዘብ ወይም በቀጥታ የተፈጸሙ ክፍያዎችን ይመዝግቡ")}
        >
          {payable.length === 0 ? (
            <Empty
              eyebrow={tr("No active leases", "ንቁ ውሎች የሉም")}
              text={tr("Accept a rental application before recording payments.", "ክፍያዎችን ከመመዝገብዎ በፊት የኪራይ ጥያቄን ይቀበሉ።")}
            />
          ) : (
            <form
              noValidate
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const form = e.currentTarget;
                const bookingId = String(f.get("booking") ?? "");
                const rawAmount = f.get("amount");
                const amountVal = rawAmount !== null && String(rawAmount).trim() !== "" ? Number(rawAmount) : null;
                const methodVal = String(f.get("method") ?? "cash");
                const refVal = String(f.get("reference") ?? "");

                const vRes = validateOfflinePayment(
                  { bookingId, amount: amountVal, method: methodVal, reference: refVal },
                  lang,
                );
                if (!vRes.valid) {
                  setOfflineErrors(vRes.errors);
                  toast.error(vRes.firstMessage ?? tr("Check payment details.", "የክፍያ ዝርዝሮችን ያረጋግጡ።"));
                  return;
                }
                const booking = payable.find((b) => b.id === bookingId);
                if (!booking?.owner_id || !booking.renter_id) {
                  setOfflineErrors({ booking: tr("Choose a valid rental.", "ትክክለኛ ኪራይ ይምረጡ።") });
                  toast.error(tr("Choose a rental to record this payment against.", "ክፍያውን የሚመዘግቡበትን ኪራይ ይምረጡ።"));
                  return;
                }
                setOfflineErrors({});
                void act(
                  () =>
                    supabase.from("payments").insert({
                      booking_id: booking.id,
                      amount: amountVal!,
                      method: methodVal,
                      reference: refVal.trim().slice(0, 100),
                      owner_id: booking.owner_id,
                      renter_id: booking.renter_id,
                    } as never),
                  tr("Payment recorded", "ክፍያው ተመዝግቧል"),
                ).then((ok) => ok && form.reset());
              }}
            >
              <div>
                <select
                  name="booking"
                  onChange={() => setOfflineErrors((prev) => ({ ...prev, booking: "" }))}
                  className={input + (offlineErrors["booking"] ? " border-destructive" : "")}
                >
                  {payable.map((b) => (
                    <option key={b.id} value={b.id}>
                      {title(b.id)} - {b.renter_name}
                    </option>
                  ))}
                </select>
                <FieldError msg={offlineErrors["booking"]} />
              </div>
              <div>
                <input
                  name="amount"
                  type="number"
                  min={1}
                  onChange={() => setOfflineErrors((prev) => ({ ...prev, amount: "" }))}
                  placeholder={tr("Amount (ETB)", "መጠን (ብር)")}
                  className={input + " tabular-price" + (offlineErrors["amount"] ? " border-destructive" : "")}
                />
                <FieldError msg={offlineErrors["amount"]} />
              </div>
              <select name="method" className={input}>
                <option value="cash">{tr("Cash", "ጥሬ ገንዘብ")}</option>
                <option value="bank_transfer">{tr("Bank transfer", "የባንክ ዝውውር")}</option>
                <option value="telebirr">{tr("Telebirr", "ቴሌብር")}</option>
                <option value="other">{tr("Other", "ሌላ")}</option>
              </select>
              <div>
                <input
                  name="reference"
                  maxLength={100}
                  onChange={() => setOfflineErrors((prev) => ({ ...prev, reference: "" }))}
                  placeholder={tr("Reference (optional)", "ማጣቀሻ (አማራጭ)")}
                  className={input + " font-mono" + (offlineErrors["reference"] ? " border-destructive" : "")}
                />
                <FieldError msg={offlineErrors["reference"]} />
              </div>
              <button type="submit" className={btnAccent + " h-9 w-full justify-center"}>
                {tr("Record payment", "ክፍያ መዝግብ")}
              </button>
            </form>
          )}
        </Panel>

        <Panel title={tr("Transaction history", "የግብይት ታሪክ")} subtitle={tr("Payments recorded across your rentals", "በኪራዮችዎ ላይ የተመዘገቡ ክፍያዎች")}>
          {d.payments.length === 0 ? (
            <Empty eyebrow={tr("Ledger empty", "መዝገቡ ባዶ ነው")} text={tr("No payments recorded yet.", "እስካሁን ምንም ክፍያ አልተመዘገበም።")} />
          ) : (
            <Table
              head={[
                tr("Date", "ቀን"),
                tr("Rental", "ኪራይ"),
                tr("Amount", "መጠን"),
                tr("Method", "ዘዴ"),
                tr("Net payout", "የተጣራ ክፍያ"),
              ]}
            >
              {d.payments.map((p) => (
                <tr key={p.id}>
                  <td className={td}>{fmtDate(p.created_at)}</td>
                  <td className={td + " font-medium"}>{title(p.booking_id)}</td>
                  <td className={td + " font-mono font-semibold"}>{formatETB(p.amount)}</td>
                  <td className={td}>{methodLabel(p.method)}</td>
                  <td className={td + " font-mono font-semibold text-accent"}>
                    {formatETB(Number(p.amount) - Number(p.commission_amount))}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
    </div>
  );
}

function ReviewsTab({ d }: { d: D }) {
  const { tr, agoLoc } = useI18n();
  const title = (id: string) => d.listings.find((l) => l.id === id)?.title ?? tr("Listing", "ዝርዝር");
  return (
    <Panel
      title={tr(`${d.reviews.length} reviews`, `${d.reviews.length} ግምገማዎች`)}
      subtitle={tr("Verified renter ratings across your portfolio", "በንብረቶችዎ ላይ የተሰጡ የተረጋገጡ የተከራይ ደረጃዎች")}
    >
      {d.reviews.length === 0 ? (
        <Empty
          eyebrow={tr("No feedback yet", "ገና አስተያየት የለም")}
          title={tr("No reviews yet", "ገና ግምገማዎች የሉም")}
          text={tr(
            "Renters can leave a verified rating and comment once their stay is completed.",
            "ተከራዮች ቆይታቸውን ከጨረሱ በኋላ የተረጋገጠ ደረጃ እና አስተያየት መስጠት ይችላሉ።",
          )}
        />
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {d.reviews.map((r) => (
            <li key={r.id} className="py-4">
              <div className="flex flex-wrap items-center gap-3">
                <StarRow rating={r.rating} />
                <span className="text-sm font-semibold text-foreground">{r.reviewer_name}</span>
                <span className="text-xs text-muted-foreground">
                  {title(r.listing_id)} / <span className="font-mono tabular-price">{agoLoc(r.created_at)}</span>
                </span>
              </div>
              {r.comment && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
