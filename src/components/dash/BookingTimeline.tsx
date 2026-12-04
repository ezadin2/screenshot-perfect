import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const STAGES = [
  { key: "review", en: "Admin Review", am: "የአስተዳደር ግምገማ" },
  { key: "owner", en: "Owner Approval", am: "የባለቤት ፈቃድ" },
  { key: "payment", en: "Escrow Payment", am: "የኢስክሮ ክፍያ" },
  { key: "handover", en: "Confirmed & Active", am: "ተረጋግጧል እና ንቁ" },
] as const;

function resolveStage(status: string): { index: number; terminalBad: boolean } {
  switch (status) {
    case "pending_admin_review":
    case "pending":
      return { index: 0, terminalBad: false };
    case "rejected_by_admin":
    case "rejected":
      return { index: 0, terminalBad: true };
    case "pending_owner_approval":
      return { index: 1, terminalBad: false };
    case "declined_by_owner":
    case "declined":
    case "cancelled":
      return { index: 1, terminalBad: true };
    case "accepted_awaiting_payment":
    case "accepted":
    case "payment_submitted":
      return { index: 2, terminalBad: false };
    case "payment_rejected":
      return { index: 2, terminalBad: true };
    case "confirmed":
    case "approved":
    case "active":
    case "completed":
    case "disputed":
      return { index: 3, terminalBad: false };
    default:
      return { index: 0, terminalBad: false };
  }
}

export function BookingStageTracker({ status, compact = false }: { status: string; compact?: boolean | undefined }) {
  const { lang, tr } = useI18n();
  const { index, terminalBad } = resolveStage(status);
  const completedAll = status === "active" || status === "completed";

  return (
    <div className="w-full" aria-label={tr("Application progress", "የማመልከቻ ሂደት")}>
      <div className="flex items-center gap-1.5">
        {STAGES.map((stage, i) => {
          const isDone = completedAll || i < index;
          const isCurrent = !completedAll && i === index;
          return (
            <div key={stage.key} className="flex min-w-0 flex-1 items-center gap-1.5">
              <span
                className={cn(
                  "grid h-5 w-5 shrink-0 place-items-center rounded-md font-mono text-[10px] font-bold tabular-price transition-colors duration-200",
                  isDone && "bg-accent text-accent-foreground",
                  isCurrent && !terminalBad && "border border-accent bg-accent-soft text-accent",
                  isCurrent && terminalBad && "border border-destructive bg-destructive/10 text-destructive",
                  !isDone && !isCurrent && "border border-border bg-muted text-muted-foreground",
                )}
              >
                {i + 1}
              </span>
              {i < STAGES.length - 1 && (
                <span
                  className={cn(
                    "h-0.5 flex-1 rounded-full transition-colors duration-200",
                    isDone ? "bg-accent" : "bg-border",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      {!compact && (
        <div className="mt-2 grid grid-cols-4 gap-1.5 text-[10px] leading-tight text-muted-foreground sm:text-[11px]">
          {STAGES.map((stage, i) => (
            <span
              key={stage.key}
              className={cn(
                "break-words sm:truncate",
                i === index && !terminalBad && "font-semibold text-foreground",
                i === index && terminalBad && "font-semibold text-destructive",
              )}
            >
              {lang === "am" ? stage.am : stage.en}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
