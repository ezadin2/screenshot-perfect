import { useEffect, useState, type ReactNode } from "react";
import { IdentityVerifiedBadge } from "@/components/site/IdentityVerifiedBadge";
import { useI18n } from "@/lib/i18n";
import { categoryLabel, formatETB, listingImages, type Listing } from "@/lib/listings";
import { btn, btnAccent, btnDanger } from "./parts";

const LABEL_KEYS: [keyof Listing, string, string][] = [
  ["kind", "Type", "ዓይነት"],
  ["bedrooms", "Bedrooms", "መኝታ ክፍሎች"],
  ["bathrooms", "Bathrooms", "መታጠቢያ ክፍሎች"],
  ["size_sqm", "Size (m2)", "ስፋት (ካ.ሜ)"],
  ["furnishing", "Furnishing", "የቤት ዕቃ ሁኔታ"],
  ["make", "Make", "አምራች"],
  ["model", "Model", "ሞዴል"],
  ["year", "Year", "ዓመት"],
  ["seats", "Seats", "መቀመጫዎች"],
  ["transmission", "Transmission", "ትራንስሚሽን"],
  ["fuel", "Fuel", "ነዳጅ"],
  ["condition", "Condition", "ሁኔታ"],
  ["deposit", "Deposit", "ተቀማጭ ገንዘብ"],
  ["min_term", "Minimum term", "ዝቅተኛ ጊዜ"],
  ["contact_phone", "Contact phone", "የመገናኛ ስልክ"],
];

export function ListingReviewModal({
  listing: l,
  onClose,
  onApprove,
  onReject,
  label,
  approveLabel,
  extra,
}: {
  label?: string;
  approveLabel?: string;
  extra?: ReactNode;
  listing: Listing;
  onClose: () => void;
  onApprove?: (() => void) | undefined;
  onReject?: (() => void) | undefined;
}) {
  const { tr, categoryLabelLoc, amenityLabel, statusLabel } = useI18n();
  const resolvedLabel = label ?? tr("Listing review", "የዝርዝር ግምገማ");
  const resolvedApproveLabel = approveLabel ?? tr("Approve", "አጽድቅ");
  const imgs = listingImages(l);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const facts = LABEL_KEYS.map(([k, en, am]) => [tr(en, am), (l as any)[k]] as const).filter(
    ([, v]) => v !== null && v !== undefined && v !== "" && v !== 0,
  );
  const specs = Object.entries(l.specifications ?? {}).filter(([, v]) => v !== null && v !== "");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`${tr("Review", "ግምገማ")} ${l.title}`}
    >
      <div className="flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-card shadow-lift sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-border">
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {resolvedLabel} / {statusLabel(l.status)}
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground sm:text-lg">{l.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close", "ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {extra}
          <div>
            <div className="aspect-[16/9] overflow-hidden rounded-xl border border-border bg-muted">
              <img src={imgs[active]} alt={l.title} className="h-full w-full object-cover" />
            </div>
            {imgs.length > 1 && (
              <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                {imgs.map((src, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={tr(`Photo ${i + 1}`, `ፎቶ ${i + 1}`)}
                    className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                      i === active ? "border-accent" : "border-transparent opacity-70"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 rounded-xl border border-border bg-muted/25 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0 space-y-1.5">
              <p className="truncate text-sm font-medium text-muted-foreground">
                {l.neighborhood}
                {l.city ? `, ${l.city}` : ""}
              </p>
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-foreground">
                <span>
                  {categoryLabelLoc(l.category, categoryLabel(l.category))} / {tr("Owner:", "ባለቤት:")}{" "}
                  <span className="font-semibold">{l.owner_name}</span>
                </span>
                <IdentityVerifiedBadge verified={l.owner_verified} size="sm" />
              </p>
              <p className="text-xs text-muted-foreground">
                {l.available ? tr("Marked available", "ለኪራይ ክፍት ነው") : tr("Marked unavailable", "ለኪራይ ዝግ ነው")}
                {l.with_operator ? tr(" / Operator or driver included", " / ኦፕሬተር ወይም ሹፌር ተካቷል") : ""}
              </p>
            </div>
            <p className="font-display text-xl font-bold text-accent tabular-price">
              {formatETB(l.price)}
              <span className="text-sm font-normal text-muted-foreground">
                /{l.price_unit === "month" ? tr("month", "ወር") : tr("day", "ቀን")}
              </span>
            </p>
          </div>

          <section>
            <h4 className="mb-1.5 font-display text-sm font-semibold text-foreground">{tr("Description", "መግለጫ")}</h4>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
              {l.description || tr("No description provided.", "መግለጫ አልተሰጠም።")}
            </p>
          </section>

          {(facts.length > 0 || specs.length > 0) && (
            <section>
              <h4 className="mb-2 font-display text-sm font-semibold text-foreground">{tr("Specifications", "ዝርዝር መግለጫዎች")}</h4>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm min-[420px]:grid-cols-2">
                {[...facts, ...specs.map(([k, v]) => [k.replace(/_/g, " "), v] as const)].map(([k, v]) => (
                  <div key={String(k)} className="flex min-w-0 justify-between gap-3 border-b border-border/60 py-1.5">
                    <dt className="capitalize text-muted-foreground">{String(k)}</dt>
                    <dd className="min-w-0 truncate text-right font-medium text-foreground">
                      {typeof v === "boolean"
                        ? v
                          ? tr("Yes", "አዎ")
                          : tr("No", "አይ")
                        : typeof v === "object"
                          ? JSON.stringify(v)
                          : String(v)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {l.amenities?.length > 0 && (
            <section>
              <h4 className="mb-2 font-display text-sm font-semibold text-foreground">{tr("Amenities", "አገልግሎቶች")}</h4>
              <div className="flex flex-wrap gap-1.5">
                {l.amenities.map((a) => (
                  <span key={a} className="rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground">
                    {amenityLabel(a)}
                  </span>
                ))}
              </div>
            </section>
          )}

          {l.rejection_reason && (
            <p className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive">
              {tr("Previous rejection:", "የቀድሞ ውድቅ የተደረገበት ምክንያት:")} {l.rejection_reason}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" className={btn} onClick={onClose}>
            {tr("Close", "ዝጋ")}
          </button>
          {onReject && (
            <button type="button" className={btnDanger} onClick={onReject}>
              {tr("Reject", "ውድቅ አድርግ")}
            </button>
          )}
          {onApprove && (
            <button type="button" className={btnAccent} onClick={onApprove}>
              {resolvedApproveLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
