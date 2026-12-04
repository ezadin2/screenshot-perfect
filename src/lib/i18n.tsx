import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppLanguage } from "./listing-validation";

export type { AppLanguage as Language };

const STORAGE_KEY = "faydarent.lang";

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  tr: (en: string, am: string) => string;
  kindLabel: (kind: string) => string;
  kindBlurbLoc: (kind: string, fallback?: string) => string;
  categoryLabelLoc: (id: string, fallback?: string) => string;
  categoryBlurbLoc: (id: string, fallback?: string) => string;
  neighborhoodLoc: (name: string) => string;
  amenityLabel: (name: string) => string;
  statusLabel: (status: string) => string;
  methodLabel: (method: string) => string;
  unitLabelLoc: (unit: string) => string;
  agoLoc: (dateStr: string) => string;
  roleLabel: (role: string) => string;
  reportKindLabel: (kind: string) => string;
  planLabel: (plan: string) => string;
}

const KIND_AM: Record<string, string> = {
  property: "ንብረቶች",
  vehicle: "ተሽከርካሪዎች",
  equipment: "መሳሪያዎች",
};

const KIND_BLURB_AM: Record<string, string> = {
  property: "አፓርታማዎች፣ ቤቶች፣ ክፍሎች እና ቢሮዎች",
  vehicle: "መኪናዎች፣ ኤስዩቪዎች፣ ቫኖች እና የጭነት መኪናዎች — ከሹፌር ጋር ወይም ያለ ሹፌር",
  equipment: "የግንባታ፣ የኃይል እና የዝግጅት መሳሪያዎች",
};

const CATEGORY_AM: Record<string, string> = {
  apartment: "አፓርታማዎች",
  house: "ቤቶች",
  room: "ክፍሎች እና የጋራ መኖሪያ",
  furnished: "የተሟሉ ቤቶች",
  commercial: "የንግድ ቦታዎች",
  car: "መኪናዎች",
  suv: "ኤስዩቪ እና 4x4",
  van: "ቫኖች እና ሚኒባሶች",
  truck: "የጭነት መኪናዎች",
  construction: "የግንባታ መሳሪያዎች",
  power: "የኃይል ማመንጫዎች",
  event: "የዝግጅት ዕቃዎች",
};

const CATEGORY_BLURB_AM: Record<string, string> = {
  apartment: "በከተማው ዙሪያ ያሉ ኮንዶሚኒየሞች እና አፓርታማዎች",
  house: "ቪላዎች፣ G+1 እና የቤተሰብ መኖሪያ ቤቶች",
  room: "ተመጣጣኝ ዋጋ ያላቸው ክፍሎች እና የጋራ መኖሪያዎች",
  furnished: "ለአጭር ወይም ለረጅም ቆይታ ዝግጁ የሆኑ የተሟሉ ቤቶች",
  commercial: "ቢሮዎች፣ ሱቆች እና ስቱዲዮዎች",
  car: "ኢኮኖሚ እና ዘመናዊ ሰዳን መኪናዎች",
  suv: "ለከተማ እና ለክልል ጉዞዎች",
  van: "ለቡድን ጉዞ እና ትራንስፖርት",
  truck: "ለጭነት እና ለቤት እቃ ማጓጓዣ",
  construction: "ኤክስካቫተሮች፣ ማደባለቂያዎች እና ሎደሮች",
  power: "ጀነሬተሮች እና የመብራት መሳሪያዎች",
  event: "ድንኳኖች፣ ወንበሮች እና የድምፅ መሳሪያዎች",
};

const NEIGHBORHOOD_AM: Record<string, string> = {
  Bole: "ቦሌ",
  CMC: "ሲኤምሲ (CMC)",
  Sarbet: "ሳርቤት",
  Kazanchis: "ካዛንቺስ",
  Summit: "ሰሚት",
  Ayat: "አያት",
  "Old Airport": "ኦልድ ኤርፖርት",
  Gerji: "ገርጂ",
  Megenagna: "መገናኛ",
  Piassa: "ፒያሳ",
};

const AMENITY_AM: Record<string, string> = {
  Parking: "መኪና ማቆሚያ",
  "Water tank": "የውሃ ታንከር",
  Generator: "ጀነሬተር",
  "Security guard": "የጥበቃ አገልግሎት",
  "Wi‑Fi": "ዋይፋይ",
  "Wi-Fi": "ዋይፋይ",
  Elevator: "ሊፍት",
  Garden: "የአትክልት ስፍራ",
  Balcony: "በረንዳ",
  "Air conditioning": "አየር ማቀዝቀዣ",
  GPS: "ጂፒኤስ",
  Insurance: "መድን",
  Bluetooth: "ብሉቱዝ",
  "Driver included": "ከሹፌር ጋር",
  "Operator included": "ከኦፕሬተር ጋር",
  Delivery: "ማድረስ",
  Transport: "ትራንስፖርት",
  Maintenance: "ጥገና",
  Setup: "ተከላ",
};

const STATUS_AM: Record<string, string> = {
  approved: "ጸድቋል",
  active: "ንቁ",
  verified: "ተረጋግጧል",
  provider_verified: "በአቅራቢ ተረጋግጧል",
  accepted: "ተቀባይነት አግኝቷል",
  accepted_awaiting_payment: "ክፍያ በመጠባበቅ ላይ",
  pending_admin_review: "በአስተዳደር ግምገማ ላይ",
  rejected_by_admin: "በአስተዳደር ውድቅ ተደርጓል",
  pending_owner_approval: "የባለቤት ውሳኔ በመጠባበቅ ላይ",
  declined_by_owner: "በባለቤት ውድቅ ተደርጓል",
  payment_submitted: "ክፍያ ተልኳል",
  payment_pending: "ክፍያ በመጠባበቅ ላይ",
  payment_rejected: "ክፍያ ውድቅ ተደርጓል",
  confirmed: "ተረጋግጧል",
  completed: "ተጠናቅቋል",
  resolved: "ተፈቷል",
  pending: "በመጠባበቅ ላይ",
  shared: "ተጋርቷል",
  open: "ክፍት",
  reviewing: "በግምገማ ላይ",
  draft: "ረቂቅ",
  archived: "ተቀምጧል",
  not_verified: "አልተረጋገጠም",
  rejected: "ውድቅ ተደርጓል",
  declined: "ውድቅ ተደርጓል",
  cancelled: "ተሰርዟል",
  Cancelled: "ተሰርዟል",
  suspended: "ታግዷል",
  failed: "አልተሳካም",
  dismissed: "ተዘግቷል",
  hidden: "ተደብቋል",
  disputed: "ክርክር ላይ",
  revoked: "ተሰርዟል",
  eligible: "ለመልቀቅ ዝግጁ",
  on_hold: "በእገዳ ላይ",
  disbursed: "ተላልፏል",
  transferred: "ተላልፏል",
  not_eligible: "ገና ብቁ አይደለም",
  valid: "ትክክለኛ",
  Valid: "ትክክለኛ",
  invalid: "ትክክለኛ ያልሆነ",
  Invalid: "ትክክለኛ ያልሆነ",
};

const METHOD_MAP: Record<string, { en: string; am: string }> = {
  cash: { en: "Cash", am: "ጥሬ ገንዘብ" },
  bank_transfer: { en: "Bank transfer", am: "የባንክ ዝውውር" },
  telebirr: { en: "Telebirr", am: "ቴሌብር" },
  cbe_birr: { en: "CBE Birr", am: "ሲቢኢ ብር" },
  cbe: { en: "CBE Birr", am: "ሲቢኢ ብር" },
  chapa: { en: "Chapa", am: "ቻፓ" },
  other: { en: "Other", am: "ሌላ" },
};

const UNIT_AM: Record<string, string> = {
  day: "ቀን",
  days: "ቀናት",
  month: "ወር",
  months: "ወራት",
  week: "ሳምንት",
  weeks: "ሳምንታት",
  hour: "ሰዓት",
  hours: "ሰዓታት",
};

const ROLE_AM: Record<string, string> = {
  renter: "ተከራይ",
  owner: "ባለቤት",
  admin: "አስተዳዳሪ",
};

const REPORT_KIND_AM: Record<string, string> = {
  support: "ድጋፍ",
  rental: "ኪራይ",
  dispute: "ክርክር",
  listing: "ዝርዝር",
};

const PLAN_MAP: Record<string, { en: string; am: string }> = {
  business_basic: { en: "Business Basic", am: "ቢዝነስ ቤዚክ" },
  business_pro: { en: "Business Pro", am: "ቢዝነስ ፕሮ" },
};

function formatAgo(dateStr: string, lang: AppLanguage): string {
  const s = (Date.now() - Date.parse(dateStr)) / 1000;
  if (!Number.isFinite(s) || s < 0) return lang === "am" ? "አሁን" : "just now";
  if (s < 3600) {
    const m = Math.max(1, Math.round(s / 60));
    return lang === "am" ? `ከ${m} ደቂቃ በፊት` : `${m}m ago`;
  }
  if (s < 86400) {
    const h = Math.round(s / 3600);
    return lang === "am" ? `ከ${h} ሰዓት በፊት` : `${h}h ago`;
  }
  const d = Math.round(s / 86400);
  return lang === "am" ? `ከ${d} ቀን በፊት` : `${d}d ago`;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "am" || saved === "en") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage access errors in restricted frames.
    }
  }, []);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
  };

  const value = useMemo<I18nContextValue>(() => {
    const tr = (en: string, am: string) => (lang === "am" ? am : en);
    const kindLabel = (kind: string) => {
      if (lang === "am" && KIND_AM[kind]) return KIND_AM[kind]!;
      return kind === "property" ? "Properties" : kind === "vehicle" ? "Vehicles" : kind === "equipment" ? "Equipment" : kind;
    };
    const kindBlurbLoc = (kind: string, fallback?: string) => {
      if (lang === "am" && KIND_BLURB_AM[kind]) return KIND_BLURB_AM[kind]!;
      return fallback ?? kind;
    };
    const categoryLabelLoc = (id: string, fallback?: string) => {
      if (lang === "am" && CATEGORY_AM[id]) return CATEGORY_AM[id]!;
      return fallback ?? id;
    };
    const categoryBlurbLoc = (id: string, fallback?: string) => {
      if (lang === "am" && CATEGORY_BLURB_AM[id]) return CATEGORY_BLURB_AM[id]!;
      return fallback ?? "";
    };
    const neighborhoodLoc = (name: string) => {
      if (lang === "am" && NEIGHBORHOOD_AM[name]) return NEIGHBORHOOD_AM[name]!;
      return name;
    };
    const amenityLabel = (name: string) => {
      if (lang === "am" && AMENITY_AM[name]) return AMENITY_AM[name]!;
      return name;
    };
    const statusLabel = (status: string) => {
      if (lang === "am" && STATUS_AM[status]) return STATUS_AM[status]!;
      return status.replace(/_/g, " ");
    };
    const methodLabel = (method: string) => {
      const key = method.toLowerCase();
      const entry = METHOD_MAP[key];
      if (entry) return lang === "am" ? entry.am : entry.en;
      return method.replace(/_/g, " ");
    };
    const unitLabelLoc = (unit: string) => {
      const key = unit.toLowerCase();
      if (lang === "am" && UNIT_AM[key]) return UNIT_AM[key]!;
      return unit;
    };
    const agoLoc = (dateStr: string) => formatAgo(dateStr, lang);
    const roleLabel = (role: string) => {
      const key = role.toLowerCase();
      if (lang === "am" && ROLE_AM[key]) return ROLE_AM[key]!;
      return role;
    };
    const reportKindLabel = (kind: string) => {
      const key = kind.toLowerCase();
      if (lang === "am" && REPORT_KIND_AM[key]) return REPORT_KIND_AM[key]!;
      return kind;
    };
    const planLabel = (plan: string) => {
      const entry = PLAN_MAP[plan];
      if (entry) return lang === "am" ? entry.am : entry.en;
      return plan.replace(/_/g, " ");
    };
    return {
      lang,
      setLang,
      toggleLang: () => setLang(lang === "en" ? "am" : "en"),
      tr,
      kindLabel,
      kindBlurbLoc,
      categoryLabelLoc,
      categoryBlurbLoc,
      neighborhoodLoc,
      amenityLabel,
      statusLabel,
      methodLabel,
      unitLabelLoc,
      agoLoc,
      roleLabel,
      reportKindLabel,
      planLabel,
    };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const FALLBACK: I18nContextValue = {
  lang: "en",
  setLang: () => undefined,
  toggleLang: () => undefined,
  tr: (en) => en,
  kindLabel: (k) => k,
  kindBlurbLoc: (k, fb) => fb ?? k,
  categoryLabelLoc: (id, fb) => fb ?? id,
  categoryBlurbLoc: (_id, fb) => fb ?? "",
  neighborhoodLoc: (n) => n,
  amenityLabel: (a) => a,
  statusLabel: (s) => s.replace(/_/g, " "),
  methodLabel: (m) => METHOD_MAP[m.toLowerCase()]?.en ?? m.replace(/_/g, " "),
  unitLabelLoc: (u) => u,
  agoLoc: (d) => formatAgo(d, "en"),
  roleLabel: (r) => r,
  reportKindLabel: (k) => k,
  planLabel: (p) => PLAN_MAP[p]?.en ?? p.replace(/_/g, " "),
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext) ?? FALLBACK;
}
