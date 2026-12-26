"use client";
import { useEffect, useState } from "react";
import { SwordWitchSpinner } from "@/components/SwordWitchSpinner";

const FALLBACK_UPI_ID = "8577989016@fam";

export default function BuyPage() {
  const [cfg, setCfg] = useState<any>({ price: 299, upi: FALLBACK_UPI_ID, payee: "Life of Knight" });

  // Step 1: UPI Name + Gmail + OTP
  const [upiName, setUpiName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpToken, setOtpToken] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // Step 2: UPI App -> Done unlocks only after click
  const [upiClicked, setUpiClicked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.price === "number") {
          setCfg({
            ...data,
            upi: String(data.upi || "").trim() || FALLBACK_UPI_ID,
          });
        }
      })
      .catch(() => {});
  }, []);

  const price = cfg?.price ?? 299;
  const upiId = String(cfg?.upi || "").trim() || FALLBACK_UPI_ID;
  const payee = encodeURIComponent(String(cfg?.payee || "Life of Knight"));
  const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${payee}&am=${price}&cu=INR`;

  async function handleSendOtp() {
    setErr("");
    const cleanName = upiName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setErr("Please enter the UPI name matching the app you will use.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErr("Please enter a valid Gmail address.");
      return;
    }

    setSendingOtp(true);
    try {
      const r = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, upiName: cleanName }),
      });
      const d = await r.json().catch(() => ({}));
      setSendingOtp(false);
      if (!r.ok) {
        setErr(d.error || "Failed to send OTP.");
        return;
      }
      setOtpSent(true);
    } catch {
      setSendingOtp(false);
      setErr("Network error while sending OTP. Please try again.");
    }
  }

  async function handleVerifyOtp() {
    setErr("");
    if (!/^\d{6}$/.test(otp.trim())) {
      setErr("Please enter a valid 6-digit OTP.");
      return;
    }
    setVerifyingOtp(true);
    try {
      const r = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      setVerifyingOtp(false);
      if (!r.ok || !d.otpToken) {
        setErr(d.error || "OTP is invalid or expired.");
        return;
      }
      setOtpToken(d.otpToken);
      setOtpVerified(true);
    } catch {
      setVerifyingOtp(false);
      setErr("Failed to verify OTP. Please try again.");
    }
  }

  function handlePayViaUpi() {
    setErr("");
    setUpiClicked(true);
    window.location.href = upiIntentUrl;
  }

  async function handleDoneConfirm() {
    if (!upiClicked || submitting) return;
    setErr("");
    setSubmitting(true);
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upiName: upiName.trim(),
          email: email.trim().toLowerCase(),
          otpToken,
          price,
        }),
      });
      const d = await r.json().catch(() => ({}));
      setSubmitting(false);
      if (!r.ok) {
        setErr(d.error || "Could not submit your request.");
        return;
      }
      setDone(true);
    } catch {
      setSubmitting(false);
      setErr("Network error while submitting. Please try again.");
    }
  }

  if (done) {
    return (
      <main className="max-w-xl mx-auto w-full px-4 py-10 font-sans">
        <div className="voxel-card space-y-3">
          <span className="voxel-badge text-amber-300 border-amber-400">VIP PRE-BOOKED</span>
          <h1 className="font-semibold text-2xl text-white">Pre-Booking Confirmed</h1>
          <p className="text-silver text-sm leading-relaxed">
            Your VIP pre-booking for <b className="text-white">Life of Knight</b> is confirmed. Once the game launches, your activation code will be delivered first to your Gmail (
            <b className="text-white">{email}</b>).
          </p>
          <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-400/50 rounded-sm px-3 py-2">
            If you don&apos;t see the mail in your inbox, check Spam or Promotions and mark it not to spam.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto w-full px-4 py-8 space-y-6 font-sans">
      {!otpVerified ? (
        <section className="voxel-card space-y-4">
          <p className="text-xs font-medium text-violet-300">STEP 1 · UPI NAME &amp; GMAIL OTP</p>
          <h1 className="font-semibold text-2xl text-white">Buy ₹{price}</h1>

          <div className="rounded-sm border-2 border-red-500 bg-red-950/85 px-4 py-3 text-left shadow-[0_0_18px_rgba(239,68,68,0.35)]">
            <p className="font-voxel text-xs tracking-wider text-red-300 uppercase">
              ⚠ CAUTION
            </p>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed text-red-100">
              Enter the exact UPI ID registered holder name shown in your UPI app from which you will pay — not a random nickname. We use this to match your payment and deliver your activation code. If it does not match, no code will be sent to your Gmail and your order will be rejected.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-silver">
              UPI ID Registered Name <span className="text-xs text-violet-200">(Name shown on your UPI app ID)</span> *
            </span>
            <input
              value={upiName}
              onChange={(e) => setUpiName(e.target.value)}
              placeholder="e.g. Name shown on GPay / PhonePe / Paytm UPI ID"
              className="voxel-inp"
              disabled={otpSent}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-silver">Gmail ID *</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="voxel-inp font-mono"
              disabled={otpSent}
            />
          </label>

          {!otpSent ? (
            <button
              type="button"
              className="voxel-btn voxel-btn-gold w-full"
              onClick={handleSendOtp}
              disabled={sendingOtp}
            >
              {sendingOtp ? <SwordWitchSpinner /> : "Send OTP on Gmail"}
            </button>
          ) : (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-sm font-medium text-silver">Enter 6-Digit Gmail OTP *</span>
                <input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className="voxel-inp font-mono"
                />
              </label>
              <button
                type="button"
                className="voxel-btn voxel-btn-emerald w-full"
                onClick={handleVerifyOtp}
                disabled={verifyingOtp}
              >
                {verifyingOtp ? <SwordWitchSpinner /> : "Verify OTP & Continue"}
              </button>
            </div>
          )}

          {err && <p className="text-red-300 text-sm bg-red-950/60 border border-red-500/60 p-3">{err}</p>}
        </section>
      ) : (
        <section className="voxel-card space-y-4">
          <p className="text-xs font-medium text-emerald-300">STEP 2 · PAY ₹{price} VIA UPI APP</p>
          <p className="text-sm text-silver">
            UPI Name: <b className="text-white">{upiName}</b> · Gmail: <b className="text-violet-200">{email}</b>
          </p>
          <p className="text-xs text-silver font-mono">UPI ID: {upiId}</p>

          <button type="button" className="voxel-btn voxel-btn-gold w-full" onClick={handlePayViaUpi}>
            Pay ₹{price} via UPI App
          </button>

          <div className="rounded-sm border border-amber-400/70 bg-amber-950/60 px-4 py-3 text-left">
            <p className="text-xs sm:text-sm leading-relaxed text-amber-100">
              <b className="text-amber-300">Important:</b> After completing your payment in the UPI app, please return to this website and tap the <b className="text-white">Done</b> button below so we receive your payment confirmation.
            </p>
          </div>

          {upiClicked && (
            <button
              type="button"
              className="voxel-btn voxel-btn-emerald w-full"
              onClick={handleDoneConfirm}
              disabled={submitting}
            >
              {submitting ? <SwordWitchSpinner /> : "Done"}
            </button>
          )}

          {err && <p className="text-red-300 text-sm bg-red-950/60 border border-red-500/60 p-3">{err}</p>}
        </section>
      )}
    </main>
  );
}
