import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mail";
import { buildClientDecisionEmail } from "@/lib/adminDecisionMail";
import {
  claimLokOrderDecision,
  getLokOrderById,
  LokOrderRow,
} from "@/lib/supabaseAdmin";

function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.ADMIN_DASHBOARD_PASSWORD || "";
  if (!expected) return false;
  const headerPass = req.headers.get("x-admin-password") || "";
  return headerPass === expected;
}

async function fetchAllLokOrders(): Promise<LokOrderRow[]> {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.");
  }

  const res = await fetch(
    `${url}/rest/v1/lok_orders?select=*&order=created_at.desc`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to load lok_orders: ${errText}`);
  }
  return (await res.json()) as LokOrderRow[];
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const orders = await fetchAllLokOrders();
    const summary = orders.reduce(
      (acc, row) => {
        acc.total += 1;
        if (row.status === "pending") acc.pending += 1;
        if (row.status === "approved") {
          acc.approved += 1;
          acc.approvedRevenue += Number(row.price || 0);
        }
        if (row.status === "rejected") acc.rejected += 1;
        return acc;
      },
      { total: 0, pending: 0, approved: 0, rejected: 0, approvedRevenue: 0 }
    );

    return NextResponse.json({ ok: true, summary, orders });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load orders.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      orderId?: string;
      decision?: "approved" | "rejected";
    };

    const orderId = (body.orderId || "").trim();
    const decision = body.decision;

    if (!orderId || (decision !== "approved" && decision !== "rejected")) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const order = await getLokOrderById(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const claim = await claimLokOrderDecision({ orderId, decision });
    if (!claim.claimed) {
      return NextResponse.json(
        { error: `Already marked as ${claim.currentStatus || "processed"}.` },
        { status: 409 }
      );
    }

    const supportEmail = process.env.ADMIN_EMAIL || process.env.GMAIL_USER || "";
    const mailContent = buildClientDecisionEmail({
      decision,
      upiName: order.upi_name,
      orderId: order.order_id,
      price: Number(order.price),
      supportEmail,
    });

    await sendMail({
      to: order.email,
      subject: mailContent.subject,
      text: mailContent.text,
      html: mailContent.html,
    });

    return NextResponse.json({ ok: true, status: decision });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Decision update failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
