import { db, getSession, J, limited, guard } from "@/lib/server";
import { checkUpload } from "@/lib/filecheck";
import { randomUUID } from "crypto";
export async function POST(req: Request) {
  const g = await guard(); if (!g.ok) return J({ error: "Bad origin" }, 403);
  const s = await getSession("dfg_c"); if (!s?.oid) return J({ error: "Not signed in" }, 401);
  if (await limited("upload:" + s.oid, 8, 3600000)) return J({ error: "Upload limit reached" }, 429);
  const form = await req.formData().catch(() => null); if (!form) return J({ error: "Invalid form" }, 400);
  const f = await checkUpload(form.get("file")); if (!f) return J({ error: "Upload a real JPG, PNG, WEBP or PDF up to 5 MB" }, 400);
  const kind = form.get("kind") === "payment" ? "payment" : "chat";
  let pay: { id: string } | null = null;
  if (kind === "payment") {
    const r = await db.from("payment_submissions").select("id,screenshot_path").eq("order_id", s.oid).single();
    if (!r.data) return J({ error: "Payment record not found" }, 404);
    if (r.data.screenshot_path) return J({ error: "Screenshot already uploaded. Send extra proof in chat." }, 409);
    pay = r.data;
  }
  const path = `${s.oid}/${randomUUID()}.${f.ext}`;
  const up = await db.storage.from("private-order-files").upload(path, f.buf, { contentType: f.mime, upsert: false });
  if (up.error) return J({ error: "Upload failed" }, 500);
  const w = pay ? await db.from("payment_submissions").update({ screenshot_path: path }).eq("id", pay.id)
    : await db.from("messages").insert({ order_id: s.oid, sender_role: "customer", kind: "attachment", body: path });
  if (w.error) { await db.storage.from("private-order-files").remove([path]); return J({ error: "Could not save file" }, 500); }
  return J({ ok: true });
}
