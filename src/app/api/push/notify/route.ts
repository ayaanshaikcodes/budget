import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendPush } from "@/lib/push";

/** Sends a notification to the signed-in user's own devices (RLS-scoped). */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { title, body, tag } = (await req.json().catch(() => ({}))) as { title?: string; body?: string; tag?: string };
  if (!title || !body) return NextResponse.json({ error: "Missing title/body" }, { status: 400 });
  const { data: subs } = await supabase.from("push_subscriptions").select("endpoint,p256dh,auth");
  if (!subs?.length) return NextResponse.json({ sent: 0 });
  const gone = await sendPush(subs, { title: String(title).slice(0, 80), body: String(body).slice(0, 200), tag, url: "/app/budgets" });
  if (gone.length) await supabase.from("push_subscriptions").delete().in("endpoint", gone);
  return NextResponse.json({ sent: subs.length - gone.length });
}
