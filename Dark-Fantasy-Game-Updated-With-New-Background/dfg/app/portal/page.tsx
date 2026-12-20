"use client";
import { useEffect, useState } from "react";

import { SwordWitchSpinner } from "@/components/SwordWitchSpinner";


async function api(b: object) {
  const r = await fetch("/api/portal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b)
  });
  return { ok: r.ok, d: await r.json().catch(() => ({})) };
}

export default function PortalPage() {
  const [data, setData] = useState<any>(null);
  const [checking, setChecking] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState("");
  const [prevStatus, setPrevStatus] = useState("");

  useEffect(() => {
    api({ action: "me" }).then((m) => {
      if (m.ok && m.d?.order) setData(m.d);
      setChecking(false);
    });
  }, []);

  useEffect(() => {
    if (!data) return;
    const t = setInterval(async () => {
      const m = await api({ action: "me" });
      if (m.ok && m.d?.order) setData(m.d);
    }, 6000);
    return () => clearInterval(t);
  }, [Boolean(data)]);

  useEffect(() => {
    const status = data?.order?.status;
    if (!status || status === prevStatus) return;
    if (prevStatus && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") Notification.requestPermission().catch(() => {});
      if (Notification.permission === "granted") {
        new Notification(
          status === "APPROVED"
            ? "Congratulations! Your approval is accepted, your code is given."
            : status === "REJECTED"
            ? "Order rejected by admin."
            : "Order status updated."
        );
      }
    }
    setPrevStatus(status);
  }, [data?.order?.status, prevStatus]);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loggingIn) return;
    setErr("");
    setLoggingIn(true);
    const f = new FormData(e.currentTarget);
    const l = await api({
      action: "login",
      orderId: String(f.get("o") || "").trim().toLowerCase(),
      password: String(f.get("p") || "").trim()
    });
    if (!l.ok) {
      setLoggingIn(false);
      setErr(l.d.error || "ऑर्डर नहीं खुल पाया।");
      return;
    }
    const m = await api({ action: "me" });
    setLoggingIn(false);
    if (m.ok) setData(m.d);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!msg.trim() || sending) return;
    setErr("");
    setSending(true);
    const r = await api({ action: "send", body: msg });
    setSending(false);
    if (r.ok) {
      setData(r.d);
      setMsg("");
    } else {
      setErr(r.d.error || "मैसेज नहीं जा पाया।");
    }
  }

  if (checking) {
    return (
      <main className="max-w-md mx-auto w-full px-4 py-12 text-center font-sans">
        <div className="voxel-card text-violet-200">
          <SwordWitchSpinner label="लोड हो रहा है..." />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-md mx-auto w-full px-4 py-10 font-sans">
        <form onSubmit={login} className="voxel-card space-y-4">
          <span className="voxel-badge text-violet-300">PRIVATE CUSTOMER ACCESS</span>
          <h1 className="font-semibold text-2xl text-white">Open Your Order</h1>
          <p className="text-silver text-sm">
            PDF रसीद में दिया गया User ID / Username और PIN डालें।
          </p>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-silver">User ID / Username</span>
            <input name="o" required placeholder="e.g. rahul07" className="voxel-inp font-mono" />
          </label>

          <label className="block space-y-1">
            <span className="text-sm font-medium text-silver">PIN</span>
            <input
              name="p"
              type="password"
              inputMode="numeric"
              required
              placeholder="4–6 digit PIN"
              className="voxel-inp font-mono"
            />
          </label>

          {err && (
            <p role="alert" className="text-red-300 bg-red-950/60 border-2 border-red-500/70 p-3 text-sm">
              {err}
            </p>
          )}

          <button type="submit" className="voxel-btn voxel-btn-gold w-full" disabled={loggingIn}>
            {loggingIn ? <SwordWitchSpinner label="लोड हो रहा है..." /> : "Unlock Order Portal"}
          </button>
        </form>
      </main>
    );
  }

  const o = data.order;
  const pay = data.payment;
  const statusColor =
    o.status === "APPROVED"
      ? "text-emerald-300 border-emerald-400"
      : o.status === "REJECTED"
      ? "text-red-300 border-red-400"
      : "text-amber-300 border-amber-400";

  return (
    <main className="max-w-3xl mx-auto w-full px-4 py-8 space-y-5 font-sans">
      {o.status === "APPROVED" && (
        <div className="border-2 border-emerald-400 bg-emerald-950/40 p-4 text-emerald-200">
          Congratulations! Your approval is accepted, your code is given. Check the activation code box below.
        </div>
      )}
      {o.status === "REJECTED" && (
        <div className="border-2 border-red-400 bg-red-950/40 p-4 text-red-200">
          Your order was rejected{o.decision_reason ? `: ${o.decision_reason}` : "."}
        </div>
      )}
      {o.status !== "APPROVED" && o.status !== "REJECTED" && (
        <div className="border-2 border-amber-400 bg-amber-950/30 p-4 text-amber-200 text-sm">
          इस PDF को संभालकर रखें, अभी आपका स्टेटस <b>PENDING</b> है।
        </div>
      )}

      <section className="voxel-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-violet-300">PRIVATE ORDER PORTAL</p>
            <h1 className="font-semibold text-2xl text-white mt-1">{o.id}</h1>
            <p className="text-silver text-sm mt-1">
              UPI Name: <b className="text-white">{o.customer_name}</b> · Amount:{" "}
              <b className="text-amber-300">₹{o.price_inr ?? 299}</b>
            </p>
          </div>
          <span className={`voxel-badge ${statusColor}`}>ORDER: {o.status}</span>
        </div>

        {pay && (
          <div className="bg-[#0b0914] border border-[#322952] p-3 text-sm flex flex-wrap justify-between gap-2">
            <span>UPI Payer: <b className="text-white">{pay.sender_name}</b></span>
            <span>Proof: <b className="text-silver">{pay.has_screenshot ? "Uploaded" : "None"}</b></span>
          </div>
        )}
      </section>

      <section className="voxel-card space-y-4" aria-live="polite">
        <h2 className="font-semibold text-xl text-white">Private Order Chat</h2>
        <div className="bg-[#090711] border-2 border-[#2d2449] p-3 sm:p-4 max-h-[26rem] overflow-y-auto space-y-3">
          {data.messages?.map((m: any) => {
            if (m.kind === "code") {
              return (
                <div key={m.id} className="border-2 border-emerald-400 bg-emerald-950/35 p-4 space-y-2">
                  <p className="text-xs font-medium text-emerald-300">YOUR ACTIVATION CODE</p>
                  <p className="font-mono text-lg text-white bg-[#070b0a] border border-emerald-500/50 px-3 py-2 break-all select-all">
                    {m.body}
                  </p>
                  <button
                    type="button"
                    className="voxel-btn voxel-btn-emerald !py-1.5 !px-3 text-xs"
                    onClick={() => {
                      navigator.clipboard.writeText(m.body);
                      setCopied(m.id);
                      setTimeout(() => setCopied(""), 2000);
                    }}
                  >
                    {copied === m.id ? "Copied" : "Copy Code"}
                  </button>
                </div>
              );
            }
            const isCustomer = m.sender_role === "customer";
            return (
              <div
                key={m.id}
                className={`p-3 border ${
                  isCustomer
                    ? "ml-auto max-w-[85%] bg-[#1b1433] border-violet-500/50"
                    : "mr-auto max-w-[85%] bg-[#131020] border-amber-500/40"
                }`}
              >
                <p className="text-[11px] font-medium text-silver mb-1">{isCustomer ? "YOU" : "ADMIN"}</p>
                <p className="text-white whitespace-pre-wrap break-words">{m.body}</p>
              </div>
            );
          })}
        </div>

        <form onSubmit={send} className="flex flex-col sm:flex-row gap-2">
          <input
            className="voxel-inp flex-1"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            maxLength={2000}
            placeholder="Write a message to the admin..."
          />
          <button type="submit" className="voxel-btn voxel-btn-gold" disabled={sending}>
            {sending ? <SwordWitchSpinner label="भेज रहे हैं..." /> : "Send Message"}
          </button>
        </form>

        {err && <p className="text-red-300 text-sm bg-red-950/60 border border-red-500/60 p-3">{err}</p>}
      </section>

      <button
        type="button"
        className="underline text-silver hover:text-white text-sm"
        onClick={async () => {
          await api({ action: "logout" });
          setData(null);
        }}
      >
        Sign out of order portal
      </button>
    </main>
  );
}
