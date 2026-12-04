import { createFileRoute, Link } from "@tanstack/react-router";
import { PageShell, PageHeading } from "@/components/site/PageShell";
import { VerificationBadge } from "@/components/site/VerificationBadge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/safety")({
  head: () => ({
    meta: [
      { title: "Safety & verification — FaydaRent" },
      { name: "description", content: "What FaydaRent verification badges mean, and how to rent safely in Ethiopia." },
      { property: "og:title", content: "Safety & verification — FaydaRent" },
      { property: "og:description", content: "Understand verification badges and avoid rental scams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { tr } = useI18n();
  return (
    <PageShell>
      <PageHeading
        eyebrow={tr("Safety", "ደህንነት")}
        title={tr("What our badges mean", "ባጆቻችን ምን ማለት ናቸው")}
        intro={tr("Know what's been checked — and what hasn't.", "ምን እንደተረጋገጠ እና ምን እንዳልተረጋገጠ ይወቁ።")}
      />
      <div className="container-page mt-12 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold">{tr("What each badge means", "እያንዳንዱ ባጅ ምን ማለት ነው")}</h2>
          <ul className="mt-5 space-y-3.5">
            {([
              ["verified", tr("Identity confirmed through an authorized Fayda check. Does not prove ownership.", "በተፈቀደ የፋይዳ ማረጋገጫ ማንነቱ ተረጋግጧል። ባለቤትነትን አያረጋግጥም።")],
              ["pending", tr("The person has started verification; the result isn't back yet.", "ግለሰቡ ማረጋገጫ ጀምሯል፤ ውጤቱ ገና አልተመለሰም።")],
              ["not_verified", tr("No identity check has been completed. Take extra care.", "ምንም የማንነት ማረጋገጫ አልተጠናቀቀም። ተጨማሪ ጥንቃቄ ያድርጉ።")],
              ["failed", tr("The identity check did not succeed. Be cautious.", "የማንነት ማረጋገጫው አልተሳካም። ይጠንቀቁ።")],
            ] as const).map(([s, d]) => (
              <li key={s} className="bento-card p-5">
                <VerificationBadge status={s} />
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-5">
          <div className="bento-card p-6">
            <h2 className="font-display text-lg font-bold text-foreground">{tr("Do", "ያድርጉ")}</h2>
            <ul className="mt-3.5 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-accent">
              <li>{tr("View the property in person before paying anything.", "ምንም ከመክፈልዎ በፊት ንብረቱን በአካል ይመልከቱ።")}</li>
              <li>{tr("Ask to see proof of ownership or agency authorization.", "የባለቤትነት ማረጋገጫ ወይም የውክልና ፈቃድ ለማየት ይጠይቁ።")}</li>
              <li>{tr("Put agreed terms in writing.", "የተስማሙባቸውን ውሎች በጽሑፍ ያስቀምጡ።")}</li>
              <li>{tr("Keep communication on FaydaRent where possible.", "በተቻለ መጠን ግንኙነትን በFaydaRent ላይ ያቆዩ።")}</li>
            </ul>
          </div>
          <div className="bento-card p-6">
            <h2 className="font-display text-lg font-bold text-destructive">{tr("Watch out for", "ይጠንቀቁ")}</h2>
            <ul className="mt-3.5 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-destructive/60">
              <li>{tr("Requests for a deposit before a viewing.", "ንብረቱን ከማየትዎ በፊት ተቀማጭ ገንዘብ የሚጠይቁ።")}</li>
              <li>{tr("Prices far below the neighborhood average.", "ከአካባቢው አማካይ ዋጋ በእጅጉ ያነሱ ዋጋዎች።")}</li>
              <li>{tr("Pressure to decide immediately.", "ወዲያውኑ እንዲወስኑ የሚደረግ ግፊት።")}</li>
              <li>{tr("Anyone asking for your Fayda OTP or ID number.", "የፋይዳ OTP ወይም የመታወቂያ ቁጥርዎን የሚጠይቅ ማንኛውም ሰው።")}</li>
            </ul>
          </div>
          <Button asChild variant="accent" size="lg">
            <Link to="/verify">{tr("See the verification flow", "የማረጋገጫ ሂደቱን ይመልከቱ")}</Link>
          </Button>
        </section>
      </div>
    </PageShell>
  );
}
