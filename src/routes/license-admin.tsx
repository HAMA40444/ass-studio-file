import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { issueLicenses } from "../lib/license.functions";

export const Route = createFileRoute("/license-admin")({
  head: () => ({
    meta: [
      { title: "بەڕێوەبردنی لایسەنس | ASS Studio" },
      {
        name: "description",
        content: "پانێڵی تایبەت بۆ دروستکردنی کلیلی لایسەنس بۆ ASS Studio.",
      },
      { property: "og:title", content: "بەڕێوەبردنی لایسەنس | ASS Studio" },
      {
        property: "og:description",
        content: "کلیلی لایسەنسی نوێ دروست بکە بۆ ASS Studio.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LicenseAdmin,
});

type Issued = { key: string; plan: string; expiresAt: string | null; id: string };

const PLANS = [
  { value: "trial", label: "تاقیکردنەوە" },
  { value: "pro", label: "پرۆ" },
  { value: "studio", label: "ستودیۆ" },
] as const;

const PRESETS = [
  { label: "٧ ڕۆژ", days: 7 },
  { label: "٣٠ ڕۆژ", days: 30 },
  { label: "٣٦٥ ڕۆژ", days: 365 },
  { label: "هەتاهەتایی", days: 0 },
];

function LicenseAdmin() {
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState<(typeof PLANS)[number]["value"]>("pro");
  const [days, setDays] = useState(365);
  const [count, setCount] = useState(1);
  const [keys, setKeys] = useState<Issued[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await issueLicenses({ data: { password, plan, days, count } });
      if (res.ok) {
        setKeys((prev) => [...res.keys, ...prev]);
      } else {
        setError("وشەی نهێنی هەڵەیە.");
      }
    } catch {
      setError("هەڵە ڕوویدا لە دروستکردنی کلیل.");
    } finally {
      setBusy(false);
    }
  }

  const allKeys = keys.map((k) => k.key).join("\n");

  return (
    <main className="relative min-h-screen bg-background px-4 py-10">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="panel p-5">
          <div className="term-dots mb-4" />
          <p className="font-mono text-[11px] tracking-widest text-primary">
            root@ass-studio:~# license --issue
          </p>
          <h1 className="mt-2 text-2xl font-bold text-foreground">دروستکردنی کلیلی لایسەنس</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            تەنها خۆت دەتوانی کلیل دروست بکەی — بە وشەی نهێنی سێرڤەر پارێزراوە.
          </p>
          <Link to="/" className="mt-3 inline-block font-mono text-xs text-primary hover:underline">
            ← گەڕانەوە بۆ ماڵەوە
          </Link>
        </header>

        <form onSubmit={generate} className="panel space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">وشەی نهێنی ئادمین</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
              className="w-full rounded-md border border-primary/25 bg-black/40 px-3 py-2 font-mono text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">جۆری پلان</label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as typeof plan)}
                className="w-full rounded-md border border-primary/25 bg-black/40 px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {PLANS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                ماوە (ڕۆژ، ٠ = هەتاهەتایی)
              </label>
              <input
                type="number"
                min={0}
                max={3650}
                value={days}
                onChange={(e) => setDays(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-md border border-primary/25 bg-black/40 px-3 py-2 font-mono text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">ژمارەی کلیل</label>
              <input
                type="number"
                min={1}
                max={50}
                value={count}
                onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full rounded-md border border-primary/25 bg-black/40 px-3 py-2 font-mono text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setDays(p.days)}
                className={`rounded-md border px-3 py-1.5 font-mono text-xs transition ${
                  days === p.days
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:border-primary/50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? "دروستکردن…" : "دروستکردنی کلیل"}
          </button>
        </form>

        {keys.length > 0 ? (
          <section className="panel space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">
                کلیلەکان ({keys.length})
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => navigator.clipboard.writeText(allKeys)}
                  className="rounded-md border border-primary/40 px-3 py-1.5 font-mono text-xs text-primary hover:bg-primary/10"
                >
                  کۆپی هەموو
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([allKeys], { type: "text/plain" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "licenses.txt";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="rounded-md border border-border px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/50"
                >
                  داگرتن .txt
                </button>
              </div>
            </div>
            <ul className="space-y-2">
              {keys.map((k) => (
                <li
                  key={k.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-black/30 px-3 py-2"
                >
                  <code dir="ltr" className="font-mono text-sm tracking-widest text-primary">
                    {k.key}
                  </code>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {k.plan} · {k.expiresAt ? k.expiresAt.slice(0, 10) : "lifetime"}
                  </span>
                  <button
                    onClick={() => navigator.clipboard.writeText(k.key)}
                    className="font-mono text-[11px] text-primary hover:underline"
                  >
                    کۆپی
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
