import { NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const otp = String(body?.otp || "").trim();

    if (!/^\d{6}$/.test(otp) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email or 6-digit OTP." }, { status: 400 });
    }

    const secret = process.env.OTP_SECRET || "";
    if (!secret) {
      return NextResponse.json({ error: "OTP secret is not configured." }, { status: 500 });
    }

    const cookieHeader = req.headers.get("cookie") || "";
    const match = cookieHeader.match(/(?:^|;\s*)dfg_otp_challenge=([^;]+)/);
    const challenge = match ? decodeURIComponent(match[1]) : "";
    const [challengeB64, sig] = challenge.split(".");

    if (!challengeB64 || !sig) {
      return NextResponse.json({ error: "OTP challenge missing. Please resend OTP." }, { status: 400 });
    }

    const expectedSig = crypto.createHmac("sha256", secret).update(challengeB64).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Invalid OTP challenge." }, { status: 401 });
    }

    const parsed = JSON.parse(Buffer.from(challengeB64, "base64url").toString("utf8"));
    if (parsed.email !== email || Date.now() > Number(parsed.exp)) {
      return NextResponse.json({ error: "OTP expired. Please resend OTP." }, { status: 400 });
    }

    const givenHash = crypto.createHmac("sha256", secret).update(`${email}:${otp}`).digest("hex");
    const hA = Buffer.from(givenHash);
    const hB = Buffer.from(String(parsed.otpHash || ""));
    if (hA.length !== hB.length || !crypto.timingSafeEqual(hA, hB)) {
      return NextResponse.json({ error: "Incorrect OTP." }, { status: 401 });
    }

    const emailB64 = Buffer.from(email, "utf8").toString("base64url");
    const exp = Date.now() + 15 * 60 * 1000;
    const tokenSig = crypto
      .createHmac("sha256", secret)
      .update(`${emailB64}.${exp}`)
      .digest("base64url");
    const otpToken = `${emailB64}.${exp}.${tokenSig}`;

    const res = NextResponse.json({ ok: true, otpToken });
    res.cookies.delete("dfg_otp_challenge");
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to verify OTP." }, { status: 500 });
  }
}
