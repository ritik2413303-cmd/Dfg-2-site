import { NextResponse } from "next/server";
import crypto from "crypto";
import { sendMail } from "@/lib/mail";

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
    if (!secret) {
      return NextResponse.json({ error: "OTP secret is not configured." }, { status: 500 });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const exp = Date.now() + 10 * 60 * 1000;
    const otpHash = crypto.createHmac("sha256", secret).update(`${email}:${otp}`).digest("hex");
    const challengeB64 = Buffer.from(JSON.stringify({ email, exp, otpHash }), "utf8").toString("base64url");
    const sig = signPayload(challengeB64);
    const challenge = `${challengeB64}.${sig}`;

    await sendMail({
      to: email,
      subject: "Dark Fantasy Game - OTP Verification",
      text: `Your 6-digit OTP is ${otp}. It is valid for 10 minutes.`
    });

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
