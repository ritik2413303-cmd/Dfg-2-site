import { db, guard, limited, J, setSession } from "@/lib/server";
import { z } from "zod";
import bcrypt from "bcryptjs";

const OrderSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3-20 characters (only letters, numbers, or _)"),
  customer: z.string().trim().min(2, "Enter your full name (2-80 characters)").max(80),
  sender: z.string().trim().min(2, "Enter the UPI payer name (2-80 characters)").max(80),
  utr: z.string().trim().regex(/^[A-Za-z0-9]{8,30}$/, "UTR / reference must be 8-30 letters or digits"),
  pin: z.string().trim().regex(/^[0-9]{4,6}$/, "PIN must be 4 to 6 digits (numbers only)"),
  confirm: z.literal(true, { errorMap: () => ({ message: "Please confirm you paid the exact ₹299 amount." }) })
});

export async function POST(req: Request) {
  const g = await guard();
  if (!g.ok) return J({ error: "Invalid request origin. Refresh the page and try again." }, 403);

  if (await limited("order:" + g.ip, 20, 3600_000)) {
    return J({ error: "Too many order submissions from this network. Please wait a few minutes and try again." }, 429);
  }

  const body = await req.json().catch(() => ({}));
  const parsed = OrderSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Check your details and tick the confirmation box.";
    return J({ error: firstIssue }, 400);
  }

  const { data: settings } = await db.from("settings").select("price_inr").eq("id", 1).maybeSingle();
  const priceInr = settings?.price_inr ?? 299;

  const id = parsed.data.username;
  const pass = parsed.data.pin;

  const { error: orderErr } = await db.from("orders").insert({
    id,
    customer_name: parsed.data.customer,
    price_inr: priceInr,
    access_hash: await bcrypt.hash(pass, 12)
  });
  if (orderErr) {
    if (orderErr.code === "23505") {
      return J({ error: "This User ID / Username is already taken. Please try another one (e.g. add numbers)." }, 409);
    }
    return J({ error: "Could not create order. Please try again." }, 500);
  }

  const { error: payErr } = await db.from("payment_submissions").insert({
    order_id: id,
    sender_name: parsed.data.sender,
    utr: parsed.data.utr.toUpperCase()
  });
  if (payErr) {
    await db.from("orders").delete().eq("id", id);
    return J(
      { error: payErr.code === "23505" ? "This UTR / transaction reference has already been submitted." : "Could not save payment details." },
      409
    );
  }

  await setSession("dfg_c", { oid: id }, 8);

  return J({ orderId: id, password: pass, price: priceInr });
}