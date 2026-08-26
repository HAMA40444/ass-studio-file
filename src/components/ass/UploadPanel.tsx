import { useRef, useState } from "react";
import { ArrowLeftRight, FileText, UploadCloud, X, CheckCircle2 } from "lucide-react";
import { parseAssFile } from "@/lib/ass/parser";
import type { ParsedAssFile } from "@/lib/ass/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  label: string;
  hint: string;
  tone: "primary" | "accent";
  file: ParsedAssFile | null;
  onFile: (file: ParsedAssFile) => void;
  onClear: () => void;
  templates?: React.ReactNode;
}

function DropZone({ label, hint, tone, file, onFile, onClear, templates }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const readFile = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => onFile(parseAssFile(String(reader.result ?? ""), f.name));
    reader.readAsText(f, "utf-8");
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) readFile(f);
      }}
      className={cn(
        "panel group relative overflow-hidden p-5 transition-all duration-300",
        dragging && "ring-2 ring-ring",
      )}
    >
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-px opacity-70",
          tone === "primary" ? "bg-gradient-primary" : "bg-gradient-accent",
        )}
      />

      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-lg",
              tone === "primary" ? "bg-primary/15 text-primary" : "bg-accent/15 text-accent",
            )}
          >
            <FileText className="size-4" />
          </span>
          <div>
            <h2 className="font-bold">{label}</h2>
            <p className="text-[10px] text-muted-foreground sm:text-xs">{hint}</p>
          </div>
        </div>
        {file && (
          <button
            onClick={onClear}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </header>

      {templates && !file && (
        <div className="mt-4 flex flex-wrap gap-2">
          {templates}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".ass,.ssa,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) readFile(f);
          e.target.value = "";
        }}
      />

      {file ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2.5">
            <CheckCircle2 className="size-4 shrink-0 text-success" />
            <span className="truncate text-sm font-semibold">{file.filename}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { k: "ڕێزۆلوشن", v: `${file.scriptInfo.playResX}×${file.scriptInfo.playResY}` },
              { k: "ستایل", v: file.styles.length },
              { k: "دێڕ", v: file.dialogues.length },
            ].map((s) => (
              <div key={s.k} className="rounded-xl bg-surface-raised px-2.5 py-2 text-center">
                <div className="num text-sm font-bold text-foreground">{s.v}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">{s.k}</div>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" className="w-full" onClick={() => inputRef.current?.click()}>
            گۆڕینی فایل
          </Button>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          className="mt-4 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong bg-background/40 px-4 py-8 text-center transition-colors hover:border-primary/60 hover:bg-primary/5"
        >
          <UploadCloud className="size-6 text-primary" />
          <span className="text-sm font-semibold">فایلی .ass ڕاکێشە یان کلیک بکە</span>
          <span className="text-[11px] text-muted-foreground">پارێزراوە — هەموو شتێک لە وێبگەڕی خۆتدا ئەنجام دەدرێت</span>
        </button>
      )}
    </div>
  );
}

interface UploadPanelProps {
  sourceFile: ParsedAssFile | null;
  targetFile: ParsedAssFile | null;
  onSourceChange: (f: ParsedAssFile) => void;
  onTargetChange: (f: ParsedAssFile) => void;
  onClearSource: () => void;
  onClearTarget: () => void;
  onSwap: () => void;
  sourceTemplates?: React.ReactNode;
}

export function UploadPanel({
  sourceFile,
  targetFile,
  onSourceChange,
  onTargetChange,
  onClearSource,
  onClearTarget,
  onSwap,
  sourceTemplates,
}: UploadPanelProps) {
  return (
    <div className="relative grid gap-4 lg:grid-cols-2">
      <DropZone
        label="فایلی سەرچاوە (١)"
        hint="ئەو فایلەی ستایل و دێڕەکانی لێ دەگوازرێتەوە - بۆ نموونە 1080p"
        tone="primary"
        file={sourceFile}
        onFile={onSourceChange}
        onClear={onClearSource}
        templates={sourceTemplates}
      />
      <DropZone
        label="فایلی ئامانج (٢)"
        hint="ئەو فایلەی هەموو شتێک بۆی دەگوازرێت و ڕیزۆلوشنی دەپارێزێت"
        tone="accent"
        file={targetFile}
        onFile={onTargetChange}
        onClear={onClearTarget}
      />

      <button
        onClick={onSwap}
        disabled={!sourceFile || !targetFile}
        title="گۆڕینەوەی شوێنی فایلەکان"
        className="absolute left-1/2 z-10 flex size-11 -translate-x-1/2 items-center justify-center rounded-full border border-border-strong bg-surface-raised text-primary shadow-glow transition-transform hover:scale-110 disabled:opacity-40 top-1/2 -translate-y-1/2 lg:top-1/2 lg:-translate-y-1/2"
      >
        <ArrowLeftRight className="size-4" />
      </button>
    </div>
  );
}
