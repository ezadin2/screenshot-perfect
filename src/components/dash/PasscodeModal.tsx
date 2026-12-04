import { useState, useEffect } from "react";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
import { btn, btnAccent } from "./parts";

export interface PasscodeModalProps {
  bookingId: string;
  onClose: () => void;
}

export function PasscodeModal({ bookingId, onClose }: PasscodeModalProps) {
  const { tr } = useI18n();
  const [passcode, setPasscode] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number>(5);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLoading(true);
        const res = await api.getHandoverPasscode(bookingId);
        if (mounted) {
          setPasscode(res.passcode);
          setAttemptsLeft(res.attempts_left);
        }
      } catch (err: any) {
        toast.error(err?.message || tr("Failed to load check-in passcode", "የመረከቢያ ሚስጥር ቁጥርን መጫን አልተቻለም"));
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

  const copyCode = () => {
    if (!passcode) return;
    void navigator.clipboard.writeText(passcode);
    setCopied(true);
    toast.success(tr("Passcode copied to clipboard", "ሚስጥር ቁጥሩ ተቀድቷል"));
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr("Physical Check-in Passcode", "የአካል ርክክብ ሚስጥር ቁጥር")}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-lift">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Handover security", "የርክክብ ደህንነት")}
            </p>
            <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
              {tr("Physical Check-in Passcode", "የአካል ርክክብ ሚስጥር ቁጥር")}
            </h3>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="mt-5 text-center">
          {loading ? (
            <div className="py-8 text-xs text-muted-foreground">{tr("Decrypting secure passcode...", "ደህንነቱ የተጠበቀ ሚስጥር ቁጥር በመጫን ላይ...")}</div>
          ) : passcode ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-accent/30 bg-accent-soft/45 p-5">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {tr("6-digit handover code", "ባለ 6-አሃዝ የርክክብ ኮድ")}
                </p>
                <span className="mt-2 block font-mono text-3xl font-extrabold tracking-[0.2em] text-accent tabular-price">
                  {passcode.slice(0, 3)} {passcode.slice(3)}
                </span>
                <button type="button" onClick={copyCode} className={btnAccent + " mt-4"}>
                  {copied ? tr("Copied to clipboard", "ተቀድቷል") : tr("Copy passcode", "ሚስጥር ቁጥር ቅዳ")}
                </button>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-3.5 text-left text-xs">
                <p className="font-semibold text-foreground">{tr("How to use this code", "ይህን ኮድ እንዴት እንደሚጠቀሙ")}</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {tr(
                    "Share this 6-digit code in person with the owner when you meet for physical inspection. The owner enters this code to confirm handover and activate your rental agreement.",
                    "ለአካላዊ ፍተሻ ሲገናኙ ይህን ባለ 6-አሃዝ ኮድ በአካል ለባለቤቱ ያካፍሉ። ባለቤቱ ርክክቡን ለማረጋገጥ እና የኪራይ ውልዎን ለማስጀመር ይህን ኮድ ያስገባል።",
                  )}
                </p>
                <p className="border-t border-border pt-2 font-mono text-[11px] text-muted-foreground tabular-price">
                  {tr("Remaining verification attempts:", "የቀሩ የማረጋገጫ ሙከራዎች:")}{" "}
                  <strong className="text-foreground">{attemptsLeft} / 5</strong>
                </p>
              </div>
            </div>
          ) : (
            <div className="py-6 text-xs text-destructive">
              {tr("Could not load passcode. Please try again.", "ሚስጥር ቁጥሩን መጫን አልተቻለም። እባክዎ እንደገና ይሞክሩ።")}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button type="button" onClick={onClose} className={btn + " w-full font-semibold"}>
            {tr("Done", "ተጠናቅቋል")}
          </button>
        </div>
      </div>
    </div>
  );
}
