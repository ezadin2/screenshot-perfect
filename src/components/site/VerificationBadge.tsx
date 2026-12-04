import { useI18n } from "@/lib/i18n";
import type { VerificationStatus } from "@/lib/listings";
import { cn } from "@/lib/utils";

const MAP: Record<VerificationStatus, { en: string; am: string; code: string; cls: string }> = {
  verified: {
    en: "Fayda ID verified",
    am: "ፋይዳ መታወቂያ ተረጋግጧል",
    code: "ID",
    cls: "border-accent/30 bg-accent-soft text-accent",
  },
  pending: {
    en: "Verification pending",
    am: "ማረጋገጫ በመጠባበቅ ላይ",
    code: "WAIT",
    cls: "border-warning/35 bg-warning-soft text-foreground",
  },
  not_verified: {
    en: "Not verified",
    am: "አልተረጋገጠም",
    code: "UNV",
    cls: "border-border bg-muted text-muted-foreground",
  },
  failed: {
    en: "Verification failed",
    am: "ማረጋገጫ አልተሳካም",
    code: "ERR",
    cls: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  revoked: {
    en: "Verification revoked",
    am: "ማረጋገጫ ተሰርዟል",
    code: "REV",
    cls: "border-destructive/35 bg-destructive/15 text-destructive",
  },
};

export function VerificationBadge({ status, className }: { status: VerificationStatus; className?: string }) {
  const { lang } = useI18n();
  const m = MAP[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        m.cls,
        className,
      )}
    >
      <span className="font-mono text-[10px] tracking-wider uppercase opacity-80">{m.code}</span>
      <span>{lang === "am" ? m.am : m.en}</span>
    </span>
  );
}
