import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";
import { parseAmount } from "@/lib/csv-import";

/**
 * Receives a transaction from an iPhone Shortcuts "Wallet/Transaction" automation.
 * Auth: `Authorization: Bearer <key>` (or `token` in the body). The key is verified
 * in the database against its SHA-256 hash; no session or bank credentials involved.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  const ct = req.headers.get("content-type") ?? "";
  try {
    if (ct.includes("application/json")) body = await req.json();
    else if (ct.includes("form")) body = Object.fromEntries((await req.formData()).entries());
    else {
      const text = await req.text();
      try { body = JSON.parse(text); } catch { body = Object.fromEntries(new URLSearchParams(text)); }
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request body" }, { status: 400 });
  }

  const auth = req.headers.get("authorization") ?? "";
  const token = (auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : String(body.token ?? "")).trim();
  if (!token) return NextResponse.json({ ok: false, error: "Missing key" }, { status: 401 });

  const supabase = createAnonClient();
  const signed = parseAmount(String(body.amount ?? ""));

  // No amount = a manual test run from the Shortcuts editor: just confirm the key works.
  if (signed === null || signed === 0) {
    const { data } = await supabase.rpc("check_shortcut_token", { p_token: token });
    if (!(data as { valid?: boolean } | null)?.valid) {
      return NextResponse.json({ ok: false, error: "Invalid key. Create a new one in Budget → Settings → Auto-tracking." }, { status: 401 });
    }
    return NextResponse.json({
      ok: true,
      test: true,
      message: "Connected ✓ Your key works. This was a test run, so nothing was added — real Wallet taps will be logged automatically.",
    });
  }
  const typeIn = String(body.type ?? "").toLowerCase();
  const type = typeIn === "income" || typeIn === "refund" ? "income" : "expense";

  const { data, error } = await supabase.rpc("ingest_shortcut", {
    p_token: token,
    p_amount: Math.abs(signed),
    p_merchant: String(body.merchant ?? body.name ?? "").slice(0, 120),
    p_card: String(body.card ?? body.account ?? "").slice(0, 120),
    p_type: type,
  });
  if (error) {
    const status = /invalid token/i.test(error.message) ? 401 : 400;
    return NextResponse.json({ ok: false, error: status === 401 ? "Invalid key" : error.message }, { status });
  }
  return NextResponse.json(data);
}

export function GET() {
  return NextResponse.json({ ok: true, hint: "POST amount, merchant, card with Authorization: Bearer <key>" });
}
