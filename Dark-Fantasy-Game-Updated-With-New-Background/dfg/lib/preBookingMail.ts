export function buildPreBookingEmailHtml(params: {
  upiName: string;
  email: string;
  price: number;
  orderId?: string;
}) {
  const { upiName, email, price, orderId } = params;

  return `
  <div style="margin:0;padding:24px;background:#090812;font-family:Georgia,'Times New Roman',serif;color:#e2e8f0;">
    <div style="max-width:580px;margin:0 auto;background:#131024;border:1px solid #4c3b7a;border-radius:8px;overflow:hidden;">
      <div style="padding:24px 28px;background:linear-gradient(135deg,#241646 0%,#120e22 100%);border-bottom:1px solid #3c2f63;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#fbbf24;font-family:Arial,sans-serif;">
          VIP Priority Pre-Booking
        </div>
        <h1 style="margin:8px 0 0;font-size:24px;color:#ffffff;letter-spacing:1px;">
          Life of Knight
        </h1>
      </div>

      <div style="padding:28px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#e2e8f0;">
        <p style="margin:0 0 14px;">Hello <strong>${upiName}</strong>,</p>

        <p style="margin:0 0 14px;">
          Your pre-booking for <strong>Life of Knight</strong> (₹${price}) is confirmed. Your name has been saved on our
          <strong>VIP Priority List</strong>, so once the game officially launches, your activation code will be delivered
          to <strong>${email}</strong> first.
        </p>

        <div style="margin:18px 0;padding:14px 16px;background:#1a1530;border-left:4px solid #f59e0b;border-radius:4px;">
          <div style="font-size:13px;color:#fde68a;font-weight:bold;margin-bottom:4px;">
            Early Access Status
          </div>
          <div style="font-size:13px;color:#f1f5f9;">
            No activation code is issued before launch. Priority delivery is queued for your registered Gmail address.
          </div>
        </div>

        ${orderId ? `<p style="margin:0 0 14px;font-size:13px;color:#cbd5e1;">Reference ID: <strong>${orderId}</strong></p>` : ""}

        <p style="margin:18px 0 0;color:#cbd5e1;">
          Thank you for pre-booking and supporting <strong>Life of Knight</strong> from the start.
        </p>

        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #2b2347;font-size:12px;color:#94a3b8;">
          <div style="color:#ffffff;font-weight:bold;">Life of Knight Team</div>
          <div>Early Access &amp; Support Desk</div>
          <div style="margin-top:6px;color:#64748b;">
            This is an automated confirmation sent to ${email}. Please keep this email for launch updates.
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
