import { Monitor, Ratio, Settings2, Type } from "lucide-react";
import type { ScaleOptions } from "@/lib/ass/types";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const PRESETS = [
  { label: "4K", x: 3840, y: 2160 },
  { label: "1080p", x: 1920, y: 1080 },
  { label: "720p", x: 1280, y: 720 },
  { label: "480p", x: 848, y: 480 },
  { label: "360p", x: 640, y: 360 },
];

const TOGGLES: { key: keyof ScaleOptions; label: string; desc: string }[] = [
  { key: "scaleStyles", label: "ستایلەکان", desc: "Fontsize، Outline، Shadow، Margin" },
  { key: "scalePosAndMove", label: "‎\\pos و ‎\\move", desc: "شوێن و جوڵەی نووسین" },
  { key: "scaleClip", label: "‎\\clip", desc: "ناوچەی بڕین (چوارگوشە و ڤێکتۆر)" },
  { key: "scaleDrawing", label: "ڤێکتۆر ‎\\p1", desc: "وێنەکێشانی ناو ژێرنووس" },
  { key: "scaleTagsInline", label: "تاگە ناوەکییەکان", desc: "‎\\fs ‎\\bord ‎\\shad ‎\\xbord…" },
  { key: "autoMergeMissingStyles", label: "زیادکردنی ستایلی نەبوو", desc: "ستایلە نوێیەکان بۆ فایلی ٢" },
];

interface Props {
  sourceResX: number;
  sourceResY: number;
  targetResX: number;
  targetResY: number;
  options: ScaleOptions;
  onSourceResChange: (x: number, y: number) => void;
  onTargetResChange: (x: number, y: number) => void;
  onOptionsChange: (o: ScaleOptions) => void;
}

function ResField({
  title,
  x,
  y,
  tone,
  onChange,
}: {
  title: string;
  x: number;
  y: number;
  tone: "primary" | "accent";
  onChange: (x: number, y: number) => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-background/50 p-4">
      <div className="flex items-center gap-2">
        <Monitor className={cn("size-4", tone === "primary" ? "text-primary" : "text-accent")} />
        <span className="text-sm font-bold">{title}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <input
          type="number"
          value={x}
          onChange={(e) => onChange(Number(e.target.value) || 0, y)}
          className="num w-full rounded-lg border border-input bg-surface-raised px-3 py-2 text-center text-sm font-bold outline-none transition-colors focus:border-ring"
        />
        <span className="text-muted-foreground">×</span>
        <input
          type="number"
          value={y}
          onChange={(e) => onChange(x, Number(e.target.value) || 0)}
          className="num w-full rounded-lg border border-input bg-surface-raised px-3 py-2 text-center text-sm font-bold outline-none transition-colors focus:border-ring"
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const active = p.x === x && p.y === y;
          return (
            <button
              key={p.label}
              onClick={() => onChange(p.x, p.y)}
              className={cn(
                "num rounded-md px-2 py-1 text-[11px] font-semibold transition-colors",
                active
                  ? tone === "primary"
                    ? "bg-primary text-primary-foreground"
                    : "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ResolutionPanel({
  sourceResX,
  sourceResY,
  targetResX,
  targetResY,
  options,
  onSourceResChange,
  onTargetResChange,
  onOptionsChange,
}: Props) {
  const set = <K extends keyof ScaleOptions>(k: K, v: ScaleOptions[K]) =>
    onOptionsChange({ ...options, [k]: v });

  return (
    <section className="panel p-5 sm:p-6">
      <header className="flex items-center gap-2.5">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Ratio className="size-4.5" />
        </span>
        <div>
          <h2 className="text-lg font-bold">ژمێرەری ڕێژە</h2>
          <p className="text-xs text-muted-foreground">ڕێزۆلوشنەکان دیاری بکە — هەموو ژمارەکان خۆکارانە دەگوازرێنەوە</p>
        </div>
      </header>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto_1fr]">
        <ResField title="ڕێزۆلوشنی سەرچاوە" x={sourceResX} y={sourceResY} tone="primary" onChange={onSourceResChange} />

        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-surface-raised px-6 py-4">
          <span className="text-[11px] font-semibold text-muted-foreground">ڕێژەی گواستن</span>
          <div className="num text-xl font-extrabold text-gradient-primary">
            {options.scaleX.toFixed(3)}
          </div>
          <div className="num text-xs text-accent">Y · {options.scaleY.toFixed(3)}</div>
        </div>

        <ResField title="ڕێزۆلوشنی ئامانج" x={targetResX} y={targetResY} tone="accent" onChange={onTargetResChange} />
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <div className="flex items-center gap-2">
          <Settings2 className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-bold">هەڵبژاردەکانی گواستن</h3>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {TOGGLES.map((t) => (
            <label
              key={t.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-3.5 py-3 transition-colors hover:border-border-strong"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{t.label}</div>
                <div className="num truncate text-[11px] text-muted-foreground">{t.desc}</div>
              </div>
              <Switch
                checked={Boolean(options[t.key])}
                onCheckedChange={(v) => set(t.key, v as never)}
              />
            </label>
          ))}

          <div className="flex flex-col justify-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
                <Type className="size-3.5 text-primary" /> گۆڕینی فۆنت
              </div>
              <div className="truncate text-[11px] text-muted-foreground mt-0.5">
                جگە لە لۆگۆ ئەوانی تر دەگۆڕێت
              </div>
            </div>
            <select
              value={options.fontOverride || ""}
              onChange={(e) => set("fontOverride", e.target.value)}
              className="w-full bg-background/80 border border-border-strong rounded-lg p-2 text-xs outline-none focus:border-primary transition-colors cursor-pointer"
            >
              <option value="KurdForest">KurdForest</option>
              <option value="Speda Bold">Speda Bold</option>
              <option value="Speda">Speda</option>
              <option value="UniSIRWAN DIN NEXT BOLD">UniSIRWAN</option>
              <option value="">(وەک خۆی بمێنێتەوە)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background/50 px-4 py-3">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>وردی دوای خاڵ</span>
              <span className="num text-primary">{options.roundDecimals}</span>
            </div>
            <Slider
              className="mt-3"
              min={0}
              max={4}
              step={1}
              value={[options.roundDecimals]}
              onValueChange={([v]) => set("roundDecimals", v ?? 2)}
            />
          </div>

          <div className="rounded-xl border border-border bg-background/50 px-4 py-3">
            <div className="text-sm font-semibold">شوێنی دانانی دێڕەکان</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { v: "start" as const, l: "سەرەتای فایلی ٢" },
                { v: "end" as const, l: "کۆتایی فایلی ٢" },
              ].map((o) => (
                <button
                  key={o.v}
                  onClick={() => set("insertPosition", o.v)}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs font-bold transition-colors",
                    options.insertPosition === o.v
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground hover:text-foreground",
                  )}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
