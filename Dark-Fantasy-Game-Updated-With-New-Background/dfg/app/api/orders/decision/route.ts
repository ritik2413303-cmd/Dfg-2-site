import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mail";
import { buildClientDecisionEmail, verifyDecisionToken } from "@/lib/adminDecisionMail";

type DecisionRecord = {
  decision: "approved" | "rejected";
  at: number;
};

const globalForDecisions = globalThis as typeof globalThis & {
  __lokProcessedDecisions?: Map<string, DecisionRecord>;
  __lokInFlightDecisions?: Set<string>;
};

const processedDecisions =
  globalForDecisions.__lokProcessedDecisions ?? new Map<string, DecisionRecord>();
globalForDecisions.__lokProcessedDecisions = processedDecisions;

const inFlightDecisions =
  globalForDecisions.__lokInFlightDecisions ?? new Set<string>();
globalForDecisions.__lokInFlightDecisions = inFlightDecisions;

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

  const orderKey = data.orderId;

  const existing = processedDecisions.get(orderKey);
  if (existing) {
    return renderHtmlPage(
      "Already Processed",
      `<h2 style="color:#facc15;margin:0 0 10px;">Already Processed</h2><p>Order <strong>${escapeHtml(
        data.orderId
      )}</strong> was already marked as <strong>${escapeHtml(
        existing.decision
      )}</strong>. No duplicate email was sent.</p>`
    );
  }

  if (inFlightDecisions.has(orderKey)) {
    return renderHtmlPage(
      "In Progress",
      `<h2 style="color:#38bdf8;margin:0 0 10px;">Processing</h2><p>Order <strong>${escapeHtml(
        data.orderId
      )}</strong> is already being processed. Please wait a moment and do not click again.</p>`,
      409
    );
  }

  inFlightDecisions.add(orderKey);

  try {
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

    processedDecisions.set(orderKey, {
      decision: data.decision,
      at: Date.now(),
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
  } catch (err: any) {
    return renderHtmlPage(
      "Mail Error",
      `<h2 style="color:#f87171;margin:0 0 10px;">Failed to Send Email</h2><p>${escapeHtml(
        err?.message || "Something went wrong while sending the email."
      )}</p>`,
      500
    );
  } finally {
    inFlightDecisions.delete(orderKey);
  }
}
