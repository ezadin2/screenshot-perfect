import React, { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { validatePaymentReference } from "@/lib/listing-validation";
import { toast } from "sonner";
import { btn, btnAccent, input } from "./parts";
import { formatETB } from "@/lib/listings";

export interface PaymentModalProps {
  booking: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function PaymentModal({ booking, onClose, onSuccess }: PaymentModalProps) {
  const { lang, tr } = useI18n();
  const [method, setMethod] = useState<string>("chapa");
  const [reference, setReference] = useState<string>("");
  const [refError, setRefError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [initializingChapa, setInitializingChapa] = useState(false);
  const [chapaData, setChapaData] = useState<{ checkoutUrl: string; txRef: string } | null>(null);
  const [verifyingChapa, setVerifyingChapa] = useState(false);

  const baseAmount = Number(booking.base_amount ?? booking.total ?? 0);
  const serviceFee = Number(booking.service_fee ?? 0);
  const depositAmount = Number(booking.deposit_amount ?? 0);
  const totalAmount = Number(booking.total_amount ?? booking.total ?? 0);

  const handleChapaInitialize = async () => {
    setInitializingChapa(true);
    try {
      const res = await api.initializeChapaPayment(booking.id);
      setChapaData({
        checkoutUrl: res.checkoutUrl,
        txRef: res.txRef,
      });

      window.open(res.checkoutUrl, "_blank", "noopener,noreferrer");
      toast.success(tr("Chapa checkout initiated", "የቻፓ ክፍያ ተጀምሯል"), {
        description: tr(
          "Complete your payment on Chapa, then click 'Verify Payment Status' below.",
          "ክፍያዎን በቻፓ ላይ ያጠናቅቁ፣ ከዚያ ከታች ያለውን 'የክፍያ ሁኔታ አረጋግጥ' የሚለውን ይጫኑ።",
        ),
      });
    } catch (err: any) {
      toast.error(err?.message || tr("Failed to initialize Chapa payment gateway", "የቻፓ ክፍያ መግቢያን መጀመር አልተቻለም"));
    } finally {
      setInitializingChapa(false);
    }
  };

  const handleChapaVerify = async () => {
    if (!chapaData?.txRef) return;
    setVerifyingChapa(true);
    try {
      await api.verifyChapaPayment(chapaData.txRef);
      toast.success(tr("Payment verified with provider!", "ክፍያው በአቅራቢው ተረጋግጧል!"), {
        description: tr(
          "Your payment reference was recorded and queued for administration approval.",
          "የክፍያ ማጣቀሻዎ ተመዝግቦ ለአስተዳደር ማረጋገጫ ተልኳል።",
        ),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(
        err?.message ||
          tr(
            "Payment verification failed. Please complete checkout on Chapa first.",
            "የክፍያ ማረጋገጫ አልተሳካም። እባክዎ መጀመሪያ ክፍያውን በቻፓ ላይ ያጠናቅቁ።",
          ),
      );
    } finally {
      setVerifyingChapa(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validatePaymentReference(reference, lang);
    setRefError(err);
    if (err) {
      toast.error(err);
      return;
    }

    setSubmitting(true);
    try {
      await api.submitBookingPayment(booking.id, {
        method,
        reference: reference.trim(),
      });
      toast.success(tr("Payment submitted for verification", "ክፍያው ለማረጋገጫ ተልኳል"), {
        description: tr(
          "FaydaRent administration will verify the transaction code and confirm your booking.",
          "የፋይዳሬንት አስተዳደር የግብይት ቁጥሩን አረጋግጦ ቦታ ማስያዝዎን ያጸድቃል።",
        ),
      });
      onSuccess();
      onClose();
    } catch (errObj: any) {
      toast.error(errObj?.message || tr("Failed to submit payment reference", "የክፍያ ማጣቀሻ መላክ አልተቻለም"));
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting && !initializingChapa && !verifyingChapa) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, submitting, initializingChapa, verifyingChapa]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting && !initializingChapa && !verifyingChapa) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Secure Rental Payment", "ደህንነቱ የተጠበቀ የኪራይ ክፍያ")}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Escrow checkout", "የኤስክሮ ክፍያ")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground">
              {tr("Secure Rental Payment", "ደህንነቱ የተጠበቀ የኪራይ ክፍያ")}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              {tr("FaydaRent Escrow & Admin Verification", "የፋይዳሬንት ኤስክሮ እና አስተዳደራዊ ማረጋገጫ")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-4 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-muted-foreground">
                {tr("Base Rental", "መሰረታዊ ኪራይ")} ({booking.duration_units ?? booking.units ?? 1}{" "}
                {booking.duration_unit === "months" ? tr("months", "ወራት") : booking.duration_unit === "days" ? tr("days", "ቀናት") : booking.duration_unit ?? tr("days", "ቀናት")})
              </span>
              <span className="font-mono font-medium text-foreground tabular-price">{formatETB(baseAmount)}</span>
            </div>
            {serviceFee > 0 && (
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-muted-foreground">{tr("Platform Service Fee", "የመድረክ አገልግሎት ክፍያ")}</span>
                <span className="font-mono font-medium text-foreground tabular-price">{formatETB(serviceFee)}</span>
              </div>
            )}
            {depositAmount > 0 && (
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-muted-foreground">{tr("Security Deposit (Refundable upon return)", "የዋስትና ተቀማጭ (ሲመለስ የሚመለስ)")}</span>
                <span className="font-mono font-medium text-foreground tabular-price">{formatETB(depositAmount)}</span>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-2.5 text-sm font-bold text-foreground">
              <span>{tr("Total Payable", "ጠቅላላ የሚከፈል")}</span>
              <span className="font-mono text-accent tabular-price">{formatETB(totalAmount)}</span>
            </div>
          </div>

          <div className="mt-5 space-y-4 text-xs">
            <div>
              <label className="mb-2 block text-xs font-semibold text-foreground">{tr("Select Payment Method", "የክፍያ ዘዴ ይምረጡ")}</label>
              <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                {[
                  { id: "chapa", title: tr("Chapa Gateway", "ቻፓ"), sub: tr("Telebirr / CBE / Card", "ቴሌብር / ሲቢኢ / ካርድ") },
                  { id: "telebirr", title: tr("Telebirr Direct", "ቴሌብር ቀጥታ"), sub: tr("Till transfer", "የነጋዴ ቁጥር ዝውውር") },
                  { id: "cbe_birr", title: tr("CBE Transfer", "የንግድ ባንክ ዝውውር"), sub: tr("Bank deposit", "የባንክ ገቢ") },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMethod(opt.id);
                      setRefError(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      method === opt.id
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-background text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {method === "chapa" ? (
              <div className="space-y-3 rounded-xl border border-accent/25 bg-accent-soft/40 p-4">
                <p className="font-semibold text-foreground">{tr("Pay via Chapa Online Gateway", "በቻፓ ኦንላይን ይክፈሉ")}</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {tr(
                    "Chapa securely accepts Telebirr, CBE Birr, Awash, and debit cards. Funds remain safeguarded in FaydaRent escrow custody until return.",
                    "ቻፓ ቴሌብር፣ ሲቢኢ ብር፣ አዋሽ እና የዴቢት ካርዶችን በደህንነት ይቀበላል። ንብረቱ እስኪመለስ ድረስ ገንዘቡ በፋይዳሬንት ኤስክሮ ጥበቃ ስር ይቆያል።",
                  )}
                </p>

                {!chapaData ? (
                  <button
                    type="button"
                    onClick={handleChapaInitialize}
                    disabled={initializingChapa}
                    className={btnAccent + " w-full justify-center py-2.5 font-bold"}
                  >
                    {initializingChapa ? tr("Opening Gateway...", "መግቢያው በመከፈት ላይ...") : tr(`Pay ${formatETB(totalAmount)} with Chapa`, `በቻፓ ${formatETB(totalAmount)} ይክፈሉ`)}
                  </button>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5 rounded-lg border border-border bg-background p-3 text-xs">
                      <div className="flex flex-wrap justify-between gap-2 text-muted-foreground">
                        <span>{tr("Transaction Ref", "የግብይት መለያ")}</span>
                        <span className="break-all font-mono font-semibold text-foreground">{chapaData.txRef}</span>
                      </div>
                      <a
                        href={chapaData.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block pt-1 text-[11px] font-semibold text-accent hover:underline"
                      >
                        {tr("Re-open Chapa Checkout", "የቻፓ መክፈያውን እንደገና ክፈት")}
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={handleChapaVerify}
                      disabled={verifyingChapa}
                      className={btnAccent + " w-full justify-center py-2.5 font-bold"}
                    >
                      {verifyingChapa ? tr("Verifying with Chapa...", "ከቻፓ ጋር በማረጋገጥ ላይ...") : tr("Verify Payment Status", "የክፍያ ሁኔታን አረጋግጥ")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form noValidate onSubmit={handleManualSubmit} className="space-y-4">
                <div className="space-y-1 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs">
                  <p className="font-semibold text-foreground">{tr("FaydaRent Escrow Account Details", "የፋይዳሬንት ኤስክሮ ሂሳብ ዝርዝር")}</p>
                  {method === "telebirr" && (
                    <p className="text-muted-foreground">
                      {tr("Telebirr Till Number:", "የቴሌብር ነጋዴ ቁጥር:")}{" "}
                      <strong className="font-mono text-foreground">982341</strong> ({tr("FaydaRent Operations", "ፋይዳሬንት ኦፕሬሽንስ")})
                    </p>
                  )}
                  {method === "cbe_birr" && (
                    <p className="text-muted-foreground">
                      {tr("Commercial Bank of Ethiopia (CBE) A/C:", "የኢትዮጵያ ንግድ ባንክ ሂሳብ ቁጥር:")}{" "}
                      <strong className="font-mono text-foreground">1000459201948</strong> ({tr("FaydaRent Escrow", "ፋይዳሬንት ኤስክሮ")})
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground">
                    {tr("Transaction Reference Code / Receipt Number", "የግብይት መለያ ቁጥር / የደረሰኝ ቁጥር")}{" "}
                    <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    value={reference}
                    onChange={(e) => {
                      setReference(e.target.value);
                      if (refError) setRefError(null);
                    }}
                    placeholder={tr("e.g. FT2611928472 or 1000459201948", "ለምሳሌ FT2611928472 ወይም 1000459201948")}
                    className={input + " font-mono text-xs" + (refError ? " border-destructive" : "")}
                  />
                  {refError && <p className="mt-1 text-xs text-destructive">{refError}</p>}
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                  <button type="button" onClick={onClose} disabled={submitting} className={btn}>
                    {tr("Cancel", "ሰርዝ")}
                  </button>
                  <button type="submit" disabled={submitting} className={btnAccent + " px-4 font-bold"}>
                    {submitting ? tr("Submitting...", "በመላክ ላይ...") : tr("Submit Transaction Code", "የግብይት ቁጥር ላክ")}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-1 rounded-xl border border-border bg-muted/25 p-3.5 text-[11px] text-muted-foreground">
              <p className="font-semibold text-foreground">{tr("Platform Escrow Protection", "የመድረክ ኤስክሮ ጥበቃ")}</p>
              <p className="leading-relaxed">
                {tr(
                  "Your payment is safeguarded in platform custody. Present your Check-in Passcode at physical handover, and owner payouts are released only after verified inspection.",
                  "ክፍያዎ በመድረኩ ጥበቃ ስር ይቀመጣል። በርክክብ ወቅት የመረከቢያ ሚስጥር ቁጥርዎን ያሳዩ፤ ለባለቤቱ ክፍያ የሚለቀቀው ከተረጋገጠ ፍተሻ በኋላ ብቻ ነው።",
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
