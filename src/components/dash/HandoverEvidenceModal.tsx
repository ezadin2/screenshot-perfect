import { useState, useEffect } from "react";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
import { btn } from "./parts";
import { cn } from "@/lib/utils";

export interface HandoverEvidenceModalProps {
  bookingId: string;
  onClose: () => void;
}

export function HandoverEvidenceModal({ bookingId, onClose }: HandoverEvidenceModalProps) {
  const { tr } = useI18n();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLoading(true);
        const data = await api.getHandoverRecords(bookingId);
        if (mounted) setRecords(data);
      } catch (err: any) {
        toast.error(err?.message || tr("Failed to load handover evidence", "የርክክብ ማስረጃዎችን መጫን አልተቻለም"));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [bookingId, tr]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Digital Handover Evidence", "ዲጂታል የርክክብ ማስረጃ")}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Inspection log", "የፍተሻ መዝገብ")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground">
              {tr("Digital Handover Evidence", "ዲጂታል የርክክብ ማስረጃ")}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              {tr("Timestamped photos and condition reports", "ጊዜያቸው የተመዘገበ ፎቶዎች እና የሁኔታ ሪፖርቶች")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs sm:px-6">
          {loading ? (
            <div className="py-12 text-center text-xs text-muted-foreground">{tr("Loading evidence records...", "የማስረጃ መዝገቦች በመጫን ላይ...")}</div>
          ) : records.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 py-12 text-center text-xs text-muted-foreground">
              {tr("No handover evidence recorded yet.", "ገና የተመዘገበ የርክክብ ማስረጃ የለም።")}
            </div>
          ) : (
            records.map((rec) => {
              const isCheckIn = rec.stage === "check_in";
              return (
                <div key={rec.id} className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase",
                          isCheckIn
                            ? "border-accent/25 bg-accent-soft text-accent"
                            : rec.damage_reported
                              ? "border-destructive/30 bg-destructive/10 text-destructive"
                              : "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300",
                        )}
                      >
                        {isCheckIn
                          ? tr("Check-in", "መግቢያ")
                          : rec.damage_reported
                            ? tr("Return / issue", "መመለሻ / ችግር")
                            : tr("Check-out", "መውጫ")}
                      </span>
                      <span className="text-sm font-bold text-foreground">
                        {isCheckIn ? tr("Check-in Handover", "የመግቢያ ርክክብ") : tr("Return Check-out", "የመመለሻ ፍተሻ")}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-price">
                      {new Date(rec.created_at).toLocaleString()}
                    </span>
                  </div>

                  {(rec.odometer_reading != null || rec.fuel_level_percent != null) && (
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/70 bg-card p-3 text-xs min-[380px]:grid-cols-2">
                      {rec.odometer_reading != null && (
                        <div className="text-muted-foreground tabular-price">
                          {tr("Odometer:", "ኦዶሜትር:")}{" "}
                          <strong className="font-mono text-foreground">{rec.odometer_reading} {tr("km", "ኪ.ሜ")}</strong>
                        </div>
                      )}
                      {rec.fuel_level_percent != null && (
                        <div className="text-muted-foreground tabular-price">
                          {tr("Fuel level:", "የነዳጅ መጠን:")}{" "}
                          <strong className="font-mono text-foreground">{rec.fuel_level_percent}%</strong>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {tr("Inspection notes", "የፍተሻ ማስታወሻዎች")}
                    </span>
                    <p className="mt-1 leading-relaxed text-foreground">{rec.condition_notes}</p>
                  </div>

                  {rec.damage_reported && (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3">
                      <span className="font-bold text-destructive">{tr("Damage / Discrepancy Reported", "ጉዳት / ልዩነት ተመዝግቧል")}</span>
                      <p className="mt-1 text-xs text-destructive">{rec.damage_description}</p>
                    </div>
                  )}

                  {rec.photo_urls && rec.photo_urls.length > 0 && (
                    <div>
                      <span className="mb-2 block text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        {tr(`Inspection Photos (${rec.photo_urls.length})`, `የፍተሻ ፎቶዎች (${rec.photo_urls.length})`)}
                      </span>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {rec.photo_urls.map((photo: string, idx: number) => (
                          <a
                            key={idx}
                            href={photo}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative aspect-4/3 overflow-hidden rounded-lg border border-border bg-muted"
                          >
                            <img
                              src={photo}
                              alt={tr(`Evidence photo ${idx + 1}`, `የማስረጃ ፎቶ ${idx + 1}`)}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex shrink-0 justify-end border-t border-border px-5 py-3.5 sm:px-6">
          <button type="button" onClick={onClose} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>
      </div>
    </div>
  );
}
