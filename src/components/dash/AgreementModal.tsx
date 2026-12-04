import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { AgreementQR } from "./AgreementQR";
import { btn, btnAccent } from "./parts";
import { agreementRef, generateAgreementPdf } from "@/lib/agreements";

export interface AgreementModalProps {
  agreement: {
    id: string;
    terms: string;
    status: string;
    created_at?: string;
    accepted_at?: string | null;
    shared_at?: string | null;
  };
  title: string;
  initialView?: "agreement" | "qr";
  onClose: () => void;
}

export function AgreementModal({ agreement, title, initialView = "agreement", onClose }: AgreementModalProps) {
  const { tr, statusLabel } = useI18n();
  const [view, setView] = useState<"agreement" | "qr">(initialView);
  const [downloading, setDownloading] = useState(false);
  const ref = agreementRef(agreement.id);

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

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await generateAgreementPdf({
        id: agreement.id,
        terms: agreement.terms,
        status: agreement.status,
        title,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${tr("Agreement", "ውል")} ${ref}`}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-start justify-between gap-3 bg-primary px-5 py-4 text-primary-foreground sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider uppercase opacity-80">
              {tr("Official Rental Agreement", "ይፋዊ የኪራይ ውል")} / {ref}
            </p>
            <h2 className="mt-1 truncate font-display text-base font-bold sm:text-lg">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            aria-label={tr("Close modal", "መስኮቱን ዝጋ")}
          >
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3 sm:px-6">
          <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              className={
                view === "agreement"
                  ? "rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                  : "rounded-md px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              }
              onClick={() => setView("agreement")}
            >
              {tr("Agreement terms", "የውል ቃሎች")}
            </button>
            <button
              type="button"
              className={
                view === "qr"
                  ? "rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                  : "rounded-md px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              }
              onClick={() => setView("qr")}
            >
              {tr("Verification QR", "የማረጋገጫ QR")}
            </button>
          </div>
          <button type="button" className={btnAccent} disabled={downloading} onClick={() => void handleDownload()}>
            {downloading ? tr("Preparing PDF...", "PDF በመዘጋጀት ላይ...") : tr("Download PDF", "PDF አውርድ")}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {view === "agreement" ? (
            <pre className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-4 font-sans text-xs leading-relaxed text-foreground">
              {agreement.terms}
            </pre>
          ) : (
            <AgreementQR
              id={agreement.id}
              title={title}
              status={agreement.status}
              date={agreement.accepted_at ?? agreement.shared_at ?? agreement.created_at ?? new Date().toISOString()}
            />
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-border bg-card px-5 py-3 text-xs text-muted-foreground sm:px-6">
          <span className="font-mono">
            {tr("Status:", "ሁኔታ:")} {statusLabel(agreement.status)}
          </span>
          <button type="button" onClick={onClose} className={btn}>
            {tr("Done", "ተጠናቅቋል")}
          </button>
        </div>
      </div>
    </div>
  );
}
