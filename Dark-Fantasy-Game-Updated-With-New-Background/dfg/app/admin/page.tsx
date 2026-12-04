"use client";
import { useEffect, useState } from "react";

async function api(b: object) {
  const r = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b)
  });
  return { ok: r.ok, d: await r.json().catch(() => ({})) };
}

export default function AdminPage() {
  const [d, setD] = useState<any>(null);
  const [sel, setSel] = useState("");
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [mode, setMode] = useState("login");

  const load = async (extra: object = {}, o = sel) => {
    const r = await api({ action: "list", orderId: o, q, ...extra });
    if (r.ok) setD(r.d);
    else setD(null);
    return r;
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!sel) return;
    const t = setInterval(() => load({}, sel), 6000);
    return () => clearInterval(t);
  }, [sel, q]);

  const act = async (b: object, successMsg?: string) => {
    setErr("");
    setNotice("");
    const r = await api({ orderId: sel, q, ...b });
    if (r.ok) {
      setD((p: any) => ({ ...p, ...r.d }));
      if (successMsg) setNotice(successMsg);
    } else {
      setErr(r.d.error || "Action failed.");
    }
  };

  const f = (e: React.FormEvent<HTMLFormElement>) =>
    Object.fromEntries(new FormData(e.currentTarget)) as any;

  if (!d) {
    return (
      <main className="max-w-md mx-auto w-full px-4 py-10">
        <form
          className="voxel-card space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            const r = await api({ action: mode, ...f(e) });
            if (!r.ok) setErr(r.d.error || "Authentication failed.");
            else if (mode === "setup") {
              setMode("login");
              setNotice("Admin account created. Sign in now.");
            } else {
              load();
            }
          }}
        >
          <span className="voxel-badge text-amber-300">RESTRICTED ADMIN GATE</span>
          <h1 className="font-display font-bold text-2xl text-white">
            {mode === "setup" ? "Create Owner Admin" : "Admin Sign In"}
          </h1>

          <input name="email" type="email" required placeholder="Admin Email" className="voxel-inp" />
          <input
            name="password"
            type="password"
            required
            minLength={12}
            placeholder="Password (12+ chars)"
            className="voxel-inp"
          />

          {mode === "login" && (
            <input
              name="totp"
              inputMode="numeric"
              pattern="[0-9]{6}"
              placeholder="6-digit Authenticator Code (if MFA enabled)"
              className="voxel-inp font-mono"
            />
          )}

          {mode === "setup" && (
            <input name="token" required placeholder="ADMIN_SETUP_TOKEN" className="voxel-inp" />
          )}

          {err && (
            <p role="alert" className="text-red-300 bg-red-950/60 border border-red-500 p-2.5 text-sm">
              {err}
            </p>
          )}
          {notice && <p className="text-emerald-300 text-sm">{notice}</p>}

          <button type="submit" className="voxel-btn voxel-btn-gold w-full">
            {mode === "setup" ? "CREATE ADMIN" : "SIGN IN"}
          </button>

          <button
            type="button"
            className="underline text-sm text-silver block"
            onClick={() => {
              setErr("");
              setMode(mode === "login" ? "setup" : "login");
            }}
          >
            {mode === "login" ? "First-time setup" : "Back to sign in"}
          </button>
        </form>
      </main>
    );
  }

  const s = d.stats;
  const o = d.order;
  const filteredOrders = (d.orders || []).filter((x: any) =>
    statusFilter === "ALL" ? true : x.status === statusFilter
  );

  return (
    <main className="max-w-7xl mx-auto w-full px-4 py-6 space-y-5">
      {/* Top Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["TOTAL ORDERS", s.total, "text-white"],
          ["PENDING", s.pending, "text-amber-300"],
          ["APPROVED", s.approved, "text-emerald-300"],
          ["REJECTED", s.rejected, "text-red-300"],
          ["CODES SENT", s.codes, "text-violet-300"]
        ].map(([k, v, color]) => (
          <div key={k as string} className="voxel-card !p-4">
            <p className="font-voxel text-[11px] text-silver">{k}</p>
            <p className={`font-voxel text-2xl sm:text-3xl mt-1 ${color}`}>{v}</p>
          </div>
        ))}
      </div>

      {err && (
        <p role="alert" className="text-red-300 bg-red-950/70 border-2 border-red-500 p-3 text-sm">
          {err}
        </p>
      )}
      {notice && (
        <p className="text-emerald-300 bg-emerald-950/70 border-2 border-emerald-500 p-3 text-sm">
          {notice}
        </p>
      )}

      {/* Main Orders & Order Detail Workspace */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Left: Orders List */}
        <div className="voxel-card space-y-3">
          <h2 className="font-display font-bold text-xl text-white">Customer Orders</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
            className="flex gap-2"
          >
            <input
              className="voxel-inp text-sm"
              placeholder="Search Order ID or Name"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="voxel-btn !px-3 text-xs">
              GO
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {["ALL", "PENDING", "APPROVED", "REJECTED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`font-voxel text-[10px] px-2.5 py-1 border ${
                  statusFilter === st
                    ? "border-amber-400 bg-amber-500/20 text-amber-200"
                    : "border-[#3c315e] bg-[#100d1c] text-silver"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[34rem] overflow-y-auto pr-1">
            {filteredOrders.length === 0 && <p className="text-silver text-sm">No orders match filter.</p>}
            {filteredOrders.map((x: any) => {
              const badge =
                x.status === "APPROVED"
                  ? "text-emerald-300"
                  : x.status === "REJECTED"
                  ? "text-red-300"
                  : "text-amber-300";
              return (
                <button
                  key={x.id}
                  type="button"
                  className={`block w-full text-left border-2 p-2.5 transition-colors ${
                    sel === x.id
                      ? "border-amber-400 bg-[#21193b]"
                      : "border-[#322952] bg-[#0e0b1a] hover:border-violet-400"
                  }`}
                  onClick={() => {
                    setSel(x.id);
                    load({}, x.id);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-white font-bold">{x.id}</span>
                    <span className={`font-voxel text-[10px] ${badge}`}>{x.status}</span>
                  </div>
                  <p className="text-sm text-silver mt-0.5 truncate">
                    {x.customer_name} · ₹{x.price_inr ?? 299}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Order Inspection, Manual Verification, Chat & Activation Code */}
        <div className="voxel-card lg:col-span-2 space-y-4">
          {!o ? (
            <div className="py-12 text-center text-silver">
              <p className="font-voxel text-xs text-violet-300 mb-2">NO ORDER SELECTED</p>
              <p>Select an order on the left to inspect payment details, chat, or send an activation code.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#322952] pb-3">
                <div>
                  <h2 className="font-voxel text-lg sm:text-xl text-white">
                    {o.id} —{" "}
                    <span
                      className={
                        o.status === "APPROVED"
                          ? "text-emerald-300"
                          : o.status === "REJECTED"
                          ? "text-red-300"
                          : "text-amber-300"
                      }
                    >
                      {o.status}
                    </span>
                  </h2>
                  <p className="text-sm text-silver">
                    Customer: <b className="text-white">{o.customer_name}</b> · Amount:{" "}
                    <b className="text-amber-300">₹{o.price_inr ?? 299}</b> · Created:{" "}
                    {new Date(o.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Payment Submissions */}
              <div className="space-y-2">
                <p className="font-voxel text-xs text-amber-300">PAYMENT VERIFICATION DETAILS</p>
                {o.payment_submissions?.map((p: any) => (
                  <div key={p.id} className="bg-[#0b0914] border-2 border-[#3c315e] p-3 space-y-1 text-sm">
                    <p>
                      UPI Payer Name: <b className="text-white">{p.sender_name}</b>
                    </p>
                    <p>
                      UTR / Reference: <b className="font-mono text-amber-300 select-all">{p.utr}</b>
                    </p>
                    <p className="text-xs text-amber-200/90">
                      ⚠ Verify ₹{o.price_inr ?? 299} credit in your bank/UPI app before approving.
                    </p>
                    {p.screenshot_url ? (
                      <p className="pt-1">
                        <a
                          className="underline text-violet-300 hover:text-white font-semibold"
                          href={p.screenshot_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open Payment Screenshot Proof (Signed Secure Link) ↗
                        </a>
                      </p>
                    ) : (
                      <p className="text-xs text-silver">No payment screenshot attached.</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Manual Approve / Reject Controls */}
              {o.status === "PENDING" && (
                <form
                  className="bg-[#120e22] border-2 border-amber-500/40 p-3 flex flex-col sm:flex-row gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = f(e);
                    const dec = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value;
                    act(
                      { action: "decide", decision: dec, reason: v.reason },
                      `Order ${o.id} marked as ${dec}.`
                    );
                  }}
                >
                  <input
                    name="reason"
                    required
                    minLength={3}
                    placeholder="Verification note (e.g. ₹299 matched in bank statement)"
                    className="voxel-inp flex-1"
                  />
                  <button type="submit" value="APPROVED" className="voxel-btn voxel-btn-emerald">
                    APPROVE PAYMENT
                  </button>
                  <button type="submit" value="REJECTED" className="voxel-btn voxel-btn-danger">
                    REJECT
                  </button>
                </form>
              )}

              {/* Activation Code Delivery (from Owner Naitik) */}
              {o.status === "APPROVED" && (
                <div className="bg-emerald-950/25 border-2 border-emerald-500/50 p-3 space-y-2">
                  <p className="font-voxel text-xs text-emerald-300">
                    ACTIVATION CODE DELIVERY (SUPPLIED BY GAME OWNER NAITIK)
                  </p>
                  {o.activation_codes?.length > 0 ? (
                    <div className="text-sm text-emerald-200">
                      Delivered Code:{" "}
                      <b className="font-mono bg-black/50 px-2 py-0.5 select-all">
                        {o.activation_codes[0].code}
                      </b>{" "}
                      ({new Date(o.activation_codes[0].delivered_at).toLocaleString()})
                    </div>
                  ) : (
                    <form
                      className="flex flex-col sm:flex-row gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        act(
                          { action: "deliver", code: f(e).code },
                          "Activation code recorded and sent to customer chat!"
                        );
                        e.currentTarget.reset();
                      }}
                    >
                      <input
                        name="code"
                        required
                        minLength={4}
                        className="voxel-inp flex-1 font-mono"
                        placeholder="Paste unique activation code from Naitik"
                        autoComplete="off"
                      />
                      <button type="submit" className="voxel-btn voxel-btn-emerald">
                        SEND ACTIVATION CODE
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Private Order Chat */}
              <div className="space-y-2">
                <p className="font-voxel text-xs text-violet-300">PRIVATE ORDER CHAT</p>
                <div className="max-h-64 overflow-y-auto space-y-2 bg-[#090711] border-2 border-[#2d2449] p-3">
                  {d.messages?.map((m: any) => (
                    <div key={m.id} className="text-sm border-b border-[#1d1730] pb-1.5">
                      <span className="font-voxel text-[10px] text-amber-300 uppercase">
                        {m.sender_role}:{" "}
                      </span>
                      {m.kind === "code" ? (
                        <span className="font-mono text-emerald-300">[Activation Code Sent: {m.body}]</span>
                      ) : m.kind === "attachment" ? (
                        <a
                          href={m.attachment_url || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="underline text-violet-300"
                        >
                          [Open Chat Attachment ↗]
                        </a>
                      ) : (
                        <span className="text-white">{m.body}</span>
                      )}
                      <span className="block text-[10px] opacity-55">
                        {new Date(m.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                  {!d.messages?.length && <p className="text-silver text-sm">No messages yet.</p>}
                </div>

                <form
                  className="flex flex-col sm:flex-row gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act({ action: "reply", body: f(e).body }, "Reply sent.");
                    e.currentTarget.reset();
                  }}
                >
                  <input name="body" required className="voxel-inp flex-1" placeholder="Reply to customer..." />
                  <button type="submit" className="voxel-btn">
                    SEND REPLY
                  </button>
                </form>

                <form
                  className="flex flex-wrap items-center gap-2 pt-1"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const file = (el.elements.namedItem("file") as HTMLInputElement).files?.[0];
                    if (!file) return;
                    const fd = new FormData();
                    fd.set("file", file);
                    fd.set("orderId", sel);
                    const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
                    if (r.ok) {
                      el.reset();
                      load({}, sel);
                      setNotice("Attachment uploaded to chat.");
                    } else {
                      setErr((await r.json().catch(() => ({}))).error || "Upload failed.");
                    }
                  }}
                >
                  <input
                    name="file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="text-xs text-silver"
                  />
                  <button type="submit" className="voxel-btn voxel-btn-ghost !py-1.5 !px-3 text-xs">
                    ATTACH FILE
                  </button>
                </form>
              </div>

              <details className="text-xs text-silver">
                <summary className="cursor-pointer font-voxel text-[11px] text-violet-300">
                  ORDER AUDIT TRAIL ({d.audit?.length || 0})
                </summary>
                <div className="mt-2 space-y-1 bg-[#0a0814] p-2 border border-[#2d2449]">
                  {d.audit?.map((a: any, i: number) => (
                    <p key={i}>
                      {new Date(a.created_at).toLocaleString()} · <b>{a.action}</b> {a.detail || ""}
                    </p>
                  ))}
                </div>
              </details>
            </>
          )}
        </div>
      </div>

      {/* Activation Code Delivery Records Log */}
      <section className="voxel-card space-y-3">
        <h2 className="font-display font-bold text-xl text-white">Activation Code Delivery Records</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-[#3c315e] font-voxel text-xs text-silver">
                <th className="py-2 pr-4">ORDER ID</th>
                <th className="py-2 pr-4">DELIVERED ACTIVATION CODE</th>
                <th className="py-2">DELIVERED AT</th>
              </tr>
            </thead>
            <tbody>
              {(!d.codeRecords || d.codeRecords.length === 0) && (
                <tr>
                  <td colSpan={3} className="py-3 text-silver">
                    No activation codes delivered yet.
                  </td>
                </tr>
              )}
              {d.codeRecords?.map((rec: any) => (
                <tr key={rec.id} className="border-b border-[#251f3d]">
                  <td className="py-2 pr-4 font-mono text-amber-300">{rec.order_id}</td>
                  <td className="py-2 pr-4 font-mono text-emerald-300 select-all">{rec.code}</td>
                  <td className="py-2 text-silver">{new Date(rec.delivered_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Settings & MFA */}
      <div className="grid md:grid-cols-2 gap-5">
        <form
          className="voxel-card space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const v = f(e);
            act(
              { action: "settings", upi: v.upi, payee: v.payee, price: Number(v.price) },
              "Payment settings saved."
            );
          }}
        >
          <h2 className="font-display font-bold text-xl text-white">Store &amp; Price Settings</h2>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">OPTIONAL UPI ID DISPLAY TEXT</span>
            <input
              name="upi"
              placeholder="Leave blank if using QR image only"
              defaultValue={d.settings?.upi_id || ""}
              className="voxel-inp"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">PAYEE NAME *</span>
            <input
              name="payee"
              required
              placeholder="Payee name"
              defaultValue={d.settings?.payee_name || "Dark Fantasy Game"}
              className="voxel-inp"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-voxel text-xs text-silver">GAME PRICE (INR) *</span>
            <input
              name="price"
              type="number"
              required
              defaultValue={d.settings?.price_inr ?? 299}
              className="voxel-inp"
            />
          </label>
          <button type="submit" className="voxel-btn voxel-btn-gold">
            SAVE SETTINGS
          </button>
        </form>

        <section className="voxel-card space-y-3">
          <h2 className="font-display font-bold text-xl text-white">Admin Security · Authenticator MFA</h2>
          <p className="text-silver text-sm">
            Protect the admin dashboard with Time-based One-Time Passwords (Google Authenticator / Authy).
          </p>
          <button
            type="button"
            className="voxel-btn"
            onClick={async () => {
              const r = await api({ action: "mfa-start" });
              if (r.ok) setD((p: any) => ({ ...p, mfaQr: r.d.qr, mfaSecret: r.d.secret }));
              else setErr(r.d.error);
            }}
          >
            SET UP MFA
          </button>
          {d.mfaQr && (
            <div className="space-y-2 pt-2">
              <img src={d.mfaQr} alt="Authenticator setup QR" className="bg-white p-2 w-44" />
              <p className="break-all text-xs font-mono text-silver">Manual secret: {d.mfaSecret}</p>
              <form
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const code = new FormData(e.currentTarget).get("code");
                  const r = await api({ action: "mfa-confirm", code });
                  if (r.ok) {
                    setD((p: any) => ({ ...p, mfaQr: null }));
                    setNotice("MFA enabled successfully.");
                  } else setErr(r.d.error);
                }}
              >
                <input name="code" required pattern="[0-9]{6}" placeholder="6-digit code" className="voxel-inp" />
                <button type="submit" className="voxel-btn voxel-btn-emerald">
                  CONFIRM
                </button>
              </form>
            </div>
          )}
        </section>
      </div>

      <div>
        <button
          type="button"
          className="underline text-silver hover:text-white text-sm"
          onClick={async () => {
            await api({ action: "logout" });
            setD(null);
          }}
        >
          Sign out of Admin Dashboard
        </button>
      </div>
    </main>
  );
}
