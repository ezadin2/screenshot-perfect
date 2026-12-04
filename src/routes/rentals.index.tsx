import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { publicListingsQuery } from "@/lib/queries";
import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List, SlidersHorizontal, X, Search, SearchX } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { ListingCard } from "@/components/site/ListingCard";
import { ListingCardSkeletonGrid } from "@/components/site/ListingCardSkeleton";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  AMENITIES_BY_KIND, CATEGORIES, filterListings, neighborhoodOptions,
  type Kind,
  type Category, type Filters, type Furnishing, type SortKey,
} from "@/lib/listings";
import { useI18n } from "@/lib/i18n";

const num = (v: unknown) => (v === undefined || v === "" || isNaN(Number(v)) ? undefined : Number(v));
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/rentals/")({
  validateSearch: (s: Record<string, unknown>): Filters => ({
    kind: (["property", "vehicle", "equipment"] as const).find((k) => k === s["kind"]),
    q: str(s["q"]),
    neighborhood: str(s["neighborhood"]),
    category: str(s["category"]) as Category | undefined,
    minPrice: num(s["minPrice"]),
    maxPrice: num(s["maxPrice"]),
    bedrooms: num(s["bedrooms"]),
    bathrooms: num(s["bathrooms"]),
    furnishing: str(s["furnishing"]) as Furnishing | undefined,
    minSize: num(s["minSize"]),
    amenities: Array.isArray(s["amenities"]) ? (s["amenities"] as string[]) : undefined,
    verifiedOnly: s["verifiedOnly"] === true || s["verifiedOnly"] === "true" ? true : undefined,
    reviewedOnly: s["reviewedOnly"] === true || s["reviewedOnly"] === "true" ? true : undefined,
    seats: num(s["seats"]),
    withOperator: s["withOperator"] === true || s["withOperator"] === "true" ? true : undefined,
    sort: str(s["sort"]) as SortKey | undefined,
  }),
  head: () => ({
    meta: [
      { title: "Find rentals in Addis Ababa — FaydaRent" },
      { name: "description", content: "Search apartments, houses, rooms and commercial spaces by neighborhood, price in ETB, bedrooms and verification status." },
      { property: "og:title", content: "Find rentals — FaydaRent" },
      { property: "og:description", content: "Filter Ethiopian rentals by price, size, amenities and verified owners." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RentalsPage,
});

const PAGE = 6;

function RentalsPage() {
  const { tr, kindLabel, categoryLabelLoc, neighborhoodLoc, amenityLabel } = useI18n();
  const f = Route.useSearch();
  const navigate = useNavigate({ from: "/rentals/" });
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [shown, setShown] = useState(PAGE);
  const { data: allListings = [], isPending, isError, refetch } = useQuery(publicListingsQuery);
  const results = useMemo(() => filterListings(allListings, f), [allListings, f]);
  // Reset paging whenever filters change (e.g. arriving from a "View all" link).
  const fKey = JSON.stringify(f);
  useEffect(() => setShown(PAGE), [fKey]);
  const set = (patch: Partial<Filters>) => {
    setShown(PAGE);
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  const furnishingLabel = (v: string) =>
    v === "furnished"
      ? tr("Furnished", "የተሟላ")
      : v === "semi-furnished"
        ? tr("Semi-furnished", "በከፊል የተሟላ")
        : v === "unfurnished"
          ? tr("Unfurnished", "ያልተሟላ")
          : v;

  const chips: [string, Partial<Filters>][] = [];
  if (f.q) chips.push([`“${f.q}”`, { q: undefined }]);
  if (f.neighborhood) chips.push([neighborhoodLoc(f.neighborhood), { neighborhood: undefined }]);
  if (f.kind && !f.category) chips.push([kindLabel(f.kind), { kind: undefined }]);
  if (f.category) chips.push([categoryLabelLoc(f.category, CATEGORIES.find((c) => c.id === f.category)?.label ?? f.category), { category: undefined }]);
  if (f.minPrice != null) chips.push([`${tr("Min ETB", "ዝቅተኛ ብር")} ${f.minPrice.toLocaleString()}`, { minPrice: undefined }]);
  if (f.maxPrice != null) chips.push([`${tr("Max ETB", "ከፍተኛ ብር")} ${f.maxPrice.toLocaleString()}`, { maxPrice: undefined }]);
  if (f.bedrooms) chips.push([`${f.bedrooms}+ ${tr("beds", "መኝታዎች")}`, { bedrooms: undefined }]);
  if (f.bathrooms) chips.push([`${f.bathrooms}+ ${tr("baths", "መታጠቢያዎች")}`, { bathrooms: undefined }]);
  if (f.furnishing) chips.push([furnishingLabel(f.furnishing), { furnishing: undefined }]);
  if (f.minSize) chips.push([`${f.minSize}+ m²`, { minSize: undefined }]);
  f.amenities?.forEach((a) => chips.push([amenityLabel(a), { amenities: f.amenities?.filter((x) => x !== a) }]));
  if (f.seats) chips.push([`${f.seats}+ ${tr("seats", "መቀመጫዎች")}`, { seats: undefined }]);
  if (f.withOperator) chips.push([tr("With driver/operator", "ከሹፌር/ኦፕሬተር ጋር"), { withOperator: undefined }]);
  if (f.verifiedOnly) chips.push([tr("Verified owner", "የተረጋገጠ ባለቤት"), { verifiedOnly: undefined }]);
  if (f.reviewedOnly) chips.push([tr("Reviewed listing", "ግምገማ ያለው ዝርዝር"), { reviewedOnly: undefined }]);

  return (
    <PageShell>
      <div className="border-b border-border/80 bg-secondary">
        <form
          className="container-page grid min-w-0 gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_14rem_auto]"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            set({ q: String(data.get("q") ?? "").trim() || undefined });
          }}
        >
          <input
            name="q"
            key={f.q ?? ""}
            defaultValue={f.q}
            placeholder={tr("Search houses, rooms, cars, equipment…", "ቤቶችን፣ ክፍሎችን፣ መኪናዎችን እና መሳሪያዎችን ይፈልጉ…")}
            className="h-11 min-w-0 w-full rounded-xl border border-input bg-background px-4 text-sm text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            aria-label={tr("Search rentals", "ኪራዮችን ይፈልጉ")}
          />
          <select
            value={f.neighborhood ?? ""}
            onChange={(e) => set({ neighborhood: e.target.value || undefined })}
            className="h-11 min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            aria-label={tr("Neighborhood", "ሰፈር")}
          >
            <option value="">{tr("All neighborhoods", "ሁሉም ሰፈሮች")}</option>
            {neighborhoodOptions(allListings).map((n) => (
              <option key={n} value={n}>{neighborhoodLoc(n)}</option>
            ))}
          </select>
          <Button type="submit" variant="accent" className="h-11 rounded-xl px-5">
            <Search className="h-4 w-4" />
            {tr("Search", "ፈልግ")}
          </Button>
        </form>
      </div>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside
          aria-label={tr("Rental filters", "የኪራይ ማጣሪያዎች")}
          className="sticky top-24 hidden max-h-[calc(100dvh-6rem)] min-w-0 self-start overflow-y-auto overscroll-contain lg:block"
        >
          <div className="border-b border-border/80 px-5 py-3.5">
            <h2 className="font-mono text-xs font-semibold tracking-wider text-foreground uppercase">{tr("Filters", "ማጣሪያዎች")}</h2>
          </div>
          <div className="p-5">
            <FilterPanel f={f} set={set} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">{tr("Marketplace", "ገበያ")}</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight tabular-price">
                {isPending
                  ? tr("Loading rentals…", "ኪራዮች በመጫን ላይ…")
                  : `${results.length} ${tr(results.length === 1 ? "listing" : "listings", "ዝርዝሮች")}`}
              </h1>
            </div>
            <div className="flex min-w-0 items-center gap-2.5">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="shrink-0 lg:hidden">
                    <SlidersHorizontal className="h-4 w-4" /> {tr("Filters", "ማጣሪያዎች")}
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>{tr("Filters", "ማጣሪያዎች")}</SheetTitle>
                  </SheetHeader>
                  <div className="px-4 pb-6">
                    <FilterPanel f={f} set={set} />
                  </div>
                </SheetContent>
              </Sheet>
              <select
                value={f.sort ?? "newest"}
                onChange={(e) => set({ sort: e.target.value as SortKey })}
                className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30 sm:flex-none"
                aria-label={tr("Sort", "ቅደም ተከተል")}
              >
                <option value="newest">{tr("Newest first", "አዲሶቹ መጀመሪያ")}</option>
                <option value="price_asc">{tr("Price: low to high", "ዋጋ፡ ከዝቅተኛ ወደ ከፍተኛ")}</option>
                <option value="price_desc">{tr("Price: high to low", "ዋጋ፡ ከከፍተኛ ወደ ዝቅተኛ")}</option>
              </select>
              <div className="flex shrink-0 rounded-lg border border-input bg-card p-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setLayout("grid")}
                  title={tr("Grid view", "የፍርግርግ እይታ")}
                  aria-label={tr("Grid view", "የፍርግርግ እይታ")}
                  aria-pressed={layout === "grid"}
                  className={`h-8 w-8 rounded-md ${layout === "grid" ? "bg-secondary text-accent" : "text-muted-foreground"}`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setLayout("list")}
                  title={tr("List view", "የዝርዝር እይታ")}
                  aria-label={tr("List view", "የዝርዝር እይታ")}
                  aria-pressed={layout === "list"}
                  className={`h-8 w-8 rounded-md ${layout === "list" ? "bg-secondary text-accent" : "text-muted-foreground"}`}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map(([label, patch]) => (
                <button
                  type="button"
                  key={label}
                  onClick={() => set(patch)}
                  aria-label={`${tr("Remove filter", "ማጣሪያውን አስወግድ")} ${label}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-3 py-1.5 text-xs font-semibold capitalize text-accent transition-colors hover:bg-accent/15"
                >
                  <span className="min-w-0 break-words">{label}</span>
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              ))}
              <Link to="/rentals" className="ml-1 text-xs font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground">
                {tr("Clear all", "ሁሉንም አጽዳ")}
              </Link>
            </div>
          )}

          {isPending ? (
            <ListingCardSkeletonGrid layout={layout} count={PAGE} />
          ) : isError ? (
            <div className="mt-8 rounded-xl border border-dashed border-border bg-card p-12 text-center">
              <h2 className="text-lg font-semibold">{tr("Couldn't load rentals", "ኪራዮችን መጫን አልተቻለም")}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{tr("The server didn't respond in time. Please try again.", "አገልጋዩ በወቅቱ ምላሽ አልሰጠም። እባክዎ እንደገና ይሞክሩ።")}</p>
              <Button variant="outline" className="mt-5" onClick={() => void refetch()}>
                {tr("Try again", "እንደገና ሞክር")}
              </Button>
            </div>
          ) : results.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-border bg-card p-12 text-center">
              <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
              <h2 className="mt-4 text-lg font-semibold">{tr("No rentals match these filters", "ከእነዚህ ማጣሪያዎች ጋር የሚዛመድ ኪራይ የለም")}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{tr("Try widening your price range or removing a filter.", "የዋጋ ክልልዎን ለማስፋት ወይም ማጣሪያ ለማስወገድ ይሞክሩ።")}</p>
              <Button asChild variant="outline" className="mt-5">
                <Link to="/rentals">{tr("Clear all filters", "ሁሉንም ማጣሪያዎች አጽዳ")}</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className={`mt-6 grid gap-6 ${layout === "grid" ? "sm:grid-cols-2 xl:grid-cols-3" : ""}`}>
                {results.slice(0, shown).map((l) => (
                  <ListingCard key={l.id} l={l} layout={layout} />
                ))}
              </div>
              {shown < results.length && (
                <div className="mt-10 text-center">
                  <Button variant="outline" size="lg" onClick={() => setShown((s) => s + PAGE)}>
                    {tr("Load more listings", "ተጨማሪ ዝርዝሮችን ጫን")}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}

function FilterPanel({ f, set }: { f: Filters; set: (p: Partial<Filters>) => void }) {
  const { tr, kindLabel, categoryLabelLoc, amenityLabel } = useI18n();
  const input =
    "h-9 min-w-0 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30";
  const toggleAmenity = (a: string) => {
    const cur = f.amenities ?? [];
    const next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a];
    set({ amenities: next.length ? next : undefined });
  };
  const kind = CATEGORIES.find((c) => c.id === f.category)?.kind ?? f.kind;
  const amenities = kind ? AMENITIES_BY_KIND[kind] : AMENITIES_BY_KIND.property;
  return (
    <div className="space-y-5 text-sm">
      <Group title={tr("Category", "ምድብ")}>
        <select
          value={f.category ?? (f.kind ? `kind:${f.kind}` : "")}
          onChange={(e) => {
            const v = e.target.value;
            const k = v.startsWith("kind:") ? (v.slice(5) as Kind) : CATEGORIES.find((c) => c.id === v)?.kind;
            set({
              category: (v && !v.startsWith("kind:") ? v : undefined) as Category | undefined,
              kind: k,
              ...(k && k !== "property" ? { bedrooms: undefined, bathrooms: undefined, furnishing: undefined, minSize: undefined, amenities: undefined } : {}),
              ...(k !== "vehicle" ? { seats: undefined } : {}),
            });
          }}
          className={input}
        >
          <option value="">{tr("All categories", "ሁሉም ምድቦች")}</option>
          {(["property", "vehicle", "equipment"] as const).map((k) => {
            const label = kindLabel(k);
            return (
              <optgroup key={k} label={label}>
                <option value={`kind:${k}`}>{tr(`All ${label.toLowerCase()}`, `ሁሉም ${label}`)}</option>
                {CATEGORIES.filter((c) => c.kind === k).map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryLabelLoc(c.id, c.label)}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </Group>
      <Group title={kind === "property" ? tr("Monthly rent (ETB)", "ወርሃዊ ኪራይ (ብር)") : kind ? tr("Daily price (ETB)", "ዕለታዊ ዋጋ (ብር)") : tr("Price (ETB)", "ዋጋ (ብር)")}>
        <div className="grid grid-cols-2 gap-2">
          <input
            key={`min${f.minPrice}`}
            defaultValue={f.minPrice}
            inputMode="numeric"
            placeholder={tr("Min", "ዝቅተኛ")}
            onBlur={(e) => set({ minPrice: num(e.target.value) })}
            className={input + " tabular-price"}
            aria-label={tr("Minimum price", "ዝቅተኛ ዋጋ")}
          />
          <input
            key={`max${f.maxPrice}`}
            defaultValue={f.maxPrice}
            inputMode="numeric"
            placeholder={tr("Max", "ከፍተኛ")}
            onBlur={(e) => set({ maxPrice: num(e.target.value) })}
            className={input + " tabular-price"}
            aria-label={tr("Maximum price", "ከፍተኛ ዋጋ")}
          />
        </div>
      </Group>
      {(!kind || kind === "property") && (
        <>
          <Group title={tr("Bedrooms", "መኝታ ቤቶች")}>
            <Pills value={f.bedrooms} options={[1, 2, 3, 4]} onChange={(v) => set({ bedrooms: v })} />
          </Group>
          <Group title={tr("Bathrooms", "መታጠቢያ ቤቶች")}>
            <Pills value={f.bathrooms} options={[1, 2, 3]} onChange={(v) => set({ bathrooms: v })} />
          </Group>
          <Group title={tr("Furnishing", "የቤት ዕቃ ሁኔታ")}>
            <select
              value={f.furnishing ?? ""}
              onChange={(e) => set({ furnishing: (e.target.value || undefined) as Furnishing | undefined })}
              className={input}
            >
              <option value="">{tr("Any", "ማንኛውም")}</option>
              <option value="furnished">{tr("Furnished", "የተሟላ")}</option>
              <option value="semi-furnished">{tr("Semi-furnished", "በከፊል የተሟላ")}</option>
              <option value="unfurnished">{tr("Unfurnished", "ያልተሟላ")}</option>
            </select>
          </Group>
          <Group title={tr("Minimum size (m²)", "ዝቅተኛ ስፋት (ካሬ ሜትር)")}>
            <input
              key={`sz${f.minSize}`}
              defaultValue={f.minSize}
              inputMode="numeric"
              placeholder={tr("e.g. 80", "ለምሳሌ 80")}
              onBlur={(e) => set({ minSize: num(e.target.value) })}
              className={input + " tabular-price"}
            />
          </Group>
          <Group title={tr("Amenities", "መገልገያዎች")}>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {amenities.map((a) => (
                <label key={a} className="flex cursor-pointer items-center gap-2 text-foreground/90">
                  <input
                    type="checkbox"
                    checked={f.amenities?.includes(a) ?? false}
                    onChange={() => toggleAmenity(a)}
                    className="h-4 w-4 rounded border-input accent-[var(--accent)]"
                  />
                  <span className="truncate">{amenityLabel(a)}</span>
                </label>
              ))}
            </div>
          </Group>
        </>
      )}
      {kind === "vehicle" && (
        <Group title={tr("Seats", "መቀመጫዎች")}>
          <Pills value={f.seats} options={[4, 7, 14]} onChange={(v) => set({ seats: v })} />
        </Group>
      )}
      {(kind === "vehicle" || kind === "equipment") && (
        <Group title={kind === "vehicle" ? tr("Driver", "ሹፌር") : tr("Operator", "ኦፕሬተር")}>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={!!f.withOperator}
              onChange={(e) => set({ withOperator: e.target.checked || undefined })}
              className="h-4 w-4 rounded border-input accent-[var(--accent)]"
            />
            {kind === "vehicle" ? tr("Driver included", "ከሹፌር ጋር") : tr("Operator included", "ከኦፕሬተር ጋር")}
          </label>
        </Group>
      )}
      <Group title={tr("Trust & verification", "እምነት እና ማረጋገጫ")}>
        <div className="space-y-2 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={!!f.verifiedOnly}
              onChange={(e) => set({ verifiedOnly: e.target.checked || undefined })}
              className="h-4 w-4 rounded border-input accent-[var(--accent)]"
            />
            {tr("ID-verified owner only", "መታወቂያው የተረጋገጠ ባለቤት ብቻ")}
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={!!f.reviewedOnly}
              onChange={(e) => set({ reviewedOnly: e.target.checked || undefined })}
              className="h-4 w-4 rounded border-input accent-[var(--accent)]"
            />
            {tr("Reviewed listings only", "ግምገማ ያላቸው ዝርዝሮች ብቻ")}
          </label>
        </div>
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 border-b border-border/70 pb-5 last:border-b-0 last:pb-0">
      <legend className="mb-2.5 text-xs font-semibold text-foreground">{title}</legend>
      {children}
    </fieldset>
  );
}

function Pills({ value, options, onChange }: { value?: number | undefined; options: number[]; onChange: (v?: number) => void }) {
  return (
    <div className="flex gap-1.5 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(value === o ? undefined : o)}
          aria-pressed={value === o}
          className={`h-8 flex-1 rounded-md text-xs font-semibold tabular-price transition-all duration-150 ${
            value === o ? "bg-card text-accent shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o}+
        </button>
      ))}
    </div>
  );
}
