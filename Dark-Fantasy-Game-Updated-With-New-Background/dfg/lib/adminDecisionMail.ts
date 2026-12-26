import crypto from "crypto";

export type OrderDecision = "approved" | "rejected";

function getSecret(): string {
  return process.env.ADMIN_ACTION_SECRET || process.env.OTP_SECRET || "";
}

export function createDecisionToken(params: {
  orderId: string;
  email: string;
  upiName: string;
  price: number;
  decision: OrderDecision;
  expiresInMs?: number;
}): string {
  const secret = getSecret();
  if (!secret) throw new Error("ADMIN_ACTION_SECRET or OTP_SECRET is missing.");

  const payload = {
    orderId: params.orderId,
    email: params.email.trim().toLowerCase(),
    upiName: params.upiName.trim(),
    price: Number(params.price),
    decision: params.decision,
    exp: Date.now() + (params.expiresInMs ?? 1000 * 60 * 60 * 24 * 7),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifyDecisionToken(token: string) {
  const secret = getSecret();
  if (!secret || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;

  const expectedSig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    if (parsed.decision !== "approved" && parsed.decision !== "rejected") return null;
    return parsed as {
      orderId: string;
      email: string;
      upiName: string;
      price: number;
      decision: OrderDecision;
      exp: number;
    };
  } catch {
    return null;
  }
}

export function buildAdminReviewEmailHtml(params: {
  orderId: string;
  upiName: string;
  email: string;
  price: number;
  approveUrl: string;
  rejectUrl: string;
}) {
  const { orderId, upiName, email, price, approveUrl, rejectUrl } = params;

  return `
  <div style="margin:0;padding:24px;background:#090812;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0;">
    <div style="max-width:580px;margin:0 auto;background:#131024;border:1px solid #4c3b7a;border-radius:8px;padding:24px;">
      <h2 style="margin:0 0 12px;color:#fbbf24;">New Pre-Booking Verification — Life of Knight</h2>
      <p style="margin:0 0 16px;color:#cbd5e1;font-size:14px;">
        A client completed the payment step. Review the details below and click Approve or Reject:
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <tr><td style="padding:6px 0;color:#94a3b8;">Order ID</td><td style="padding:6px 0;color:#fff;"><strong>${orderId}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">UPI Name</td><td style="padding:6px 0;color:#fff;"><strong>${upiName}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Client Gmail</td><td style="padding:6px 0;color:#fff;"><strong>${email}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#94a3b8;">Amount</td><td style="padding:6px 0;color:#fff;"><strong>₹${price}</strong></td></tr>
      </table>
      <div style="display:flex;gap:12px;">
        <a href="${approveUrl}" style="display:inline-block;padding:12px 20px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
          Approve
        </a>
        <a href="${rejectUrl}" style="display:inline-block;padding:12px 20px;background:#dc2626;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
          Reject
        </a>
      </div>
    </div>
  </div>`;
}

export function buildClientDecisionEmail(params: {
  decision: OrderDecision;
  upiName: string;
  orderId: string;
  price: number;
  supportEmail: string;
}) {
  const { decision, upiName, orderId, price, supportEmail } = params;
  const spamNoteText =
    "If you don't see the mail in your inbox, check Spam or Promotions and mark it not to spam.";
  const spamNoteHtml = `<p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#fde68a;">If you don't see the mail in your inbox, check Spam or Promotions and mark it not to spam.</p>`;

  if (decision === "approved") {
    return {
      subject: "Payment Approved — Life of Knight VIP Pre-Booking",
      text: `Congratulations ${upiName}! Your payment of ₹${price} for Order ${orderId} has been approved by the admin. Once the app/game launches, the full message and your activation code will be sent to you. ${spamNoteText}`,
      html: `
      <div style="margin:0;padding:28px 16px;background:#07060f;font-family:Georgia,'Times New Roman',serif;color:#f1f5f9;">
        <div style="max-width:580px;margin:0 auto;background:linear-gradient(180deg,#18132d 0%,#100d1f 100%);border:1px solid #d4af37;border-radius:10px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,0.45);">
          <div style="padding:26px 28px;border-bottom:1px solid rgba(212,175,55,0.35);background:radial-gradient(circle at top,#2d1f54 0%,#141026 75%);">
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#facc15;">
              VIP Priority Access
            </div>
            <h1 style="margin:8px 0 0;font-size:26px;font-weight:700;letter-spacing:0.6px;color:#ffffff;">
              Life of Knight
            </h1>
          </div>
          <div style="padding:28px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.8;color:#e2e8f0;">
            <p style="margin:0 0 14px;color:#fde68a;font-size:17px;">
              Congratulations, <strong>${upiName}</strong>!
            </p>
            <p style="margin:0 0 14px;">
              Your payment of <strong style="color:#4ade80;">₹${price}</strong> for Order
              <strong style="color:#ffffff;">${orderId}</strong> has been approved by the admin.
            </p>
            <p style="margin:0 0 18px;">
              Your VIP pre-booking is now locked in. As soon as the app officially launches, the full message and your activation code will be delivered to you.
            </p>
            ${spamNoteHtml}
            <div style="margin-top:24px;padding-top:16px;border-top:1px solid rgba(148,163,184,0.22);font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#94a3b8;">
              <div style="color:#f8fafc;font-weight:bold;">Life of Knight Team</div>
              <div>Official Launch &amp; Support Desk</div>
            </div>
          </div>
        </div>
      </div>`,
    };
  }

  return {
    subject: "Pre-Booking Rejected — Payment Not Verified (Life of Knight)",
    text: `Hello ${upiName}, your request (Order ${orderId}) has been rejected because we did not receive your payment. If you have already completed the payment, please send a screenshot to ${supportEmail}. ${spamNoteText}`,
    html: `
    <div style="margin:0;padding:28px 16px;background:#090812;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0;">
      <div style="max-width:580px;margin:0 auto;background:#131024;border:1px solid #7f1d1d;border-radius:10px;overflow:hidden;">
        <div style="padding:22px 28px;background:#1d1018;border-bottom:1px solid #7f1d1d;">
          <h1 style="margin:0;font-size:22px;color:#f87171;letter-spacing:0.4px;">
            Pre-Booking Rejected
          </h1>
        </div>
        <div style="padding:28px;font-size:14px;line-height:1.75;">
          <p style="margin:0 0 14px;color:#f1f5f9;">Hello <strong>${upiName}</strong>,</p>
          <p style="margin:0 0 14px;color:#ef4444;font-weight:600;">
            Your request (Order ID: ${orderId}) has been rejected because we did not receive your payment. If you have already completed the payment, please send a screenshot of your payment to ${supportEmail}.
          </p>
          ${spamNoteHtml}
          <div style="margin-top:24px;padding-top:16px;border-top:1px solid #2b2347;font-size:12px;color:#94a3b8;">
            <div style="color:#f8fafc;font-weight:bold;">Life of Knight Team</div>
            <div>Support &amp; Verification Desk</div>
          </div>
        </div>
      </div>
    </div>`,
  };
}
