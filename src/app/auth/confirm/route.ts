import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? "/app";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/app";

  const supabase = await createClient();
  let error: string | null = null;
  if (code) {
    const r = await supabase.auth.exchangeCodeForSession(code);
    error = r.error?.message ?? null;
  } else if (token_hash && type) {
    const r = await supabase.auth.verifyOtp({ type, token_hash });
    error = r.error?.message ?? null;
  } else {
    error = "Missing confirmation code";
  }
  if (error) return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error)}`);

  // Google sign-ups: apply the region picked on the form (no-op for existing accounts).
  const region = request.cookies.get("signup_region")?.value;
  if (region) await supabase.rpc("apply_signup_region", { p_region: decodeURIComponent(region) });
  const res = NextResponse.redirect(`${origin}${next}`);
  if (region) res.cookies.delete("signup_region");
  return res;
}
