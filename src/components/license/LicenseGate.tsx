import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { verifyLicense } from "../../lib/license.functions";
import { AdminDashboard } from "./AdminDashboard";

const STORAGE_KEY = "ass-studio:license";
/** Offline grace: keep working this long between server re-checks. */
const GRACE_MS = 7 * 24 * 60 * 60 * 1000;

type Stored = {
  key: string;
  plan: string;
  expiresAt: string | null;
  checkedAt: number;
};

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed?.key) return null;
    if (parsed.expiresAt && Date.parse(parsed.expiresAt) < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const PLAN_LABEL: Record<string, string> = {
  trial: "تاقیکردنەوە",
  pro: "پرۆ",
  studio: "ستودیۆ",
};

export function useLicense() {
  const [license, setLicense] = useState<Stored | null>(null);
  useEffect(() => {
    setLicense(readStored());
  }, []);
  return license;
}

export function clearLicense() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

export function LicenseGate({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [adminOpen, setAdminOpen] = useState(false);
  const [state, setState] = useState<"loading" | "locked" | "unlocked">("loading");
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<Stored | null>(null);

  const bypass = pathname.startsWith("/license-admin");

  async function getClientData() {
    let ip = '';
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      ip = data.ip;
    } catch {
      // ignore
    }
    const agent = navigator.userAgent;
    return { ip, agent };
  }

  useEffect(() => {
    const stored = readStored();
    if (!stored) {
      setState("locked");
      return;
    }
    setInfo(stored);
    setState("unlocked");
    if (Date.now() - stored.checkedAt < GRACE_MS) return;
    
    getClientData().then(({ ip, agent }) => {
      verifyLicense({ data: { key: stored.key, ip, agent } })
        .then((res) => {
          if (res.valid) {
            const next: Stored = {
              key: res.key,
              plan: res.plan,
              expiresAt: res.expiresAt,
              checkedAt: Date.now(),
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            setInfo(next);
          } else {
            localStorage.removeItem(STORAGE_KEY);
            setState("locked");
          }
        })
        .catch(() => {
          /* offline: stay unlocked inside grace window */
        });
    });
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { ip, agent } = await getClientData();
      const res = await verifyLicense({ data: { key: input, ip, agent } });
      if (res.valid) {
        const next: Stored = {
          key: res.key,
          plan: res.plan,
          expiresAt: res.expiresAt,
          checkedAt: Date.now(),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setInfo(next);
        setState("unlocked");
      } else {
        setError(
          res.reason === "expired"
            ? "ئەم کلیلە بەسەرچووە."
            : res.reason === "format"
              ? "شێوەی کلیل هەڵەیە (٢١ پیت، ٥ گروپ)."
              : "کلیل دروست نییە.",
        );
      }
    } catch {
      setError("پەیوەندی بە سێرڤەرەوە نەکرا.");
    } finally {
      setBusy(false);
    }
  }

  if (bypass) return <>{children}</>;

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="font-mono text-xs text-muted-foreground">checking license…</p>
      </div>
    );
  }

  if (state === "locked") {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
        <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />
        <div className="panel relative w-full max-w-lg p-6 sm:p-8">
          <div className="term-dots mb-5" />
          <p className="font-mono text-[11px] tracking-widest text-primary">
            root@ass-studio:~# auth --license
          </p>
          <h1 className="mt-3 text-2xl font-bold text-foreground">کلیلی لایسەنس بنووسە</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            ئەم ئامرازە داخراوە. بۆ کردنەوەی، کلیلی لایسەنسەکەت بنووسە.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-3">
            <input
              dir="ltr"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX-X"
              className="w-full rounded-md border border-primary/30 bg-black/40 px-4 py-3 text-center font-mono text-lg tracking-[0.25em] text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40"
            />
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? "پشکنین…" : "کردنەوە"}
            </button>
          </form>

          <p className="mt-5 font-mono text-[11px] text-muted-foreground flex items-center justify-between">
            <span>کلیل بە شێوەی ئۆفلاین پشکنین دەکرێت - هیچ داتایەک نانێردرێت جگە لە کلیل.</span>
            <span className="cursor-pointer opacity-50 hover:opacity-100" onClick={() => setAdminOpen(true)}>🛡️</span>
            <AdminDashboard open={adminOpen} onOpenChange={setAdminOpen} />
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="pointer-events-none fixed bottom-3 left-3 z-50">
        <span className="panel pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" />
          license: {PLAN_LABEL[info?.plan ?? ""] ?? info?.plan}
          {info?.expiresAt
            ? ` · ${new Date(info.expiresAt).toISOString().slice(0, 10)}`
            : " · lifetime"}
          <button
            onClick={clearLicense}
            className="ms-1 text-destructive/80 underline-offset-2 hover:underline"
          >
            دەرچوون
          </button>
        </span>
      </div>
      {children}
    </>
  );
}
