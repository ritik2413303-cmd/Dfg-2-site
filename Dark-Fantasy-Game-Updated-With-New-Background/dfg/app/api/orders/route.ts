import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendMail } from "@/lib/mail";
import { buildPreBookingEmailHtml } from "@/lib/preBookingMail";

function verifyOtpToken(token: string, expectedEmail: string): boolean {
  const secret = process.env.OTP_SECRET || "";
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [emailB64, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${emailB64}.${expStr}`)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  const decodedEmail = Buffer.from(emailB64, "base64url").toString("utf8").toLowerCase();
  return decodedEmail === expectedEmail;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const upiName = String(body?.upiName || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const otpToken = String(body?.otpToken || "").trim();
    const price = Number(body?.price ?? 299);

    if (upiName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid UPI Name or Gmail ID." }, { status: 400 });
    }

    if (!verifyOtpToken(otpToken, email)) {
      return NextResponse.json({ error: "OTP verification required." }, { status: 401 });
    }

    const adminEmails = String(process.env.ADMIN_ALERT_EMAILS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (adminEmails.length === 0) {
      return NextResponse.json({ error: "Admin alert emails not configured." }, { status: 500 });
    }

    await sendMail({
      to: adminEmails,
      subject: `DFG ₹${price} Payment Request`,
      text: `Gmail ID: ${email}\nUPI Name: ${upiName}`
    });

  await sendMail({
  to: cleanEmail,
  subject: "VIP Pre-Booking Confirmed — Life of Knight",
  text: `Your VIP pre-booking for Life of Knight is confirmed. You will receive your activation code first upon launch.`,
  html: buildPreBookingEmailHtml({
    upiName: cleanUpiName,
    email: cleanEmail,
    price,
    orderId: insertedOrderId,
  }),
});

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Failed to send emails." }, { status: 500 });
  }
}
