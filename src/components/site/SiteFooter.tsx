import { Link } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { Logo } from "./SiteHeader";

export function SiteFooter() {
  const { tr } = useI18n();
  return (
    <footer className="mt-0 border-t border-border/80 bg-card/90">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr]">
        <div className="space-y-3.5">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {tr(
              "A trust-first rental marketplace for Ethiopia. Independent platform; not affiliated with or endorsed by the National ID Program.",
              "ለኢትዮጵያ እምነትን ያስቀደመ የኪራይ ገበያ። ገለልተኛ መድረክ ሲሆን ከብሔራዊ መታወቂያ ፕሮግራም ጋር የተቆራኘ አይደለም።",
            )}
          </p>
        </div>
        <FooterCol
          title={tr("Explore", "ያስሱ")}
          links={[
            ["/rentals", tr("Find rentals", "ኪራዮችን ፈልግ")],
            ["/categories", tr("Categories", "ምድቦች")],
            ["/list-property", tr("List your property", "ንብረትዎን ያከራዩ")],
          ]}
        />
        <FooterCol
          title={tr("Trust", "እምነት እና ደህንነት")}
          links={[
            ["/safety", tr("Safety & verification", "ደህንነት እና ማረጋገጫ")],
            ["/verify", tr("Identity verification", "የማንነት ማረጋገጫ")],
            ["/how-it-works", tr("How it works", "አሰራሩ")],
          ]}
        />
        <FooterCol
          title={tr("Company", "ድርጅት")}
          links={[
            ["/legal", tr("Privacy & terms", "ግላዊነት እና ደንቦች")],
            ["/legal", tr("Help & contact", "እገዛ እና መገናኛ")],
          ]}
        />
      </div>
      <div className="border-t border-border/80 bg-muted/45">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>{tr("© 2026 FaydaRent · Addis Ababa, Ethiopia", "© 2026 ፋይዳሬንት · አዲስ አበባ፣ ኢትዮጵያ")}</span>
          <span>
            {tr(
              "Clear terms and identity-checked listings across Ethiopia.",
              "በመላው ኢትዮጵያ ግልጽ ውሎች እና ማንነታቸው የተረጋገጡ ዝርዝሮች።",
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-foreground uppercase">{title}</h4>
      <ul className="mt-4 space-y-2.5">
        {links.map(([to, label]) => (
          <li key={label}>
            <Link
              to={to}
              className="text-sm text-muted-foreground transition-colors duration-150 hover:text-accent hover:underline underline-offset-4"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
