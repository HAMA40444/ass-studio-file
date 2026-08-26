import { useState } from "react";
import { Check, Copy, Download, FileEdit, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function ExportDock({
  content,
  dialoguesCount,
  stylesCount,
  filename,
  onFilenameChange,
}: {
  content: string;
  dialoguesCount: number;
  stylesCount: number;
  filename: string;
  onFilenameChange: (v: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const finalName = () => {
    let n = filename.trim() || "Rescaled_Merged.ass";
    if (!n.toLowerCase().endsWith(".ass")) n += ".ass";
    return n;
  };

  const download = () => {
    const blob = new Blob(["\ufeff" + content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = finalName();
    a.click();
    URL.revokeObjectURL(url);
    toast.success("فایل دابەزێندرا", { description: finalName() });
  };

  const copy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success("کۆپی کرا بۆ کلیپبۆرد");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="sticky bottom-4 z-30">
      <div className="panel flex flex-col items-stretch gap-4 border-primary/25 bg-surface/95 p-4 backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
            <Sparkles className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold">فایلی هاوتاکراو ئامادەیە</h3>
            <p className="text-xs text-muted-foreground">
              دێڕی گوازراو: <span className="num font-bold text-primary">{dialoguesCount}</span> · ستایلی
              نوێ: <span className="num font-bold text-accent">{stylesCount}</span>
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-input bg-background px-3 py-2 focus-within:border-ring">
            <FileEdit className="size-4 shrink-0 text-primary" />
            <input
              value={filename}
              onChange={(e) => onFilenameChange(e.target.value)}
              placeholder="ناوی فایلی دەرچوو"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:w-56"
            />
          </div>
          <Button variant="secondary" onClick={copy} className="gap-2">
            {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
            کۆپی
          </Button>
          <Button onClick={download} className="gap-2 font-bold">
            <Download className="size-4" />
            دابەزاندنی .ass
          </Button>
        </div>
      </div>
    </div>
  );
}
