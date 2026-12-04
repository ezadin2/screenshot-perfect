import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Children, Fragment, cloneElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  kicker,
  tone = "accent",
  featured = false,
}: {
  icon?: unknown;
  label: string;
  value: ReactNode;
  hint?: string | undefined;
  kicker?: string | undefined;
  tone?: "accent" | "warning" | "primary" | "destructive" | undefined;
  featured?: boolean | undefined;
}) {
  const accentLabel = {
    accent: "text-accent",
    warning: "text-warning",
    primary: "text-muted-foreground",
    destructive: "text-destructive",
  } as const;

  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border p-5 transition-all duration-200",
        featured
          ? "bento-dark shadow-lift"
          : "bento-card text-foreground hover:border-accent/40 hover:shadow-lift",
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p
          className={cn(
            "text-xs font-semibold tracking-wide",
            featured ? "text-primary-foreground/80" : "text-muted-foreground",
          )}
        >
          {label}
        </p>
        {kicker && (
          <span
            className={cn(
              "font-mono text-[11px] font-semibold",
              featured ? "text-accent" : accentLabel[tone],
            )}
          >
            {kicker}
          </span>
        )}
      </div>
      <p
        className={cn(
          "mt-3 truncate font-display text-2xl font-bold tracking-tight tabular-price sm:text-[1.75rem]",
          featured ? "text-primary-foreground" : tone === "destructive" ? "text-destructive" : "text-foreground",
        )}
      >
        {value}
      </p>
      {hint && (
        <p
          className={cn(
            "mt-2 truncate text-xs",
            featured ? "text-primary-foreground/75" : "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string | undefined;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section className={cn("workspace-panel overflow-hidden", className)}>
      <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1 sm:basis-56">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {subtitle && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{subtitle}</p>}
        </div>
        {action && <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">{action}</div>}
      </div>
      <div className="min-w-0 p-4 sm:p-6">{children}</div>
    </section>
  );
}

export function Empty({
  eyebrow,
  title,
  text,
  children,
}: {
  icon?: unknown;
  eyebrow?: string | undefined;
  title?: string | undefined;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/25 px-6 py-12 text-center">
      {eyebrow && (
        <p className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{eyebrow}</p>
      )}
      {title && (
        <p className={cn("font-display text-base font-semibold text-foreground", eyebrow && "mt-2")}>{title}</p>
      )}
      <p className={cn("max-w-md text-sm leading-relaxed text-muted-foreground", title || eyebrow ? "mt-1.5" : "")}>
        {text}
      </p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}

export function StarRow({ rating }: { rating: number; size?: number | undefined }) {
  const { tr } = useI18n();
  const clamped = Math.max(0, Math.min(5, Number(rating) || 0));
  const rounded = Math.round(clamped);
  return (
    <span className="inline-flex items-center gap-2" aria-label={tr(`${clamped} out of 5 rating`, `${clamped} ከ 5 ደረጃ`)}>
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-3.5 rounded-[2px] transition-colors",
              i <= rounded ? "bg-accent" : "bg-border",
            )}
          />
        ))}
      </span>
      <span className="font-mono text-xs font-semibold text-foreground tabular-price">{clamped.toFixed(1)} / 5</span>
    </span>
  );
}

const STATUS_TONE: Record<string, string> = {
  approved: "border-accent/25 bg-accent-soft text-accent",
  active: "border-accent/25 bg-accent-soft text-accent",
  verified: "border-accent/25 bg-accent-soft text-accent",
  accepted: "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  accepted_awaiting_payment: "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300 font-semibold",
  pending_admin_review: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300 font-semibold",
  rejected_by_admin: "border-destructive/30 bg-destructive/12 text-destructive font-semibold",
  pending_owner_approval: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300 font-semibold",
  declined_by_owner: "border-destructive/25 bg-destructive/10 text-destructive",
  payment_submitted: "border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold",
  payment_rejected: "border-destructive/30 bg-destructive/12 text-destructive font-semibold",
  confirmed: "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold",
  completed: "border-border bg-secondary text-foreground",
  resolved: "border-accent/25 bg-accent-soft text-accent",
  pending: "border-warning/30 bg-warning-soft text-foreground",
  shared: "border-warning/30 bg-warning-soft text-foreground",
  open: "border-warning/30 bg-warning-soft text-foreground",
  reviewing: "border-warning/30 bg-warning-soft text-foreground",
  draft: "border-border bg-muted text-muted-foreground",
  archived: "border-border bg-muted text-muted-foreground",
  not_verified: "border-border bg-muted text-muted-foreground",
  rejected: "border-destructive/25 bg-destructive/10 text-destructive",
  declined: "border-destructive/25 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
  suspended: "border-destructive/25 bg-destructive/10 text-destructive",
  failed: "border-destructive/25 bg-destructive/10 text-destructive",
  dismissed: "border-border bg-muted text-muted-foreground",
  hidden: "border-destructive/25 bg-destructive/10 text-destructive",
  disputed: "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-300",
};

export function Status({ s }: { s: string }) {
  const { statusLabel } = useI18n();
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize",
        STATUS_TONE[s] ?? "border-border bg-muted text-muted-foreground",
      )}
    >
      {statusLabel(s)}
    </span>
  );
}

/** Adds each column's heading to its cells so rows can stack as cards on phones. */
function labelRows(nodes: ReactNode, head: string[]): ReactNode {
  return Children.map(nodes, (row) => {
    if (!isValidElement(row)) return row;
    const el = row as ReactElement<{ children?: ReactNode }>;
    if (el.type === Fragment) return labelRows(el.props.children, head);
    if (el.type !== "tr") return row;
    let i = 0;
    const cells = Children.map(el.props.children, (cell) => {
      if (!isValidElement(cell) || cell.type !== "td") return cell;
      return cloneElement(cell as ReactElement<Record<string, unknown>>, { "data-label": head[i++] ?? "" });
    });
    return cloneElement(el, {}, cells);
  });
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  const { tr } = useI18n();
  const minWidth =
    head.length >= 5
      ? "sm:min-w-[60rem]"
      : head.length === 4
        ? "sm:min-w-[48rem]"
        : head.length === 3
          ? "sm:min-w-[40rem]"
          : "sm:min-w-[32rem]";
  return (
    <div className="-mx-4 -my-4 overflow-x-auto overscroll-x-contain sm:-mx-6 sm:-my-6" role="region" aria-label={tr("Scrollable table", "ማሸብለያ ሰንጠረዥ")} tabIndex={0}>
      <table className={cn("dash-table w-full text-sm tabular-price", minWidth)}>
        <thead className="border-b border-border bg-muted/45 text-left text-xs text-muted-foreground">
          <tr>
            {head.map((h, i) => (
              <th key={h + i} className="whitespace-nowrap px-5 py-3.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border [&>tr]:transition-colors [&>tr:hover]:bg-muted/35">
          {labelRows(children, head)}
        </tbody>
      </table>
    </div>
  );
}
export const td = "px-5 py-4 align-top";

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (next: number) => void;
}) {
  const { tr } = useI18n();
  if (totalPages <= 1) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
      <p className="tabular-price">
        {tr("Showing", "በማሳየት ላይ")} <span className="font-semibold text-foreground">{start}-{end}</span> {tr("of", "ከ")}{" "}
        <span className="font-semibold text-foreground">{totalItems}</span>
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className={btn}
        >
          {tr("Prev", "ቀዳሚ")}
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={p === page ? btnAccent : btn}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className={btn}
        >
          {tr("Next", "ቀጣይ")}
        </button>
      </div>
    </div>
  );
}

export function SkeletonPanel({ rows = 3 }: { rows?: number | undefined }) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-card">
      <div className="h-5 w-40 animate-pulse rounded-md bg-muted" />
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted/65" />
        ))}
      </div>
    </div>
  );
}

export const btn =
  "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:min-h-9";
export const btnAccent =
  "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:min-h-9";
export const btnDanger =
  "inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-destructive/30 bg-card px-3.5 py-1.5 text-xs font-semibold text-destructive transition-colors duration-150 hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:h-9 sm:min-h-9";
export const input =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-";
export const ago = (d: string) => {
  const s = (Date.now() - Date.parse(d)) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

/** Turns raw database/API errors into a plain message; never shows SQL or UUID internals. */
export function friendlyError(msg: string | null | undefined, lang: "en" | "am" = "en"): string {
  const m = (msg ?? "").trim();
  if (!m) return lang === "am" ? "የሆነ ስህተት ተከስቷል። እባክዎ እንደገና ይሞክሩ።" : "Something went wrong. Please try again.";
  if (/row-level security|permission denied/i.test(m)) {
    return lang === "am" ? "ይህን ለማድረግ ፈቃድ የለዎትም።" : "You don't have permission to do that.";
  }
  if (/uuid|syntax|violates|constraint|relation|column|PGRST|duplicate key|null value/i.test(m)) {
    return lang === "am"
      ? "ማስቀመጥ አልተቻለም። እባክዎ ዝርዝሮቹን ያረጋግጡ እና እንደገና ይሞክሩ።"
      : "We couldn't save that. Please check the details and try again.";
  }
  return m;
}

/** Runs a mutation, toasts the result, then refreshes every dashboard query. */
export function useAction() {
  const qc = useQueryClient();
  const { lang } = useI18n();
  return async (
    fn: () => PromiseLike<{ error?: { message: string } | null } | void | unknown>,
    ok: string,
  ) => {
    try {
      const res = await fn();
      if (res && typeof res === "object" && "error" in res && (res as { error?: { message?: string } | null }).error) {
        toast.error(friendlyError((res as { error?: { message?: string } | null }).error?.message, lang));
        return false;
      }
      toast.success(ok);
      await qc.invalidateQueries();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(friendlyError(msg, lang));
      return false;
    }
  };
}

/** Last N months as { key: "2026-05", label: "May" } buckets. */
export function monthBuckets(n = 6) {
  const out: { key: string; label: string }[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({
      key: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`,
      label: x.toLocaleString("en", { month: "short" }),
    });
  }
  return out;
}

export function seriesByMonth<T>(rows: T[], date: (r: T) => string, value: (r: T) => number = () => 1, n = 6) {
  return monthBuckets(n).map((b) => ({
    month: b.label,
    value: rows.filter((r) => date(r).startsWith(b.key)).reduce((s, r) => s + value(r), 0),
  }));
}

const tip = { contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 } };

export function TrendChart({ data, color = "var(--chart-1)" }: { data: { month: string; value: number }[]; color?: string }) {
  return (
    <div className="h-60 w-full min-w-0 sm:h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -16, right: 8, top: 8 }}>
          <defs>
            <linearGradient id={`g${color.replace(/\W/g, "")}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" allowDecimals={false} />
          <Tooltip {...tip} />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#g${color.replace(/\W/g, "")})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarsChart({ data, color = "var(--chart-1)" }: { data: { month: string; value: number }[]; color?: string }) {
  return (
    <div className="h-60 w-full min-w-0 sm:h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -8, right: 8, top: 8 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
          <Tooltip {...tip} />
          <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PIE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
export function DonutChart({ data }: { data: { name: string; value: number }[] }) {
  const { tr } = useI18n();
  const shown = data.filter((d) => d.value > 0);
  if (!shown.length) return <Empty text={tr("No breakdown data recorded yet.", "ገና የተመዘገበ የዝርዝር መረጃ የለም።")} />;
  return (
    <div className="flex min-w-0 flex-col items-center gap-5 sm:flex-row">
      <div className="h-44 w-44 shrink-0 sm:h-52 sm:w-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2}>
              {shown.map((_, i) => (
                <Cell key={i} fill={PIE[i % PIE.length]} />
              ))}
            </Pie>
            <Tooltip {...tip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="grid w-full min-w-0 flex-1 gap-2.5 text-sm">
        {shown.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-b-0 last:pb-0">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="h-3 w-1.5 shrink-0 rounded-xs" style={{ background: PIE[i % PIE.length] }} />
              <span className="truncate text-foreground">{d.name}</span>
            </span>
            <span className="font-mono font-semibold tabular-price text-foreground">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Notification feed shared by every role. */
export function NotificationsPanel({ limit }: { limit?: number | undefined }) {
  const act = useAction();
  const { tr, agoLoc } = useI18n();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data = [], isPending } = useQuery({
    queryKey: ["notifications", "list", limit],
    queryFn: async () => {
      let q = supabase.from("notifications").select("*").order("created_at", { ascending: false });
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  const unread = data.filter((n) => !n.read).map((n) => n.id);
  const visible = filter === "unread" ? data.filter((n) => !n.read) : data;
  return (
    <Panel
      title={tr("Notifications", "ማሳወቂያዎች")}
      subtitle={
        unread.length > 0
          ? tr(`${unread.length} unread update${unread.length === 1 ? "" : "s"}`, `${unread.length} ያልተነበቡ መልዕክቶች`)
          : tr("Activity feed", "የእንቅስቃሴ መዝገብ")
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                filter === "all" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("All", "ሁሉም")} ({data.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                filter === "unread" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr("Unread", "ያልተነበቡ")} ({unread.length})
            </button>
          </div>
          {unread.length > 0 && (
            <button
              type="button"
              className={btn}
              onClick={() =>
                void act(
                  () => supabase.from("notifications").update({ read: true }).in("id", unread),
                  tr("Marked as read", "እንደተነበቡ ምልክት ተደርጓል"),
                )
              }
            >
              {tr("Mark all read", "ሁሉንም የተነበቡ አድርግ")}
            </button>
          )}
        </div>
      }
    >
      {isPending ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-muted/60" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Empty
          eyebrow={filter === "unread" ? tr("No unread alerts", "ያልተነበቡ ማሳወቂያዎች የሉም") : tr("All caught up", "ሁሉንም አንብበዋል")}
          text={
            filter === "unread"
              ? tr(
                  "Every notification has been read. Switch to All to review past updates.",
                  "ሁሉም ማሳወቂያዎች ተነብበዋል። የቀድሞ መረጃዎችን ለማየት ወደ 'ሁሉም' ይቀይሩ።",
                )
              : tr(
                  "You have no new updates about your rentals, agreements, or payments.",
                  "ስለ ኪራዮችዎ፣ ውሎችዎ ወይም ክፍያዎችዎ አዲስ መረጃ የለም።",
                )
          }
        />
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {visible.map((n) => (
            <li
              key={n.id}
              className={cn(
                "flex flex-wrap items-start justify-between gap-3 py-4 transition-colors",
                !n.read && "-mx-4 bg-accent-soft/30 px-4 sm:-mx-6 sm:px-6",
              )}
            >
              <div className="min-w-0 flex-1 basis-56">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={cn("text-sm", n.read ? "font-medium text-foreground" : "font-semibold text-foreground")}>
                    {n.title}
                  </p>
                  {!n.read && (
                    <span className="rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                      {tr("New", "አዲስ")}
                    </span>
                  )}
                </div>
                {n.body && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{n.body}</p>}
              </div>
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-price">{agoLoc(n.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
