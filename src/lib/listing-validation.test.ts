import { describe, expect, it } from "vitest";
import {
  canFeatureListing,
  hasListingPhotos,
  isContactPhoneProvided,
  isPubliclyAvailable,
  isValidEmail,
  isValidEthiopianPhone,
  missingVehicleRequiredFields,
  priceLimitError,
  validateBookingRequest,
  validateDispute,
  validateFullName,
  validateHandover,
  validateListingForm,
  validatePassword,
  validatePaymentReference,
  validatePayoutAccount,
} from "./listing-validation";

const completeVehicle = { make: "Toyota", model: "RAV4", year: 2024, seats: 5 };

describe("required vehicle listing details", () => {
  it("requires a make", () => {
    expect(missingVehicleRequiredFields({ ...completeVehicle, make: "  " })).toEqual(["make"]);
  });

  it("requires a model", () => {
    expect(missingVehicleRequiredFields({ ...completeVehicle, model: "" })).toEqual(["model"]);
  });

  it("requires a year", () => {
    expect(missingVehicleRequiredFields({ ...completeVehicle, year: null })).toEqual(["year"]);
  });

  it("requires seats", () => {
    expect(missingVehicleRequiredFields({ ...completeVehicle, seats: null })).toEqual(["seats"]);
  });

  it("accepts all four details when provided", () => {
    expect(missingVehicleRequiredFields(completeVehicle)).toEqual([]);
  });
});

describe("isContactPhoneProvided", () => {
  it("rejects blank or whitespace-only phone", () => {
    expect(isContactPhoneProvided("")).toBe(false);
    expect(isContactPhoneProvided("   ")).toBe(false);
    expect(isContactPhoneProvided(null)).toBe(false);
  });
  it("accepts a phone number", () => {
    expect(isContactPhoneProvided("0912345678")).toBe(true);
  });
});

describe("isValidEthiopianPhone (OWN-02)", () => {
  it("rejects non-numbers like abc", () => expect(isValidEthiopianPhone("abc")).toBe(false));
  it("rejects too-short numbers", () => expect(isValidEthiopianPhone("09123")).toBe(false));
  it("accepts 09, 07, and +2519 numbers", () => {
    expect(isValidEthiopianPhone("0912345678")).toBe(true);
    expect(isValidEthiopianPhone("0712345678")).toBe(true);
    expect(isValidEthiopianPhone("+251 912 345 678")).toBe(true);
  });
});

describe("priceLimitError (OWN-03)", () => {
  it("rejects monthly rent below 500 ETB", () => expect(priceLimitError(499, "month")).not.toBeNull());
  it("rejects monthly rent above 1,000,000 ETB", () => expect(priceLimitError(1_000_001, "month")).not.toBeNull());
  it("rejects daily price above 200,000 ETB", () => expect(priceLimitError(200_001, "day")).not.toBeNull());
  it("accepts a normal daily price", () => expect(priceLimitError(3000, "day")).toBeNull());
});

describe("availability rules (OWN-04, OWN-07)", () => {
  it("hides unavailable listings from renters", () => expect(isPubliclyAvailable({ available: false })).toBe(false));
  it("cannot feature an unavailable listing", () =>
    expect(canFeatureListing({ status: "approved", premium: false, available: false })).toBe(false));
  it("can feature an available approved listing", () =>
    expect(canFeatureListing({ status: "approved", premium: false, available: true })).toBe(true));
});

const validListingBase = {
  kind: "property" as const,
  photos: ["data:image/jpeg;base64,/9j/4AAQ"],
  category: "apartment",
  neighborhood: "Bole",
  title: "Sunny 2-bedroom apartment near Atlas",
  description: "Spacious sunlit two bedroom apartment with backup power and secure parking.",
  price: 25000,
  contact_phone: "0912345678",
  bedrooms: 2,
  bathrooms: 1,
  size_sqm: 110,
  min_term: 3,
  make: null,
  brand: null,
  model: null,
  year: null,
  seats: null,
  mileage_limit: null,
};

describe("mandatory listing photo & wizard validation", () => {
  it("rejects empty photo arrays for both draft and pending", () => {
    expect(hasListingPhotos([])).toBe(false);
    const draft = validateListingForm({ ...validListingBase, photos: [] }, "draft");
    expect(draft.valid).toBe(false);
    expect(draft.errors["photos"]).toBeTruthy();
    expect(draft.firstStep).toBe(0);

    const pending = validateListingForm({ ...validListingBase, photos: [] }, "pending");
    expect(pending.valid).toBe(false);
    expect(pending.errors["photos"]).toBeTruthy();
  });

  it("enforces short title and description on pending submission", () => {
    const res = validateListingForm({ ...validListingBase, title: "Hi", description: "Short" }, "pending");
    expect(res.valid).toBe(false);
    expect(res.errors["title"]).toBeTruthy();
    expect(res.errors["description"]).toBeTruthy();
  });

  it("enforces equipment brand & model", () => {
    const res = validateListingForm(
      { ...validListingBase, kind: "equipment", category: "power", price: 3500, brand: "", model: "" },
      "pending",
    );
    expect(res.valid).toBe(false);
    expect(res.errors["brand"]).toBeTruthy();
    expect(res.errors["model"]).toBeTruthy();
    expect(res.firstStep).toBe(2);
  });

  it("accepts a complete listing with uploaded photos", () => {
    expect(validateListingForm(validListingBase, "pending").valid).toBe(true);
  });
});

describe("booking, auth, payout, handover, and dispute validations", () => {
  it("validates email, name, and password", () => {
    expect(isValidEmail("bad@")).toBe(false);
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(validateFullName("1234")).not.toBeNull();
    expect(validateFullName("Abebe Kebede")).toBeNull();
    expect(validatePassword("short", "signup")).not.toBeNull();
    expect(validatePassword("StrongPass1", "signup")).toBeNull();
  });

  it("validates booking dates, conflicts, and Ethiopian 07/09 phones", () => {
    const bad = validateBookingRequest({
      renterName: "A",
      phone: "0812345678",
      startDate: "2020-01-01",
      endDate: "2019-12-31",
      daily: true,
      months: 1,
      minTerm: 1,
      today: "2026-01-01",
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors["name"]).toBeTruthy();
    expect(bad.errors["phone"]).toBeTruthy();
    expect(bad.errors["startDate"]).toBeTruthy();
    expect(bad.errors["endDate"]).toBeTruthy();

    const ok = validateBookingRequest({
      renterName: "Selamawit Tesfaye",
      phone: "0712345678",
      startDate: "2026-06-01",
      endDate: "2026-06-05",
      daily: true,
      months: 1,
      minTerm: 1,
      today: "2026-05-01",
    });
    expect(ok.valid).toBe(true);
  });

  it("validates Telebirr vs bank payout accounts and payment references", () => {
    expect(
      validatePayoutAccount({ bankName: "Telebirr", accountNumber: "12345", accountHolderName: "Abebe Kebede" }).valid,
    ).toBe(false);
    expect(
      validatePayoutAccount({ bankName: "Telebirr", accountNumber: "0911223344", accountHolderName: "Abebe Kebede" }).valid,
    ).toBe(true);
    expect(
      validatePayoutAccount({
        bankName: "Commercial Bank of Ethiopia (CBE)",
        accountNumber: "1000123456789",
        accountHolderName: "Abebe Kebede",
      }).valid,
    ).toBe(true);
    expect(validatePaymentReference("ab")).not.toBeNull();
    expect(validatePaymentReference("FT2611928472")).toBeNull();
  });

  it("validates 6-digit handover passcode, metrics, photos, and disputes", () => {
    const badHandover = validateHandover({
      stage: "check_in",
      passcode: "123",
      odometer: "-5",
      fuelLevel: "120",
      conditionNotes: "ok",
      photoCount: 0,
    });
    expect(badHandover.valid).toBe(false);
    expect(badHandover.errors["passcode"]).toBeTruthy();
    expect(badHandover.errors["odometer"]).toBeTruthy();
    expect(badHandover.errors["fuelLevel"]).toBeTruthy();
    expect(badHandover.errors["conditionNotes"]).toBeTruthy();
    expect(badHandover.errors["photos"]).toBeTruthy();

    expect(
      validateHandover({
        stage: "check_in",
        passcode: "482910",
        odometer: "45000",
        fuelLevel: "85",
        conditionNotes: "Clean interior and exterior, all tires and lights checked.",
        photoCount: 2,
      }).valid,
    ).toBe(true);

    expect(validateDispute({ reason: "", details: "short" }).valid).toBe(false);
    expect(
      validateDispute({
        reason: "Asset Condition Discrepancy",
        details: "The generator fails to start under load and leaks oil.",
      }).valid,
    ).toBe(true);
  });
});
