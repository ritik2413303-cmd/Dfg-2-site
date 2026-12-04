import { db, J } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data: s } = await db.from("settings").select("*").eq("id", 1).maybeSingle();
  const price = s?.price_inr ?? 299;
  return J({
    configured: true,
    price,
    upi: s?.upi_id || "",
    payee: s?.payee_name || "Dark Fantasy Game",
    qrUrl: "/payment-qr.png"
  });
}
