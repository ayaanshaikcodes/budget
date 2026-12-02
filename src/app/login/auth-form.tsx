"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Segmented } from "@/components/ui/misc";
import { Select } from "@/components/ui/input";
import { REGIONS, guessRegion } from "@/lib/regions";

type Mode = "login" | "signup" | "reset";

export function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = React.useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [region, setRegion] = React.useState("HK");
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser time zone is only known after mount
    setRegion(guessRegion().code);
  }, []);
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState<string | null>(null);
  const supabase = createClient();

  React.useEffect(() => {
    const err = params.get("error");
    if (err) toast.error(err);
  }, [params]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const origin = window.location.origin;
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/app");
        router.refresh();
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${origin}/auth/confirm?next=/app`, data: { display_name: name || undefined, region } },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/app");
          router.refresh();
        } else setSent("Check your inbox to confirm your email, then come back and log in.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=/app/settings?reset=1` });
        if (error) throw error;
        setSent("If that email has an account, a reset link is on its way.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center px-5 py-10">
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[520px]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[700px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(94,234,212,.18),transparent)] blur-2xl" />
      <div className="relative w-full max-w-sm rise">
        <Link href="/" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Home</Link>
        <Logo className="mb-8 block" />
        {sent ? (
          <div className="rounded-2xl border bg-card p-6 text-center">
            <MailCheck className="mx-auto size-8 text-accent-2" />
            <p className="mt-3 font-medium">Email sent</p>
            <p className="mt-1 text-sm text-muted-foreground">{sent}</p>
            <Button className="mt-5 w-full" variant="outline" onClick={() => { setSent(null); setMode("login"); }}>Back to log in</Button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">{mode === "signup" ? "Create your Budget" : mode === "reset" ? "Reset password" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "Takes a minute. Your data stays private to you." : mode === "reset" ? "We'll email you a link." : "Log in to keep your streak going."}</p>
            {mode !== "reset" && (
              <Segmented className="mt-6 w-full" value={mode} onChange={(v) => setMode(v)} options={[{ value: "login", label: "Log in" }, { value: "signup", label: "Sign up" }]} />
            )}
            <form onSubmit={submit} className="mt-5 space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayaan" autoComplete="given-name" /></div>
              )}
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="region">Main region</Label>
                  <Select id="region" value={region} onChange={(e) => setRegion(e.target.value)}>
                    {REGIONS.map((r) => <option key={r.code} value={r.code}>{r.flag} {r.name} · {r.currency}</option>)}
                  </Select>
                  <p className="text-xs text-muted-foreground">Sets your currency and time zone. You can change it any time.</p>
                </div>
              )}
              <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
              {mode !== "reset" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pw">Password</Label>
                    {mode === "login" && <button type="button" onClick={() => setMode("reset")} className="text-xs text-muted-foreground hover:text-foreground">Forgot?</button>}
                  </div>
                  <Input id="pw" type="password" required minLength={mode === "signup" ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
                </div>
              )}
              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                {mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Log in"}
              </Button>
              {mode === "reset" && <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("login")}>Back</Button>}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
