import { confirmDialog } from "@/components/site/dialogs";
import { AgreementModal } from "@/components/dash/AgreementModal";
import { AgreementQR } from "@/components/dash/AgreementQR";
import { BookingChatModal } from "@/components/dash/BookingChatModal";
import { BookingStageTracker } from "@/components/dash/BookingTimeline";
import { DashShell, useRoleGate, type NavGroup } from "@/components/dash/DashShell";
import { DisputeModal } from "@/components/dash/DisputeModal";
import { HandoverEvidenceModal } from "@/components/dash/HandoverEvidenceModal";
import { HandoverModal } from "@/components/dash/HandoverModal";
import { PasscodeModal } from "@/components/dash/PasscodeModal";
import { PaymentModal } from "@/components/dash/PaymentModal";
import { ProfileSettingsPanel } from "@/components/dash/ProfileSettingsPanel";
import {
  Empty,
  NotificationsPanel,
  Pagination,
  Panel,
  StarRow,
  StatCard,
  StatGrid,
  Status,
  Table,
  btn,
  btnAccent,
  btnDanger,
  fmtDate,
  input,
  td,
  useAction,
} from "@/components/dash/parts";
import { supabase } from "@/integrations/supabase/client";
import { agreementRef, generateAgreementPdf } from "@/lib/agreements";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { useFavorites } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import { CATEGORIES, categoryLabel, fallbackImage, formatETB, listingImages, unitLabel, type Listing } from "@/lib/listings";
import { publicListingsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Tab =
  | "overview"
  | "requests"
  | "saved"
  | "agreements"
  | "payments"
  | "reviews"
  | "support"
  | "notifications"
  | "profile";

const VALID_TABS = new Set<string>([
  "overview",
  "requests",
  "saved",
  "agreements",
  "payments",
  "reviews",
  "support",
  "notifications",
  "profile",
]);

export const Route = createFileRoute("/renter")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined; payment_ref?: string | undefined } => {
    let tab: Tab | undefined = undefined;
    if (s["tab"] === "bookings" || s["tab"] === "requests") {
      tab = "requests";
    } else if (typeof s["tab"] === "string" && VALID_TABS.has(s["tab"])) {
      tab = s["tab"] as Tab;
    }
    return {
      tab,
      payment_ref: typeof s["payment_ref"] === "string" ? s["payment_ref"] : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Renter hub - FaydaRent" },
      { name: "description", content: "Track your rental applications, saved properties, agreements, and payments." },
      { property: "og:title", content: "Renter hub - FaydaRent" },
      { property: "og:description", content: "Everything you're renting, in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RenterPage,
});

function useRenterData(uid: string | null) {
  const opt = <T,>(key: string, fn: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => ({
    queryKey: ["renter", key, uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await fn();
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
  const bookings = useQuery({ queryKey: ["renter", "bookings", uid], enabled: !!uid, queryFn: () => api.getRenterBookings() });
  const favorites = useQuery({
    queryKey: ["favorites", uid],
    enabled: !!uid,
    queryFn: async () => {
      const ids = await api.getFavorites();
      return ids.map((id) => ({ listing_id: id }));
    },
  });
  const agreements = useQuery({
    queryKey: ["renter", "agreements", uid],
    enabled: !!uid,
    queryFn: () => api.getRenterAgreements(),
    refetchInterval: 15000,
  });
  const payments = useQuery(
    opt("payments", () => supabase.from("payments").select("*").eq("renter_id", uid!).order("created_at", { ascending: false })),
  );
  const reviews = useQuery(opt("reviews", () => supabase.from("reviews").select("*").eq("reviewer_id", uid!)));
  const reports = useQuery({ queryKey: ["renter", "reports", uid], enabled: !!uid, queryFn: () => api.getRenterReports() });
  const listings = useQuery(publicListingsQuery);
  return {
    bookings: bookings.data ?? [],
    favorites: favorites.data ?? [],
    agreements: agreements.data ?? [],
    payments: payments.data ?? [],
    reviews: reviews.data ?? [],
    reports: reports.data ?? [],
    listings: listings.data ?? [],
    loading: bookings.isPending,
  };
}
type D = ReturnType<typeof useRenterData>;

function RenterPage() {
  const gate = useRoleGate("renter");
  const { tr } = useI18n();
  const { tab = "overview", payment_ref } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const d = useRenterData(gate.userId);

  useEffect(() => {
    if (payment_ref) {
      const toastId = toast.loading(tr("Verifying your payment with Chapa...", "ክፍያዎን ከቻፓ ጋር በማረጋገጥ ላይ..."));
      api
        .verifyChapaPayment(payment_ref)
        .then(() => {
          toast.dismiss(toastId);
          toast.success(
            tr(
              "Payment verified! Submitted to FaydaRent administration for approval.",
              "ክፍያው ተረጋግጧል! ለማጽደቅ ወደ ፋይዳሬንት አስተዳደር ተልኳል።",
            ),
          );
          void qc.invalidateQueries({ queryKey: ["renter", "bookings"] });
          void qc.invalidateQueries({ queryKey: ["renter", "payments"] });
          void navigate({ search: { tab: "requests" }, replace: true });
        })
        .catch((err: unknown) => {
          toast.dismiss(toastId);
          toast.error(err instanceof Error ? err.message : tr("Could not verify payment status", "የክፍያውን ሁኔታ ማረጋገጥ አልተቻለም"));
        });
    }
  }, [payment_ref, qc, navigate, tr]);

  if (!gate.ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-muted/35 p-6">
        <div className="w-full max-w-sm space-y-3 rounded-xl border border-border bg-card p-6 text-center shadow-card">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-sm font-medium text-muted-foreground">
            {tr("Loading your renter hub...", "የተከራይ ማዕከልዎ በመጫን ላይ...")}
          </p>
        </div>
      </div>
    );
  }

  const go = (t: Tab) => void navigate({ search: { tab: t } });
  const toSign = d.agreements.filter((a) => a.status === "shared").length;
  const actionNeeded = d.bookings.filter((b: any) =>
    ["accepted_awaiting_payment", "accepted", "payment_rejected", "confirmed"].includes(b.status),
  ).length;

  const groups: NavGroup[] = [
    {
      title: tr("Main", "ዋና"),
      items: [
        { id: "overview", label: tr("Overview", "አጠቃላይ እይታ") },
        { id: "notifications", label: tr("Notifications", "ማሳወቂያዎች") },
      ],
    },
    {
      title: tr("My renting", "የእኔ ኪራይ"),
      items: [
        { id: "requests", label: tr("My requests", "ጥያቄዎቼ"), badge: actionNeeded },
        { id: "saved", label: tr("Saved", "የተቀመጡ"), badge: d.favorites.length },
        { id: "agreements", label: tr("Agreements", "ውሎች"), badge: toSign },
        { id: "payments", label: tr("Payments", "ክፍያዎች") },
      ],
    },
    {
      title: tr("More", "ተጨማሪ"),
      items: [
        { id: "reviews", label: tr("My reviews", "ግምገማዎቼ") },
        { id: "support", label: tr("Help & reports", "እገዛ እና ሪፖርቶች") },
      ],
    },
    {
      title: tr("Account", "መለያ"),
      items: [{ id: "profile", label: tr("Profile & settings", "መገለጫ እና ቅንብሮች") }],
    },
  ];

  const firstName = gate.name.split(" ")[0];
  const titles: Record<Tab, [string, string]> = {
    overview: [
      tr(`Hi, ${firstName || "there"}`, `ሰላም፣ ${firstName || "ተከራይ"}`),
      tr(
        "Track your rental applications, upcoming check-ins, escrow payments, and saved properties.",
        "የኪራይ ጥያቄዎችዎን፣ መጪ ርክክቦችን፣ የኢስክሮ ክፍያዎችን እና የተቀመጡ ንብረቶችን ይከታተሉ።",
      ),
    ],
    requests: [
      tr("My requests", "ጥያቄዎቼ"),
      tr(
        "Monitor approval stages, complete escrow payments, and manage physical handovers.",
        "የማጽደቅ ደረጃዎችን ይከታተሉ፣ የኢስክሮ ክፍያዎችን ይፈጽሙ እና የአካል ርክክቦችን ያስተዳድሩ።",
      ),
    ],
    saved: [
      tr("Saved", "የተቀመጡ"),
      tr("Listings you bookmarked while comparing options across Addis Ababa.", "በአዲስ አበባ አማራጮችን ሲያወዳድሩ ያስቀመጧቸው ዝርዝሮች።"),
    ],
    agreements: [
      tr("Agreements", "ውሎች"),
      tr("Automatically generated contracts and QR verification certificates.", "በራስ-ሰር የተዘጋጁ ውሎች እና የQR ማረጋገጫ የምስክር ወረቀቶች።"),
    ],
    payments: [
      tr("Payments", "ክፍያዎች"),
      tr("Escrow payments, refundable deposits, and transaction references.", "የኢስክሮ ክፍያዎች፣ ተመላሽ ማስያዣዎች እና የግብይት ማጣቀሻዎች።"),
    ],
    reviews: [
      tr("My reviews", "ግምገማዎቼ"),
      tr("Rate completed rentals and view feedback you have shared.", "ለተጠናቀቁ ኪራዮች ደረጃ ይስጡ እና ያጋሩትን አስተያየት ይመልከቱ።"),
    ],
    support: [
      tr("Help & reports", "እገዛ እና ሪፖርቶች"),
      tr("Report a listing issue, request assistance, or track active support cases.", "የዝርዝር ችግርን ሪፖርት ያድርጉ፣ እገዛ ይጠይቁ ወይም የድጋፍ ጉዳዮችን ይከታተሉ።"),
    ],
    notifications: [
      tr("Notifications", "ማሳወቂያዎች"),
      tr("Updates on your rental requests, payments, and agreements.", "ስለ ኪራይ ጥያቄዎችዎ፣ ክፍያዎችዎ እና ውሎችዎ አዳዲስ መረጃዎች።"),
    ],
    profile: [
      tr("Profile & settings", "መገለጫ እና ቅንብሮች"),
      tr("Manage your account details, phone number, and Fayda identity status.", "የመለያ ዝርዝሮችዎን፣ ስልክ ቁጥርዎን እና የፋይዳ መታወቂያ ሁኔታዎን ያስተዳድሩ።"),
    ],
  };

  return (
    <DashShell
      role="renter"
      groups={groups}
      active={tab}
      onSelect={(t) => go(t as Tab)}
      profileTabId="profile"
      title={titles[tab]?.[0] ?? tr("Renter hub", "የተከራይ ማዕከል")}
      subtitle={titles[tab]?.[1] ?? ""}
      actions={
        <Link to="/rentals" className={btnAccent}>
          {tr("Find rentals", "ኪራዮችን ፈልግ")}
        </Link>
      }
    >
      {tab === "overview" && <Overview d={d} go={go} />}
      {tab === "requests" && <RequestsTab d={d} />}
      {tab === "saved" && <SavedTab d={d} />}
      {tab === "agreements" && <AgreementsTab d={d} />}
      {tab === "payments" && <PaymentsTab d={d} />}
      {tab === "reviews" && <ReviewsTab d={d} />}
      {tab === "support" && <SupportTab d={d} uid={gate.userId!} />}
      {tab === "notifications" && <NotificationsPanel />}
      {tab === "profile" && <ProfileSettingsPanel uid={gate.userId!} />}
    </DashShell>
  );
}

const titleOf = (d: D, id: string, fallback = "Listing") => d.listings.find((l) => l.id === id)?.title ?? fallback;
const listingOf = (d: D, id: string) => d.listings.find((l) => l.id === id);

/** Dedicated icon-free listing card for Renter dashboard views while preserving live favorites integration. */
function RenterListingCard({ l }: { l: Listing }) {
  const fav = useFavorites();
  const { tr, categoryLabelLoc, unitLabelLoc } = useI18n();
  const saved = fav.has(l.id);
  const img = listingImages(l)[0];

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <img
          src={img}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const fb = fallbackImage(l.kind);
            if (e.currentTarget.src !== new URL(fb, window.location.href).href) e.currentTarget.src = fb;
          }}
          alt={l.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="rounded-md bg-primary/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground uppercase">
            {categoryLabelLoc(l.category, categoryLabel(l.category))}
          </span>
          <button
            type="button"
            onClick={() => fav.toggle(l.id)}
            aria-label={saved ? tr("Remove from saved", "ከተቀመጡ አስወግድ") : tr("Save", "አስቀምጥ")}
            aria-pressed={saved}
            className={cn(
              "rounded-md border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs transition-colors",
              saved
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border/80 bg-card/95 text-foreground hover:bg-card",
            )}
          >
            {saved ? tr("Saved", "ተቀምጧል") : tr("Save", "አስቀምጥ")}
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-muted-foreground">
            {l.neighborhood}
            {l.city ? `, ${l.city}` : ""}
          </span>
          {l.owner_verified ? (
            <span className="shrink-0 rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent uppercase">
              {tr("Fayda verified", "ፋይዳ የተረጋገጠ")}
            </span>
          ) : (
            <span className="shrink-0 text-[11px] text-muted-foreground">{tr("Unverified owner", "ያልተረጋገጠ ባለቤት")}</span>
          )}
        </div>

        <h3 className="line-clamp-1 font-display text-base font-bold text-foreground transition-colors group-hover:text-accent">
          <Link to="/rentals/$id" params={{ id: l.id }} className="focus-visible:outline-none focus-visible:underline">
            {l.title}
          </Link>
        </h3>

        {l.kind === "property" && (
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-center text-xs tabular-price">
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
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-center text-xs tabular-price">
            <div>
              <span className="block font-semibold text-foreground">{l.year ?? "-"}</span>
              <span className="text-[11px] text-muted-foreground">{tr("Year", "ዓመት")}</span>
            </div>
            <div>
              <span className="block font-semibold text-foreground">{l.seats ?? "-"}</span>
              <span className="text-[11px] text-muted-foreground">{tr("Seats", "መቀመጫ")}</span>
            </div>
            <div>
              <span className="block truncate font-semibold capitalize text-foreground">{l.transmission ?? "-"}</span>
              <span className="text-[11px] text-muted-foreground">{tr("Gearbox", "ማርሽ")}</span>
            </div>
          </div>
        )}

        {l.kind === "equipment" && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-xs">
            <div className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{l.make || tr("Standard", "መደበኛ")}</span>
              <span className="text-[11px] text-muted-foreground">{tr("Brand", "ብራንድ")}</span>
            </div>
            <div className="min-w-0">
              <span className="block truncate font-semibold text-foreground">
                {l.with_operator ? tr("Operator incl.", "ከኦፕሬተር ጋር") : tr("Self-operated", "በራሱ የሚሰራ")}
              </span>
              <span className="text-[11px] text-muted-foreground">{tr("Operation", "አሰራር")}</span>
            </div>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3">
          <p className="font-display text-base font-bold text-foreground tabular-price">
            {formatETB(l.price)}
            <span className="text-xs font-normal text-muted-foreground"> / {unitLabelLoc(unitLabel(l.price_unit))}</span>
          </p>
          <Link to="/rentals/$id" params={{ id: l.id }} className={btnAccent}>
            {tr("View details", "ዝርዝሩን ይመልከቱ")}
          </Link>
        </div>
      </div>
    </article>
  );
}

function Overview({ d, go }: { d: D; go: (t: Tab) => void }) {
  const { verified } = useAuth();
  const { tr, categoryLabelLoc, statusLabel, agoLoc } = useI18n();
  const active = d.bookings.filter((b) => ["active", "confirmed", "approved"].includes(b.status));
  const awaiting = d.bookings.filter((b) =>
    ["pending", "pending_admin_review", "pending_owner_approval", "accepted", "accepted_awaiting_payment", "payment_submitted"].includes(
      b.status,
    ),
  );
  const paid = d.payments
    .filter((p) => ["verified", "provider_verified"].includes((p as { status?: string }).status ?? "") || Number(p.amount) > 0)
    .reduce((s, p) => s + Number(p.amount), 0);
  const next = [...active].sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const nextListing = next ? listingOf(d, next.listing_id) : undefined;
  const toSign = d.agreements.filter((a) => a.status === "shared");
  const actionCount = d.bookings.filter((b: any) =>
    ["accepted_awaiting_payment", "accepted", "payment_rejected", "confirmed"].includes(b.status),
  ).length;
  const saved = new Set(d.favorites.map((f) => f.listing_id));
  const recs = d.listings.filter((l) => !saved.has(l.id)).slice(0, 3);

  return (
    <>
      {!verified && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/40 bg-warning-soft p-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-amber-800 uppercase dark:text-amber-300">
              {tr("Identity check", "የማንነት ማረጋገጫ")}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              {tr("Fayda National ID verification required", "የፋይዳ ብሔራዊ መታወቂያ ማረጋገጫ ያስፈልጋል")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tr(
                "Verify your identity with Fayda eSignet to unlock rental applications and instant owner approvals.",
                "የኪራይ ጥያቄዎችን ለማቅረብ እና ፈጣን የባለቤት ፈቃድ ለማግኘት ማንነትዎን በፋይዳ eSignet ያረጋግጡ።",
              )}
            </p>
          </div>
          <Link to="/verify" className={btnAccent}>
            {tr("Verify with Fayda", "በፋይዳ ያረጋግጡ")}
          </Link>
        </div>
      )}

      <StatGrid>
        <StatCard
          featured
          label={tr("Active & confirmed", "ንቁ እና የተረጋገጡ")}
          kicker={tr("Stays", "ቆይታዎች")}
          value={active.length}
          hint={tr("Current or upcoming rentals", "የአሁን ወይም መጪ ኪራዮች")}
        />
        <StatCard
          label={tr("Requests in progress", "በሂደት ላይ ያሉ ጥያቄዎች")}
          kicker={actionCount > 0 ? tr(`${actionCount} action`, `${actionCount} እርምጃ`) : tr("Pipeline", "ሂደት")}
          value={awaiting.length}
          hint={tr("In review, payment, or check-in", "በግምገማ፣ በክፍያ ወይም በርክክብ ላይ")}
          tone="warning"
        />
        <StatCard
          label={tr("Saved properties", "የተቀመጡ ንብረቶች")}
          kicker={tr("Shortlist", "ዝርዝር")}
          value={d.favorites.length}
          hint={tr("Bookmarked listings", "ምልክት የተደረገባቸው ዝርዝሮች")}
          tone="primary"
        />
        <StatCard
          label={tr("Total paid", "ጠቅላላ የተከፈለ")}
          kicker={tr(`${d.payments.length} tx`, `${d.payments.length} ግብይት`)}
          value={formatETB(paid)}
          hint={tr("Verified escrow & rental payments", "የተረጋገጡ የኢስክሮ እና የኪራይ ክፍያዎች")}
        />
      </StatGrid>

      {(toSign.length > 0 || actionCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft p-4">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Action needed", "እርምጃ ያስፈልጋል")}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">
              {actionCount > 0
                ? tr(
                    `${actionCount} rental ${actionCount === 1 ? "request requires" : "requests require"} payment or handover`,
                    `${actionCount} የኪራይ ጥያቄ${actionCount === 1 ? "" : "ዎች"} ክፍያ ወይም ርክክብ ይፈልጋሉ`,
                  )
                : tr(
                    `${toSign.length} agreement${toSign.length > 1 ? "s" : ""} ready to review`,
                    `${toSign.length} ውል${toSign.length > 1 ? "ዎች" : ""} ለመገምገም ዝግጁ ናቸው`,
                  )}
            </p>
            <p className="text-xs text-muted-foreground">
              {actionCount > 0
                ? tr(
                    "Complete escrow payment or view your 6-digit check-in passcode to keep dates locked.",
                    "ቀናቱ እንደተያዙ እንዲቆዩ የኢስክሮ ክፍያ ይፈጽሙ ወይም ባለ 6-አሃዝ የመረከቢያ ኮድዎን ይመልከቱ።",
                  )
                : tr(
                    "Review and download your official rental contract and verification QR code.",
                    "ኦፊሴላዊ የኪራይ ውልዎን እና የማረጋገጫ QR ኮድዎን ይገምግሙ እና ያውርዱ።",
                  )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {actionCount > 0 && (
              <button type="button" className={btnAccent} onClick={() => go("requests")}>
                {tr("Open my requests", "ጥያቄዎቼን ክፈት")}
              </button>
            )}
            {toSign.length > 0 && (
              <button type="button" className={btn} onClick={() => go("agreements")}>
                {tr("Review agreements", "ውሎችን ይገምግሙ")}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] [&>*]:min-w-0">
        <Panel title={tr("Next rental", "ቀጣዩ ኪራይ")} subtitle={tr("Your upcoming or active stay", "መጪው ወይም አሁን ያለው ቆይታዎ")}>
          {!next ? (
            <Empty
              eyebrow={tr("No upcoming stay", "መጪ ቆይታ የለም")}
              title={tr("No active rentals", "ንቁ ኪራዮች የሉም")}
              text={tr(
                "Browse verified homes, vehicles, and equipment to submit your next application.",
                "ቀጣዩን ጥያቄዎን ለማስገባት የተረጋገጡ ቤቶችን፣ ተሽከርካሪዎችን እና መሳሪያዎችን ያስሱ።",
              )}
            >
              <Link to="/rentals" className={btnAccent}>
                {tr("Browse rentals", "ኪራዮችን ያስሱ")}
              </Link>
            </Empty>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <img
                  src={nextListing ? listingImages(nextListing)[0] : fallbackImage(next.kind)}
                  alt=""
                  className="h-18 w-24 shrink-0 rounded-xl border border-border/60 bg-muted object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to="/rentals/$id"
                      params={{ id: next.listing_id }}
                      className="truncate font-display text-base font-bold text-foreground hover:text-accent"
                    >
                      {(next as { listing?: { title?: string } }).listing?.title || titleOf(d, next.listing_id, tr("Listing", "ዝርዝር"))}
                    </Link>
                    <Status s={next.status} />
                  </div>
                  {nextListing && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {nextListing.neighborhood}, {nextListing.city}
                    </p>
                  )}
                  <p className="mt-1 text-xs font-medium text-muted-foreground tabular-price">
                    {fmtDate(next.start_date)} {tr("to", "እስከ")} {fmtDate(next.end_date)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-sm tabular-price min-[380px]:grid-cols-2">
                <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
                  <p className="text-xs text-muted-foreground">{tr("Total payable", "ጠቅላላ የሚከፈል")}</p>
                  <p className="mt-0.5 font-display font-mono text-base font-bold text-foreground">
                    {formatETB((next as { total_amount?: number }).total_amount ?? next.total)}
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
                  <p className="text-xs text-muted-foreground">{tr("Handover stage", "የርክክብ ደረጃ")}</p>
                  <p className="mt-0.5 text-sm font-semibold capitalize text-foreground">
                    {next.status === "confirmed" ? tr("Ready for check-in", "ለመረከብ ዝግጁ") : statusLabel(next.status)}
                  </p>
                </div>
              </div>

              {next.owner_note && (
                <p className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-xs italic text-muted-foreground">
                  {tr("Owner note:", "የባለቤት ማስታወሻ:")} "{next.owner_note}"
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnAccent} onClick={() => go("requests")}>
                  {tr("Manage rental", "ኪራይን አስተዳድር")}
                </button>
                <Link to="/rentals/$id" params={{ id: next.listing_id }} className={btn}>
                  {tr("View listing", "ዝርዝሩን ይመልከቱ")}
                </Link>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title={tr("Recent applications", "የቅርብ ጊዜ ጥያቄዎች")}
          subtitle={tr("Live 4-stage screening, escrow payment, and handover tracker", "የቀጥታ ባለ 4-ደረጃ ማጣሪያ፣ የኢስክሮ ክፍያ እና የርክክብ መከታተያ")}
          action={
            <button type="button" className={btn} onClick={() => go("requests")}>
              {tr("View all requests", "ሁሉንም ጥያቄዎች ይመልከቱ")}
            </button>
          }
        >
          {d.bookings.length === 0 ? (
            <Empty
              eyebrow={tr("No activity", "ምንም እንቅስቃሴ የለም")}
              title={tr("No applications sent yet", "ገና የተላኩ ጥያቄዎች የሉም")}
              text={tr(
                "When you apply for a property or rental, every approval step is tracked live here.",
                "ለንብረት ወይም ለኪራይ ሲያመለክቱ እያንዳንዱ የማጽደቅ ደረጃ እዚህ በቀጥታ ይታያል።",
              )}
            />
          ) : (
            <ul className="-my-2 divide-y divide-border">
              {d.bookings.slice(0, 4).map((b: any) => {
                const listing = listingOf(d, b.listing_id);
                return (
                  <li key={b.id} className="space-y-2.5 py-3.5">
                    <div className="flex flex-wrap items-start gap-3">
                      <img
                        src={listing ? listingImages(listing)[0] : fallbackImage(b.kind)}
                        alt=""
                        className="h-11 w-14 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {b.listing?.title || titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"))}
                          </p>
                          <Status s={b.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-price">
                          {fmtDate(b.start_date)} /{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {formatETB(b.total_amount ?? b.total)}
                          </span>{" "}
                          / {agoLoc(b.created_at)}
                        </p>
                      </div>
                    </div>
                    <BookingStageTracker status={b.status} />
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title={tr("Explore by category", "በምድብ ያስሱ")}
        subtitle={tr("Quick jump into verified Ethiopian rentals across Addis Ababa", "በአዲስ አበባ የተረጋገጡ ኪራዮችን በፍጥነት ያግኙ")}
      >
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link key={c.id} to="/rentals" search={{ category: c.id }} className={btn}>
              {categoryLabelLoc(c.id, c.label)}
            </Link>
          ))}
        </div>
      </Panel>

      {recs.length > 0 && (
        <Panel
          title={tr("Recommended listings", "የተመከሩ ዝርዝሮች")}
          subtitle={tr("Verified homes, vehicles, and equipment currently available", "በአሁኑ ጊዜ ዝግጁ የሆኑ የተረጋገጡ ቤቶች፣ ተሽከርካሪዎች እና መሳሪያዎች")}
          action={
            <Link to="/rentals" className={btn}>
              {tr("Browse all", "ሁሉንም ያስሱ")}
            </Link>
          }
        >
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {recs.map((l) => (
              <RenterListingCard key={l.id} l={l} />
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function BookingDetailsModal({
  booking: b,
  listing,
  itemTitle,
  agreement: ag,
  onClose,
  onPay,
  onPasscode,
  onReturn,
  onEvidence,
  onDispute,
  onChat,
  onOpenAgreement,
  onCancel,
}: {
  booking: any;
  listing?: Listing | undefined;
  itemTitle: string;
  agreement?: any;
  onClose: () => void;
  onPay: () => void;
  onPasscode: () => void;
  onReturn: () => void;
  onEvidence: () => void;
  onDispute: () => void;
  onChat: () => void;
  onOpenAgreement: (view: "agreement" | "qr") => void;
  onCancel: () => void;
}) {
  const { tr, kindLabel, unitLabelLoc } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const isAwaitingPayment =
    b.status === "accepted_awaiting_payment" || b.status === "accepted" || b.status === "payment_rejected";
  const canChat = ["confirmed", "active", "disputed", "completed"].includes(b.status);
  const canCancel = [
    "pending_admin_review",
    "pending",
    "pending_owner_approval",
    "accepted_awaiting_payment",
    "accepted",
  ].includes(b.status);
  const base = Number(b.base_amount ?? b.total ?? 0);
  const fee = Number(b.service_fee ?? 0);
  const deposit = Number(b.deposit_amount ?? 0);
  const total = Number(b.total_amount ?? b.total ?? 0);
  const bookingRef = String(b.id || "").slice(0, 8).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr(`Booking details for ${itemTitle}`, `የ${itemTitle} የኪራይ ዝርዝር`)}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Booking Ref", "የኪራይ መለያ")} / {bookingRef}
            </p>
            <h3 className="mt-0.5 truncate font-display text-lg font-bold text-foreground">{itemTitle}</h3>
            <p className="truncate text-xs text-muted-foreground">
              {b.listing?.city || listing?.neighborhood || tr("Addis Ababa", "አዲስ አበባ")} /{" "}
              <span>{kindLabel(b.kind)}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close booking details", "የኪራይ ዝርዝሮችን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs sm:px-6">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/25 p-4 sm:flex-row sm:items-center">
            <img
              src={listing ? listingImages(listing)[0] : fallbackImage(b.kind)}
              alt={itemTitle}
              className="h-24 w-full shrink-0 rounded-lg border border-border/60 object-cover sm:w-32"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Status s={b.status} />
                <span className="font-mono text-[11px] text-muted-foreground">
                  {tr("Created", "የተፈጠረው")} {fmtDate(b.created_at)}
                </span>
              </div>
              <p className="text-sm font-semibold text-foreground tabular-price">
                {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)} ({b.duration_units ?? b.units ?? 1}{" "}
                {unitLabelLoc(b.duration_unit ?? "days")})
              </p>
              <Link
                to="/rentals/$id"
                params={{ id: b.listing_id }}
                className="inline-block text-xs font-semibold text-accent hover:underline"
              >
                {tr("Open full marketplace listing", "ሙሉውን የገበያ ዝርዝር ክፈት")}
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-3 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {tr("Verification & handover timeline", "የማረጋገጫ እና የርክክብ ሂደት")}
            </p>
            <BookingStageTracker status={b.status} />
          </div>

          <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-2">
            <p className="mb-1 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {tr("Financial & escrow summary", "የፋይናንስ እና የኢስክሮ ማጠቃለያ")}
            </p>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">
                {tr("Base Rental", "መሰረታዊ ኪራይ")} ({b.duration_units ?? b.units ?? 1} {unitLabelLoc(b.duration_unit ?? "days")})
              </span>
              <span className="font-mono font-medium text-foreground tabular-price">{formatETB(base)}</span>
            </div>
            {fee > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{tr("Platform Service Fee", "የመድረክ የአገልግሎት ክፍያ")}</span>
                <span className="font-mono font-medium text-foreground tabular-price">{formatETB(fee)}</span>
              </div>
            )}
            {deposit > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">{tr("Refundable Security Deposit", "ተመላሽ የዋስትና ማስያዣ")}</span>
                <span className="font-mono font-medium text-foreground tabular-price">{formatETB(deposit)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2 border-t border-border pt-2.5 text-sm font-bold text-foreground">
              <span>{tr("Total Payable", "ጠቅላላ የሚከፈል")}</span>
              <span className="font-mono text-accent tabular-price">{formatETB(total)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {tr("Handover & return instructions", "የርክክብ እና የመመለሻ መመሪያዎች")}
            </p>
            {b.status === "confirmed" ? (
              <p className="leading-relaxed text-muted-foreground">
                {tr(
                  "Your payment has been verified. When you meet the owner in person, inspect the asset and provide your 6-digit Check-in Passcode so the owner can record handover photos and activate your agreement.",
                  "ክፍያዎ ተረጋግጧል። ባለቤቱን በአካል ሲያገኙ ንብረቱን ይፈትሹ እና ባለቤቱ የርክክብ ፎቶዎችን መዝግቦ ውልዎን እንዲያነቃ ባለ 6-አሃዝ የመረከቢያ ኮድዎን ይስጡት።",
                )}
              </p>
            ) : b.status === "active" ? (
              <p className="leading-relaxed text-muted-foreground">
                {tr(
                  "Your rental is currently active. Use Handover Chat for coordination and complete Return Asset inspection when returning the property or equipment.",
                  "ኪራይዎ አሁን ንቁ ነው። ለመነጋገር የርክክብ ውይይትን ይጠቀሙ እና ንብረቱን ወይም መሳሪያውን ሲመልሱ የመመለሻ ፍተሻውን ያጠናቅቁ።",
                )}
              </p>
            ) : isAwaitingPayment ? (
              <p className="leading-relaxed text-muted-foreground">
                {tr(
                  "Complete your escrow payment within 24 hours via Chapa, Telebirr, or CBE Birr to confirm dates and unlock your check-in passcode.",
                  "ቀናቱን ለማረጋገጥ እና የመረከቢያ ኮድዎን ለመክፈት በ24 ሰዓት ውስጥ በቻፓ፣ በቴሌብር ወይም በሲቢኢ ብር የኢስክሮ ክፍያዎን ያጠናቅቁ።",
                )}
              </p>
            ) : (
              <p className="leading-relaxed text-muted-foreground">
                {tr(
                  "Funds and security deposits remain safeguarded by FaydaRent escrow custody according to your contract terms.",
                  "ገንዘብ እና የዋስትና ማስያዣዎች በውልዎ መሰረት በፋይዳሬንት ኢስክሮ ጥበቃ ስር ይጠበቃሉ።",
                )}
              </p>
            )}
            {b.owner_note && (
              <p className="rounded-lg border border-border/70 bg-muted/35 px-3 py-2 text-xs italic text-foreground">
                {tr("Owner note:", "የባለቤት ማስታወሻ:")} "{b.owner_note}"
              </p>
            )}
            {b.admin_rejection_reason && (
              <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {tr("Admin note:", "የአስተዳደር ማስታወሻ:")} {b.admin_rejection_reason}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap gap-1.5">
            {isAwaitingPayment && (
              <button type="button" className={btnAccent} onClick={onPay}>
                {tr("Pay now", "አሁን ክፈል")}
              </button>
            )}
            {b.status === "confirmed" && (
              <button type="button" className={btnAccent} onClick={onPasscode}>
                {tr("View passcode", "ኮድ ይመልከቱ")}
              </button>
            )}
            {b.status === "active" && (
              <button type="button" className={btnAccent} onClick={onReturn}>
                {tr("Return asset", "ንብረት መልስ")}
              </button>
            )}
            {canChat && (
              <button type="button" className={btn} onClick={onChat}>
                {tr("Handover chat", "የርክክብ ውይይት")}
              </button>
            )}
            {["active", "completed", "disputed"].includes(b.status) && (
              <button type="button" className={btn} onClick={onEvidence}>
                {tr("Evidence", "ማስረጃ")}
              </button>
            )}
            {ag && (
              <>
                <button type="button" className={btn} onClick={() => onOpenAgreement("agreement")}>
                  {tr("Agreement", "ውል")}
                </button>
                <button
                  type="button"
                  className={btn}
                  onClick={() => void generateAgreementPdf({ id: ag.id, terms: ag.terms, status: ag.status, title: itemTitle })}
                >
                  PDF
                </button>
                <button type="button" className={btnAccent} onClick={() => onOpenAgreement("qr")}>
                  QR
                </button>
              </>
            )}
            {["active", "completed"].includes(b.status) && (
              <button type="button" className={btnDanger} onClick={onDispute}>
                {tr("Dispute", "ቅሬታ")}
              </button>
            )}
            {canCancel && (
              <button type="button" className={btnDanger} onClick={onCancel}>
                {tr("Cancel request", "ጥያቄ ሰርዝ")}
              </button>
            )}
          </div>
          <button type="button" onClick={onClose} className={btn}>
            {tr("Done", "ተጠናቅቋል")}
          </button>
        </div>
      </div>
    </div>
  );
}

function RequestsTab({ d }: { d: D }) {
  const act = useAction();
  const qc = useQueryClient();
  const { tr, kindLabel, unitLabelLoc } = useI18n();
  const [filter, setFilter] = useState<"all" | "action" | "review" | "active" | "past">("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [page, setPage] = useState(1);
  const [detailsBooking, setDetailsBooking] = useState<any | null>(null);
  const [paymentBooking, setPaymentBooking] = useState<any | null>(null);
  const [chatBooking, setChatBooking] = useState<any | null>(null);
  const [passcodeBookingId, setPasscodeBookingId] = useState<string | null>(null);
  const [evidenceBookingId, setEvidenceBookingId] = useState<string | null>(null);
  const [disputeBookingId, setDisputeBookingId] = useState<string | null>(null);
  const [activeAgreement, setActiveAgreement] = useState<{ agreement: any; title: string; initialView: "agreement" | "qr" } | null>(null);
  const [checkoutBooking, setCheckoutBooking] = useState<any | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filter, search, viewMode]);

  if (d.bookings.length === 0) {
    return (
      <Panel title={tr("My applications", "ጥያቄዎቼ")}>
        <Empty
          eyebrow={tr("No bookings yet", "እስካሁን ኪራይ የለም")}
          title={tr("No rental applications yet", "እስካሁን ምንም የኪራይ ጥያቄ የለም")}
          text={tr(
            "Explore verified homes, vehicles, and equipment to submit your first rental request.",
            "የመጀመሪያውን የኪራይ ጥያቄ ለማቅረብ የተረጋገጡ ቤቶችን፣ ተሽከርካሪዎችን እና መሳሪያዎችን ያስሱ።",
          )}
        >
          <Link to="/rentals" className={btnAccent}>
            {tr("Find something to rent", "የሚከራይ ነገር ይፈልጉ")}
          </Link>
        </Empty>
      </Panel>
    );
  }

  const isActionNeeded = (b: any) =>
    ["accepted_awaiting_payment", "accepted", "payment_rejected", "confirmed"].includes(b.status);
  const isInReview = (b: any) =>
    ["pending_admin_review", "pending", "pending_owner_approval", "payment_submitted"].includes(b.status);
  const isActive = (b: any) => ["active", "approved"].includes(b.status);

  const filtered = d.bookings.filter((b: any) => {
    if (filter === "action" && !isActionNeeded(b)) return false;
    if (filter === "review" && !isInReview(b)) return false;
    if (filter === "active" && !isActive(b)) return false;
    if (filter === "past" && !["completed", "cancelled", "rejected_by_admin", "declined_by_owner", "disputed"].includes(b.status))
      return false;
    const q = search.trim().toLowerCase();
    if (q) {
      const listing = listingOf(d, b.listing_id);
      const itemTitle = b.listing?.title || titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"));
      const hay = `${itemTitle} ${listing?.neighborhood ?? ""} ${b.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pageSize = viewMode === "cards" ? 8 : 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const filterChips: { id: typeof filter; label: string }[] = [
    { id: "all", label: `${tr("All", "ሁሉም")} (${d.bookings.length})` },
    { id: "action", label: `${tr("Action needed", "እርምጃ የሚፈልጉ")} (${d.bookings.filter(isActionNeeded).length})` },
    { id: "review", label: `${tr("In review", "በግምገማ ላይ")} (${d.bookings.filter(isInReview).length})` },
    { id: "active", label: `${tr("Active", "ንቁ")} (${d.bookings.filter(isActive).length})` },
    {
      id: "past",
      label: `${tr("Completed & closed", "የተጠናቀቁ እና የተዘጉ")} (${d.bookings.filter((b: any) => ["completed", "cancelled", "rejected_by_admin", "declined_by_owner", "disputed"].includes(b.status)).length})`,
    },
  ];

  const handleCancel = async (b: any) => {
    if (
      await confirmDialog(tr("This rental request will be marked as cancelled.", "ይህ የኪራይ ጥያቄ እንደተሰረዘ ምልክት ይደረግበታል።"), {
        title: tr("Cancel rental request?", "የኪራይ ጥያቄውን ይሰርዙ?"),
        confirmLabel: tr("Cancel request", "ጥያቄውን ሰርዝ"),
        cancelLabel: tr("Keep request", "ጥያቄውን አቆይ"),
        destructive: true,
      })
    ) {
      void act(() => api.updateBookingStatus(b.id, { status: "cancelled" }), tr("Request cancelled", "ጥያቄው ተሰርዟል"));
      setDetailsBooking(null);
    }
  };

  return (
    <>
      <Panel
        title={tr(`${d.bookings.length} rental applications`, `${d.bookings.length} የኪራይ ጥያቄዎች`)}
        subtitle={tr("4-stage transaction tracking with escrow protection", "ከኢስክሮ ጥበቃ ጋር ባለ 4-ደረጃ የግብይት መከታተያ")}
        action={
          <div className="inline-flex rounded-lg border border-input bg-background p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-pressed={viewMode === "cards"}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "cards" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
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
        <div className="mb-4 rounded-xl border border-border bg-muted/35 p-3.5 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">{tr("Protected 4-stage rental flow", "ጥበቃ ያለው ባለ 4-ደረጃ የኪራይ ሂደት")}</p>
          <p className="mt-1">
            {tr(
              "1. Admin screening / 2. Owner acceptance / 3. Escrow payment / 4. Check-in passcode & handover chat. Contact details remain shielded against off-platform fraud.",
              "1. የአስተዳደር ማጣሪያ / 2. የባለቤት ፈቃድ / 3. የኢስክሮ ክፍያ / 4. የመረከቢያ ኮድ እና የርክክብ ውይይት። ከመድረክ ውጭ ማጭበርበርን ለመከላከል የመገናኛ ዝርዝሮች የተሸፈኑ ናቸው።",
            )}
          </p>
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
            placeholder={tr("Search listing or area...", "ዝርዝር ወይም አካባቢ ይፈልጉ...")}
            className={input + " h-9 w-full text-xs sm:w-56"}
            aria-label={tr("Search applications", "ጥያቄዎችን ይፈልጉ")}
          />
        </div>

        {filtered.length === 0 ? (
          <Empty
            eyebrow={tr("No matches", "ተመሳሳይ የለም")}
            title={tr("No applications in this filter", "በዚህ ማጣሪያ ውስጥ ጥያቄዎች የሉም")}
            text={tr(
              "Clear your search or choose another stage filter above to see your other applications.",
              "ሌሎች ጥያቄዎችዎን ለማየት ፍለጋዎን ያጽዱ ወይም ከላይ ሌላ የደረጃ ማጣሪያ ይምረጡ።",
            )}
          />
        ) : viewMode === "cards" ? (
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {paged.map((b: any) => {
              const isAwaitingPayment =
                b.status === "accepted_awaiting_payment" || b.status === "accepted" || b.status === "payment_rejected";
              const canChat = ["confirmed", "active", "disputed", "completed"].includes(b.status);
              const canCancel = [
                "pending_admin_review",
                "pending",
                "pending_owner_approval",
                "accepted_awaiting_payment",
                "accepted",
              ].includes(b.status);
              const listing = listingOf(d, b.listing_id);
              const ag = d.agreements.find((a) => (a.booking_id ?? a.bookingId) === b.id);
              const itemTitle = b.listing?.title || titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"));

              return (
                <article
                  key={b.id}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-border bg-background/50 p-4 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <img
                        src={listing ? listingImages(listing)[0] : fallbackImage(b.kind)}
                        alt=""
                        className="h-14 w-18 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <Link
                            to="/rentals/$id"
                            params={{ id: b.listing_id }}
                            className="line-clamp-1 font-display text-sm font-bold text-foreground hover:text-accent"
                          >
                            {itemTitle}
                          </Link>
                          <Status s={b.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {b.listing?.city || listing?.neighborhood || tr("Addis Ababa", "አዲስ አበባ")} /{" "}
                          <span>{kindLabel(b.kind)}</span>
                        </p>
                        <p className="mt-1 font-mono text-xs text-muted-foreground tabular-price">
                          {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)} ({b.duration_units ?? b.units ?? 1}{" "}
                          {unitLabelLoc(b.duration_unit ?? "days")})
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 bg-card p-3 text-xs tabular-price min-[380px]:grid-cols-2">
                      <div>
                        <p className="text-muted-foreground">{tr("Total payable", "ጠቅላላ የሚከፈል")}</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                          {formatETB(b.total_amount ?? b.total)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{tr("Breakdown", "ዝርዝር")}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {tr("Rent", "ኪራይ")} {formatETB(b.base_amount ?? b.total)}
                          {Number(b.deposit_amount) > 0 ? ` + ${tr("Dep", "ማስያዣ")} ${formatETB(b.deposit_amount)}` : ""}
                        </p>
                      </div>
                    </div>

                    <BookingStageTracker status={b.status} />

                    {b.owner_note && (
                      <p className="rounded-lg border border-border/70 bg-card px-3 py-2 text-xs italic text-muted-foreground">
                        {tr("Owner note:", "የባለቤት ማስታወሻ:")} "{b.owner_note}"
                      </p>
                    )}
                    {b.admin_rejection_reason && (
                      <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                        {tr("Admin note:", "የአስተዳደር ማስታወሻ:")} {b.admin_rejection_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                    <button type="button" className={btn} onClick={() => setDetailsBooking(b)}>
                      {tr("Booking details", "የኪራይ ዝርዝር")}
                    </button>
                    {isAwaitingPayment && (
                      <button type="button" className={btnAccent} onClick={() => setPaymentBooking(b)}>
                        {tr("Pay now", "አሁን ክፈል")}
                      </button>
                    )}
                    {b.status === "confirmed" && (
                      <button type="button" className={btnAccent} onClick={() => setPasscodeBookingId(b.id)}>
                        {tr("Passcode", "ሚስጥር ቁጥር")}
                      </button>
                    )}
                    {b.status === "active" && (
                      <button type="button" className={btnAccent} onClick={() => setCheckoutBooking(b)}>
                        {tr("Return asset", "ንብረት መልስ")}
                      </button>
                    )}
                    {canChat && (
                      <button type="button" className={btn} onClick={() => setChatBooking(b)}>
                        {tr("Handover chat", "የርክክብ ውይይት")}
                      </button>
                    )}
                    {ag && (
                      <button
                        type="button"
                        className={btn}
                        onClick={() => setActiveAgreement({ agreement: ag, title: itemTitle, initialView: "agreement" })}
                      >
                        {tr("Agreement", "ውል")}
                      </button>
                    )}
                    {canCancel && (
                      <button type="button" className={btnDanger} onClick={() => void handleCancel(b)}>
                        {tr("Cancel", "ሰርዝ")}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="pt-2">
            <Table
              head={[
                tr("Listing", "ዝርዝር"),
                tr("Dates & duration", "ቀናት እና ቆይታ"),
                tr("Price breakdown", "የዋጋ ዝርዝር"),
                tr("Progress & status", "ሂደት እና ሁኔታ"),
                tr("Actions", "እርምጃዎች"),
              ]}
            >
              {paged.map((b: any) => {
                const isAwaitingPayment =
                  b.status === "accepted_awaiting_payment" || b.status === "accepted" || b.status === "payment_rejected";
                const canChat = ["confirmed", "active", "disputed", "completed"].includes(b.status);
                const canCancel = [
                  "pending_admin_review",
                  "pending",
                  "pending_owner_approval",
                  "accepted_awaiting_payment",
                  "accepted",
                ].includes(b.status);
                const listing = listingOf(d, b.listing_id);
                const ag = d.agreements.find((a) => (a.booking_id ?? a.bookingId) === b.id);
                const itemTitle = b.listing?.title || titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"));

                return (
                  <tr key={b.id}>
                    <td className={td}>
                      <div className="flex items-start gap-3">
                        <img
                          src={listing ? listingImages(listing)[0] : fallbackImage(b.kind)}
                          alt=""
                          className="h-11 w-14 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                        />
                        <div className="min-w-0">
                          <Link
                            to="/rentals/$id"
                            params={{ id: b.listing_id }}
                            className="font-semibold text-foreground hover:text-accent"
                          >
                            {itemTitle}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {b.listing?.city || listing?.neighborhood || tr("Listing", "ዝርዝር")} /{" "}
                            <span>{kindLabel(b.kind)}</span>
                          </p>
                          {b.owner_note && (
                            <p className="mt-1 text-xs italic text-muted-foreground">
                              {tr("Owner note:", "የባለቤት ማስታወሻ:")} "{b.owner_note}"
                            </p>
                          )}
                          {b.admin_rejection_reason && (
                            <p className="mt-1 text-xs text-destructive">
                              {tr("Admin note:", "የአስተዳደር ማስታወሻ:")} {b.admin_rejection_reason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={td + " whitespace-nowrap"}>
                      <p className="font-medium text-foreground">
                        {fmtDate(b.start_date)} {tr("to", "እስከ")} {fmtDate(b.end_date)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {b.duration_units ?? b.units ?? 1} {unitLabelLoc(b.duration_unit ?? "days")}
                      </p>
                    </td>
                    <td className={td}>
                      <p className="font-mono text-sm font-bold text-foreground">{formatETB(b.total_amount ?? b.total)}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {tr("Rent:", "ኪራይ:")} {formatETB(b.base_amount ?? b.total)}
                        {Number(b.service_fee) > 0 && ` / ${tr("Fee:", "ክፍያ:")} ${formatETB(b.service_fee)}`}
                        {Number(b.deposit_amount) > 0 && ` / ${tr("Deposit:", "ማስያዣ:")} ${formatETB(b.deposit_amount)}`}
                      </p>
                    </td>
                    <td className={td}>
                      <div className="min-w-[10rem] space-y-2">
                        <Status s={b.status} />
                        <BookingStageTracker status={b.status} compact />
                        {b.status === "pending_admin_review" && (
                          <p className="text-[11px] text-muted-foreground">{tr("Screening request details...", "የጥያቄ ዝርዝሮችን በማጣራት ላይ...")}</p>
                        )}
                        {b.status === "pending_owner_approval" && (
                          <p className="text-[11px] text-muted-foreground">{tr("Forwarded to owner", "ለባለቤት ተልኳል")}</p>
                        )}
                        {b.status === "accepted_awaiting_payment" && (
                          <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                            {tr("24h payment window open", "የ24 ሰዓት የክፍያ ጊዜ ክፍት ነው")}
                          </p>
                        )}
                        {b.status === "payment_submitted" && (
                          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            {tr("Verifying transaction...", "ግብይቱን በማረጋገጥ ላይ...")}
                          </p>
                        )}
                        {b.status === "payment_rejected" && (
                          <p className="text-[11px] font-semibold text-destructive">
                            {tr("Payment verification failed", "የክፍያ ማረጋገጫ አልተሳካም")}
                          </p>
                        )}
                        {b.status === "confirmed" && (
                          <p className="text-[11px] font-semibold text-accent">
                            {tr("Ready for physical handover", "ለአካል ርክክብ ዝግጁ")}
                          </p>
                        )}
                        {b.status === "active" && (
                          <p className="text-[11px] font-semibold text-accent">{tr("Rental active", "ኪራይ ንቁ ነው")}</p>
                        )}
                        {b.status === "disputed" && (
                          <p className="text-[11px] font-semibold text-destructive">
                            {tr("Dispute in admin review", "ክርክር በአስተዳደር ግምገማ ላይ")}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" className={btn} onClick={() => setDetailsBooking(b)}>
                          {tr("Details", "ዝርዝር")}
                        </button>
                        {isAwaitingPayment && (
                          <button type="button" className={btnAccent} onClick={() => setPaymentBooking(b)}>
                            {tr("Pay now", "አሁን ክፈል")}
                          </button>
                        )}

                        {b.status === "confirmed" && (
                          <button
                            type="button"
                            className={btnAccent}
                            onClick={() => setPasscodeBookingId(b.id)}
                            title={tr(
                              "View the 6-digit passcode to provide at physical handover",
                              "በአካል ርክክብ ወቅት የሚሰጥ ባለ 6-አሃዝ ሚስጥር ቁጥር ይመልከቱ",
                            )}
                          >
                            {tr("Passcode", "ሚስጥር ቁጥር")}
                          </button>
                        )}

                        {b.status === "active" && (
                          <button type="button" className={btnAccent} onClick={() => setCheckoutBooking(b)}>
                            {tr("Return asset", "ንብረት መልስ")}
                          </button>
                        )}

                        {["active", "completed", "disputed"].includes(b.status) && (
                          <button type="button" className={btn} onClick={() => setEvidenceBookingId(b.id)}>
                            {tr("Evidence", "ማስረጃ")}
                          </button>
                        )}

                        {["active", "completed"].includes(b.status) && (
                          <button type="button" className={btnDanger} onClick={() => setDisputeBookingId(b.id)}>
                            {tr("Dispute", "ቅሬታ")}
                          </button>
                        )}

                        {canChat && (
                          <button type="button" className={btn} onClick={() => setChatBooking(b)}>
                            {tr("Handover chat", "የርክክብ ውይይት")}
                          </button>
                        )}

                        {canCancel && (
                          <button type="button" className={btnDanger} onClick={() => void handleCancel(b)}>
                            {tr("Cancel", "ሰርዝ")}
                          </button>
                        )}

                        {!ag && ["active", "completed", "disputed"].includes(b.status) && (
                          <p className="mt-1 w-full text-xs text-muted-foreground">
                            {tr("Agreement pending - owner can finalize it.", "ውል በመጠባበቅ ላይ - ባለቤቱ ሊያጠናቅቀው ይችላል።")}
                          </p>
                        )}

                        {ag && (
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
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} />
      </Panel>

      {detailsBooking && (
        <BookingDetailsModal
          booking={detailsBooking}
          listing={listingOf(d, detailsBooking.listing_id)}
          itemTitle={detailsBooking.listing?.title || titleOf(d, detailsBooking.listing_id, tr("Listing", "ዝርዝር"))}
          agreement={d.agreements.find((a) => (a.booking_id ?? a.bookingId) === detailsBooking.id)}
          onClose={() => setDetailsBooking(null)}
          onPay={() => {
            setPaymentBooking(detailsBooking);
            setDetailsBooking(null);
          }}
          onPasscode={() => {
            setPasscodeBookingId(detailsBooking.id);
            setDetailsBooking(null);
          }}
          onReturn={() => {
            setCheckoutBooking(detailsBooking);
            setDetailsBooking(null);
          }}
          onEvidence={() => {
            setEvidenceBookingId(detailsBooking.id);
            setDetailsBooking(null);
          }}
          onDispute={() => {
            setDisputeBookingId(detailsBooking.id);
            setDetailsBooking(null);
          }}
          onChat={() => {
            setChatBooking(detailsBooking);
            setDetailsBooking(null);
          }}
          onOpenAgreement={(initialView) => {
            const ag = d.agreements.find((a) => (a.booking_id ?? a.bookingId) === detailsBooking.id);
            if (!ag) return;
            setActiveAgreement({
              agreement: ag,
              title: detailsBooking.listing?.title || titleOf(d, detailsBooking.listing_id, tr("Listing", "ዝርዝር")),
              initialView,
            });
            setDetailsBooking(null);
          }}
          onCancel={() => void handleCancel(detailsBooking)}
        />
      )}

      {paymentBooking && (
        <PaymentModal
          booking={paymentBooking}
          onClose={() => setPaymentBooking(null)}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["renter", "bookings"] });
          }}
        />
      )}

      {chatBooking && (
        <BookingChatModal
          bookingId={chatBooking.id}
          listingTitle={chatBooking.listing?.title || titleOf(d, chatBooking.listing_id, tr("Listing", "ዝርዝር"))}
          onClose={() => setChatBooking(null)}
          viewer="renter"
        />
      )}

      {passcodeBookingId && <PasscodeModal bookingId={passcodeBookingId} onClose={() => setPasscodeBookingId(null)} />}

      {activeAgreement && (
        <AgreementModal
          agreement={activeAgreement.agreement}
          title={activeAgreement.title}
          initialView={activeAgreement.initialView}
          onClose={() => setActiveAgreement(null)}
        />
      )}

      {checkoutBooking && (
        <HandoverModal
          booking={checkoutBooking}
          stage="check_out"
          onClose={() => setCheckoutBooking(null)}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["renter", "bookings"] });
          }}
        />
      )}

      {evidenceBookingId && <HandoverEvidenceModal bookingId={evidenceBookingId} onClose={() => setEvidenceBookingId(null)} />}

      {disputeBookingId && (
        <DisputeModal
          bookingId={disputeBookingId}
          onClose={() => setDisputeBookingId(null)}
          onSuccess={() => {
            void qc.invalidateQueries({ queryKey: ["renter", "bookings"] });
          }}
        />
      )}
    </>
  );
}

function SavedTab({ d }: { d: D }) {
  const { tr } = useI18n();
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const saved = useMemo(() => {
    const ids = new Set(d.favorites.map((f) => f.listing_id));
    const q = search.trim().toLowerCase();
    return d.listings.filter((l) => {
      if (!ids.has(l.id)) return false;
      if (kindFilter !== "all" && l.kind !== kindFilter) return false;
      if (q && !`${l.title} ${l.neighborhood} ${l.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [d.favorites, d.listings, kindFilter, search]);

  const totalSavedCount = d.listings.filter((l) => d.favorites.some((f) => f.listing_id === l.id)).length;

  return (
    <Panel
      title={tr(
        `${totalSavedCount} saved ${totalSavedCount === 1 ? "listing" : "listings"}`,
        `${totalSavedCount} የተቀመጡ ዝርዝሮች`,
      )}
      subtitle={tr("Compare favorites before sending a rental application", "የኪራይ ጥያቄ ከመላክዎ በፊት የተቀመጡትን ያወዳድሩ")}
    >
      {totalSavedCount === 0 ? (
        <Empty
          eyebrow={tr("Shortlist empty", "ዝርዝሩ ባዶ ነው")}
          title={tr("No saved listings yet", "ገና የተቀመጡ ዝርዝሮች የሉም")}
          text={tr(
            "Use the Save button on any listing in the marketplace to bookmark it here for side-by-side comparison.",
            "ጎን ለጎን ለማወዳደር በገበያው ውስጥ ባለ ማንኛውም ዝርዝር ላይ 'አስቀምጥ' የሚለውን ቁልፍ ይጠቀሙ።",
          )}
        >
          <Link to="/rentals" className={btnAccent}>
            {tr("Browse rentals", "ኪራዮችን ያስሱ")}
          </Link>
        </Empty>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: tr("All categories", "ሁሉም ምድቦች") },
                { id: "property", label: tr("Properties", "ንብረቶች") },
                { id: "vehicle", label: tr("Vehicles", "ተሽከርካሪዎች") },
                { id: "equipment", label: tr("Equipment", "መሳሪያዎች") },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setKindFilter(c.id)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    kindFilter === c.id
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
              placeholder={tr("Filter saved listings...", "የተቀመጡ ዝርዝሮችን አጣራ...")}
              className={input + " h-9 w-full text-xs sm:w-56"}
              aria-label={tr("Filter saved listings", "የተቀመጡ ዝርዝሮችን አጣራ")}
            />
          </div>

          {saved.length === 0 ? (
            <Empty
              eyebrow={tr("No matches", "ተመሳሳይ የለም")}
              text={tr("No saved listings match the selected category or search query.", "ከተመረጠው ምድብ ወይም ፍለጋ ጋር የሚዛመድ የተቀመጠ ዝርዝር የለም።")}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {saved.map((l) => (
                <RenterListingCard key={l.id} l={l} />
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

function AgreementsTab({ d }: { d: D }) {
  const { tr } = useI18n();
  const [selected, setSelected] = useState<{ agreement: any; title: string; initialView: "agreement" | "qr" } | null>(null);
  return (
    <>
      <Panel
        title={tr("Rental agreements", "የኪራይ ውሎች")}
        subtitle={tr(
          "Automatically generated once escrow payment is confirmed and your check-in passcode is verified",
          "የኢስክሮ ክፍያ ከተረጋገጠ እና የመረከቢያ ኮድዎ ከተጣራ በኋላ በራስ-ሰር የሚዘጋጁ",
        )}
      >
        {d.agreements.length === 0 ? (
          <Empty
            eyebrow={tr("No contracts yet", "ገና ውሎች የሉም")}
            title={tr("No agreements yet", "ገና ውሎች የሉም")}
            text={tr(
              "Your rental contract and verification QR certificate will appear here automatically after physical handover check-in.",
              "የኪራይ ውልዎ እና የማረጋገጫ QR የምስክር ወረቀትዎ ከአካል ርክክብ በኋላ በራስ-ሰር እዚህ ይታያሉ።",
            )}
          />
        ) : (
          <div className="space-y-4">
            {d.agreements.map((a) => {
              const itemTitle = titleOf(d, a.listing_id, tr("Listing", "ዝርዝር"));
              return (
                <div key={a.id} className="rounded-xl border border-border bg-background/50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-foreground">{itemTitle}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {tr("Ref:", "መለያ:")} {agreementRef(a.id)}
                      </p>
                    </div>
                    <Status s={a.status} />
                  </div>
                  <pre className="mt-3 max-h-52 overflow-auto whitespace-pre-wrap rounded-lg border border-border/70 bg-card p-3.5 font-sans text-xs leading-relaxed text-foreground">
                    {a.terms}
                  </pre>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={btn}
                      onClick={() => setSelected({ agreement: a, title: itemTitle, initialView: "agreement" })}
                    >
                      {tr("View agreement", "ውሉን ይመልከቱ")}
                    </button>
                    <button
                      type="button"
                      className={btn}
                      onClick={() =>
                        void generateAgreementPdf({ id: a.id, terms: a.terms, status: a.status, title: itemTitle })
                      }
                    >
                      {tr("Download PDF", "PDF አውርድ")}
                    </button>
                    <button
                      type="button"
                      className={btnAccent}
                      onClick={() => setSelected({ agreement: a, title: itemTitle, initialView: "qr" })}
                    >
                      {tr("View QR code", "QR ኮድ ይመልከቱ")}
                    </button>
                  </div>
                  {(a.status === "shared" || a.status === "accepted") && (
                    <AgreementQR
                      id={a.id}
                      title={itemTitle}
                      status={a.status}
                      date={a.accepted_at ?? a.shared_at ?? a.created_at}
                    />
                  )}
                </div>
              );
            })}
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
  const { tr, methodLabel } = useI18n();
  const title = (bid: string) => titleOf(d, d.bookings.find((b) => b.id === bid)?.listing_id ?? "", tr("Listing", "ዝርዝር"));
  const totalPaid = d.payments.reduce((s, p) => s + Number(p.amount), 0);
  const pendingEscrowCount = d.bookings.filter(
    (b: any) => b.status === "accepted_awaiting_payment" || b.status === "payment_submitted",
  ).length;
  const activeDeposits = d.bookings
    .filter((b: any) => ["confirmed", "active", "disputed"].includes(b.status))
    .reduce((s: number, b: any) => s + Number(b.deposit_amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <StatGrid>
        <StatCard
          featured
          label={tr("Total recorded", "ጠቅላላ የተመዘገበ")}
          kicker={tr(`${d.payments.length} tx`, `${d.payments.length} ግብይት`)}
          value={formatETB(totalPaid)}
          hint={tr("All verified rental & escrow payments", "ሁሉም የተረጋገጡ የኪራይ እና የኢስክሮ ክፍያዎች")}
        />
        <StatCard
          label={tr("Pending escrow", "በመጠባበቅ ላይ ያለ ኢስክሮ")}
          kicker={tr("Queue", "ወረፋ")}
          value={pendingEscrowCount}
          hint={tr("Bookings awaiting payment or review", "ክፍያ ወይም ግምገማ የሚጠብቁ ኪራዮች")}
          tone="warning"
        />
        <StatCard
          label={tr("Active deposits held", "ንቁ የተያዙ ማስያዣዎች")}
          kicker={tr("Refundable", "ተመላሽ")}
          value={formatETB(activeDeposits)}
          hint={tr("Safeguarded in escrow custody", "በኢስክሮ ጥበቃ ስር የተጠበቀ")}
          tone="primary"
        />
        <StatCard
          label={tr("Payment channels", "የክፍያ መንገዶች")}
          kicker={tr("Verified", "የተረጋገጠ")}
          value={tr("Chapa / Telebirr", "ቻፓ / ቴሌብር")}
          hint={tr("Also supports CBE Birr transfers", "የሲቢኢ ብር ዝውውሮችንም ይደግፋል")}
        />
      </StatGrid>

      <Panel
        title={tr("Payment history", "የክፍያ ታሪክ")}
        subtitle={tr("Escrow and rental transactions recorded across your stays", "በቆይታዎችዎ የተመዘገቡ የኢስክሮ እና የኪራይ ግብይቶች")}
      >
        {d.payments.length === 0 ? (
          <Empty
            eyebrow={tr("No transactions", "ምንም ግብይት የለም")}
            title={tr("No payments recorded yet", "ገና የተመዘገበ ክፍያ የለም")}
            text={tr(
              "Completed Chapa, Telebirr, or CBE escrow payments for your rentals will appear here.",
              "ለኪራዮችዎ የተጠናቀቁ የቻፓ፣ የቴሌብር ወይም የሲቢኢ ኢስክሮ ክፍያዎች እዚህ ይታያሉ።",
            )}
          />
        ) : (
          <Table
            head={[
              tr("Date", "ቀን"),
              tr("Rental", "ኪራይ"),
              tr("Amount", "መጠን"),
              tr("Method", "ዘዴ"),
              tr("Reference", "ማጣቀሻ"),
            ]}
          >
            {d.payments.map((p) => (
              <tr key={p.id}>
                <td className={td}>{fmtDate(p.created_at)}</td>
                <td className={td + " font-medium text-foreground"}>{title(p.booking_id)}</td>
                <td className={td + " font-mono font-semibold text-foreground"}>{formatETB(p.amount)}</td>
                <td className={td}>{methodLabel(p.method)}</td>
                <td className={td + " font-mono text-xs text-muted-foreground"}>{p.reference || "-"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

function ReviewForm({
  listingTitle,
  bookingId,
  listingId,
}: {
  listingTitle: string;
  bookingId: string;
  listingId: string;
}) {
  const act = useAction();
  const { tr } = useI18n();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  return (
    <form
      className="space-y-3 rounded-xl border border-border bg-background/50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void act(
          () =>
            api.createReview({
              bookingId,
              listingId,
              rating,
              comment: comment.trim().slice(0, 1000),
            }),
          tr("Thanks for your review", "ለግምገማዎ እናመሰግናለን"),
        );
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-sm font-semibold text-foreground">{listingTitle}</p>
        <div className="flex items-center gap-1" role="radiogroup" aria-label={tr("Rating", "ደረጃ")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={tr(`${n} stars`, `${n} ኮከቦች`)}
              aria-checked={rating === n}
              role="radio"
              className={cn(
                "h-8 w-8 rounded-lg border font-mono text-xs font-bold transition-colors",
                n <= rating
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          placeholder={tr("How was your rental experience?", "የኪራይ ተሞክሮዎ እንዴት ነበር?")}
          className={input + " min-w-[12rem] flex-1"}
        />
        <button type="submit" className={btnAccent + " w-full sm:h-10 sm:w-auto sm:px-4"}>
          {tr("Submit review", "ግምገማ ላክ")}
        </button>
      </div>
    </form>
  );
}

function ReviewsTab({ d }: { d: D }) {
  const { tr, agoLoc } = useI18n();
  const todo = d.bookings.filter((b) => b.status === "completed" && !d.reviews.some((r) => r.booking_id === b.id));
  return (
    <div className="space-y-6">
      <Panel title={tr("Waiting for your review", "ግምገማዎን የሚጠባበቁ")} subtitle={tr("Share honest feedback after completed stays", "ከተጠናቀቁ ቆይታዎች በኋላ ሐቀኛ አስተያየትዎን ያጋሩ")}>
        {todo.length === 0 ? (
          <Empty
            eyebrow={tr("Up to date", "ወቅታዊ")}
            title={tr("Nothing to review right now", "በአሁኑ ጊዜ የሚገመገም የለም")}
            text={tr("Completed rentals without a review will appear here.", "ግምገማ ያልተሰጠባቸው የተጠናቀቁ ኪራዮች እዚህ ይታያሉ።")}
          />
        ) : (
          <div className="space-y-3">
            {todo.map((b) => (
              <ReviewForm key={b.id} listingTitle={titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"))} bookingId={b.id} listingId={b.listing_id} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title={tr("Reviews you've written", "የጻፏቸው ግምገማዎች")} subtitle={tr("Published ratings on verified listings", "በተረጋገጡ ዝርዝሮች ላይ የታተሙ ደረጃዎች")}>
        {d.reviews.length === 0 ? (
          <Empty eyebrow={tr("No reviews", "ግምገማ የለም")} text={tr("You have not submitted any reviews yet.", "እስካሁን ምንም ግምገማ አልላኩም።")} />
        ) : (
          <ul className="-my-2 divide-y divide-border">
            {d.reviews.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-center gap-3">
                  <StarRow rating={r.rating} />
                  <span className="text-sm font-semibold text-foreground">{titleOf(d, r.listing_id, tr("Listing", "ዝርዝር"))}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-price">{agoLoc(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function SupportTab({ d }: { d: D; uid: string }) {
  const act = useAction();
  const { tr, reportKindLabel, agoLoc } = useI18n();
  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] [&>*]:min-w-0">
      <Panel title={tr("Report a problem", "ችግር ሪፖርት ያድርጉ")} subtitle={tr("Contact FaydaRent moderation or open a support ticket", "የፋይዳሬንት አስተዳደርን ያግኙ ወይም የድጋፍ ጥያቄ ይክፈቱ")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const form = e.currentTarget;
            const booking = String(f.get("booking") || "");
            void act(
              () =>
                api.createReport({
                  kind: String(f.get("kind")),
                  reason: String(f.get("reason")).slice(0, 200),
                  details: String(f.get("details") ?? "").slice(0, 2000),
                  bookingId: booking || null,
                  listingId: booking ? d.bookings.find((b) => b.id === booking)?.listing_id ?? null : null,
                }),
              tr("Report sent to our team", "ሪፖርቱ ለቡድናችን ተልኳል"),
            ).then((ok) => ok && form.reset());
          }}
        >
          <select name="kind" className={input}>
            <option value="support">{tr("Support question", "የድጋፍ ጥያቄ")}</option>
            <option value="rental">{tr("Problem with a rental", "ከኪራይ ጋር የተያያዘ ችግር")}</option>
            <option value="dispute">{tr("Dispute with owner", "ከባለቤት ጋር አለመግባባት")}</option>
            <option value="listing">{tr("Misleading listing", "አሳሳች ዝርዝር")}</option>
          </select>
          <select name="booking" className={input}>
            <option value="">{tr("Not about a specific rental", "ስለ አንድ የተለየ ኪራይ አይደለም")}</option>
            {d.bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {titleOf(d, b.listing_id, tr("Listing", "ዝርዝር"))} / {fmtDate(b.start_date)}
              </option>
            ))}
          </select>
          <input name="reason" required minLength={3} maxLength={200} placeholder={tr("Short summary", "አጭር ማጠቃለያ")} className={input} />
          <textarea name="details" rows={4} maxLength={2000} placeholder={tr("Describe what happened...", "የተፈጠረውን ይግለጹ...")} className={input + " h-auto py-2"} />
          <button type="submit" className={btnAccent + " h-9 w-full justify-center"}>
            {tr("Send report", "ሪፖርት ላክ")}
          </button>
        </form>
      </Panel>

      <Panel title={tr("Your reports", "የእርስዎ ሪፖርቶች")} subtitle={tr("Status updates from FaydaRent support", "ከፋይዳሬንት ድጋፍ የሁኔታ ማሻሻያዎች")}>
        {d.reports.length === 0 ? (
          <Empty eyebrow={tr("No open cases", "ክፍት ጉዳዮች የሉም")} text={tr("You have not filed any support tickets or disputes.", "ምንም የድጋፍ ጥያቄ ወይም ቅሬታ አላስገቡም።")} />
        ) : (
          <ul className="-my-2 divide-y divide-border">
            {d.reports.map((r) => (
              <li key={r.id} className="py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Status s={r.status} />
                  <span className="font-mono text-xs font-medium text-muted-foreground uppercase">{reportKindLabel(r.kind)}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-price">{agoLoc(r.created_at)}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-foreground">{r.reason}</p>
                {r.admin_note && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tr("Team:", "ቡድን:")} {r.admin_note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
