import React, { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { validateDispute } from "@/lib/listing-validation";
import { toast } from "sonner";
import { btn, btnDanger, input } from "./parts";

export interface DisputeModalProps {
  bookingId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function DisputeModal({ bookingId, onClose, onSuccess }: DisputeModalProps) {
  const { lang, tr } = useI18n();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearErr = (field: string) =>
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateDispute({ reason, details }, lang);
    setFieldErrors(check.errors);
    if (!check.valid) {
      toast.error(check.firstMessage || tr("Please fill in both the dispute reason and detailed explanation.", "እባክዎ የቅሬታውን ምክንያት እና ዝርዝር ማብራሪያ ያስገቡ።"));
      return;
    }

    setSubmitting(true);
    try {
      await api.openDispute(bookingId, {
        reason: reason.trim(),
        details: details.trim(),
      });
      toast.warning(tr("Rental dispute filed", "የኪራይ ቅሬታ ተመዝግቧል"), {
        description: tr(
          "Platform administrators have been alerted. Escrow payouts are frozen pending investigation.",
          "የመድረኩ አስተዳዳሪዎች እንዲያውቁ ተደርጓል። ምርመራ እስኪጠናቀቅ ድረስ የኤስክሮ ክፍያዎች ታግደዋል።",
        ),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || tr("Failed to submit dispute", "ቅሬታውን መላክ አልተቻለም"));
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, submitting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Open Rental Dispute", "የኪራይ ቅሬታ ክፈት")}
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-destructive/30 bg-card shadow-lift">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-destructive uppercase">
              {tr("Escrow escalation", "የኤስክሮ ማቅረቢያ")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground">
              {tr("Open Rental Dispute", "የኪራይ ቅሬታ ክፈት")}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              {tr("Admin review & deposit protection", "የአስተዳደር ግምገማ እና የዋስትና ተቀማጭ ጥበቃ")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs sm:px-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              {tr("Dispute Category / Reason", "የቅሬታ ምድብ / ምክንያት")} <span className="text-destructive">*</span>
            </label>
            <select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                clearErr("reason");
              }}
              className={input + " text-xs" + (fieldErrors["reason"] ? " border-destructive" : "")}
              required
            >
              <option value="">{tr("Select a reason...", "ምክንያት ይምረጡ...")}</option>
              <option value="Asset Condition Discrepancy">{tr("Asset condition not as advertised", "የዕቃው ሁኔታ ከተገለጸው የተለየ ነው")}</option>
              <option value="Mechanical / Operational Failure">{tr("Mechanical breakdown / unusable", "የቴክኒክ ብልሽት / መጠቀም አይቻልም")}</option>
              <option value="Unauthorized Damage Claim">{tr("Disputed damage claim by owner", "በባለቤቱ የቀረበ አከራካሪ የጉዳት ጥያቄ")}</option>
              <option value="Early Return / Cancellation Issue">{tr("Return or cancellation conflict", "የመመለስ ወይም የስረዛ አለመግባባት")}</option>
              <option value="Security Deposit Withholding">{tr("Unjustified deposit retention", "ያለ በቂ ምክንያት የዋስትና ተቀማጭ መያዝ")}</option>
              <option value="Other Contract Breach">{tr("Other terms breach", "ሌላ የውል ጥሰት")}</option>
            </select>
            {fieldErrors["reason"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["reason"]}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              {tr("Detailed Description", "ዝርዝር መግለጫ")} <span className="text-destructive">*</span>
            </label>
            <textarea
              rows={4}
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                clearErr("details");
              }}
              placeholder={tr(
                "Provide a clear, factual explanation of the incident or discrepancy...",
                "ስለተፈጠረው ሁኔታ ወይም ልዩነት ግልጽ እና ተጨባጭ ማብራሪያ ያስገቡ...",
              )}
              className={input + " h-auto py-2.5 text-xs focus:border-destructive" + (fieldErrors["details"] ? " border-destructive" : "")}
              required
            />
            {fieldErrors["details"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["details"]}</p>}
          </div>

          <div className="space-y-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">{tr("What happens next", "ቀጥሎ ምን ይሆናል")}</p>
            <ol className="list-inside list-decimal space-y-1">
              <li>{tr("Owner payout and security deposit release are immediately placed on hold.", "የባለቤቱ ክፍያ እና የዋስትና ተቀማጭ ተመላሽ ወዲያውኑ ይታገዳሉ።")}</li>
              <li>{tr("Handover chat remains open for documented communication.", "ለተመዘገበ ግንኙነት የርክክብ ውይይቱ ክፍት ሆኖ ይቆያል።")}</li>
              <li>{tr("FaydaRent administrators review check-in/check-out photos and contract terms.", "የፋይዳሬንት አስተዳዳሪዎች የመግቢያ እና የመውጫ ፎቶዎችን እና የውል ቃሎችን ይገመግማሉ።")}</li>
            </ol>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <button type="button" onClick={onClose} disabled={submitting} className={btn}>
              {tr("Cancel", "ሰርዝ")}
            </button>
            <button type="submit" disabled={submitting} className={btnDanger}>
              {submitting ? tr("Filing dispute...", "ቅሬታው በመላክ ላይ...") : tr("Submit Formal Dispute", "መደበኛ ቅሬታ አቅርብ")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
