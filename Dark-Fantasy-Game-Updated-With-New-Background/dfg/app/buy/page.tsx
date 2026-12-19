"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

const FALLBACK_UPI_ID = "8577989016@fam";

function createSimplePdfBlob(lines: string[]): Blob {
  const esc = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, " ")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");

  const streamLines = ["BT", "/F1 18 Tf", "50 780 Td", "(DARK FANTASY GAME - ORDER RECEIPT) Tj", "/F1 12 Tf", "0 -30 Td"];
  lines.forEach((line, idx) => {
    if (idx > 0) streamLines.push("0 -22 Td");
    streamLines.push(`(${esc(line)}) Tj`);
  });
  streamLines.push("ET");

  const stream = streamLines.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function downloadOrderPdf(data: { orderId: string; password: string; customer: string; utr: string; price: number }) {
  const blob = createSimplePdfBlob([
    "--------------------------------------------------",
    `User ID / Username: ${data.orderId}`,
    `Order PIN: ${data.password}`,
    `Customer Name: ${data.customer}`,
    `UTR: ${data.utr}`,
    `Amount Paid: Rs. ${data.price}`,
    `Status: PENDING VERIFICATION`,
    `Date: ${new Date().toLocaleString("en-IN")}`,
    "--------------------------------------------------",
    "Keep this PDF safe. Open /portal with User ID & PIN",
    "to check approval and get your activation code."
  ]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Receipt-${data.orderId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function BuyPage() {
  const [cfg, setCfg] = useState<any>({ price: 299, upi: FALLBACK_UPI_ID, payee: "Dark Fantasy Game" });
  const [upiOpened, setUpiOpened] = useState(false);
  const [err, setErr] = useState("");
  const [uploadNote, setUploadNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.price === "number") {
          setCfg({
            ...data,
            upi: String(data.upi || "").trim() || FALLBACK_UPI_ID
          });
        }
      })
      .catch(() => {});
  }, []);

  const price = cfg?.price ?? 299;
  const upiId = String(cfg?.upi || "").trim() || FALLBACK_UPI_ID;
  const payee = encodeURIComponent(String(cfg?.payee || "Dark Fantasy Game"));
  const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${payee}&am=${price}&cu=INR`;

  function openUpiApp() {
    setErr("");
    setUpiOpened(true);
    window.location.href = upiIntentUrl;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setUploadNote("");
    setBusy(true);

    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const username = String(f.get("username") || "").trim().toLowerCase();
    const customer = String(f.get("customer") || "").trim();
    const utr = String(f.get("utr") || "").trim().toUpperCase();
    const pin = String(f.get("pin") || "").trim();
    const proof = f.get("proof") as File | null;

    if (!proof || proof.size === 0) {
      setBusy(false);
      setErr("Please attach your payment screenshot after completing the UPI payment.");
      return;
    }

    if (!/^[A-Z0-9]{8,30}$/.test(utr)) {
      setBusy(false);
      setErr("Enter a valid 12-digit UTR / reference number from your UPI app.");
      return;
    }

    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          customer,
          sender: customer,
          utr,
          pin,
          confirm: f.get("confirm") === "on"
        })
      });
      const d = await r.json();
      if (!r.ok) {
        setBusy(false);
        setErr(d.error || "Could not create order.");
        return;
      }

      const fd = new FormData();
      fd.set("file", proof);
      fd.set("kind", "payment");
      const upRes = await fetch("/api/portal/upload", { method: "POST", body: fd });
      if (!upRes.ok) {
        const upErr = await upRes.json().catch(() => ({}));
        setUploadNote(upErr.error || "Order saved, but screenshot upload failed. Re-upload inside /portal.");
      }

      const summary = { ...d, customer, utr, price: d.price ?? price };
      setBusy(false);
      setDone(summary);
      try {
        downloadOrderPdf({
          orderId: summary.orderId,
          password: summary.password,
          customer,
          utr,
          price: summary.price
        });
      } catch {}
    } catch {
      setBusy(false);
      setErr("Network error while submitting.");
    }
  }

  if (done) {
    return (
      <main className="max-w-xl mx-auto w-full px-4 py-10">
        <div className="voxel-card space-y-4">
          <span className="voxel-badge text-amber-300 border-amber-400">STATUS: PENDING</span>
          <h1 className="font-display font-bold text-2xl text-white">Keep This PDF Safe</h1>
          <p className="text-silver text-sm">
            Receipt downloaded. User ID: <b className="text-amber-300">{done.orderId}</b> · PIN:{" "}
            <b className="text-violet-200">{done.password}</b> · UTR: <b className="font-mono text-white">{done.utr}</b>.
            Verification is currently pending.
          </p>
          {uploadNote && <p className="text-amber-300 text-sm">{uploadNote}</p>}
          <Link className="voxel-btn voxel-btn-gold w-full text-center" href="/portal">
            OPEN PORTAL WITH USER ID &amp; PIN →
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto w-full px-4 py-8 space-y-6">
      <section className="voxel-card space-y-4">
        <p className="font-voxel text-xs text-violet-300">STEP 1 · FIXED ₹{price} UPI APP</p>
        <h1 className="font-display font-bold text-2xl text-white">Buy Dark Fantasy Game</h1>
        <p className="text-xs text-silver font-mono">UPI ID: {upiId}</p>
        <button type="button" className="voxel-btn voxel-btn-gold w-full" onClick={openUpiApp}>
          PAY ₹{price} VIA UPI APP
        </button>
        {!upiOpened && (
          <button
            type="button"
            className="text-xs underline text-silver"
            onClick={() => setUpiOpened(true)}
          >
            Already paid in UPI app? Unlock screenshot &amp; PIN form
          </button>
        )}
      </section>

      {upiOpened && (
        <form onSubmit={submit} className="voxel-card space-y-4">
          <p className="font-voxel text-xs text-emerald-300">STEP 2 · UTR, SCREENSHOT, USER ID &amp; PIN</p>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">12-DIGIT UTR / REF NO. *</span>
            <input
              name="utr"
              required
              pattern="[A-Za-z0-9]{8,30}"
              placeholder="e.g. 601234567890"
              className="voxel-inp font-mono"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">PAYMENT SCREENSHOT *</span>
            <input name="proof" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="voxel-inp text-sm" />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">YOUR NAME *</span>
            <input name="customer" required minLength={2} maxLength={80} className="voxel-inp" />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">CREATE USER ID / USERNAME *</span>
            <input name="username" required pattern="[A-Za-z0-9_]{3,20}" className="voxel-inp font-mono" />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">SET 4–6 DIGIT PIN *</span>
            <input name="pin" required pattern="[0-9]{4,6}" inputMode="numeric" className="voxel-inp font-mono" />
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" name="confirm" required className="mt-1" />
            <span className="text-sm text-silver">I confirm I paid ₹{price} to {upiId} and attached the payment screenshot.</span>
          </label>
          {err && <p className="text-red-300 text-sm bg-red-950/60 border border-red-500/60 p-3">{err}</p>}
          <button type="submit" className="voxel-btn voxel-btn-emerald w-full" disabled={busy}>
            {busy ? "SAVING..." : "SAVE & DOWNLOAD PDF RECEIPT"}
          </button>
        </form>
      )}
    </main>
  );
}
