// License key core (server-only). HMAC-signed offline keys — no database needed.
//
// Key layout (13 bytes -> base32, 21 chars, shown as 5-char groups):
//   [0] version (1)
//   [1] plan    (0 = trial, 1 = pro, 2 = studio)
//   [2..3] expiry, days since 2020-01-01 (0 = lifetime)
//   [4..7] random id
//   [8..12] truncated HMAC-SHA256 signature

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const EPOCH = Date.UTC(2020, 0, 1);
const DAY = 86_400_000;

export const PLANS = ["trial", "pro", "studio"] as const;
export type Plan = (typeof PLANS)[number];

export type LicenseInfo = {
  key: string;
  plan: Plan;
  /** ISO date, or null for a lifetime key */
  expiresAt: string | null;
  id: string;
};

function b32encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function b32decode(input: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input) {
    const idx = ALPHABET.indexOf(char);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function normalizeKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z2-7]/g, "");
}

export function formatKey(raw: string): string {
  const clean = normalizeKey(raw);
  return (clean.match(/.{1,5}/g) ?? []).join("-");
}

function secret(): string {
  const value = process.env["LICENSE_SECRET"];
  if (!value) throw new Error("LICENSE_SECRET is not configured");
  return value;
}

async function sign(payload: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, payload as unknown as ArrayBuffer);
  return new Uint8Array(mac).slice(0, 5);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function issueKey(options: {
  plan: Plan;
  /** number of days the key stays valid; 0 or undefined = lifetime */
  days?: number;
}): Promise<LicenseInfo> {
  const planIndex = PLANS.indexOf(options.plan);
  if (planIndex < 0) throw new Error("Unknown plan");

  const days = Math.max(0, Math.floor(options.days ?? 0));
  let expiryDays = 0;
  let expiresAt: string | null = null;
  if (days > 0) {
    const expiryMs = Date.now() + days * DAY;
    expiryDays = Math.floor((expiryMs - EPOCH) / DAY);
    if (expiryDays < 1 || expiryDays > 0xffff) throw new Error("Expiry out of range");
    expiresAt = new Date(EPOCH + expiryDays * DAY).toISOString();
  }

  const payload = new Uint8Array(8);
  payload[0] = 1;
  payload[1] = planIndex;
  payload[2] = (expiryDays >>> 8) & 0xff;
  payload[3] = expiryDays & 0xff;
  crypto.getRandomValues(payload.subarray(4, 8));

  const signature = await sign(payload);
  const full = new Uint8Array(13);
  full.set(payload, 0);
  full.set(signature, 8);

  const id = b32encode(payload.subarray(4, 8)).slice(0, 7);
  return { key: formatKey(b32encode(full)), plan: options.plan, expiresAt, id };
}

export type VerifyResult =
  | { valid: true; plan: Plan; expiresAt: string | null; id: string; key: string }
  | { valid: false; reason: "format" | "signature" | "expired" };

export async function verifyKey(raw: string): Promise<VerifyResult> {
  const clean = normalizeKey(raw);
  if (clean.length !== 21) return { valid: false, reason: "format" };
  const bytes = b32decode(clean);
  if (!bytes || bytes.length < 13) return { valid: false, reason: "format" };

  const payload = bytes.subarray(0, 8);
  const signature = bytes.subarray(8, 13);
  if (payload[0] !== 1) return { valid: false, reason: "format" };

  const expected = await sign(payload);
  if (!timingSafeEqual(expected, signature)) return { valid: false, reason: "signature" };

  const plan = PLANS[payload[1] ?? 99];
  if (!plan) return { valid: false, reason: "signature" };

  const expiryDays = ((payload[2] ?? 0) << 8) | (payload[3] ?? 0);
  let expiresAt: string | null = null;
  if (expiryDays > 0) {
    const expiryMs = EPOCH + expiryDays * DAY;
    expiresAt = new Date(expiryMs).toISOString();
    if (Date.now() > expiryMs) return { valid: false, reason: "expired" };
  }

  return {
    valid: true,
    plan,
    expiresAt,
    id: b32encode(payload.subarray(4, 8)).slice(0, 7),
    key: formatKey(clean),
  };
}

export function checkAdminPassword(input: string): boolean {
  const expected = process.env["LICENSE_ADMIN_PASSWORD"];
  if (!expected) return false;
  const a = new TextEncoder().encode(input);
  const b = new TextEncoder().encode(expected);
  return timingSafeEqual(a, b);
}
