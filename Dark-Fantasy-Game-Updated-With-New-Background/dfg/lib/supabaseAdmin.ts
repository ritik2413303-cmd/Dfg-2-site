export type LokOrderStatus = "pending" | "approved" | "rejected";

export type LokOrderRow = {
  order_id: string;
  upi_name: string;
  email: string;
  price: number;
  status: LokOrderStatus;
  created_at: string;
  decided_at: string | null;
};

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.");
  }
  return { url, key };
}

function headers(key: string, prefer?: string) {
  const h: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  if (prefer) h.Prefer = prefer;
  return h;
}

export async function insertLokOrderPending(params: {
  orderId: string;
  upiName: string;
  email: string;
  price: number;
}) {
  const { url, key } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/lok_orders`, {
    method: "POST",
    headers: headers(key, "return=representation,resolution=ignore-duplicates"),
    body: JSON.stringify([
      {
        order_id: params.orderId,
        upi_name: params.upiName,
        email: params.email.trim().toLowerCase(),
        price: Number(params.price),
        status: "pending",
      },
    ]),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase insert failed: ${errText}`);
  }
}

export async function getLokOrderById(orderId: string): Promise<LokOrderRow | null> {
  const { url, key } = getSupabaseConfig();
  const q = encodeURIComponent(orderId);
  const res = await fetch(
    `${url}/rest/v1/lok_orders?order_id=eq.${q}&select=*&limit=1`,
    { headers: headers(key), cache: "no-store" }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase select failed: ${errText}`);
  }
  const rows = (await res.json()) as LokOrderRow[];
  return rows[0] ?? null;
}

export async function claimLokOrderDecision(params: {
  orderId: string;
  decision: "approved" | "rejected";
}): Promise<{ claimed: boolean; currentStatus: LokOrderStatus | null }> {
  const { url, key } = getSupabaseConfig();
  const q = encodeURIComponent(params.orderId);

  const res = await fetch(
    `${url}/rest/v1/lok_orders?order_id=eq.${q}&status=eq.pending`,
    {
      method: "PATCH",
      headers: headers(key, "return=representation"),
      body: JSON.stringify({
        status: params.decision,
        decided_at: new Date().toISOString(),
      }),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase decision update failed: ${errText}`);
  }

  const updated = (await res.json()) as LokOrderRow[];
  if (updated.length > 0) {
    return { claimed: true, currentStatus: updated[0].status };
  }

  const existing = await getLokOrderById(params.orderId);
  return { claimed: false, currentStatus: existing?.status ?? null };
}
