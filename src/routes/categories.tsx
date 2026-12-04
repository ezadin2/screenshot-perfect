import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageShell, PageHeading } from "@/components/site/PageShell";
import { KINDS, categoriesFor, imageUrl, IMAGE_CHOICES } from "@/lib/listings";
import { publicListingsQuery } from "@/lib/queries";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "Rental categories — homes, vehicles & equipment | FaydaRent" },
      { name: "description", content: "Browse apartments, houses, cars, SUVs, vans, trucks, construction and event equipment for rent in Addis Ababa." },
      { property: "og:title", content: "Rental categories — FaydaRent" },
      { property: "og:description", content: "Homes, vehicles and equipment for rent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { tr, kindLabel, kindBlurbLoc, categoryLabelLoc, categoryBlurbLoc } = useI18n();
  const { data = [] } = useQuery(publicListingsQuery);
  return (
    <PageShell>
      <PageHeading
        eyebrow={tr("Categories", "ምድቦች")}
        title={tr("What are you looking for?", "ምን እየፈለጉ ነው?")}
        intro={tr("Homes, vehicles and equipment — all with transparent pricing and verified owners.", "ቤቶች፣ ተሽከርካሪዎች እና መሳሪያዎች — ሁሉም ግልጽ ዋጋ እና የተረጋገጡ ባለቤቶች ያላቸው።")}
      />
      <div className="container-page mt-12 space-y-16 pb-16">
        {KINDS.map((k) => (
          <section key={k.id}>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">{kindLabel(k.id)}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{kindBlurbLoc(k.id, k.blurb)}</p>
              </div>
              <Link
                to="/rentals"
                search={{ kind: k.id }}
                className="text-sm font-semibold text-accent underline-offset-4 hover:underline whitespace-nowrap"
              >
                {tr("Browse all →", "ሁሉንም ይመልከቱ →")}
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categoriesFor(k.id).map((c, i) => {
                const items = data.filter((l) => l.category === c.id);
                const img = items[0]?.images[0] ?? IMAGE_CHOICES[k.id][i % IMAGE_CHOICES[k.id].length]!;
                return (
                  <Link
                    key={c.id}
                    to="/rentals"
                    search={{ kind: k.id, category: c.id }}
                    className="bento-card group overflow-hidden hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-lift"
                  >
                    <div className="relative overflow-hidden bg-muted">
                      <img
                        src={imageUrl(img)}
                        referrerPolicy="no-referrer"
                        alt=""
                        loading="lazy"
                        className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute right-3 top-3 rounded-lg border border-white/20 bg-slate-950/55 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-md tabular-price">
                        {items.length}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="font-display text-base font-semibold text-foreground group-hover:text-accent transition-colors">{categoryLabelLoc(c.id, c.label)}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{categoryBlurbLoc(c.id, c.blurb)}</p>
                      <p className="mt-3 text-xs font-semibold text-accent tabular-price">
                        {items.length} {tr(items.length === 1 ? "listing" : "listings", "ዝርዝሮች")} →
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
