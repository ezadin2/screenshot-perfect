import type { Kind } from "./listings";

export type AppLanguage = "en" | "am";

export const MIN_LISTING_PHOTOS = 1;

export interface VehicleRequiredFields {
  make: string | null;
  model: string | null;
  year: number | null;
  seats: number | null;
}

/** Returns the required vehicle details that are blank or not numeric. */
export function missingVehicleRequiredFields(fields: VehicleRequiredFields): string[] {
  const missing: string[] = [];
  if (!fields.make?.trim()) missing.push("make");
  if (!fields.model?.trim()) missing.push("model");
  if (fields.year === null || !Number.isFinite(fields.year)) missing.push("year");
  if (fields.seats === null || !Number.isFinite(fields.seats)) missing.push("seats");
  return missing;
}

/** Contact phone is required on listing forms: blank or whitespace-only values are rejected. */
export function isContactPhoneProvided(value: string | null | undefined): boolean {
  return Boolean(value?.trim());
}

/** Ethiopian mobile numbers: 09XXXXXXXX, 07XXXXXXXX, or +2519/+2517 followed by 8 digits. Spaces and dashes are ignored. */
export function isValidEthiopianPhone(value: string | null | undefined): boolean {
  const v = (value ?? "").replace(/[\s-]/g, "");
  return /^(\+251|0)[79]\d{8}$/.test(v);
}

/** Checks that a listing has at least one uploaded or valid non-empty photo reference. */
export function hasListingPhotos(images: unknown): boolean {
  return Array.isArray(images) && images.some((i) => typeof i === "string" && i.trim().length > 0);
}

/** Basic email format check for sign-in, sign-up, and profile flows. */
export function isValidEmail(email: string | null | undefined): boolean {
  const v = (email ?? "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

/** Validates a legal or profile full name. */
export function validateFullName(name: string | null | undefined, lang: AppLanguage = "en"): string | null {
  const trimmed = (name ?? "").trim();
  if (trimmed.length < 2) {
    return lang === "am" ? "እባክዎ ሙሉ ስምዎን ያስገቡ (ቢያንስ 2 ፊደላት)።" : "Enter your full name (at least 2 characters).";
  }
  if (trimmed.length > 120) {
    return lang === "am" ? "ሙሉ ስም ከ 120 ፊደላት መብለጥ የለበትም።" : "Full name must be 120 characters or less.";
  }
  if (/^\d+$/.test(trimmed)) {
    return lang === "am" ? "እባክዎ ትክክለኛ ስም ያስገቡ።" : "Please enter a valid name.";
  }
  return null;
}

/** Validates authentication password requirements. */
export function validatePassword(
  password: string | null | undefined,
  mode: "signin" | "signup",
  lang: AppLanguage = "en",
): string | null {
  const pw = password ?? "";
  if (!pw) {
    return lang === "am" ? "እባክዎ የይለፍ ቃልዎን ያስገቡ።" : "Enter your password.";
  }
  if (mode === "signup" && pw.length < 8) {
    return lang === "am"
      ? "የይለፍ ቃል ቢያንስ 8 ፊደላት መሆን አለበት።"
      : "Password must be at least 8 characters.";
  }
  return null;
}

/** Sensible price bounds (ETB) per pricing unit. */
export const PRICE_LIMITS = {
  month: { min: 500, max: 1_000_000 },
  day: { min: 100, max: 200_000 },
} as const;

/** Returns an error message when the price is outside the allowed range for its unit, otherwise null. */
export function priceLimitError(
  price: number | null,
  unit: "month" | "day",
  lang: AppLanguage = "en",
): string | null {
  const { min, max } = PRICE_LIMITS[unit];
  if (price === null || !Number.isFinite(price)) {
    return lang === "am" ? "እባክዎ ዋጋ ያስገቡ።" : "Enter a price.";
  }
  if (price < min || price > max) {
    if (lang === "am") {
      const unitAm = unit === "month" ? "በወር" : "በቀን";
      return `${unitAm} ዋጋ ከ ${min.toLocaleString("en")} እስከ ${max.toLocaleString("en")} ብር መካከል መሆን አለበት።`;
    }
    return `Price per ${unit} must be between ${min.toLocaleString("en")} and ${max.toLocaleString("en")} ETB.`;
  }
  return null;
}

/** Only available, approved listings that aren't already featured can be featured. */
export function canFeatureListing(l: { status: string; premium?: boolean | null; available?: boolean | null }): boolean {
  return l.status === "approved" && !l.premium && l.available !== false;
}

/** Renter-facing search hides listings the owner has marked unavailable. */
export function isPubliclyAvailable(l: { available?: boolean | null }): boolean {
  return l.available !== false;
}

export interface ListingValidationInput {
  kind: Kind;
  photos: string[];
  category: string | null;
  neighborhood: string | null;
  title: string | null;
  description: string | null;
  price: number | null;
  contact_phone: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  size_sqm: number | null;
  min_term: number | null;
  make: string | null;
  brand: string | null;
  model: string | null;
  year: number | null;
  seats: number | null;
  mileage_limit: number | null;
}

export interface ValidationOutcome {
  valid: boolean;
  errors: Record<string, string>;
  firstStep: number;
  firstMessage: string | null;
}

/** Validates the full owner listing wizard for both draft saves and review submissions. */
export function validateListingForm(
  input: ListingValidationInput,
  mode: "draft" | "pending",
  lang: AppLanguage = "en",
): ValidationOutcome {
  const errors: Record<string, string> = {};
  let firstStep = 0;
  let firstMessage: string | null = null;
  const record = (field: string, step: number, msg: string) => {
    if (!errors[field]) errors[field] = msg;
    if (!firstMessage) {
      firstMessage = msg;
      firstStep = step;
    }
  };

  if (!hasListingPhotos(input.photos)) {
    record(
      "photos",
      0,
      lang === "am"
        ? "ቢያንስ 1 የዝርዝር ፎቶ መጫን አለብዎት።"
        : "Upload at least 1 photo of your listing before saving or submitting.",
    );
  }

  if (!input.category?.trim()) {
    record("category", 1, lang === "am" ? "እባክዎ ምድብ ይምረጡ።" : "Choose a listing category.");
  }

  const neighborhood = (input.neighborhood ?? "").trim();
  if (neighborhood.length < 2) {
    record(
      "neighborhood",
      1,
      lang === "am" ? "እባክዎ ሰፈር ወይም አካባቢ ያስገቡ (ቢያንስ 2 ፊደላት)።" : "Enter a neighborhood or location (at least 2 characters).",
    );
  } else if (neighborhood.length > 80) {
    record(
      "neighborhood",
      1,
      lang === "am" ? "የሰፈር ስም ከ 80 ፊደላት መብለጥ የለበትም።" : "Neighborhood must be 80 characters or less.",
    );
  }

  const title = (input.title ?? "").trim();
  if (title.length < 5) {
    record(
      "title",
      1,
      lang === "am" ? "ርዕሱ ቢያንስ 5 ፊደላት መሆን አለበት።" : "Enter a descriptive title (at least 5 characters).",
    );
  } else if (title.length > 120) {
    record(
      "title",
      1,
      lang === "am" ? "ርዕሱ ከ 120 ፊደላት መብለጥ የለበትም።" : "Title must be 120 characters or less.",
    );
  }

  const desc = (input.description ?? "").trim();
  if (mode === "pending" && desc.length < 20) {
    record(
      "description",
      1,
      lang === "am"
        ? "ለግምገማ ከመላክዎ በፊት ቢያንስ 20 ፊደላት ያለው ዝርዝር መግለጫ ያስገቡ።"
        : "Provide a detailed description (at least 20 characters) before submitting for review.",
    );
  } else if (desc.length > 2000) {
    record(
      "description",
      1,
      lang === "am" ? "መግለጫው ከ 2000 ፊደላት መብለጥ የለበትም።" : "Description must be 2000 characters or less.",
    );
  }

  const unit = input.kind === "property" ? "month" : "day";
  const pErr = priceLimitError(input.price, unit, lang);
  if (pErr) {
    record("price", 1, pErr);
  }

  if (!isContactPhoneProvided(input.contact_phone)) {
    record(
      "contact_phone",
      1,
      lang === "am" ? "የመገናኛ ስልክ ቁጥር ያስገቡ።" : "Enter a contact phone number before continuing.",
    );
  } else if (!isValidEthiopianPhone(input.contact_phone)) {
    record(
      "contact_phone",
      1,
      lang === "am"
        ? "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0912345678 ወይም 0712345678)።"
        : "Enter a valid Ethiopian phone number, e.g. 0912345678 or 0712345678.",
    );
  }

  if (input.kind === "property") {
    if (input.bedrooms !== null && (!Number.isFinite(input.bedrooms) || input.bedrooms < 0 || input.bedrooms > 50)) {
      record(
        "bedrooms",
        2,
        lang === "am" ? "የመኝታ ክፍሎች ብዛት ከ 0 እስከ 50 መሆን አለበት።" : "Bedrooms must be between 0 and 50.",
      );
    }
    if (input.bathrooms !== null && (!Number.isFinite(input.bathrooms) || input.bathrooms < 0 || input.bathrooms > 50)) {
      record(
        "bathrooms",
        2,
        lang === "am" ? "የመታጠቢያ ክፍሎች ብዛት ከ 0 እስከ 50 መሆን አለበት።" : "Bathrooms must be between 0 and 50.",
      );
    }
    if (input.size_sqm !== null && (!Number.isFinite(input.size_sqm) || input.size_sqm < 5 || input.size_sqm > 100_000)) {
      record(
        "size_sqm",
        2,
        lang === "am" ? "ስፋቱ ከ 5 እስከ 100,000 ካሬ ሜትር መሆን አለበት።" : "Area size must be between 5 and 100,000 m².",
      );
    }
    if (input.min_term !== null && (!Number.isFinite(input.min_term) || input.min_term < 1 || input.min_term > 60)) {
      record(
        "min_term",
        2,
        lang === "am" ? "ዝቅተኛው የኪራይ ጊዜ ከ 1 እስከ 60 ወራት መሆን አለበት።" : "Minimum term must be between 1 and 60 months.",
      );
    }
  } else if (input.kind === "vehicle") {
    const missing = missingVehicleRequiredFields({
      make: input.make,
      model: input.model,
      year: input.year,
      seats: input.seats,
    });
    const maxYear = new Date().getFullYear() + 1;
    if (missing.includes("make")) {
      record("make", 2, lang === "am" ? "የተሽከርካሪውን አምራች (Make) ያስገቡ።" : "Enter the vehicle make.");
    }
    if (missing.includes("model")) {
      record("model", 2, lang === "am" ? "የተሽከርካሪውን ሞዴል (Model) ያስገቡ።" : "Enter the vehicle model.");
    }
    if (missing.includes("year") || (input.year !== null && (input.year < 1980 || input.year > maxYear))) {
      record(
        "year",
        2,
        lang === "am"
          ? `የተመረተበት ዓመት ከ 1980 እስከ ${maxYear} መሆን አለበት።`
          : `Vehicle year must be between 1980 and ${maxYear}.`,
      );
    }
    if (missing.includes("seats") || (input.seats !== null && (input.seats < 1 || input.seats > 80))) {
      record(
        "seats",
        2,
        lang === "am" ? "የመቀመጫዎች ብዛት ከ 1 እስከ 80 መሆን አለበት።" : "Seats must be between 1 and 80.",
      );
    }
    if (input.mileage_limit !== null && (!Number.isFinite(input.mileage_limit) || input.mileage_limit < 10 || input.mileage_limit > 5000)) {
      record(
        "mileage_limit",
        2,
        lang === "am" ? "የቀን ኪሎ ሜትር ገደብ ከ 10 እስከ 5,000 ኪ.ሜ መሆን አለበት።" : "Daily mileage limit must be between 10 and 5,000 km.",
      );
    }
  } else if (input.kind === "equipment") {
    if (!input.brand?.trim() || input.brand.trim().length < 2) {
      record(
        "brand",
        2,
        lang === "am" ? "የመሳሪያውን አምራች/ብራንድ ያስገቡ።" : "Enter the equipment brand or manufacturer.",
      );
    }
    if (!input.model?.trim()) {
      record("model", 2, lang === "am" ? "የመሳሪያውን ሞዴል ያስገቡ።" : "Enter the equipment model.");
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstStep,
    firstMessage,
  };
}

export interface BookingValidationInput {
  renterName: string;
  phone: string;
  startDate: string;
  endDate: string;
  daily: boolean;
  months: number;
  minTerm: number;
  message?: string;
  hasOpenRequest?: boolean;
  hasConflict?: boolean;
  today?: string;
}

/** Validates a renter's booking submission. */
export function validateBookingRequest(
  input: BookingValidationInput,
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};
  const today = input.today ?? new Date().toISOString().slice(0, 10);

  const nameErr = validateFullName(input.renterName, lang);
  if (nameErr) errors["name"] = nameErr;

  if (!isContactPhoneProvided(input.phone)) {
    errors["phone"] = lang === "am" ? "የመገናኛ ስልክ ቁጥር ያስገቡ።" : "Enter your contact phone number.";
  } else if (!isValidEthiopianPhone(input.phone)) {
    errors["phone"] =
      lang === "am"
        ? "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0912345678 ወይም 0712345678)።"
        : "Enter a valid Ethiopian phone number, e.g. 09XX XXX XXX or 07XX XXX XXX.";
  }

  if (!input.startDate) {
    errors["startDate"] = lang === "am" ? "እባክዎ የመጀመሪያ ቀን ይምረጡ።" : "Choose a start date.";
  } else if (input.startDate < today) {
    errors["startDate"] = lang === "am" ? "የመጀመሪያ ቀን ካለፈው ቀን ቀድሞ መሆን አይችልም።" : "Start date cannot be in the past.";
  }

  if (input.daily) {
    if (!input.endDate) {
      errors["endDate"] = lang === "am" ? "እባክዎ የመጨረሻ ቀን ይምረጡ።" : "Choose an end date.";
    } else if (input.startDate && input.endDate < input.startDate) {
      errors["endDate"] =
        lang === "am" ? "የመጨረሻ ቀን ከመጀመሪያ ቀን ቀድሞ መሆን አይችልም።" : "End date cannot be earlier than start date.";
    } else if (input.startDate) {
      const days = Math.round((Date.parse(input.endDate) - Date.parse(input.startDate)) / 86400000) + 1;
      if (days > 365) {
        errors["endDate"] =
          lang === "am" ? "የዕለታዊ ኪራይ ቆይታ ከ 365 ቀናት መብለጥ የለበትም።" : "Daily rental duration cannot exceed 365 days.";
      }
    }
  } else {
    const min = Math.max(1, input.minTerm || 1);
    if (!Number.isFinite(input.months) || !Number.isInteger(input.months) || input.months < min || input.months > 60) {
      errors["months"] =
        lang === "am"
          ? `የወራት ብዛት ከ ${min} እስከ 60 ሙሉ ቁጥር መሆን አለበት።`
          : `Months must be a whole number between ${min} and 60.`;
    }
  }

  if (input.message && input.message.length > 500) {
    errors["message"] = lang === "am" ? "መልዕክቱ ከ 500 ፊደላት መብለጥ የለበትም።" : "Message must be 500 characters or less.";
  }

  if (input.hasOpenRequest) {
    errors["openRequest"] =
      lang === "am"
        ? "ለዚህ ንብረት አስቀድመው ክፍት የሆነ የኪራይ ጥያቄ አለዎት።"
        : "You already have an open request for this rental.";
  }

  if (input.hasConflict) {
    errors["conflict"] =
      lang === "am"
        ? "የመረጡት ቀናት ቀደም ብሎ ከተያዘ ኪራይ ጋር ይጋጫሉ።"
        : "Selected dates conflict with an existing reservation.";
  }

  const firstMessage = Object.values(errors)[0] ?? null;
  return { valid: Object.keys(errors).length === 0, errors, firstMessage };
}

/** Validates an owner's bank or Telebirr payout settlement account. */
export function validatePayoutAccount(
  input: { bankName: string; accountNumber: string; accountHolderName: string },
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};
  const acct = input.accountNumber.replace(/[\s-]/g, "");
  const isTelebirr = input.bankName.toLowerCase().includes("telebirr");

  if (!acct) {
    errors["accountNumber"] = lang === "am" ? "የባንክ ሂሳብ ወይም የቴሌብር ስልክ ቁጥር ያስገቡ።" : "Enter an account number or Telebirr phone.";
  } else if (isTelebirr) {
    if (!isValidEthiopianPhone(acct)) {
      errors["accountNumber"] =
        lang === "am"
          ? "ለቴሌብር ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911223344)።"
          : "Enter a valid Ethiopian mobile number for Telebirr (e.g. 0911223344).";
    }
  } else if (!/^\d{8,20}$/.test(acct)) {
    errors["accountNumber"] =
      lang === "am"
        ? "የባንክ ሂሳብ ቁጥር ከ 8 እስከ 20 አሃዞች መሆን አለበት።"
        : "Bank account number must be 8 to 20 digits.";
  }

  const holderErr = validateFullName(input.accountHolderName, lang);
  if (holderErr) {
    errors["accountHolderName"] =
      lang === "am"
        ? "የሂሳብ ባለቤት ሙሉ ስም (ከፋይዳ መታወቂያ ጋር የሚዛመድ) ያስገቡ።"
        : "Enter the account holder's full name matching your Fayda ID.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstMessage: Object.values(errors)[0] ?? null,
  };
}

/** Validates a manual payment transaction reference / receipt number. */
export function validatePaymentReference(ref: string | null | undefined, lang: AppLanguage = "en"): string | null {
  const cleaned = (ref ?? "").trim();
  if (!cleaned) {
    return lang === "am"
      ? "እባክዎ የግብይት መለያ ቁጥር ወይም ደረሰኝ ቁጥር ያስገቡ።"
      : "Provide the transaction reference or confirmation number.";
  }
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(cleaned)) {
    return lang === "am"
      ? "የግብይት መለያ ቁጥር ከ 4 እስከ 64 ፊደላት/ቁጥሮች መሆን አለበት (ያለ ክፍተት)።"
      : "Transaction reference must be 4 to 64 letters, numbers, dashes, or underscores.";
  }
  return null;
}

/** Validates offline payment recording by owners. */
export function validateOfflinePayment(
  input: { bookingId: string; amount: number | null; method: string; reference?: string },
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};
  if (!input.bookingId.trim()) {
    errors["booking"] = lang === "am" ? "ክፍያውን የሚመዘግቡበትን ኪራይ ይምረጡ።" : "Choose a rental to record this payment against.";
  }
  if (input.amount === null || !Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 10_000_000) {
    errors["amount"] =
      lang === "am" ? "ትክክለኛ የክፍያ መጠን ያስገቡ (ከ 1 እስከ 10,000,000 ብር)።" : "Enter a valid payment amount between 1 and 10,000,000 ETB.";
  }
  if (input.reference && input.reference.trim().length > 100) {
    errors["reference"] = lang === "am" ? "ማጣቀሻው ከ 100 ፊደላት መብለጥ የለበትም።" : "Reference must be 100 characters or less.";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstMessage: Object.values(errors)[0] ?? null,
  };
}

export interface HandoverValidationInput {
  stage: "check_in" | "check_out";
  passcode?: string;
  odometer?: string;
  fuelLevel?: string;
  conditionNotes: string;
  photoCount: number;
  damageReported?: boolean;
  damageDescription?: string;
}

/** Validates physical check-in and return check-out inspections. */
export function validateHandover(
  input: HandoverValidationInput,
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};

  if (input.stage === "check_in") {
    const code = (input.passcode ?? "").trim();
    if (!/^\d{6}$/.test(code)) {
      errors["passcode"] =
        lang === "am"
          ? "እባክዎ የ 6-አሃዝ የመረከቢያ ሚስጥር ቁጥር በትክክል ያስገቡ።"
          : "Enter the renter's exact 6-digit Check-in Passcode.";
    }
  }

  if (input.odometer !== undefined && input.odometer.trim() !== "") {
    const odo = Number(input.odometer);
    if (!Number.isFinite(odo) || odo < 0 || odo > 2_000_000) {
      errors["odometer"] =
        lang === "am" ? "የኦዶሜትር ንባብ ከ 0 እስከ 2,000,000 ኪ.ሜ መሆን አለበት።" : "Odometer reading must be between 0 and 2,000,000 km.";
    }
  }

  if (input.fuelLevel !== undefined && input.fuelLevel.trim() !== "") {
    const fuel = Number(input.fuelLevel);
    if (!Number.isFinite(fuel) || fuel < 0 || fuel > 100) {
      errors["fuelLevel"] =
        lang === "am" ? "የነዳጅ መጠን ከ 0% እስከ 100% መሆን አለበት።" : "Fuel level must be between 0% and 100%.";
    }
  }

  const notes = input.conditionNotes.trim();
  if (notes.length < 10) {
    errors["conditionNotes"] =
      lang === "am"
        ? "ቢያንስ 10 ፊደላት ያለው የፍተሻ ማስታወሻ ያስገቡ።"
        : "Provide condition inspection notes (at least 10 characters).";
  }

  if (input.photoCount < 1) {
    errors["photos"] =
      lang === "am"
        ? "ቢያንስ 1 የፍተሻ ፎቶ ይጫኑ።"
        : "Upload at least 1 inspection photo for digital evidence.";
  }

  if (input.stage === "check_out" && input.damageReported) {
    const dmg = (input.damageDescription ?? "").trim();
    if (dmg.length < 10) {
      errors["damageDescription"] =
        lang === "am"
          ? "ስለደረሰው ጉዳት ወይም ልዩነት ቢያንስ 10 ፊደላት ያለው መግለጫ ያስገቡ።"
          : "Describe the damage or discrepancies (at least 10 characters).";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstMessage: Object.values(errors)[0] ?? null,
  };
}

/** Validates formal escrow dispute submissions. */
export function validateDispute(
  input: { reason: string; details: string },
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};
  if (!input.reason.trim()) {
    errors["reason"] = lang === "am" ? "የቅሬታውን ምክንያት ይምረጡ።" : "Select a dispute reason.";
  }
  if (input.details.trim().length < 15) {
    errors["details"] =
      lang === "am"
        ? "ስለ ክስተቱ ቢያንስ 15 ፊደላት ያለው ዝርዝር ማብራሪያ ያስገቡ።"
        : "Provide a detailed factual explanation (at least 15 characters).";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstMessage: Object.values(errors)[0] ?? null,
  };
}

/** Validates review ratings and optional feedback text. */
export function validateReview(
  input: { rating: number; comment?: string },
  lang: AppLanguage = "en",
): string | null {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return lang === "am" ? "ከ 1 እስከ 5 ኮከብ ደረጃ ይምረጡ።" : "Select a rating between 1 and 5.";
  }
  const c = (input.comment ?? "").trim();
  if (c.length > 1000) {
    return lang === "am" ? "አስተያየቱ ከ 1000 ፊደላት መብለጥ የለበትም።" : "Review comment must be 1000 characters or less.";
  }
  return null;
}

/** Validates user support / report submissions. */
export function validateReport(
  input: { reason: string; details?: string },
  lang: AppLanguage = "en",
): { valid: boolean; errors: Record<string, string>; firstMessage: string | null } {
  const errors: Record<string, string> = {};
  const r = input.reason.trim();
  if (r.length < 3) {
    errors["reason"] =
      lang === "am" ? "አጭር ማጠቃለያ ያስገቡ (ቢያንስ 3 ፊደላት)።" : "Enter a short summary (at least 3 characters).";
  } else if (r.length > 200) {
    errors["reason"] = lang === "am" ? "ማጠቃለያው ከ 200 ፊደላት መብለጥ የለበትም።" : "Summary must be 200 characters or less.";
  }
  if (input.details && input.details.length > 2000) {
    errors["details"] = lang === "am" ? "ዝርዝሩ ከ 2000 ፊደላት መብለጥ የለበትም።" : "Details must be 2000 characters or less.";
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstMessage: Object.values(errors)[0] ?? null,
  };
}
