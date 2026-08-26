import { useDeferredValue, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Gauge, Sparkles, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { SubCue } from "@/lib/sub/core";
import { formatClock } from "@/lib/sub/core";
import {
  DEFAULT_QC_LIMITS,
  QC_LABELS,
  runQc,
  type QcIssue,
  type QcKind,
  type QcLimits,
} from "@/lib/sub/qc";

interface QcPanelProps {
  cues: SubCue[];
  translations: string[];
  onJump: (index: number) => void;
  onFixTimings: (limits: QcLimits) => void;
  onTidyText: (limits: QcLimits) => void;
}

export function QcPanel({ cues, translations, onJump, onFixTimings, onTidyText }: QcPanelProps) {
  const [open, setOpen] = useState(false);
  const [limits, setLimits] = useState<QcLimits>(DEFAULT_QC_LIMITS);
  const [filter, setFilter] = useState<QcKind | "all">("all");

  // QC scans every cue; deferring keeps typing smooth on large files.
  const deferredTranslations = useDeferredValue(translations);
  const deferredCues = useDeferredValue(cues);
  const issues = useMemo(
    () => runQc(deferredCues, deferredTranslations, limits),
    [deferredCues, deferredTranslations, limits],
  );
  const errors = issues.filter((i) => i.severity === "error").length;
  const warns = issues.length - errors;

  const kinds = useMemo(() => {
    const map = new Map<QcKind, number>();
    issues.forEach((i) => map.set(i.kind, (map.get(i.kind) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [issues]);

  const shown = filter === "all" ? issues : issues.filter((i) => i.kind === filter);

  const setLimit = (key: keyof QcLimits, value: string) =>
    setLimits((prev) => ({ ...prev, [key]: Number(value) || prev[key] }));

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <Gauge className="size-4 text-primary" /> پشکنینی کوالیتی
        </h3>
        {issues.length === 0 ? (
          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
            <CheckCircle2 className="size-3.5" /> پاک
          </span>
        ) : (
          <span className="num flex items-center gap-2 text-[11px] font-bold">
            <span className="text-destructive">{errors}</span>
            <span className="text-muted-foreground">/</span>
            <span className="text-primary">{warns}</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {kinds.length === 0 && (
          <p className="text-xs text-muted-foreground">هیچ کێشەیەک نەدۆزرایەوە — باشە!</p>
        )}
        {kinds.slice(0, 6).map(([kind, count]) => (
          <button
            key={kind}
            onClick={() => {
              setFilter(kind);
              setOpen(true);
            }}
            className="num rounded-lg border border-border bg-surface px-2 py-1 text-[10px] font-bold text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          >
            {QC_LABELS[kind]} · {count}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-2">
        <Button
          variant="secondary"
          size="sm"
          className="justify-start gap-2"
          disabled={!cues.length}
          onClick={() => {
            setFilter("all");
            setOpen(true);
          }}
        >
          <AlertTriangle className="size-4" /> ڕاپۆرتی تەواو
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!cues.length}
            onClick={() => onFixTimings(limits)}
          >
            <Timer className="size-4" /> چاککردنی کات
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!cues.length}
            onClick={() => onTidyText(limits)}
          >
            <Sparkles className="size-4" /> ڕێکخستنی دەق
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>ڕاپۆرتی پشکنینی کوالیتی</DialogTitle>
            <DialogDescription>
              خێرایی خوێندنەوە، ماوەی نیشاندان، درێژی دێڕ، تێکەڵبوونی کات و تاگەکان.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <Label className="text-[10px]">CPS</Label>
              <Input
                className="num h-8"
                value={limits.maxCps}
                onChange={(e) => setLimit("maxCps", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">کەمترین چرکە</Label>
              <Input
                className="num h-8"
                value={limits.minDuration}
                onChange={(e) => setLimit("minDuration", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">زۆرترین چرکە</Label>
              <Input
                className="num h-8"
                value={limits.maxDuration}
                onChange={(e) => setLimit("maxDuration", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">پیت/دێڕ</Label>
              <Input
                className="num h-8"
                value={limits.maxLineChars}
                onChange={(e) => setLimit("maxLineChars", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">دێڕ/کارت</Label>
              <Input
                className="num h-8"
                value={limits.maxLines}
                onChange={(e) => setLimit("maxLines", e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
              هەموو · {issues.length}
            </FilterChip>
            {kinds.map(([kind, count]) => (
              <FilterChip key={kind} active={filter === kind} onClick={() => setFilter(kind)}>
                {QC_LABELS[kind]} · {count}
              </FilterChip>
            ))}
          </div>

          <ScrollArea className="h-72 rounded-xl border border-border">
            <div className="divide-y divide-border">
              {shown.length === 0 && (
                <p className="p-6 text-center text-sm text-muted-foreground">هیچ کێشەیەک نییە</p>
              )}
              {shown.map((issue, k) => (
                <IssueRow
                  key={`${issue.index}-${issue.kind}-${k}`}
                  issue={issue}
                  cue={cues[issue.index]}
                  onJump={() => {
                    onJump(issue.index);
                    setOpen(false);
                  }}
                />
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`num rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
        active
          ? "border-primary/60 bg-primary/15 text-primary"
          : "border-border bg-surface text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function IssueRow({
  issue,
  cue,
  onJump,
}: {
  issue: QcIssue;
  cue?: SubCue | undefined;
  onJump: () => void;
}) {
  return (
    <button
      onClick={onJump}
      className="flex w-full items-start gap-3 p-3 text-right transition hover:bg-surface"
    >
      <span
        className={`num mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
          issue.severity === "error"
            ? "bg-destructive/15 text-destructive"
            : "bg-primary/15 text-primary"
        }`}
      >
        #{issue.index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold">
          {QC_LABELS[issue.kind]} — {issue.message}
          {issue.value ? <span className="num text-muted-foreground"> ({issue.value})</span> : null}
        </span>
        {cue && (
          <span className="num mt-0.5 block text-[10px] text-muted-foreground">
            {formatClock(cue.startSec)} → {formatClock(cue.endSec)}
          </span>
        )}
      </span>
    </button>
  );
}
