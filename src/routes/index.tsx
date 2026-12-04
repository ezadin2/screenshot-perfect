import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Building2, Car, Check, ChevronDown, Home, MapPin, Search, ShieldCheck, SlidersHorizontal, Wrench } from "lucide-react";
import heroAsset from "@/assets/hero.jpg.asset.json";
import propertyAsset from "@/assets/p2.jpg.asset.json";
import vehicleAsset from "@/assets/v-van.jpg.asset.json";
import equipmentAsset from "@/assets/e-generator.jpg.asset.json";
import { PageShell } from "@/components/site/PageShell";
import { ListingCard } from "@/components/site/ListingCard";
import { ListingCardSkeletonGrid } from "@/components/site/ListingCardSkeleton";
import { Button } from "@/components/ui/button";
import { publicListingsQuery } from "@/lib/queries";
import { CATEGORIES, NEIGHBORHOODS, type Kind } from "@/lib/listings";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "FaydaRent — A better place to call home in Ethiopia" },
    { name: "description", content: "Find your next home, vehicle or equipment rental in Ethiopia. Explore real listings, transparent ETB prices and identity verification with FaydaRent." },
    { property: "og:title", content: "FaydaRent — Rentals, with peace of mind" },
    { property: "og:description", content: "Discover homes, vehicles and equipment across Ethiopia with transparent rental terms." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

function Index() {
  const { tr, kindLabel, neighborhoodLoc } = useI18n();
  const { data = [], isPending, isError, refetch } = useQuery(publicListingsQuery);
  const [active, setActive] = useState<"all" | Kind>("property");
  const featured = useMemo(() => [...data].filter(l => active === "all" || l.kind === active).sort((a,b) => Number(b.premium)-Number(a.premium)).slice(0,4),[data,active]);
  const portals = [
    {kind:"property" as const, image:propertyAsset.url, icon:Building2, label:tr("A place to call home", "የራስዎ የሚሉት ቤት"), sub:tr("Apartments, houses & rooms", "አፓርታማዎች፣ ቤቶች እና ክፍሎች")},
    {kind:"vehicle" as const, image:vehicleAsset.url, icon:Car, label:tr("Your next journey", "ቀጣዩ ጉዞዎ"), sub:tr("Cars, SUVs & vans", "መኪናዎች፣ SUVs እና ቫኖች")},
    {kind:"equipment" as const, image:equipmentAsset.url, icon:Wrench, label:tr("Built for your ambitions", "ለዓላማዎ የተዘጋጀ"), sub:tr("Equipment & machinery", "መሳሪያዎች እና ማሽነሪዎች")},
  ];
  return <PageShell>
    <Hero />
    <div className="border-b border-border bg-card">
      <div className="container-page grid grid-cols-1 gap-5 py-6 sm:grid-cols-3">
        {[
          [ShieldCheck,tr("Identity, not guesswork", "ማንነት፣ እንጂ ግምት አይደለም"),tr("Clear owner verification status", "ግልጽ የባለቤት ማረጋገጫ ሁኔታ")],
          [SlidersHorizontal,tr("The right fit for you", "ለእርስዎ ተስማሚ"),tr("Your neighborhood. Your budget.", "የእርስዎ ሰፈር። የእርስዎ በጀት።")],
          [Check,tr("No surprises", "ያልተጠበቀ ነገር የለም"),tr("Upfront prices and rental terms", "ግልጽ ዋጋዎች እና የኪራይ ውሎች")],
        ].map(([Icon,title,sub]) => { const I = Icon as typeof ShieldCheck; return <div key={String(title)} className="flex items-center gap-3 sm:justify-center"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><I size={19} strokeWidth={1.6}/></span><div><p className="text-xs font-semibold">{String(title)}</p><p className="mt-1 text-[11px] text-muted-foreground">{String(sub)}</p></div></div>; })}
      </div>
    </div>
    <section className="container-page market-section">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="section-kicker">{tr("Find your everyday extraordinary", "ልዩ የዕለት ተዕለትዎን ያግኙ")}</p><h2 className="section-title mt-2">{tr("A little closer to your next home.", "ወደ ቀጣዩ ቤትዎ ትንሽ ቀረብ።")}</h2><p className="mt-2 text-xs text-muted-foreground">{tr("Explore rentals that feel right, in the places you love.", "በሚወዷቸው ቦታዎች ተስማሚ ኪራዮችን ያስሱ።")}</p></div>
        <Button asChild variant="outline" size="sm"><Link to="/rentals" search={active === "all" ? {} : {kind:active}}>{tr("Explore all rentals", "ሁሉንም ኪራዮች ያስሱ")}<ArrowUpRight/></Link></Button>
      </div>
      <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Rental categories">
        {([{id:"property",label:tr("Homes", "ቤቶች"),icon:Home},{id:"vehicle",label:kindLabel("vehicle"),icon:Car},{id:"equipment",label:kindLabel("equipment"),icon:Wrench},{id:"all",label:tr("All rentals", "ሁሉም ኪራዮች"),icon:Building2}] as const).map(t => <Button key={t.id} variant={active === t.id ? "accent" : "outline"} size="sm" aria-pressed={active===t.id} onClick={()=>setActive(t.id)}><t.icon strokeWidth={1.6}/>{t.label}</Button>)}
      </div>
      {isPending ? <ListingCardSkeletonGrid count={4}/> : isError ? <div className="py-14 text-center"><p className="text-muted-foreground">{tr("We couldn’t load rentals right now.", "ኪራዮችን አሁን መጫን አልቻልንም።")}</p><Button variant="outline" onClick={()=>void refetch()} className="mt-4">{tr("Try again", "እንደገና ይሞክሩ")}</Button></div> : featured.length ? <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{featured.map(l=><ListingCard key={l.id} l={l}/>)}</div> : <p className="py-12 text-sm text-muted-foreground">{tr("No available rentals in this category yet.", "በዚህ ምድብ ገና ኪራዮች የሉም።")}</p>}
    </section>
    <section className="container-page market-section">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-kicker">{tr("More possibilities", "ተጨማሪ እድሎች")}</p><h2 className="section-title mt-2">{tr("Whatever’s next, find it here.", "ቀጣዩ ምንም ይሁን፣ እዚህ ያግኙት።")}</h2></div><Link to="/categories" className="flex items-center gap-2 text-xs font-semibold text-accent">{tr("All categories", "ሁሉም ምድቦች")}<ArrowRight size={15}/></Link></div>
      <div className="mt-6 grid gap-5 md:grid-cols-3">{portals.map(p=><Link key={p.kind} to="/rentals" search={{kind:p.kind}} className="category-tile"><img src={p.image} alt={p.sub} loading="lazy"/><div className="category-tile-content"><p className="mb-2 flex items-center gap-2 text-xs"><p.icon size={15}/>{p.sub}</p><div className="flex items-center justify-between gap-3"><h3 className="text-xl font-semibold">{p.label}</h3><ArrowUpRight size={22}/></div></div></Link>)}</div>
    </section>
    <section className="container-page market-section pb-10">
      <p className="section-kicker">{tr("Local places. New beginnings.", "አካባቢያዊ ቦታዎች። አዲስ ጅምሮች።")}</p><h2 className="section-title mt-2">{tr("Find your corner of Addis.", "የአዲስ አበባን ማዕዘንዎን ያግኙ።")}</h2>
      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-1 sm:grid-cols-3 lg:grid-cols-5">{NEIGHBORHOODS.map(n=><Link key={n} to="/rentals" search={{neighborhood:n}} className="group flex items-center justify-between gap-2 border-b border-border py-4 text-sm"><span className="flex items-center gap-2"><MapPin size={15} className="text-accent"/>{neighborhoodLoc(n)}</span><ArrowUpRight size={15} className="text-muted-foreground group-hover:text-accent"/></Link>)}</div>
    </section>
    <section className="mt-10 bg-primary text-primary-foreground"><div className="container-page flex flex-col items-start justify-between gap-6 py-12 sm:flex-row sm:items-center"><div><p className="text-xs text-champagne">{tr("For owners", "ለባለቤቶች")}</p><h2 className="mt-2 text-3xl font-semibold">{tr("Your space. Someone’s fresh start.", "የእርስዎ ቦታ። የአንድ ሰው አዲስ ጅምር።")}</h2><p className="mt-3 text-sm text-primary-foreground/75">{tr("Bring your rental to the right people.", "ኪራይዎን ወደ ትክክለኛው ሰዎች ያድርሱ።")}</p></div><Button asChild variant="secondary" size="lg"><Link to="/list-property">{tr("List your rental", "ኪራይዎን ያውጡ")}<ArrowUpRight/></Link></Button></div></section>
  </PageShell>;
}

function Hero() {
  const { tr, neighborhoodLoc, categoryLabelLoc } = useI18n();
  const navigate = useNavigate();
  const [location,setLocation] = useState(""); const [category,setCategory] = useState(""); const [budget,setBudget] = useState("");
  return <section className="market-hero"><img className="market-hero-photo" src={heroAsset.url} alt="Contemporary apartment building with balconies and landscaped gardens" fetchPriority="high"/><div className="container-page hero-content"><span className="hero-tag"><MapPin size={13}/>{tr("Rooted in Ethiopia. Made for you.", "በኢትዮጵያ የተመሰረተ። ለእርስዎ የተዘጋጀ።")}</span><h1 className="hero-title mt-6">FaydaRent<span className="text-champagne">.</span></h1><h2 className="mt-3 max-w-2xl text-3xl font-medium leading-tight text-hero-foreground sm:text-4xl">{tr("A better place to call home.", "ቤቴ ለማለት የተሻለ ቦታ።")}</h2><p className="mt-5 max-w-lg text-sm leading-7 text-hero-muted">{tr("From a fresh start to your forever neighborhood. Discover homes, vehicles and equipment — with peace of mind.", "ከአዲስ ጅምር እስከ ዘላቂ ሰፈርዎ። ቤቶችን፣ ተሽከርካሪዎችን እና መሳሪያዎችን በሰላም ያግኙ።")}</p>
    <form role="search" className="search-dock" onSubmit={e=>{e.preventDefault();const kind=CATEGORIES.find(c=>c.id===category)?.kind;void navigate({to:"/rentals",search:{...(location?{neighborhood:location}:{}),...(category?{category}:{}),...(kind?{kind}:{}),...(budget?{maxPrice:Number(budget)}:{})}});}}>
      <div className="search-field"><label htmlFor="hero-location"><MapPin size={14}/>{tr("LOCATION", "አካባቢ")}</label><select id="hero-location" value={location} onChange={e=>setLocation(e.target.value)}><option value="">{tr("Where do you want to live?", "የት መኖር ይፈልጋሉ?")}</option>{NEIGHBORHOODS.map(n=><option key={n} value={n}>{neighborhoodLoc(n)}</option>)}</select></div>
      <div className="search-field"><label htmlFor="hero-type"><Home size={14}/>{tr("RENTAL TYPE", "የኪራይ ዓይነት")}</label><select id="hero-type" value={category} onChange={e=>setCategory(e.target.value)}><option value="">{tr("All rental types", "ሁሉም የኪራይ ዓይነቶች")}</option>{CATEGORIES.map(c=><option key={c.id} value={c.id}>{categoryLabelLoc(c.id,c.label)}</option>)}</select></div>
      <div className="search-field"><label htmlFor="hero-budget"><SlidersHorizontal size={14}/>{tr("PRICE RANGE", "የዋጋ ክልል")}</label><select id="hero-budget" value={budget} onChange={e=>setBudget(e.target.value)}><option value="">{tr("Choose your budget", "በጀትዎን ይምረጡ")}</option>{[10000,25000,50000,100000].map(n=><option value={n} key={n}>Under ETB {n.toLocaleString()}</option>)}</select></div>
      <Button variant="accent" type="submit" className="h-full min-h-14 px-7"><Search size={18}/>{tr("Find my rental", "ኪራዬን ፈልግ")}</Button>
    </form><p className="mt-4 flex items-center gap-2 text-[11px] text-hero-muted"><ShieldCheck size={14}/>{tr("Real listings. Transparent terms. A more confident move.", "እውነተኛ ዝርዝሮች። ግልጽ ውሎች። በበለጠ እምነት ይንቀሳቀሱ።")}</p>
  </div></section>;
}
