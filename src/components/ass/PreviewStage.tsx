import { useMemo } from "react";
import { Eye } from "lucide-react";
import type { ParsedAssFile, ScaleOptions } from "@/lib/ass/types";
import { cn } from "@/lib/utils";

interface Marker {
  id: string;
  x: number;
  y: number;
  text: string;
}

function extractMarkers(file: ParsedAssFile | null): Marker[] {
  if (!file) return [];
  const out: Marker[] = [];
  for (const d of file.dialogues) {
    const pos = d.text.match(/\\pos\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/i);
    const move = d.text.match(/\\move\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
    const m = pos ?? move;
    if (m) {
      out.push({
        id: d.id,
        x: parseFloat(m[1] ?? "0"),
        y: parseFloat(m[2] ?? "0"),
        text: d.text.replace(/\{[^}]*\}/g, "").slice(0, 26) || d.style,
      });
    }
  }
  return out.slice(0, 14);
}

function Frame({
  title,
  resX,
  resY,
  markers,
  tone,
}: {
  title: string;
  resX: number;
  resY: number;
  markers: Marker[];
  tone: "primary" | "accent";
}) {
  return (
    <div className="flex-1">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-bold">{title}</span>
        <span
          className={cn(
            "num rounded-md px-2 py-0.5 text-[11px] font-bold",
            tone === "primary" ? "bg-primary/15 text-primary" : "bg-accent/15 text-accent",
          )}
        >
          {resX}×{resY}
        </span>
      </div>
      <div
        className="grid-canvas relative w-full overflow-hidden rounded-xl border border-border-strong bg-background"
        style={{ aspectRatio: `${resX || 16} / ${resY || 9}` }}
      >
        {markers.map((m) => (
          <div
            key={m.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${Math.min(100, Math.max(0, (m.x / (resX || 1)) * 100))}%`,
              top: `${Math.min(100, Math.max(0, (m.y / (resY || 1)) * 100))}%`,
            }}
          >
            <div
              className={cn(
                "max-w-[46vw] truncate rounded-md px-1.5 py-0.5 text-[9px] font-semibold sm:text-[10px]",
                tone === "primary"
                  ? "bg-primary/85 text-primary-foreground"
                  : "bg-accent/85 text-accent-foreground",
              )}
            >
              {m.text}
            </div>
          </div>
        ))}
        {markers.length === 0 && (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
            هیچ دێڕێکی ‎\pos نەدۆزرایەوە
          </div>
        )}
      </div>
    </div>
  );
}

export function PreviewStage({
  sourceFile,
  sourceResX,
  sourceResY,
  targetResX,
  targetResY,
  options,
}: {
  sourceFile: ParsedAssFile | null;
  sourceResX: number;
  sourceResY: number;
  targetResX: number;
  targetResY: number;
  options: ScaleOptions;
}) {
  const markers = useMemo(() => extractMarkers(sourceFile), [sourceFile]);
  const scaled = useMemo(
    () =>
      markers.map((m) => ({
        ...m,
        x: m.x * options.scaleX,
        y: m.y * options.scaleY,
      })),
    [markers, options.scaleX, options.scaleY],
  );

  return (
    <section className="panel p-5 sm:p-6">
      <header className="flex items-center gap-2.5">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Eye className="size-4.5" />
        </span>
        <div>
          <h2 className="text-lg font-bold">پێشبینینی چاوی</h2>
          <p className="text-xs text-muted-foreground">
            شوێنی نووسینەکان پێش و پاش گواستن — دەبێت وەک یەک بن
          </p>
        </div>
      </header>

      <div className="mt-5 flex flex-col gap-5 lg:flex-row">
        <Frame title="پێش (سەرچاوە)" resX={sourceResX} resY={sourceResY} markers={markers} tone="primary" />
        <Frame title="پاش (ئامانج)" resX={targetResX} resY={targetResY} markers={scaled} tone="accent" />
      </div>
    </section>
  );
}
