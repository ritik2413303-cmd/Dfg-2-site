import { sendMail } from "@/lib/mail
import { NextResponse } from "next/server";
import crypto from "crypto";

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

async function sendResendEmail(params: { to: string[]; subject: string; text: string }) {
  const apiKey = process.env.RESEND_API_KEY || "";
  const from = process.env.MAIL_FROM || "onboarding@resend.dev";
  if (!apiKey) throw new Error("RESEND_API_KEY missing");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "dfg-site/1.0"
    },
    body: JSON.stringify({
      from,
      to: params.to,
      subject: params.subject,
      text: params.text
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend failed (${res.status}): ${body}`);
  }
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

    // 1. Admin(s) ko sirf UPI Name aur Gmail ID
    await sendResendEmail({
      to: adminEmails,
      subject: `DFG ₹${price} Payment Request`,
      text: `UPI Name: ${upiName}\nGmail ID: ${email}`
    });

    // 2. User ko exact pending message
    await sendResendEmail({
      to: [email],
      subject: "Dark Fantasy Game - Request Pending",
      text: "Your request is pending. Within 24 hours you will receive the full game code on Gmail."
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Failed to send emails." }, { status: 500 });
  }
}
