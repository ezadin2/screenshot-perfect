import React, { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { ensureAutomatedAgreement } from "@/lib/agreements";
import { useI18n } from "@/lib/i18n";
import { validateHandover } from "@/lib/listing-validation";
import { toast } from "sonner";
import { btn, btnAccent, btnDanger, input } from "./parts";
import { compressPhoto } from "@/lib/photos";

export interface HandoverModalProps {
  booking?: any;
  bookingId?: string;
  stage: "check_in" | "check_out";
  itemTitle?: string;
  ownerName?: string;
  isOwner?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function HandoverModal({
  booking,
  bookingId,
  stage,
  itemTitle,
  ownerName,
  isOwner: _isOwner,
  onClose,
  onSuccess,
}: HandoverModalProps) {
  const { lang, tr } = useI18n();
  const isCheckIn = stage === "check_in";
  const bId = booking?.id || bookingId;
  const title = booking?.listing?.title || booking?.listing_title || itemTitle || tr("Rental item", "የኪራይ ዕቃ");

  const [passcode, setPasscode] = useState("");
  const [odometer, setOdometer] = useState<string>("");
  const [fuelLevel, setFuelLevel] = useState<string>("");
  const [conditionNotes, setConditionNotes] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [damageReported, setDamageReported] = useState(false);
  const [damageDescription, setDamageDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearErr = (field: string) =>
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const isVehicle =
    booking?.listing?.category_specs?.vehicle_type ||
    booking?.listing?.kind === "vehicle" ||
    booking?.category === "vehicles" ||
    booking?.kind === "vehicle" ||
    title.toLowerCase().includes("car") ||
    title.toLowerCase().includes("van") ||
    title.toLowerCase().includes("suv") ||
    title.toLowerCase().includes("toyota") ||
    title.toLowerCase().includes("vitz");

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const newUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        if (photos.length + newUrls.length >= 6) break;
        const compressed = await compressPhoto(file, 1000, 0.72, lang);
        newUrls.push(compressed);
      }
      setPhotos((prev) => [...prev, ...newUrls].slice(0, 6));
      clearErr("photos");
    } catch (err: any) {
      toast.error(err?.message || tr("Failed to process photo", "ፎቶውን ማዘጋጀት አልተቻለም"));
    } finally {
      e.target.value = "";
      setUploading(false);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const check = validateHandover(
      {
        stage,
        passcode,
        ...(odometer ? { odometer } : {}),
        ...(fuelLevel ? { fuelLevel } : {}),
        conditionNotes,
        photoCount: photos.length,
        damageReported,
        damageDescription,
      },
      lang,
    );
    setFieldErrors(check.errors);
    if (!check.valid) {
      toast.error(check.firstMessage || tr("Check the required inspection fields.", "እባክዎ የሚፈለጉትን የፍተሻ መረጃዎች ያረጋግጡ።"));
      return;
    }

    setSubmitting(true);
    try {
      if (isCheckIn) {
        await api.checkInHandover(bId, {
          passcode: passcode.trim(),
          ...(odometer ? { odometerReading: Number(odometer) } : {}),
          ...(fuelLevel ? { fuelLevelPercent: Number(fuelLevel) } : {}),
          conditionNotes: conditionNotes.trim(),
          photoUrls: photos,
        });
        let agreementGenerated = false;
        if (booking) {
          try {
            await ensureAutomatedAgreement({
              booking,
              ...(ownerName ? { ownerName } : {}),
              listingTitle: title,
            });
            agreementGenerated = true;
          } catch (agErr) {
            console.error("Automatic agreement generation error:", agErr);
          }
        }
        toast.success(tr("Rental confirmed & passcode verified!", "ኪራዩ ተረጋግጧል እና ሚስጥር ቁጥሩ ትክክል ነው!"), {
          description: agreementGenerated
            ? tr(
                "The rental agreement and verification QR code have been automatically generated for both parties.",
                "የኪራይ ውሉ እና የማረጋገጫ QR ኮዱ ለሁለቱም ወገኖች በራስ-ሰር ተዘጋጅተዋል።",
              )
            : tr(
                "Check-in succeeded, but the agreement could not be saved. Use Retry Agreement on this rental request.",
                "ርክክቡ ተሳክቷል፣ ነገር ግን ውሉን ማስቀመጥ አልተቻለም። በዚህ የኪራይ ጥያቄ ላይ 'ውሉን እንደገና ሞክር' የሚለውን ይጠቀሙ።",
              ),
        });
      } else {
        await api.checkOutHandover(bId, {
          ...(odometer ? { odometerReading: Number(odometer) } : {}),
          ...(fuelLevel ? { fuelLevelPercent: Number(fuelLevel) } : {}),
          conditionNotes: conditionNotes.trim(),
          photoUrls: photos,
          damageReported,
          ...(damageReported ? { damageDescription: damageDescription.trim() } : {}),
        });
        if (damageReported) {
          toast.warning(tr("Return inspection recorded with damage dispute", "የመመለሻ ፍተሻ ከጉዳት ቅሬታ ጋር ተመዝግቧል"), {
            description: tr(
              "Booking has transitioned to Disputed status for platform review.",
              "ኪራዩ ለመድረክ ግምገማ ወደ ክርክር ሁኔታ ተሸጋግሯል።",
            ),
          });
        } else {
          toast.success(tr("Return confirmed! Rental completed.", "መመለሱ ተረጋግጧል! ኪራዩ ተጠናቅቋል።"), {
            description: tr(
              "24-hour review window opened before financial settlement.",
              "ክፍያው ከመፈጸሙ በፊት የ 24 ሰዓት የግምገማ ጊዜ ተከፍቷል።",
            ),
          });
        }
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || tr("Handover submission failed", "የርክክብ መረጃ መላክ አልተቻለም"));
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting && !uploading) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, submitting, uploading]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting && !uploading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isCheckIn ? tr("Physical Handover Check-in", "የርክክብ መግቢያ ፍተሻ") : tr("Rental Return Check-out", "የኪራይ መመለሻ ፍተሻ")}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {isCheckIn ? tr("Check-in inspection", "የመግቢያ ፍተሻ") : tr("Return inspection", "የመመለሻ ፍተሻ")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-base font-bold text-foreground">
              {isCheckIn ? tr("Physical Handover Check-in", "የርክክብ መግቢያ ፍተሻ") : tr("Rental Return Check-out", "የኪራይ መመለሻ ፍተሻ")}
            </h3>
            <p className="truncate text-xs text-muted-foreground">{title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close modal", "መስኮቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs sm:px-6">
          {isCheckIn && (
            <div className="space-y-2 rounded-xl border border-accent/30 bg-accent-soft/45 p-4">
              <label className="block text-xs font-bold text-foreground">
                {tr("Renter 6-Digit Check-in Passcode", "የተከራዩ ባለ 6-አሃዝ የመረከቢያ ሚስጥር ቁጥር")} <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value.replace(/\D/g, ""));
                  clearErr("passcode");
                }}
                placeholder="000000"
                className={
                  "w-full rounded-xl border bg-background px-4 py-2.5 text-center font-mono text-2xl font-bold tracking-[0.25em] text-accent focus:border-accent focus:outline-hidden " +
                  (fieldErrors["passcode"] ? "border-destructive" : "border-input")
                }
                required
              />
              {fieldErrors["passcode"] && <p className="text-xs font-medium text-destructive">{fieldErrors["passcode"]}</p>}
              <p className="text-[11px] text-muted-foreground">
                {tr(
                  "Ask the renter to read or display the 6-digit passcode from their FaydaRent hub.",
                  "ተከራዩ ከፋይዳሬንት ገጻቸው ላይ ያለውን ባለ 6-አሃዝ ሚስጥር ቁጥር እንዲያሳዩዎት ወይም እንዲነግሩዎት ይጠይቁ።",
                )}
              </p>
            </div>
          )}

          {isVehicle && (
            <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  {tr("Odometer Reading (km)", "የኦዶሜትር ንባብ (ኪ.ሜ)")}
                </label>
                <input
                  type="number"
                  min="0"
                  max="2000000"
                  value={odometer}
                  onChange={(e) => {
                    setOdometer(e.target.value);
                    clearErr("odometer");
                  }}
                  placeholder={tr("e.g. 45000", "ለምሳሌ 45000")}
                  className={input + " text-xs tabular-price" + (fieldErrors["odometer"] ? " border-destructive" : "")}
                />
                {fieldErrors["odometer"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["odometer"]}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  {tr("Fuel Level (%)", "የነዳጅ መጠን (%)")}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={fuelLevel}
                  onChange={(e) => {
                    setFuelLevel(e.target.value);
                    clearErr("fuelLevel");
                  }}
                  placeholder={tr("e.g. 90", "ለምሳሌ 90")}
                  className={input + " text-xs tabular-price" + (fieldErrors["fuelLevel"] ? " border-destructive" : "")}
                />
                {fieldErrors["fuelLevel"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["fuelLevel"]}</p>}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              {tr("Inspection & Condition Notes", "የፍተሻ እና የሁኔታ ማስታወሻዎች")} <span className="text-destructive">*</span>
            </label>
            <textarea
              rows={3}
              value={conditionNotes}
              onChange={(e) => {
                setConditionNotes(e.target.value);
                clearErr("conditionNotes");
              }}
              placeholder={
                isCheckIn
                  ? tr(
                      "Describe physical condition, existing marks, cleanliness, and accessories included...",
                      "አካላዊ ሁኔታውን፣ ነባር ምልክቶችን፣ ንጽህናውን እና የተካተቱ ዕቃዎችን ይግለጹ...",
                    )
                  : tr(
                      "Describe return condition, cleanliness, fuel level, and operational checks...",
                      "የመመለሻ ሁኔታውን፣ ንጽህናውን፣ የነዳጅ መጠኑን እና የአሰራር ፍተሻውን ይግለጹ...",
                    )
              }
              className={input + " h-auto py-2.5 text-xs" + (fieldErrors["conditionNotes"] ? " border-destructive" : "")}
              required
            />
            {fieldErrors["conditionNotes"] && <p className="mt-1 text-xs text-destructive">{fieldErrors["conditionNotes"]}</p>}
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-foreground">
                {tr(`Inspection Photos (${photos.length}/6)`, `የፍተሻ ፎቶዎች (${photos.length}/6)`)} <span className="text-destructive">*</span>
              </label>
              <span className="text-[11px] text-muted-foreground">{tr("Front, Rear, Sides, Interior", "ፊት፣ ኋላ፣ ጎኖች፣ ውስጥ")}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {photos.map((url, i) => (
                <div key={i} className="relative aspect-4/3 overflow-hidden rounded-lg border border-border bg-muted">
                  <img src={url} alt={tr(`Evidence ${i + 1}`, `ማስረጃ ${i + 1}`)} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label={tr(`Remove photo ${i + 1}`, `ፎቶ ${i + 1}ን አስወግድ`)}
                    className="absolute right-1.5 top-1.5 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-black"
                  >
                    {tr("Remove", "አስወግድ")}
                  </button>
                </div>
              ))}

              {photos.length < 6 && (
                <label
                  className={
                    "flex aspect-4/3 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed bg-muted/20 p-2 text-center text-muted-foreground transition-colors hover:border-accent hover:bg-accent-soft/30 " +
                    (fieldErrors["photos"] ? "border-destructive" : "border-input")
                  }
                >
                  <span className="text-xs font-semibold text-foreground">
                    {uploading ? tr("Compressing...", "በማመቻቸት ላይ...") : tr("+ Upload photo", "+ ፎቶ ጫን")}
                  </span>
                  <span className="mt-0.5 text-[10px] text-muted-foreground">{tr("JPG or PNG", "JPG ወይም PNG")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploading}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            {fieldErrors["photos"] && <p className="mt-1.5 text-xs text-destructive">{fieldErrors["photos"]}</p>}
          </div>

          {!isCheckIn && (
            <div className="space-y-2.5 rounded-xl border border-border bg-muted/30 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-semibold text-foreground">
                  {tr("Were any damages or discrepancies found?", "ምንም ጉዳት ወይም ልዩነት ተገኝቷል?")}
                </span>
                <input
                  type="checkbox"
                  checked={damageReported}
                  onChange={(e) => {
                    setDamageReported(e.target.checked);
                    clearErr("damageDescription");
                  }}
                  className="h-4 w-4 shrink-0 rounded accent-destructive"
                />
              </label>

              {damageReported && (
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <label className="block text-[11px] font-bold text-destructive">
                    {tr("Damage / Discrepancy Description", "የጉዳት / የልዩነት መግለጫ")} <span className="text-destructive">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={damageDescription}
                    onChange={(e) => {
                      setDamageDescription(e.target.value);
                      clearErr("damageDescription");
                    }}
                    placeholder={tr(
                      "Specify damages, dents, scratches, missing tools, or excess mileage...",
                      "ጉዳቶችን፣ መቧጨሮችን፣ የጎደሉ መሳሪያዎችን ወይም ተጨማሪ ኪሎ ሜትሮችን ይግለጹ...",
                    )}
                    className={input + " h-auto border-destructive/40 py-2 text-xs"}
                    required={damageReported}
                  />
                  {fieldErrors["damageDescription"] && (
                    <p className="text-xs text-destructive">{fieldErrors["damageDescription"]}</p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {tr(
                      "Reporting damage pauses automatic payout disbursement and security deposit refund pending admin review.",
                      "ጉዳት ማሳወቅ የአስተዳደር ግምገማ እስኪጠናቀቅ ድረስ ራስ-ሰር ክፍያ እና የዋስትና ተቀማጭ ተመላሽን ያቆማል።",
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <button type="button" onClick={onClose} disabled={submitting} className={btn}>
              {tr("Cancel", "ሰርዝ")}
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className={(damageReported ? btnDanger : btnAccent) + " px-4 font-bold whitespace-normal text-center"}
            >
              {submitting
                ? tr("Submitting evidence...", "ማስረጃ በመላክ ላይ...")
                : isCheckIn
                  ? tr("Verify Passcode & Activate Rental", "ሚስጥር ቁጥሩን አረጋግጥ እና ኪራዩን አስጀምር")
                  : damageReported
                    ? tr("Submit Return with Damage Dispute", "መመለሻውን ከጉዳት ቅሬታ ጋር ላክ")
                    : tr("Confirm Return & Complete Rental", "መመለሱን አረጋግጥ እና ኪራዩን አጠናቅቅ")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
