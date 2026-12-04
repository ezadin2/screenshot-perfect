import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/signin")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" | undefined } => (s["mode"] === "signup" ? { mode: "signup" } : {}),
  head: () => ({
    meta: [
      { title: "Sign in or create an account — FaydaRent" },
      { name: "description", content: "Sign in to book rentals, manage your listings or administer the platform." },
      { property: "og:title", content: "Sign in — FaydaRent" },
      { property: "og:description", content: "Access your FaydaRent account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const f =
  "mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30";
const DEMOS = [
  { label: "Admin", desc: "Moderate listings & verifications", email: "admin@renta.demo", pw: "Admin123!" },
  { label: "Owner", desc: "Publish rentals & manage bookings", email: "owner@renta.demo", pw: "Owner123!" },
  { label: "Renter", desc: "Book rentals & sign agreements", email: "renter@renta.demo", pw: "Renter123!" },
];

function Page() {
  const { mode } = Route.useSearch();
  const signup = mode === "signup";
  const navigate = useNavigate();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"renter" | "owner">("renter");

  useEffect(() => { if (session) void navigate({ to: "/dashboard" }); }, [session, navigate]);

  const signIn = async (e: string, p: string) => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: e, password: p });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Signed in");
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!signup) return signIn(email, pw);
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email, password: pw,
      options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim().slice(0, 100), role } },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!data.session) toast.success("Check your email to confirm your account, then sign in.");
  };

  return (
    <PageShell>
      <div className="container-page grid max-w-5xl min-w-0 gap-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="rounded-xl border border-border bg-card p-5 shadow-card sm:p-9">
          <p className="text-xs font-semibold text-accent">FaydaRent account</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
            {signup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Browsing is always free — an account lets you book, list, and manage rentals.
          </p>
          <form className="mt-7 space-y-4" onSubmit={submit}>
            {signup && (
              <>
                <label className="block text-sm font-medium">
                  Full name
                  <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={f} />
                </label>
                <fieldset>
                  <legend className="text-sm font-medium">I want to</legend>
                  <div className="mt-1.5 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
                    {(["renter", "owner"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        aria-pressed={role === r}
                        className={`rounded-lg border p-3.5 text-left text-sm transition-colors ${
                          role === r ? "border-accent bg-accent-soft" : "border-input hover:bg-muted/50"
                        }`}
                      >
                        <p className="font-semibold text-foreground">{r === "renter" ? "Rent items" : "List my items"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {r === "renter" ? "Book homes, vehicles, equipment" : "Earn from property or fleet"}
                        </p>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            <label className="block text-sm font-medium">
              Email
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={f} />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} className={f} />
            </label>
            <Button type="submit" variant="accent" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {signup ? "Already have an account? " : "New here? "}
            <Link to="/signin" search={signup ? {} : { mode: "signup" }} className="font-semibold text-accent underline-offset-4 hover:underline">
              {signup ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>

        <aside className="self-start rounded-xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-display text-base font-semibold text-foreground">Demo accounts</h2>
          <p className="mt-1 text-xs text-muted-foreground">One click to sign in and explore each workspace.</p>
          <div className="mt-4 space-y-2.5">
            {DEMOS.map((d) => (
              <button
                key={d.email}
                disabled={busy}
                onClick={() => void signIn(d.email, d.pw)}
                className="flex w-full flex-col rounded-lg border border-border bg-background p-3.5 text-left transition-all duration-150 hover:border-accent/50 hover:bg-accent-soft/60 disabled:opacity-50"
              >
                <span className="font-display text-sm font-semibold text-foreground">{d.label}</span>
                <span className="mt-0.5 text-xs text-muted-foreground">{d.desc}</span>
                <span className="mt-1.5 font-mono text-[11px] text-muted-foreground">{d.email} · {d.pw}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
