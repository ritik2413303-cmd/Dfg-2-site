import { db, guard, limited, J, setSession, getSession, clearSession } from "@/lib/server";
import { z } from "zod";
import bcrypt from "bcryptjs";

export async function POST(req: Request) {
  const g = await guard();
  if (!g.ok) return J({ error: "Invalid request origin." }, 403);

  const b = await req.json().catch(() => ({}));

  if (b.action === "login") {
    const rawId = String(b.orderId || "").trim();
    const cleanOrderId = rawId.toLowerCase();
    // Scope rate limit per IP + User ID so shared CGNAT mobile IPs never block legitimate customers
    const rateKey = `portal-login:${g.ip}:${cleanOrderId || "empty"}`;
    if (await limited(rateKey, 20, 600_000)) {
      return J({ error: "Too many failed login attempts for this User ID. Please wait 10 minutes." }, 429);
    }

    if (!cleanOrderId || !b.password) {
      return J({ error: "Please enter both your User ID / Username and PIN." }, 400);
    }

    const candidates = rawId === cleanOrderId ? [cleanOrderId] : [cleanOrderId, rawId.toUpperCase()];

    const { data: o } = await db
      .from("orders")
      .select("id,access_hash")
      .in("id", candidates)
      .maybeSingle();

    const ok = await bcrypt.compare(
      String(b.password || "").trim(),
      o?.access_hash || "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi"
    );

    if (!o || !ok) {
      return J({ error: "User ID / Username or PIN is incorrect." }, 401);
    }

    await setSession("dfg_c", { oid: o.id }, 8);
    return J({ ok: true });
  }

  if (b.action === "logout") {
    await clearSession("dfg_c");
    return J({ ok: true });
  }

  const s = await getSession("dfg_c");
  if (!s?.oid) return J({ error: "Not signed in" }, 401);

  if (b.action === "send") {
    const t = z.string().trim().min(1).max(2000).safeParse(b.body);
    if (!t.success) return J({ error: "Message must be between 1 and 2000 characters." }, 400);
    if (await limited("msg:" + s.oid, 30, 60_000)) return J({ error: "You are sending messages too fast. Please wait a moment." }, 429);
    const { error: msgErr } = await db.from("messages").insert({
      order_id: s.oid,
      sender_role: "customer",
      body: t.data
    });
    if (msgErr) return J({ error: "Could not send message." }, 500);
  }

  const { data: order } = await db
    .from("orders")
    .select("id,customer_name,price_inr,status,decision_reason,decided_at,created_at")
    .eq("id", s.oid)
    .single();

  const { data: payment } = await db
    .from("payment_submissions")
    .select("sender_name,utr,screenshot_path,created_at")
    .eq("order_id", s.oid)
    .maybeSingle();

  const { data: messages } = await db
    .from("messages")
    .select("id,sender_role,kind,body,created_at,read_at")
    .eq("order_id", s.oid)
    .order("created_at");

  for (const m of (messages || []) as any[]) {
    if (m.kind === "attachment") {
      const signed = await db.storage.from("private-order-files").createSignedUrl(m.body, 300);
      m.attachment_url = signed.data?.signedUrl || null;
    }
  }

  await db
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("order_id", s.oid)
    .eq("sender_role", "admin")
    .is("read_at", null);

  return J({
    order,
    payment: payment
      ? {
          sender_name: payment.sender_name,
          utr: payment.utr,
          has_screenshot: Boolean(payment.screenshot_path),
          created_at: payment.created_at
        }
      : null,
    messages: messages || []
  });
}