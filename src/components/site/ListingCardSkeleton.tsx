import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Placeholder that mirrors ListingCard's real structure so the grid holds its
 * shape while rentals load, instead of showing a status message.
 */
export function ListingCardSkeleton({ layout = "grid" }: { layout?: "grid" | "list" }) {
  return (
    <article
      aria-hidden="true"
      className={cn(
        "bento-card flex min-w-0 flex-col overflow-hidden",
        layout === "list" && "sm:grid sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]",
      )}
    >
      <div className="aspect-[4/3] overflow-hidden bg-muted">
        <Skeleton className="h-full w-full rounded-none" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <Skeleton className="h-3.5 w-36" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex items-center gap-4 pt-0.5">
          <Skeleton className="h-3.5 w-12" />
          <Skeleton className="h-3.5 w-12" />
          <Skeleton className="h-3.5 w-14" />
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3.5">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeletonGrid({
  layout = "grid",
  count = 6,
}: {
  layout?: "grid" | "list";
  count?: number;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn("mt-6 grid gap-6", layout === "grid" && "sm:grid-cols-2 xl:grid-cols-3")}
    >
      <span className="sr-only">Loading rentals</span>
      {Array.from({ length: count }, (_, i) => (
        <ListingCardSkeleton key={i} layout={layout} />
      ))}
    </div>
  );
}
