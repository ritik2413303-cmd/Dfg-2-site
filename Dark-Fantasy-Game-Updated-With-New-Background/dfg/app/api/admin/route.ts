import { db, guard, limited, J, setSession, getSession, clearSession, audit, encryptSecret, decryptSecret } from "@/lib/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

const Cred = z.object({ email: z.string().email().max(120), password: z.string().min(12).max(200) });

export async function POST(req: Request) {
  const g = await guard();
  if (!g.ok) return J({ error: "Bad origin" }, 403);
  const b = await req.json().catch(() => ({}));

  if (b.action === "setup") {
    const { count } = await db.from("admins").select("id", { count: "exact", head: true });
    if (count || !process.env.ADMIN_SETUP_TOKEN || b.token !== process.env.ADMIN_SETUP_TOKEN) {
      return J({ error: "Setup unavailable" }, 403);
    }
    const c = Cred.safeParse(b);
    if (!c.success) return J({ error: "Valid email and 12+ char password required" }, 400);
    const { data } = await db
      .from("admins")
      .insert({ email: c.data.email.toLowerCase(), password_hash: await bcrypt.hash(c.data.password, 12), role: "owner" })
      .select("id")
      .single();
    await audit(data!.id, null, "ADMIN_SETUP");
    return J({ ok: true });
  }

  if (b.action === "login") {
    if (await limited("admin-login:" + g.ip, 10, 900_000)) return J({ error: "Too many login attempts. Try again in 15 minutes." }, 429);
    const { data: a } = await db
      .from("admins")
      .select("id,password_hash,totp_secret,totp_enabled")
      .eq("email", String(b.email || "").toLowerCase())
      .maybeSingle();
    if (!a || !(await bcrypt.compare(String(b.password || ""), a.password_hash))) {
      return J({ error: "Invalid credentials" }, 401);
    }
    if (a.totp_enabled) {
      const totp = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(decryptSecret(a.totp_secret)),
        digits: 6,
        period: 30
      });
      if (!b.totp || totp.validate({ token: String(b.totp), window: 1 }) === null) {
        return J({ error: "Authenticator code required or invalid" }, 401);
      }
    }
    await setSession("dfg_a", { aid: a.id }, 4);
    return J({ ok: true });
  }

  if (b.action === "logout") {
    await clearSession("dfg_a");
    return J({ ok: true });
  }

  if (b.action === "mfa-start" || b.action === "mfa-confirm") {
    const s = await getSession("dfg_a");
    if (!s?.aid) return J({ error: "Sign in first" }, 401);
    const { data: admin } = await db.from("admins").select("id,email,totp_enabled").eq("id", s.aid).single();
    if (!admin) return J({ error: "Unauthorized" }, 401);
    if (b.action === "mfa-start") {
      const secret = new OTPAuth.Secret({ size: 20 });
      await db.from("admins").update({ totp_pending_secret: encryptSecret(secret.base32) }).eq("id", s.aid);
      const totp = new OTPAuth.TOTP({ issuer: "Dark Fantasy Game", label: admin.email, secret, digits: 6, period: 30 });
      return J({ qr: await QRCode.toDataURL(totp.toString()), secret: secret.base32 });
    }
    const { data: row } = await db.from("admins").select("totp_pending_secret").eq("id", s.aid).single();
    if (!row?.totp_pending_secret) return J({ error: "Start MFA setup first" }, 400);
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(decryptSecret(row.totp_pending_secret)),
      digits: 6,
      period: 30
    });
    if (totp.validate({ token: String(b.code || ""), window: 1 }) === null) {
      return J({ error: "Invalid authenticator code" }, 400);
    }
    await db
      .from("admins")
      .update({ totp_secret: row.totp_pending_secret, totp_pending_secret: null, totp_enabled: true })
      .eq("id", s.aid);
    await audit(s.aid, null, "MFA_ENABLED");
    return J({ ok: true });
  }

  const s = await getSession("dfg_a");
  if (!s?.aid) return J({ error: "Unauthorized" }, 401);
  const { data: me } = await db.from("admins").select("id").eq("id", s.aid).maybeSingle();
  if (!me) return J({ error: "Unauthorized" }, 401);

  const oid = typeof b.orderId === "string" ? b.orderId : "";

  if (b.action === "decide") {
    const r = z.string().trim().min(3).max(300).safeParse(b.reason);
    if (!r.success || !["APPROVED", "REJECTED"].includes(b.decision)) {
      return J({ error: "Decision and reason (3+ chars) required" }, 400);
    }
    const changed = await db
      .from("orders")
      .update({
        status: b.decision,
        decided_by: me.id,
        decided_at: new Date().toISOString(),
        decision_reason: r.data
      })
      .eq("id", oid)
      .eq("status", "PENDING")
      .select("id")
      .maybeSingle();
    if (changed.error || !changed.data) return J({ error: "Order not found or already decided" }, 409);
    await audit(me.id, oid, b.decision, r.data);
  }

  if (b.action === "reply") {
    const t = z.string().trim().min(1).max(2000).safeParse(b.body);
    if (!t.success) return J({ error: "Invalid message" }, 400);
    const exists = await db.from("orders").select("id").eq("id", oid).maybeSingle();
    if (!exists.data) return J({ error: "Order not found" }, 404);
    const sent = await db.from("messages").insert({ order_id: oid, sender_role: "admin", body: t.data });
    if (sent.error) return J({ error: "Could not send message" }, 500);
    await audit(me.id, oid, "REPLY");
  }

  if (b.action === "deliver") {
    const c = z.string().trim().min(4).max(200).safeParse(b.code);
    if (!c.success) return J({ error: "Invalid activation code" }, 400);
    const { data: o } = await db.from("orders").select("status").eq("id", oid).maybeSingle();
    if (o?.status !== "APPROVED") return J({ error: "Approve the order first before delivering a code." }, 400);
    const ins = await db.rpc("deliver_activation_code", { p_code: c.data, p_order_id: oid, p_admin_id: me.id });
    if (ins.error) {
      return J(
        {
          error:
            ins.error.code === "23505"
              ? "This activation code or order already has an assigned code."
              : ins.error.message || "Failed to deliver code"
        },
        409
      );
    }
  }

  if (b.action === "settings") {
    const v = z
      .object({
        upi: z.string().trim().max(80).optional().default(""),
        payee: z.string().trim().min(2).max(60),
        price: z.number().int().min(1).max(100000)
      })
      .safeParse(b);
    if (!v.success) return J({ error: "Invalid settings" }, 400);
    await db
      .from("settings")
      .update({ upi_id: v.data.upi || null, payee_name: v.data.payee, price_inr: v.data.price })
      .eq("id", 1);
    await audit(me.id, null, "SETTINGS", `${v.data.payee} INR ${v.data.price}`);
  }

  const stat = async (st?: string) =>
    (await (st
      ? db.from("orders").select("id", { count: "exact", head: true }).eq("status", st)
      : db.from("orders").select("id", { count: "exact", head: true }))).count || 0;

  const out: any = {
    stats: {
      total: await stat(),
      pending: await stat("PENDING"),
      approved: await stat("APPROVED"),
      rejected: await stat("REJECTED"),
      codes: (await db.from("activation_codes").select("id", { count: "exact", head: true })).count || 0
    }
  };

  const q = String(b.q || "").replace(/[^\w\- ]/g, "").slice(0, 40);
  let ol = db
    .from("orders")
    .select("id,customer_name,price_inr,status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (q) ol = ol.or(`id.ilike.%${q}%,customer_name.ilike.%${q}%`);
  out.orders = (await ol).data;

  // Recent activation code delivery registry
  out.codeRecords = (
    await db
      .from("activation_codes")
      .select("id,code,order_id,delivered_at")
      .order("delivered_at", { ascending: false })
      .limit(50)
  ).data;

  if (oid) {
    out.order = (
      await db
        .from("orders")
        .select("*, payment_submissions(*), activation_codes(id,code,delivered_at)")
        .eq("id", oid)
        .maybeSingle()
    ).data;
    if (out.order) {
      delete out.order.access_hash;
      for (const p of out.order.payment_submissions || []) {
        if (p.screenshot_path) {
          const signed = await db.storage.from("private-order-files").createSignedUrl(p.screenshot_path, 300);
          p.screenshot_url = signed.data?.signedUrl || null;
        }
      }
    }
    out.messages = (await db.from("messages").select("*").eq("order_id", oid).order("created_at")).data;
    for (const m of (out.messages || []) as any[]) {
      if (m.kind === "attachment") {
        const signed = await db.storage.from("private-order-files").createSignedUrl(m.body, 300);
        m.attachment_url = signed.data?.signedUrl || null;
      }
    }
    out.audit = (
      await db.from("audit_logs").select("action,detail,created_at,admin_id").eq("order_id", oid).order("created_at")
    ).data;
  }

  if (b.action === "list" || b.action === "settings") {
    out.settings = (await db.from("settings").select("*").eq("id", 1).maybeSingle()).data;
  }

  return J(out);
}
