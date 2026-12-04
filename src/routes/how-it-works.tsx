import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHeading } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How FaydaRent works — for renters and owners" },
      { name: "description", content: "Discover, verify and agree: how renting and listing works on FaydaRent." },
      { property: "og:title", content: "How FaydaRent works" },
      { property: "og:description", content: "Discover, verify and agree on rentals in Ethiopia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { tr } = useI18n();
  const renterSteps = [
    tr("Search by area, price and type.", "በአካባቢ፣ በዋጋ እና በዓይነት ይፈልጉ።"),
    tr("Save and compare favorites.", "የሚወዷቸውን ያስቀምጡ እና ያወዳድሩ።"),
    tr("Check the owner's verification.", "የባለቤቱን ማንነት ማረጋገጫ ያረጋግጡ።"),
    tr("View before you pay.", "ከመክፈልዎ በፊት በአካል ይመልከቱ።"),
    tr("Sign the digital agreement.", "ዲጂታል ውሉን ይፈርሙ።"),
  ];
  const ownerSteps = [
    tr("Create an owner account and verify.", "የባለቤት መለያ ይፍጠሩ እና ማንነትዎን ያረጋግጡ።"),
    tr("Add photos, price and terms.", "ፎቶዎችን፣ ዋጋ እና ውሎችን ያክሉ።"),
    tr("We review it before it goes live.", "ከመታተሙ በፊት እንገመግመዋለን።"),
    tr("Answer requests and viewings.", "ለጥያቄዎች እና ለጉብኝት ቀጠሮዎች መልስ ይስጡ።"),
    tr("Send the agreement to your renter.", "ውሉን ለተከራይዎ ይላኩ።"),
  ];

  return (
    <PageShell>
      <PageHeading eyebrow={tr("How it works", "እንዴት እንደሚሰራ")} title={tr("Rent in five simple steps", "በአምስት ቀላል ደረጃዎች ይከራዩ")} />
      <div className="container-page mt-12 grid gap-8 md:grid-cols-2">
        {[
          [tr("For renters", "ለተከራዮች"), renterSteps, "/rentals", tr("Find a rental", "ኪራይ ይፈልጉ")],
          [tr("For owners & agents", "ለባለቤቶች እና ወኪሎች"), ownerSteps, "/list-property", tr("List a property", "ንብረት ያከራዩ")],
        ].map(([t, steps, to, cta], idx) => (
          <section key={idx} className="bento-card flex flex-col p-7 sm:p-8">
            <h2 className="text-xl font-bold">{t as string}</h2>
            <ol className="mt-6 flex-1 space-y-4">
              {(steps as string[]).map((s, i) => (
                <li key={i} className="flex items-start gap-3.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent-soft font-mono text-xs font-bold text-accent tabular-price">
                    0{i + 1}
                  </span>
                  <span className="pt-0.5 text-sm leading-relaxed text-foreground/90">{s}</span>
                </li>
              ))}
            </ol>
            <Button asChild variant="accent" className="mt-8 self-start">
              <Link to={to as string}>{cta as string}</Link>
            </Button>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
