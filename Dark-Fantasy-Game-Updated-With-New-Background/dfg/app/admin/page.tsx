"use client";

import { useEffect, useMemo, useState } from "react";

type OrderItem = {
  order_id: string;
  upi_name: string;
  email: string;
  price: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  decided_at: string | null;
};

type Summary = {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  approvedRevenue: number;
};

const STORAGE_KEY = "lok_admin_pass";

export default function AdminDashboardPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [query, setQuery] = useState("");
  const [summary, setSummary] = useState<Summary>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    approvedRevenue: 0,
  });
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [busyOrder, setBusyOrder] = useState<string>("");

  async function loadOrders(pass: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/orders", {
        headers: { "x-admin-password": pass },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthed(false);
        setError(data?.error || "Invalid password.");
        return;
      }
      setAuthed(true);
      setSummary(data.summary);
      setOrders(data.orders || []);
    } catch {
      setError("Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY) || "";
    if (saved) {
      setPassword(saved);
      void loadOrders(saved);
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    sessionStorage.setItem(STORAGE_KEY, password);
    await loadOrders(password);
  }

  async function handleDecision(orderId: string, decision: "approved" | "rejected") {
    setBusyOrder(orderId);
    setError("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ orderId, decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Action failed.");
      } else {
        await loadOrders(password);
      }
    } catch {
      setError("Network error while updating order.");
    } finally {
      setBusyOrder("");
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((row) => {
      if (filter !== "all" && row.status !== filter) return false;
      if (!q) return true;
      return (
        row.order_id.toLowerCase().includes(q) ||
        row.upi_name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q)
      );
    });
  }, [orders, filter, query]);

  if (!authed) {
    return (
      <main className="relative z-50 max-w-md mx-auto px-4 py-14 text-white">
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-6 space-y-4">
          <h1 className="text-xl font-bold">Life of Knight — Admin Login</h1>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter ADMIN_DASHBOARD_PASSWORD"
              className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-sm"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 rounded bg-amber-500 text-slate-950 font-semibold text-sm"
            >
              {loading ? "Checking..." : "Open Dashboard"}
            </button>
          </form>
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="relative z-50 max-w-6xl mx-auto px-4 py-8 text-white space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Life of Knight — Admin Dashboard</h1>
          <p className="text-xs text-slate-400">
            Approved Revenue: Rs. {summary.approvedRevenue}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => void loadOrders(password)}
            className="px-3 py-1.5 rounded bg-slate-800 border border-slate-600 text-sm"
          >
            Refresh
          </button>
          <button
            onClick={() => {
              sessionStorage.removeItem(STORAGE_KEY);
              setAuthed(false);
              setPassword("");
            }}
            className="px-3 py-1.5 rounded bg-red-900/60 border border-red-700 text-sm"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
          <div className="text-xs text-slate-400">Total Bookings</div>
          <div className="text-2xl font-bold mt-1">{summary.total}</div>
        </div>
        <div className="bg-slate-900 border border-amber-600/60 rounded-lg p-4">
          <div className="text-xs text-amber-300">Pending</div>
          <div className="text-2xl font-bold mt-1">{summary.pending}</div>
        </div>
        <div className="bg-slate-900 border border-emerald-600/60 rounded-lg p-4">
          <div className="text-xs text-emerald-300">Approved</div>
          <div className="text-2xl font-bold mt-1">{summary.approved}</div>
        </div>
        <div className="bg-slate-900 border border-rose-600/60 rounded-lg p-4">
          <div className="text-xs text-rose-300">Rejected</div>
          <div className="text-2xl font-bold mt-1">{summary.rejected}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(["all", "pending", "approved", "rejected"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded text-sm capitalize border ${
                filter === tab
                  ? "bg-amber-500 text-slate-950 border-amber-400 font-semibold"
                  : "bg-slate-900 text-slate-300 border-slate-700"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search order ID, UPI name, email..."
          className="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-sm w-full sm:w-72"
        />
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <div className="overflow-x-auto border border-slate-800 rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900 text-slate-300">
            <tr>
              <th className="p-3">Order ID</th>
              <th className="p-3">UPI Name</th>
              <th className="p-3">Gmail</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-slate-950">
            {filtered.map((row) => (
              <tr key={row.order_id}>
                <td className="p-3 font-mono text-xs">{row.order_id}</td>
                <td className="p-3">{row.upi_name}</td>
                <td className="p-3">{row.email}</td>
                <td className="p-3">Rs. {row.price}</td>
                <td className="p-3 capitalize">{row.status}</td>
                <td className="p-3">
                  {row.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        disabled={busyOrder === row.order_id}
                        onClick={() => void handleDecision(row.order_id, "approved")}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs"
                      >
                        Approve
                      </button>
                      <button
                        disabled={busyOrder === row.order_id}
                        onClick={() => void handleDecision(row.order_id, "rejected")}
                        className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Done</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400">
                  No orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
