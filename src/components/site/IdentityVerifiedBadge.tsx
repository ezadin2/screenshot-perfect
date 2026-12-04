import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface IdentityVerifiedBadgeProps {
  /** Whether the owner's identity has been verified. When false, the badge is hidden. */
  verified?: boolean;
  /** Visual density: "default" renders a subtle bordered tag; "subtle" renders inline text + icon. */
  variant?: "default" | "subtle";
  /** Size scale for different profile contexts (cards vs. detail sidebars). */
  size?: "sm" | "md";
  /** Optional custom label override. Defaults to localized "Identity Verified". */
  label?: string;
  className?: string;
}

/**
 * Displays a crisp "Identity Verified" trust indicator with a lucide-react
 * checkmark icon next to verified owner profiles.
 */
export function IdentityVerifiedBadge({
  verified = true,
  variant = "default",
  size = "sm",
  label,
  className,
}: IdentityVerifiedBadgeProps) {
  const { tr } = useI18n();

  if (!verified) return null;

  const text = label ?? tr("Identity Verified", "ማንነት የተረጋገጠ");
  const tooltip = tr(
    "Owner identity confirmed via Fayda verification",
    "የባለቤቱ ማንነት በፋይዳ ማረጋገጫ ተረጋግጧል",
  );

  if (variant === "subtle") {
    return (
      <span
        title={tooltip}
        aria-label={text}
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap font-semibold text-emerald-700 dark:text-emerald-300",
          size === "md" ? "text-xs" : "text-[11px]",
          className,
        )}
      >
        <CheckCircle2
          className={cn("shrink-0 text-emerald-600 dark:text-emerald-400", size === "md" ? "h-4 w-4" : "h-3.5 w-3.5")}
          strokeWidth={2}
          aria-hidden="true"
        />
        <span>{text}</span>
      </span>
    );
  }

  return (
    <span
      title={tooltip}
      aria-label={text}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
        size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]",
        className,
      )}
    >
      <CheckCircle2
        className={cn("shrink-0 text-emerald-600 dark:text-emerald-400", size === "md" ? "h-3.5 w-3.5" : "h-3 w-3")}
        strokeWidth={2.2}
        aria-hidden="true"
      />
      <span>{text}</span>
    </span>
  );
}
