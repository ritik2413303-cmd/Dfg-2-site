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
  <div style="margin:0;padding:20px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:22px;">
      <h2 style="margin:0 0 10px;font-size:19px;color:#0f172a;">Life of Knight — Order Review</h2>
      <p style="margin:0 0 14px;font-size:14px;color:#334155;">
        Review the booking details below and choose an action:
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
        <tr><td style="padding:5px 0;color:#64748b;">Order ID</td><td style="padding:5px 0;color:#0f172a;"><strong>${orderId}</strong></td></tr>
        <tr><td style="padding:5px 0;color:#64748b;">UPI Name</td><td style="padding:5px 0;color:#0f172a;"><strong>${upiName}</strong></td></tr>
        <tr><td style="padding:5px 0;color:#64748b;">Client Gmail</td><td style="padding:5px 0;color:#0f172a;"><strong>${email}</strong></td></tr>
        <tr><td style="padding:5px 0;color:#64748b;">Amount</td><td style="padding:5px 0;color:#0f172a;"><strong>Rs. ${price}</strong></td></tr>
      </table>
      <div>
        <a href="${approveUrl}" style="display:inline-block;padding:10px 18px;background:#15803d;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;margin-right:10px;">
          Approve
        </a>
        <a href="${rejectUrl}" style="display:inline-block;padding:10px 18px;background:#b91c1c;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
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
  const spamNoteHtml = `<p style="margin:14px 0 0;font-size:12px;color:#475569;">${spamNoteText}</p>`;

  if (decision === "approved") {
    return {
      subject: `Life of Knight Booking Update (${orderId})`,
      text: `Hello ${upiName}, your booking of Rs. ${price} for Order ${orderId} has been approved by the admin. Congratulations! Once the app launches, your activation code and full details will be sent to you. ${spamNoteText}`,
      html: `
      <div style="margin:0;padding:24px 16px;background:#f8fafc;font-family:Georgia,'Times New Roman',serif;color:#0f172a;">
        <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d6d3d1;border-radius:8px;padding:24px;">
          <p style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#15803d;font-weight:bold;">
            BOOKING APPROVED
          </p>
          <h1 style="margin:0 0 14px;font-size:24px;color:#0f172a;">Life of Knight</h1>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">
            Congratulations, <strong>${upiName}</strong>. Your booking of <strong>Rs. ${price}</strong> for Order <strong>${orderId}</strong> has been approved by the admin.
          </p>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.7;">
            Once the app launches, the full message and your activation code will be sent to your email.
          </p>
          ${spamNoteHtml}
          <p style="margin:18px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#64748b;">
            Life of Knight Team
          </p>
        </div>
      </div>`,
    };
  }

  return {
    subject: `Life of Knight Booking Status (${orderId})`,
    text: `Hello ${upiName}, your request for Order ${orderId} could not be approved because your payment was not received. If you have already paid, please send a screenshot to ${supportEmail}. ${spamNoteText}`,
    html: `
    <div style="margin:0;padding:24px 16px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fecaca;border-radius:8px;padding:24px;">
        <h1 style="margin:0 0 12px;font-size:20px;color:#b91c1c;">Booking Not Approved</h1>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#0f172a;">
          Hello <strong>${upiName}</strong>,
        </p>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#dc2626;font-weight:600;">
          Your request for Order ${orderId} was rejected because we did not receive your payment. If you have already completed the payment, please send a screenshot to ${supportEmail}.
        </p>
        ${spamNoteHtml}
        <p style="margin:18px 0 0;font-size:12px;color:#64748b;">
          Life of Knight Team
        </p>
      </div>
    </div>`,
  };
}
