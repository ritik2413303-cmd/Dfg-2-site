import { sendMail } from "@/lib/mail
import { NextResponse } from "next/server";
import crypto from "crypto";

function signPayload(payloadB64: string): string {
  const secret = process.env.OTP_SECRET || "";
  return crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const upiName = String(body?.upiName || "").trim();

    if (upiName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid UPI Name and Gmail ID." }, { status: 400 });
    }

    const secret = process.env.OTP_SECRET || "";
    const apiKey = process.env.RESEND_API_KEY || "";
    const from = process.env.MAIL_FROM || "onboarding@resend.dev";

    if (!secret || !apiKey) {
      return NextResponse.json({ error: "OTP mail service is not configured on server." }, { status: 500 });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const exp = Date.now() + 10 * 60 * 1000; // 10 min
    const otpHash = crypto.createHmac("sha256", secret).update(`${email}:${otp}`).digest("hex");
    const challengeB64 = Buffer.from(JSON.stringify({ email, exp, otpHash }), "utf8").toString("base64url");
    const sig = signPayload(challengeB64);
    const challenge = `${challengeB64}.${sig}`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "dfg-site/1.0"
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Dark Fantasy Game - OTP Verification",
        text: `Your 6-digit OTP is ${otp}. It is valid for 10 minutes.`
      })
    });

    if (!res.ok) {
      const details = await res.text().catch(() => "");
      return NextResponse.json({ error: `Failed to send OTP (${res.status}): ${details}` }, { status: 502 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set("dfg_otp_challenge", challenge, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600
    });
    return response;
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Failed to send OTP." }, { status: 500 });
  }
}
