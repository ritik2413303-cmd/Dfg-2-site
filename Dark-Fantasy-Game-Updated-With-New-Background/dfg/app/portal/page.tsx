"use client";
import { useEffect, useState } from "react";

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
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState("");

  // Check if customer already has a valid session cookie on mount
  useEffect(() => {
    api({ action: "me" }).then((m) => {
      if (m.ok && m.d?.order) setData(m.d);
      setChecking(false);
    });
  }, []);

  // Poll chat & order updates every 6 seconds while logged in
  useEffect(() => {
    if (!data) return;
    const t = setInterval(async () => {
      const m = await api({ action: "me" });
      if (m.ok && m.d?.order) setData(m.d);
    }, 6000);
    return () => clearInterval(t);
  }, [Boolean(data)]);

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    const f = new FormData(e.currentTarget);
    const l = await api({
      action: "login",
      orderId: String(f.get("o") || "").trim().toLowerCase(),
      password: String(f.get("p") || "").trim()
    });
    if (!l.ok) {
      setErr(l.d.error || "Unable to open order.");
      return;
    }
    const m = await api({ action: "me" });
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
      setErr(r.d.error || "Could not send message.");
    }
  }

  if (checking) {
    return (
      <main className="max-w-md mx-auto w-full px-4 py-12 text-center">
        <div className="voxel-card">
          <p className="font-voxel text-xs text-violet-300">LOADING ORDER PORTAL...</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-md mx-auto w-full px-4 py-10">
        <form onSubmit={login} className="voxel-card space-y-4">
          <span className="voxel-badge text-violet-300">PRIVATE CUSTOMER ACCESS</span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">Open Your Order</h1>
          <p className="text-silver text-sm">
            Enter the User ID / Username and 4–6 digit PIN you set when you placed your order.
          </p>

          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">USER ID / USERNAME</span>
            <input
              name="o"
              required
              placeholder="e.g. rahul07"
              className="voxel-inp font-mono"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">YOUR PIN</span>
            <input
              name="p"
              type="password"
              inputMode="numeric"
              required
              placeholder="Enter your 4–6 digit PIN"
              className="voxel-inp font-mono"
            />
          </label>

          {err && (
            <p role="alert" className="text-red-300 bg-red-950/60 border-2 border-red-500/70 p-3 text-sm">
              {err}
            </p>
          )}

          <button type="submit" className="voxel-btn voxel-btn-gold w-full">
            UNLOCK ORDER PORTAL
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

  const paymentStatusLabel =
    o.status === "APPROVED"
      ? "VERIFIED BY ADMIN"
      : o.status === "REJECTED"
      ? "REJECTED BY ADMIN"
      : "PENDING MANUAL VERIFICATION";

  return (
    <main className="max-w-3xl mx-auto w-full px-4 py-8 space-y-5">
      {/* Order & Payment Status Header */}
      <section className="voxel-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-voxel text-xs text-violet-300">PRIVATE ORDER PORTAL</p>
            <h1 className="font-voxel text-xl sm:text-2xl text-white mt-1">{o.id}</h1>
            <p className="text-silver text-sm mt-1">
              Customer: <b className="text-white">{o.customer_name}</b> · Amount:{" "}
              <b className="text-amber-300">₹{o.price_inr ?? 299}</b>
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5">
            <span className={`voxel-badge ${statusColor}`}>ORDER: {o.status}</span>
            <span className="font-voxel text-[11px] text-silver">
              PAYMENT: <b className="text-white">{paymentStatusLabel}</b>
            </span>
          </div>
        </div>

        {pay && (
          <div className="bg-[#0b0914] border border-[#322952] p-3 text-sm flex flex-wrap justify-between gap-2">
            <span>
              UPI Payer: <b className="text-white">{pay.sender_name}</b>
            </span>
            <span>
              UTR: <b className="font-mono text-violet-200">{pay.utr}</b>
            </span>
            <span>
              Proof: <b className="text-silver">{pay.has_screenshot ? "Uploaded" : "None"}</b>
            </span>
          </div>
        )}

        {o.decision_reason && (
          <div className="bg-[#120e22] border-l-4 border-violet-400 p-3 text-sm">
            <span className="font-voxel text-xs text-violet-300">ADMIN NOTE: </span>
            <span className="text-white">{o.decision_reason}</span>
          </div>
        )}
      </section>

      {/* Private Customer-Admin Chat */}
      <section className="voxel-card space-y-4" aria-live="polite">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-xl text-white">Private Order Chat</h2>
          <span className="font-voxel text-[10px] text-silver">END-TO-END ORDER SCOPED</span>
        </div>

        <div className="bg-[#090711] border-2 border-[#2d2449] p-3 sm:p-4 max-h-[26rem] overflow-y-auto space-y-3">
          {data.messages?.length === 0 && (
            <p className="text-silver text-center py-6">
              No messages yet. Once the admin verifies your ₹{o.price_inr ?? 299} payment, your unique activation code will appear right here.
            </p>
          )}

          {data.messages?.map((m: any) => {
            if (m.kind === "code") {
              return (
                <div
                  key={m.id}
                  className="border-2 border-emerald-400 bg-emerald-950/35 p-4 space-y-2 shadow-[0_0_24px_rgba(16,185,129,0.2)]"
                >
                  <p className="font-voxel text-xs text-emerald-300">
                    ★ YOUR DARK FANTASY GAME ACTIVATION CODE ★
                  </p>
                  <p className="font-mono text-lg sm:text-xl text-white bg-[#070b0a] border border-emerald-500/50 px-3 py-2 break-all select-all">
                    {m.body}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      className="voxel-btn voxel-btn-emerald !py-1.5 !px-3 text-xs"
                      onClick={() => {
                        navigator.clipboard.writeText(m.body);
                        setCopied(m.id);
                        setTimeout(() => setCopied(""), 2000);
                      }}
                    >
                      {copied === m.id ? "✓ COPIED TO CLIPBOARD" : "COPY ACTIVATION CODE"}
                    </button>
                    <span className="text-xs text-silver">
                      Delivered {new Date(m.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            }

            if (m.kind === "attachment") {
              const isCustomer = m.sender_role === "customer";
              return (
                <div
                  key={m.id}
                  className={`p-3 border ${
                    isCustomer
                      ? "ml-auto max-w-[85%] bg-[#1a1430] border-violet-500/50 text-right"
                      : "mr-auto max-w-[85%] bg-[#141122] border-[#3c315e]"
                  }`}
                >
                  <p className="font-voxel text-[10px] text-silver mb-1">
                    {isCustomer ? "YOU" : "ADMIN"} · ATTACHMENT
                  </p>
                  <a
                    className="underline text-amber-300 hover:text-amber-200 text-sm"
                    href={m.attachment_url || "#"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Attached Payment / Support File ↗
                  </a>
                  <span className="block text-[11px] opacity-60 mt-1">
                    {new Date(m.created_at).toLocaleString()}
                  </span>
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
                <p className="font-voxel text-[10px] text-silver mb-1">
                  {isCustomer ? "YOU" : "ADMIN"}
                </p>
                <p className="text-white whitespace-pre-wrap break-words">{m.body}</p>
                <span className="block text-[11px] opacity-60 mt-1">
                  {new Date(m.created_at).toLocaleString()}
                  {isCustomer && (m.read_at ? " · read" : " · sent")}
                </span>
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
            aria-label="Message"
          />
          <button type="submit" className="voxel-btn voxel-btn-gold" disabled={sending}>
            {sending ? "SENDING..." : "SEND MESSAGE"}
          </button>
        </form>

        <form
          className="pt-2 border-t border-[#2b2345] flex flex-wrap items-center justify-between gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            const input = e.currentTarget.elements.namedItem("attachment") as HTMLInputElement;
            if (!input.files?.[0]) return;
            const fd = new FormData();
            fd.set("file", input.files[0]);
            fd.set("kind", "chat");
            const r = await fetch("/api/portal/upload", { method: "POST", body: fd });
            if (r.ok) {
              const m = await api({ action: "me" });
              if (m.ok) setData(m.d);
              input.value = "";
            } else {
              const d = await r.json().catch(() => ({}));
              setErr(d.error || "Upload failed.");
            }
          }}
        >
          <label className="text-sm text-silver flex flex-wrap items-center gap-2">
            <span className="font-voxel text-xs">ATTACH FILE:</span>
            <input
              name="attachment"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="text-xs"
            />
          </label>
          <button type="submit" className="voxel-btn voxel-btn-ghost !py-1.5 !px-3 text-xs">
            UPLOAD ATTACHMENT
          </button>
        </form>

        {err && (
          <p role="alert" className="text-red-300 bg-red-950/60 border-2 border-red-500/70 p-3 text-sm">
            {err}
          </p>
        )}
      </section>

      <div className="flex justify-between items-center text-sm">
        <button
          type="button"
          className="underline text-silver hover:text-white"
          onClick={async () => {
            await api({ action: "logout" });
            setData(null);
          }}
        >
          Sign out of order portal
        </button>
      </div>
    </main>
  );
}