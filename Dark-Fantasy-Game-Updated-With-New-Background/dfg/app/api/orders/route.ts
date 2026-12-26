import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendMail } from "@/lib/mail";
import { buildPreBookingEmailHtml } from "@/lib/preBookingMail";
import {
  createDecisionToken,
  buildAdminReviewEmailHtml,
} from "@/lib/adminDecisionMail";
import { insertLokOrderPending } from "@/lib/supabaseAdmin";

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

  const decodedEmail = Buffer.from(emailB64, "base64url")
    .toString("utf8")
    .toLowerCase();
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
      return NextResponse.json(
        { error: "Invalid UPI Name or Gmail ID." },
        { status: 400 }
      );
    }

    if (!verifyOtpToken(otpToken, email)) {
      return NextResponse.json(
        { error: "OTP verification required." },
        { status: 401 }
      );
    }

    const adminEmails = String(process.env.ADMIN_ALERT_EMAILS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (adminEmails.length === 0) {
      return NextResponse.json(
        { error: "Admin alert emails not configured." },
        { status: 500 }
      );
    }

    const orderId = `LOK-${Date.now()}`;
    const origin = new URL(req.url).origin;

    const approveToken = createDecisionToken({
      orderId,
      email,
      upiName,
      price,
      decision: "approved",
    });
    const rejectToken = createDecisionToken({
      orderId,
      email,
      upiName,
      price,
      decision: "rejected",
    });

    const approveUrl = `${origin}/api/orders/decision?token=${encodeURIComponent(
      approveToken
    )}`;
    const rejectUrl = `${origin}/api/orders/decision?token=${encodeURIComponent(
      rejectToken
    )}`;

    await sendMail({
      to: adminEmails.join(","),
      subject: `DFG ₹${price} Payment Request (${orderId}) - ${upiName}`,
      text: `Order ID: ${orderId}\nGmail ID: ${email}\nUPI Name: ${upiName}\nAmount: ₹${price}\nApprove: ${approveUrl}\nReject: ${rejectUrl}`,
      html: buildAdminReviewEmailHtml({
        orderId,
        upiName,
        email,
        price,
        approveUrl,
        rejectUrl,
      }),
    });

    await sendMail({
      to: email,
      subject: "VIP Pre-Booking Confirmed - Life of Knight",
      text: "Your VIP pre-booking for Life of Knight is confirmed. You will receive your activation code on launch.",
      html: buildPreBookingEmailHtml({
        upiName,
        email,
        price,
      }),
    });

    await insertLokOrderPending({
      orderId,
      upiName,
      email,
      price,
    });

    return NextResponse.json({ ok: true, orderId });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Failed to send emails." },
      { status: 500 }
    );
  }
}
