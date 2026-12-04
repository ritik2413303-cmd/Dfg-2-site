import { db, adminFrom, J, limited, audit, guard } from "@/lib/server";
import { checkUpload } from "@/lib/filecheck";
import { randomUUID } from "crypto";
export async function POST(req: Request) {
  const g = await guard(); if (!g.ok) return J({ error: "Bad origin" }, 403);
  const aid = await adminFrom(); if (!aid) return J({ error: "Unauthorized" }, 401);
  if (await limited("admin-upload:" + aid, 30, 3600000)) return J({ error: "Upload limit reached" }, 429);
  const form = await req.formData().catch(() => null); if (!form) return J({ error: "Invalid form" }, 400);
  const oid = String(form.get("orderId") || "");
  const { data: o } = await db.from("orders").select("id").eq("id", oid).maybeSingle(); if (!o) return J({ error: "Order not found" }, 404);
  const f = await checkUpload(form.get("file")); if (!f) return J({ error: "Upload a real JPG, PNG, WEBP or PDF up to 5 MB" }, 400);
  const path = `${oid}/${randomUUID()}.${f.ext}`;
  const up = await db.storage.from("private-order-files").upload(path, f.buf, { contentType: f.mime, upsert: false });
  if (up.error) return J({ error: "Upload failed" }, 500);
  const ins = await db.from("messages").insert({ order_id: oid, sender_role: "admin", kind: "attachment", body: path });
  if (ins.error) { await db.storage.from("private-order-files").remove([path]); return J({ error: "Could not attach file" }, 500); }
  await audit(aid, oid, "CHAT_ATTACHMENT"); return J({ ok: true });
}
