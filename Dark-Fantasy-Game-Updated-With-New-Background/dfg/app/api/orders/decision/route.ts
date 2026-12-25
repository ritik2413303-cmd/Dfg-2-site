import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mail";
import { buildClientDecisionEmail, verifyDecisionToken } from "@/lib/adminDecisionMail";

function renderHtmlPage(title: string, body: string) {
  return new NextResponse(
    `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body style="font-family:Arial,sans-serif;background:#090812;color:#f8fafc;padding:40px;"><div style="max-width:520px;margin:0 auto;background:#131024;border:1px solid #4c3b7a;border-radius:8px;padding:24px;">${body}</div></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  const data = verifyDecisionToken(token);

  if (!data) {
    return new NextResponse("Invalid or expired verification link.", { status: 400 });
  }

  const supportEmail = process.env.ADMIN_EMAIL || process.env.GMAIL_USER || "";
  const mailContent = buildClientDecisionEmail({
    decision: data.decision,
    upiName: data.upiName,
    orderId: data.orderId,
    price: data.price,
    supportEmail,
  });

  await sendMail({
    to: data.email,
    subject: mailContent.subject,
    text: mailContent.text,
    html: mailContent.html,
  });

  if (data.decision === "approved") {
    return renderHtmlPage(
      "Approved",
      `<h2 style="color:#4ade80;margin:0 0 10px;">Approved</h2><p>Approval email sent to <strong>${data.email}</strong> for Order <strong>${data.orderId}</strong>.</p>`
    );
  }

  return renderHtmlPage(
    "Rejected",
    `<h2 style="color:#f87171;margin:0 0 10px;">Rejected</h2><p>Rejection email sent to <strong>${data.email}</strong> for Order <strong>${data.orderId}</strong>.</p>`
  );
}
