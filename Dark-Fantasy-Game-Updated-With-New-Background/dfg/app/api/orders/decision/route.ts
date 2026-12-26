import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mail";
import { buildClientDecisionEmail, verifyDecisionToken } from "@/lib/adminDecisionMail";
import { claimLokOrderDecision, insertLokOrderPending } from "@/lib/supabaseAdmin";

function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtmlPage(title: string, body: string, status = 200) {
  return new NextResponse(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
      title
    )}</title></head><body style="font-family:Arial,sans-serif;background:#090812;color:#f8fafc;padding:40px;"><div style="max-width:520px;margin:0 auto;background:#131024;border:1px solid #4c3b7a;border-radius:8px;padding:24px;">${body}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  const data = verifyDecisionToken(token);

  if (!data) {
    return renderHtmlPage(
      "Invalid Link",
      `<h2 style="color:#f87171;margin:0 0 10px;">Invalid or Expired Link</h2><p>This verification link is invalid or has expired.</p>`,
      400
    );
  }

  try {
    // Agar purana order DB me nahi tha to pending row ensure karo
    await insertLokOrderPending({
      orderId: data.orderId,
      upiName: data.upiName,
      email: data.email,
      price: data.price,
    });

    // Atomic check: sirf 'pending' order hi claim hoga
    const claim = await claimLokOrderDecision({
      orderId: data.orderId,
      decision: data.decision,
    });

    if (!claim.claimed) {
      return renderHtmlPage(
        "Already Processed",
        `<h2 style="color:#facc15;margin:0 0 10px;">Already Processed</h2><p>Order <strong>${escapeHtml(
          data.orderId
        )}</strong> is already marked as <strong>${escapeHtml(
          claim.currentStatus || "processed"
        )}</strong>. No duplicate email was sent.</p>`
      );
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
        `<h2 style="color:#4ade80;margin:0 0 10px;">Approved</h2><p>Approval email sent to <strong>${escapeHtml(
          data.email
        )}</strong> for Order <strong>${escapeHtml(data.orderId)}</strong>.</p>`
      );
    }

    return renderHtmlPage(
      "Rejected",
      `<h2 style="color:#f87171;margin:0 0 10px;">Rejected</h2><p>Rejection email sent to <strong>${escapeHtml(
        data.email
      )}</strong> for Order <strong>${escapeHtml(data.orderId)}</strong>.</p>`
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process decision.";
    return renderHtmlPage(
      "Error",
      `<h2 style="color:#f87171;margin:0 0 10px;">Decision Failed</h2><p>${escapeHtml(message)}</p>`,
      500
    );
  }
}
