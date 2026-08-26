import { memo, useEffect, useRef } from "react";
import { Copy, Play, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock, type SubCue } from "@/lib/sub/core";
import { cn } from "@/lib/utils";

interface Props {
  cue: SubCue;
  index: number;
  value: string;
  active: boolean;
  onChange: (index: number, value: string) => void;
  onSeek: (sec: number) => void;
  onCopyOriginal: (index: number) => void;
  onSmartTags: (index: number) => void;
  onClear: (index: number) => void;
}

function isRtl(text: string) {
  return /[\u0600-\u06FF\u0750-\u077F]/.test(text);
}

function CardInner({
  cue,
  index,
  value,
  active,
  onChange,
  onSeek,
  onCopyOriginal,
  onSmartTags,
  onClear,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const filled = value.trim().length > 0;

  return (
    <div
      data-cue-index={index}
      className={cn(
        "rounded-2xl border bg-card p-3 transition-colors sm:p-4",
        active ? "border-primary/60 shadow-glow" : "border-border",
        filled && !active && "border-success/30",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="num rounded-lg bg-secondary px-2 py-1 text-[11px] font-bold text-secondary-foreground">
          #{index + 1}
        </span>
        <button
          type="button"
          onClick={() => onSeek(cue.startSec)}
          className="num inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-primary"
        >
          <Play className="size-3" />
          {formatClock(cue.startSec)} → {formatClock(cue.endSec)}
        </button>
        {cue.assMeta?.style && (
          <span className="num rounded-lg border border-border px-2 py-1 text-[10px] text-muted-foreground">
            {cue.assMeta.style}
          </span>
        )}
        <span className="flex-1" />
        <Button variant="ghost" size="icon" className="size-7" onClick={() => onCopyOriginal(index)} title="کۆپی دەقی ڕەسەن">
          <Copy className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="size-7" onClick={() => onSmartTags(index)} title="تاگی زیرەک">
          <Sparkles className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="size-7" onClick={() => onClear(index)} title="سڕینەوە">
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      <p
        dir={isRtl(cue.text) ? "rtl" : "ltr"}
        className="mb-2 whitespace-pre-wrap rounded-xl bg-muted/50 px-3 py-2 text-sm leading-relaxed text-muted-foreground"
      >
        {cue.text || "—"}
      </p>

      <textarea
        ref={ref}
        dir="rtl"
        value={value}
        placeholder="وەرگێڕان لێرە بنووسە…"
        onChange={(e) => onChange(index, e.target.value)}
        className="w-full resize-none rounded-xl border border-input bg-background/60 px-3 py-2 text-sm leading-relaxed outline-none transition-colors focus:border-primary/60 focus:ring-2 focus:ring-ring/40"
        rows={1}
      />
    </div>
  );
}

export const SubtitleCard = memo(CardInner);
