import { createClient } from "@supabase/supabase-js";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function getDb() {
  const url = process.env.SUPABASE_URL, serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase server environment is not configured");
  return createClient<any>(url, serviceKey, { auth: { persistSession: false } });
}

// Lazy initialization keeps `next build` from requiring production secrets at build time.
export const db = new Proxy({} as ReturnType<typeof createClient<any>>, {
  get(_target, prop) {
    const client: any = getDb();
    const value = client[prop as any];
    return typeof value === "function" ? value.bind(client) : value;
  }
});

const key = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be configured with at least 32 characters");
  return new TextEncoder().encode(secret);
};

// AES-256-GCM encryption for authenticator secrets at rest.
export function encryptSecret(value: string): string {
  const raw = process.env.MFA_ENCRYPTION_KEY;
  if (!raw) throw new Error("MFA_ENCRYPTION_KEY is required to enable MFA");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("MFA_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", k, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(value: string): string {
  if (!value?.startsWith("enc:v1:")) throw new Error("Authenticator secret is not encrypted; reset MFA and set MFA_ENCRYPTION_KEY");
  const raw = process.env.MFA_ENCRYPTION_KEY;
  if (!raw) throw new Error("MFA_ENCRYPTION_KEY is required to verify MFA");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("MFA_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  const [, , iv, tag, data] = value.split(":");
  const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

export async function setSession(name: string, payload: object, hours: number) {
  const t = await new SignJWT(payload as any).setProtectedHeader({ alg: "HS256" }).setExpirationTime(`${hours}h`).sign(key());
  (await cookies()).set(name, t, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: hours * 3600 });
}

export async function getSession(name: string): Promise<any> {
  const c = (await cookies()).get(name)?.value;
  if (!c) return null;
  try { return (await jwtVerify(c, key())).payload; } catch { return null; }
}

export async function clearSession(name: string) {
  (await cookies()).delete(name);
}

const hits = new Map<string, number[]>();
const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN })
  : null;
const limiters = new Map<string, Ratelimit>();

function memoryLimit(k: string, max: number, winMs: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [entryKey, timestamps] of hits.entries()) {
      const valid = timestamps.filter(t => now - t < winMs);
      if (valid.length === 0) hits.delete(entryKey);
      else hits.set(entryKey, valid);
    }
  }
  const arr = (hits.get(k) || []).filter(t => now - t < winMs);
  arr.push(now);
  hits.set(k, arr);
  return arr.length > max;
}

// Uses shared Upstash Redis counters when configured; safely falls back to in-memory sliding window
// if Redis is not configured or temporarily unreachable so legitimate customers are never locked out.
export async function limited(k: string, max: number, winMs: number): Promise<boolean> {
  if (redis) {
    const bucketKey = `${max}:${winMs}`;
    if (!limiters.has(bucketKey)) {
      limiters.set(bucketKey, new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(max, `${Math.max(1, Math.ceil(winMs / 1000))} s`),
        prefix: "dfg"
      }));
    }
    try {
      const result = await limiters.get(bucketKey)!.limit(k);
      return !result.success;
    } catch {
      return memoryLimit(k, max, winMs);
    }
  }
  return memoryLimit(k, max, winMs);
}

export async function guard() {
  const h = await headers();
  const o = h.get("origin");
  const host = h.get("x-forwarded-host") || h.get("host");
  const rawIp =
    h.get("x-real-ip") ||
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";
  const ip = rawIp || ("ua-" + createHash("sha256").update(h.get("user-agent") || "anon").digest("hex").slice(0, 16));

  if (!o || !host) return { ok: false, ip };
  try {
    const u = new URL(o);
    const validHost = u.host === host;
    const validProto = u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1";
    return { ok: validHost && validProto, ip };
  } catch {
    return { ok: false, ip };
  }
}

export const J = (d: object, s = 200) => Response.json(d, { status: s });

export async function audit(admin: string | null, order: string | null, action: string, detail?: string) {
  await db.from("audit_logs").insert({ admin_id: admin, order_id: order, action, detail });
}

export async function adminFrom(): Promise<string | null> {
  const s = await getSession("dfg_a");
  if (!s?.aid) return null;
  const { data } = await db.from("admins").select("id").eq("id", s.aid).maybeSingle();
  return data?.id ?? null;
}
