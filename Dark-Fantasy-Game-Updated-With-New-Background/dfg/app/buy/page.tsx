"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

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

function downloadOrderPdf(data: {
  orderId: string;
  password: string;
  customer: string;
  utr: string;
  price: number;
}) {
  const blob = createSimplePdfBlob([
    "--------------------------------------------------",
    `User ID / Username: ${data.orderId}`,
    `Order PIN: ${data.password}`,
    `Customer Name: ${data.customer}`,
    `UTR Number: ${data.utr}`,
    `Amount Paid: Rs. ${data.price}`,
    `Date: ${new Date().toLocaleString("en-IN")}`,
    "--------------------------------------------------",
    "Keep this PDF safe. Use your User ID and PIN on",
    "the Order Portal to check verification status",
    "and receive your activation code."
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
  const [cfg, setCfg] = useState<any>({ price: 299, qrUrl: "/payment-qr.png", upi: "", payee: "Dark Fantasy Game" });
  const [showQr, setShowQr] = useState(true);
  const [err, setErr] = useState("");
  const [uploadNote, setUploadNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [copiedField, setCopiedField] = useState("");

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.price === "number") setCfg(data);
      })
      .catch(() => {});
  }, []);

  const price = cfg?.price ?? 299;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    setUploadNote("");
    setBusy(true);

    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const username = String(f.get("username") || "").trim().toLowerCase();
    const customer = String(f.get("customer") || "").trim();
    const sender = String(f.get("sender") || "").trim();
    const utr = String(f.get("utr") || "").trim();
    const pin = String(f.get("pin") || "").trim();

    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          customer,
          sender,
          utr,
          pin,
          confirm: f.get("confirm") === "on"
        })
      });
      const d = await r.json();

      if (!r.ok) {
        setBusy(false);
        setErr(d.error || "Could not submit order. Please check your details.");
        return;
      }

      const proof = f.get("proof") as File | null;
      if (proof && proof.size > 0) {
        const fd = new FormData();
        fd.set("file", proof);
        fd.set("kind", "payment");
        const upRes = await fetch("/api/portal/upload", { method: "POST", body: fd });
        if (!upRes.ok) {
          const upErr = await upRes.json().catch(() => ({}));
          setUploadNote(
            upErr.error || "Order was saved, but screenshot upload failed. You can upload it inside your Order Portal chat."
          );
        }
      }

      const orderSummary = {
        ...d,
        customer,
        utr,
        price: d.price ?? price
      };

      setBusy(false);
      setDone(orderSummary);

      try {
        downloadOrderPdf({
          orderId: orderSummary.orderId,
          password: orderSummary.password,
          customer: orderSummary.customer,
          utr: orderSummary.utr,
          price: orderSummary.price
        });
      } catch {
        // Ignore if browser blocks auto-download; manual button is shown
      }
    } catch {
      setBusy(false);
      setErr("Network error while submitting order. Please check your connection and try again.");
    }
  }

  function copyText(label: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(""), 2000);
  }

  if (done) {
    return (
      <main className="max-w-xl mx-auto w-full px-4 py-10">
        <div className="voxel-card space-y-5" role="status">
          <span className="voxel-badge text-amber-300 border-amber-400">
            ⏳ ORDER CREATED · PENDING MANUAL VERIFICATION
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-violet-100">
            Save Your Login Details
          </h1>
          <p className="text-silver text-base">
            A PDF receipt has been <b className="text-emerald-300">downloaded automatically</b>. Use your User ID and PIN below to check verification status and get your activation code.
          </p>

          <div className="space-y-3 bg-[#0a0814] border-2 border-[#3f3466] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-voxel text-xs text-silver">YOUR USER ID / USERNAME</p>
                <p className="font-voxel text-lg text-amber-300 select-all">{done.orderId}</p>
              </div>
              <button
                type="button"
                className="voxel-btn voxel-btn-ghost !py-1.5 !px-3 text-xs"
                onClick={() => copyText("id", done.orderId)}
              >
                {copiedField === "id" ? "COPIED!" : "COPY ID"}
              </button>
            </div>

            <hr className="border-[#261f40]" />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-voxel text-xs text-silver">YOUR PIN</p>
                <p className="font-mono text-base text-violet-200 break-all select-all">{done.password}</p>
              </div>
              <button
                type="button"
                className="voxel-btn voxel-btn-ghost !py-1.5 !px-3 text-xs"
                onClick={() => copyText("pass", done.password)}
              >
                {copiedField === "pass" ? "COPIED!" : "COPY PIN"}
              </button>
            </div>
          </div>

          {uploadNote && (
            <p className="text-amber-300 text-sm bg-amber-950/40 border border-amber-500/40 p-3">
              {uploadNote}
            </p>
          )}

          <p className="text-silver text-sm">
            Payment status is currently <b>PENDING</b>. An admin will manually verify your ₹{done.price ?? price} UPI payment against bank records before sending your unique activation code in your private order chat.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              className="voxel-btn voxel-btn-emerald w-full text-center"
              onClick={() =>
                downloadOrderPdf({
                  orderId: done.orderId,
                  password: done.password,
                  customer: done.customer || "",
                  utr: done.utr || "",
                  price: done.price ?? price
                })
              }
            >
              DOWNLOAD PDF RECEIPT
            </button>
            <Link className="voxel-btn voxel-btn-gold w-full text-center" href="/portal">
              OPEN PRIVATE ORDER PORTAL →
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-2xl mx-auto w-full px-4 py-8 space-y-6">
      {/* Step 1: Payment & QR */}
      <section className="voxel-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-voxel text-xs text-violet-300">STEP 1 · SCAN &amp; PAY</p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">
              DARK FANTASY GAME — FULL VERSION
            </h1>
          </div>
          <div className="bg-[#0e0b1a] border-2 border-amber-400 px-4 py-2 text-right">
            <p className="font-voxel text-[10px] text-silver">ONE-TIME PRICE</p>
            <p className="font-voxel text-2xl text-amber-300">₹{price}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="voxel-btn voxel-btn-gold"
            onClick={() => setShowQr((prev) => !prev)}
          >
            {showQr ? "HIDE UPI QR CODE" : `SHOW UPI QR CODE (₹${price})`}
          </button>
          <Link href="/portal" className="voxel-btn voxel-btn-ghost">
            ALREADY ORDERED? LOGIN
          </Link>
        </div>

        {showQr && (
          <div className="bg-[#0c0a16] border-2 border-[#433769] p-4 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-[#12101c] p-2 border-2 border-amber-400/70 shrink-0">
              <img
                src={cfg?.qrUrl || "/payment-qr.png"}
                alt={`Official UPI Payment QR Code for ₹${price}`}
                className="w-56 h-auto object-contain block"
              />
            </div>
            <div className="space-y-2 text-sm sm:text-base">
              <p className="font-voxel text-xs text-amber-300">OFFICIAL UPI PAYMENT QR</p>
              <p className="text-silver">
                Scan this QR code using any UPI app (GPay, PhonePe, Paytm, BHIM) and pay{" "}
                <b className="text-white">exact ₹{price}</b>.
              </p>
              {cfg?.upi && (
                <p className="text-xs font-mono text-violet-200 bg-[#17132b] px-2.5 py-1.5 border border-[#3a2f63]">
                  UPI ID: <span className="select-all">{cfg.upi}</span>
                </p>
              )}
              <p className="text-xs text-amber-200/90">
                Note: All payments are manually verified by the admin. Never share fake UTR numbers.
              </p>
            </div>
          </div>
        )}

        <ol className="list-decimal ml-5 space-y-1 text-silver text-base">
          <li>Scan the official UPI QR code above and pay <b className="text-white">₹{price}</b>.</li>
          <li>Copy the <b className="text-white">UTR / UPI Transaction Reference Number</b> from your UPI app.</li>
          <li>Fill out the form below, choose your own <b className="text-white">User ID</b> &amp; <b className="text-white">4–6 digit PIN</b>.</li>
          <li>Your <b className="text-white">User ID &amp; PIN PDF</b> will download automatically to track approval.</li>
        </ol>
      </section>

      {/* Step 2: Payment Proof Submission */}
      <form onSubmit={submit} className="voxel-card space-y-4">
        <div>
          <p className="font-voxel text-xs text-emerald-300">STEP 2 · SUBMIT PAYMENT DETAILS</p>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-white">I Have Paid ₹{price}</h2>
        </div>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">CHOOSE YOUR USER ID / USERNAME *</span>
          <input
            name="username"
            required
            pattern="[A-Za-z0-9_]{3,20}"
            minLength={3}
            maxLength={20}
            title="3 to 20 characters (only letters, numbers, or underscore _)"
            placeholder="e.g. rahul07 or amit_verma"
            className="voxel-inp font-mono"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">SET YOUR OWN 4 TO 6 DIGIT PIN *</span>
          <input
            name="pin"
            type="text"
            inputMode="numeric"
            required
            pattern="[0-9]{4,6}"
            minLength={4}
            maxLength={6}
            title="Enter a 4 to 6 digit numeric PIN (e.g. 1234 or 482910)"
            placeholder="e.g. 4829 or 482910"
            className="voxel-inp font-mono"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">FULL NAME *</span>
          <input
            name="customer"
            required
            minLength={2}
            maxLength={80}
            placeholder="Enter your name"
            className="voxel-inp"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">UPI PAYER NAME (NAME ON BANK / UPI ACCOUNT) *</span>
          <input
            name="sender"
            required
            minLength={2}
            maxLength={80}
            placeholder="Name shown in your UPI app"
            className="voxel-inp"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">UTR / TRANSACTION REFERENCE NUMBER *</span>
          <input
            name="utr"
            required
            pattern="[A-Za-z0-9]{8,30}"
            title="Enter the 8 to 30 character alphanumeric UTR / reference number"
            placeholder="e.g. 432198765432"
            className="voxel-inp font-mono"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-voxel text-xs text-silver">
            PAYMENT SCREENSHOT (OPTIONAL · JPG, PNG, WEBP, PDF · MAX 5 MB)
          </span>
          <input
            name="proof"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="voxel-inp text-sm"
          />
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer pt-1">
          <input type="checkbox" name="confirm" required className="mt-1.5 w-4 h-4 accent-violet-500" />
          <span className="text-sm sm:text-base text-silver">
            I confirm that I paid exactly <b className="text-white">₹{price}</b> and the UTR &amp; payer details above are genuine.
          </span>
        </label>

        {err && (
          <p role="alert" className="text-red-300 bg-red-950/60 border-2 border-red-500/70 p-3 text-sm">
            {err}
          </p>
        )}

        <button type="submit" className="voxel-btn voxel-btn-emerald w-full" disabled={busy}>
          {busy ? "SUBMITTING ORDER..." : `SUBMIT ₹${price} PAYMENT DETAILS`}
        </button>
      </form>
    </main>
  );
}