import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";
import { parseAmount } from "@/lib/csv-import";
import { sendPush, type Sub } from "@/lib/push";

/** Read amounts like "HK$12.90", "-12.90", "港幣12.90", "１２.９０" or "12,90". */
function readAmount(raw: unknown): number | null {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[０-９．，－]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
  const direct = parseAmount(s);
  if (direct !== null) return direct;
  s = s.replace(/[^\d.,\-()]/g, "");
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", "."); // European decimal comma
  return parseAmount(s);
}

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
  const merchant = String(body.merchant ?? body.name ?? "").trim().slice(0, 120);
  const card = String(body.card ?? body.account ?? "").trim().slice(0, 120);
  const signed = readAmount(body.amount);

  // Diagnostics (never the key): what fields Wallet actually sent.
  console.log("[shortcut]", JSON.stringify({ fields: Object.keys(body), amountRaw: String(body.amount ?? "").slice(0, 40), parsed: signed, card, merchant: merchant.slice(0, 40) }));

  if (signed === null || signed === 0) {
    const { data } = await supabase.rpc("check_shortcut_token", { p_token: token });
    const check = data as { valid?: boolean; subs?: Sub[] } | null;
    if (!check?.valid) {
      return NextResponse.json({ ok: false, error: "Invalid key. Create a new one in Budget → Settings → Auto-tracking." }, { status: 401 });
    }
    // A real tap (it names a card or merchant) but Wallet didn't include the amount — e.g. Octopus
    // transit, where the fare isn't known at tap time. Ask the user to fill it in with one tap.
    if (card || merchant) {
      const label = card || merchant;
      const { data: rec } = await supabase.rpc("record_pending_tap", { p_token: token, p_card: card, p_merchant: merchant });
      const r = rec as { duplicate?: boolean; subs?: Sub[] } | null;
      if (r?.subs?.length && !r.duplicate) {
        await sendPush(r.subs, {
          title: `${label} tap saved`,
          body: "Add the fare after your trip — it's waiting on your dashboard.",
          url: "/app#fares",
          tag: "pending-tap",
        });
      }
      return NextResponse.json({ ok: true, logged: false, pending: true, message: `Saved your ${label} tap — add the fare in Budget after your trip.` });
    }
    // Nothing at all = a manual test run from the Shortcuts editor.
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
    p_merchant: merchant,
    p_card: card,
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
