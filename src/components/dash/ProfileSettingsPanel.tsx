import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { isValidEthiopianPhone, validateFullName } from "@/lib/listing-validation";
import { IdentityVerifiedBadge } from "@/components/site/IdentityVerifiedBadge";
import { VerificationBadge } from "@/components/site/VerificationBadge";
import { Panel, btn, btnAccent, fmtDate, input, useAction } from "./parts";

export function ProfileSettingsPanel({ uid, allowBusiness = false }: { uid: string; allowBusiness?: boolean | undefined }) {
  const { email, verified, verificationStatus, refreshProfile } = useAuth();
  const { lang, tr, statusLabel } = useI18n();
  const act = useAction();
  const qc = useQueryClient();

  const { data: profile, isPending } = useQuery({
    queryKey: ["profile", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isBusiness, setIsBusiness] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setIsBusiness(Boolean(profile.is_business));
    setBusinessName(profile.business_name ?? "");
  }, [profile]);

  const clearErr = (field: string) =>
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const nameErr = validateFullName(trimmedName, lang);
    if (nameErr) errs["fullName"] = nameErr;

    if (trimmedPhone && !isValidEthiopianPhone(trimmedPhone)) {
      errs["phone"] = tr(
        "Enter a valid Ethiopian phone number, e.g. 0912345678 or 0712345678.",
        "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0912345678 ወይም 0712345678)።",
      );
    }

    if (allowBusiness && isBusiness && businessName.trim().length < 2) {
      errs["businessName"] = tr(
        "Enter your business or agency name (at least 2 characters).",
        "የድርጅትዎን ወይም የንግድዎን ስም ያስገቡ (ቢያንስ 2 ፊደላት)።",
      );
    }

    setFieldErrors(errs);
    const firstMsg = Object.values(errs)[0];
    if (firstMsg) {
      toast.error(firstMsg);
      return;
    }

    setSaving(true);
    const payload = {
      full_name: trimmedName,
      phone: trimmedPhone || null,
      ...(allowBusiness
        ? {
            is_business: isBusiness,
            business_name: isBusiness ? businessName.trim() : null,
          }
        : {}),
    };
    const ok = await act(
      () => supabase.from("profiles").update(payload).eq("id", uid),
      tr("Profile settings saved", "የመገለጫ ቅንብሮች ተቀምጠዋል"),
    );
    if (ok) {
      await refreshProfile();
      await qc.invalidateQueries({ queryKey: ["owner", "profile", uid] });
      await qc.invalidateQueries({ queryKey: ["profile", uid] });
    }
    setSaving(false);
  };

  const handlePasswordReset = async () => {
    const targetEmail = profile?.email || email;
    if (!targetEmail) {
      toast.error(tr("No email address associated with this account.", "ከዚህ መለያ ጋር የተያያዘ ኢሜይል የለም።"));
      return;
    }
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/signin`,
      });
      if (error) throw error;
      toast.success(tr("Password reset link sent", "የይለፍ ቃል መቀየሪያ መልዕክት ተልኳል"), {
        description: tr(
          `Check ${targetEmail} for instructions to set a new password.`,
          `አዲስ የይለፍ ቃል ለማዘጋጀት መመሪያዎችን ለማግኘት ${targetEmail}ን ይመልከቱ።`,
        ),
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : tr("Could not send password reset email.", "የይለፍ ቃል መቀየሪያ ኢሜይል መላክ አልተቻለም።"));
    } finally {
      setSendingReset(false);
    }
  };

  if (isPending) {
    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="h-80 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <Panel
        title={tr("Account details", "የመለያ ዝርዝሮች")}
        subtitle={tr("Personal information shown on agreements and verified interactions.", "በውሎች እና በተረጋገጡ ግንኙነቶች ላይ የሚታይ የግል መረጃ።")}
      >
        <form noValidate onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block min-w-0 text-sm font-medium text-foreground">
              <span className="text-xs font-semibold text-muted-foreground">
                {tr("Full legal name", "ሙሉ ህጋዊ ስም")} <span className="text-destructive">*</span>
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearErr("fullName");
                }}
                placeholder={tr("Your full name", "ሙሉ ስምዎ")}
                className={input + " mt-1.5" + (fieldErrors["fullName"] ? " border-destructive" : "")}
              />
              {fieldErrors["fullName"] && <span className="mt-1 block text-xs text-destructive">{fieldErrors["fullName"]}</span>}
            </label>

            <label className="block min-w-0 text-sm font-medium text-foreground">
              <span className="text-xs font-semibold text-muted-foreground">{tr("Phone number", "ስልክ ቁጥር")}</span>
              <input
                type="tel"
                maxLength={20}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearErr("phone");
                }}
                placeholder={tr("e.g. 0912345678", "ለምሳሌ 0912345678")}
                className={input + " mt-1.5 tabular-price" + (fieldErrors["phone"] ? " border-destructive" : "")}
              />
              {fieldErrors["phone"] && <span className="mt-1 block text-xs text-destructive">{fieldErrors["phone"]}</span>}
            </label>
          </div>

          <label className="block min-w-0 text-sm font-medium text-foreground">
            <span className="text-xs font-semibold text-muted-foreground">{tr("Email address", "ኢሜይል አድራሻ")}</span>
            <input
              type="email"
              disabled
              value={profile?.email || email || ""}
              className={input + " mt-1.5"}
            />
            <span className="mt-1.5 block text-xs text-muted-foreground">
              {tr("Account email is tied to your sign-in credentials.", "የመለያ ኢሜይል ከመግቢያ መረጃዎ ጋር የተያያዘ ነው።")}
            </span>
          </label>

          {allowBusiness && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={isBusiness}
                  onChange={(e) => {
                    setIsBusiness(e.target.checked);
                    clearErr("businessName");
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-accent"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">
                    {tr("Business or agency account", "የንግድ ወይም የኤጀንሲ መለያ")}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {tr(
                      "Display your company or property management name alongside listings and agreements.",
                      "የኩባንያዎን ወይም የንብረት አስተዳደር ስምዎን ከዝርዝሮች እና ውሎች ጎን ያሳዩ።",
                    )}
                  </span>
                </span>
              </label>

              {isBusiness && (
                <label className="block min-w-0 pt-1 text-sm font-medium text-foreground">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {tr("Business or agency name", "የንግድ ወይም የኤጀንሲ ስም")} <span className="text-destructive">*</span>
                  </span>
                  <input
                    type="text"
                    required={isBusiness}
                    maxLength={120}
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value);
                      clearErr("businessName");
                    }}
                    placeholder={tr("e.g. Addis Prime Properties PLC", "ለምሳሌ አዲስ ፕራይም ፕሮፐርቲስ ኃ.የተ.የግ.ማ")}
                    className={input + " mt-1.5" + (fieldErrors["businessName"] ? " border-destructive" : "")}
                  />
                  {fieldErrors["businessName"] && (
                    <span className="mt-1 block text-xs text-destructive">{fieldErrors["businessName"]}</span>
                  )}
                </label>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <button type="submit" disabled={saving} className={btnAccent + " px-5"}>
              {saving ? tr("Saving changes...", "ለውጦች በመቀመጥ ላይ...") : tr("Save profile changes", "የመገለጫ ለውጦችን አስቀምጥ")}
            </button>
          </div>
        </form>
      </Panel>

      <div className="min-w-0 space-y-6">
        <Panel title={tr("Identity & trust", "ማንነት እና እምነት")} subtitle={tr("Fayda National ID verification status", "የፋይዳ ብሔራዊ መታወቂያ ማረጋገጫ ሁኔታ")}>
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {verified ? tr("Fayda ID verified", "የፋይዳ መታወቂያ ተረጋግጧል") : tr("Verification incomplete", "ማረጋገጫ አልተጠናቀቀም")}
                  </p>
                  <IdentityVerifiedBadge verified={verified} size="sm" />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {verified
                    ? tr("Your identity is confirmed across agreements and listings.", "ማንነትዎ በውሎች እና በዝርዝሮች ላይ ተረጋግጧል።")
                    : tr("Complete verification to unlock full marketplace actions.", "ሙሉ የገበያ ቦታ አገልግሎቶችን ለመክፈት ማረጋገጫውን ያጠናቅቁ።")}
                </p>
              </div>
              <div>
                <VerificationBadge status={(profile?.verification_status ?? verificationStatus) as "not_verified"} />
              </div>
            </div>

            <dl className="divide-y divide-border rounded-xl border border-border text-sm">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <dt className="shrink-0 text-muted-foreground">{tr("Account status", "የመለያ ሁኔታ")}</dt>
                <dd className="font-semibold capitalize text-accent">{statusLabel(profile?.account_status ?? "active")}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <dt className="shrink-0 text-muted-foreground">{tr("Member since", "አባል የሆኑበት ቀን")}</dt>
                <dd className="min-w-0 text-right font-medium text-foreground tabular-price">{fmtDate(profile?.created_at)}</dd>
              </div>
            </dl>

            <Link to="/verify" className={(verified ? btn : btnAccent) + " h-auto w-full justify-center py-2.5 whitespace-normal text-center"}>
              <span>{verified ? tr("View verification details", "የማረጋገጫ ዝርዝሮችን ይመልከቱ") : tr("Start Fayda verification", "የፋይዳ ማረጋገጫ ይጀምሩ")}</span>
            </Link>
          </div>
        </Panel>

        <Panel title={tr("Security", "ደህንነት")} subtitle={tr("Manage sign-in credentials", "የመግቢያ መረጃዎችን ያስተዳድሩ")}>
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {tr("Send a secure password reset link to", "ደህንነቱ የተጠበቀ የይለፍ ቃል መቀየሪያ ሊንክ ወደ")}{" "}
              <span className="break-all font-medium text-foreground">{profile?.email || email}</span>
              {tr(".", " ይላኩ።")}
            </p>
            <button
              type="button"
              disabled={sendingReset}
              onClick={() => void handlePasswordReset()}
              className={btn + " h-auto w-full justify-center py-2.5 whitespace-normal text-center"}
            >
              <span>{sendingReset ? tr("Sending reset link...", "መቀየሪያ ሊንክ በመላክ ላይ...") : tr("Send password reset email", "የይለፍ ቃል መቀየሪያ ኢሜይል ላክ")}</span>
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
