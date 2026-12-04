import { Link } from "@tanstack/react-router";
import { PageShell } from "@/components/site/PageShell";
import { Status } from "@/components/dash/parts";
import { useI18n } from "@/lib/i18n";
import type { AgreementCheck } from "@/lib/agreement-verify.functions";

export function AgreementVerificationView({ agreement }: { agreement: AgreementCheck | null }) {
  const { tr, lang } = useI18n();
  const isCancelled = agreement?.status === "cancelled";
  const isValid = Boolean(agreement && !isCancelled);
  const verifiedDate =
    agreement?.verifiedAt ||
    new Date().toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  return (
    <PageShell>
      <div className="container-page flex justify-center py-12 sm:py-16">
        <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <div className="bg-primary px-6 py-5 text-primary-foreground">
            <p className="font-mono text-xs font-semibold tracking-wider uppercase opacity-80">
              {tr("Agreement verification", "የውል ማረጋገጫ")}
            </p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <span
                className={
                  isValid
                    ? "rounded border border-accent/40 bg-accent px-2 py-0.5 font-mono text-[10px] font-bold text-accent-foreground uppercase"
                    : isCancelled
                      ? "rounded border border-amber-400/40 bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 uppercase"
                      : "rounded border border-rose-400/40 bg-rose-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200 uppercase"
                }
              >
                {isValid ? tr("Valid", "ትክክለኛ") : isCancelled ? tr("Cancelled", "ተሰርዟል") : tr("Invalid", "ትክክለኛ ያልሆነ")}
              </span>
              <h1 className="font-display text-xl font-bold">
                {isValid
                  ? tr("VERIFIED RENTAL AGREEMENT", "የተረጋገጠ የኪራይ ውል")
                  : isCancelled
                    ? tr("CANCELLED RENTAL AGREEMENT", "የተሰረዘ የኪራይ ውል")
                    : tr("Agreement Not Found", "ውሉ አልተገኘም")}
              </h1>
            </div>
          </div>

          {agreement ? (
            <>
              <div
                className={`border-b border-border px-6 py-4 text-sm ${
                  isValid
                    ? "bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "bg-amber-50/70 text-amber-950 dark:bg-amber-950/30 dark:text-amber-200"
                }`}
              >
                {isValid
                  ? tr(
                      "This rental agreement has been successfully verified. The agreement exists in the rental platform's official records.",
                      "ይህ የኪራይ ውል በተሳካ ሁኔታ ተረጋግጧል። ውሉ በመድረኩ ኦፊሴላዊ መዝገብ ውስጥ ይገኛል።",
                    )
                  : tr(
                      "This rental agreement exists in FaydaRent's records, but its current status is Cancelled.",
                      "ይህ የኪራይ ውል በፋይዳሬንት መዝገብ ውስጥ ይገኛል፣ ነገር ግን አሁን ያለው ሁኔታ የተሰረዘ ነው።",
                    )}
              </div>
              <dl className="divide-y divide-border px-6 text-sm">
                {(
                  [
                    [tr("Agreement ID", "የውል መለያ"), <span className="font-mono font-semibold">{agreement.ref}</span>],
                    [tr("Owner", "ባለቤት"), agreement.ownerName],
                    [tr("Renter", "ተከራይ"), agreement.renterName],
                    [tr("Rental Item", "የኪራይ ንብረት"), agreement.listing],
                    [
                      tr("Rental Duration", "የኪራይ ቆይታ"),
                      agreement.startDate && agreement.endDate
                        ? `${agreement.startDate} ${tr("to", "እስከ")} ${agreement.endDate}`
                        : agreement.duration || "-",
                    ],
                    [tr("Rental Amount", "የኪራይ መጠን"), agreement.rentalPrice || "-"],
                    [tr("Agreement Status", "የውል ሁኔታ"), <Status s={isValid ? "Valid" : "Cancelled"} />],
                    [tr("Verification Date", "የማረጋገጫ ቀን"), verifiedDate],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <div className="px-6 py-6 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                {tr(
                  "Agreement Not Found. This agreement could not be verified in the rental platform's official records.",
                  "ውሉ አልተገኘም። ይህ ውል በመድረኩ ኦፊሴላዊ መዝገብ ውስጥ ማረጋገጥ አልተቻለም።",
                )}
              </p>
              <p className="mt-2">
                {tr(
                  "Check that you scanned the complete QR code from a confirmed FaydaRent rental agreement.",
                  "ከተረጋገጠ የፋይዳሬንት የኪራይ ውል ላይ ሙሉውን QR ኮድ መቃኘትዎን ያረጋግጡ።",
                )}
              </p>
            </div>
          )}

          <div className="border-t border-border bg-muted/50 px-6 py-4 text-xs text-muted-foreground">
            {tr(
              "Private contact, address, and payment account details are never shown publicly.",
              "የግል ስልክ፣ አድራሻ እና የክፍያ ሂሳብ ዝርዝሮች ለሕዝብ አይታዩም።",
            )}{" "}
            <Link to="/safety" className="font-semibold text-accent">
              {tr("Safety tips", "የደህንነት ምክሮች")}
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}