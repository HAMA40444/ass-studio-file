import { useCallback, useMemo, useState } from "react";
import { Palette, Pencil } from "lucide-react";
import type { AssStyle, ParsedAssFile, ScaleOptions } from "@/lib/ass/types";
import { scaleStyle } from "@/lib/ass/rescaler";
import { cn } from "@/lib/utils";

function assColorToCss(c: string): string {
  const m = c.match(/&H([0-9a-fA-F]{2})?([0-9a-fA-F]{6})/);
  if (!m?.[2]) return "oklch(0.9 0 0)";
  const bgr = m[2];
  const b = bgr.slice(0, 2);
  const g = bgr.slice(2, 4);
  const r = bgr.slice(4, 6);
  return `#${r}${g}${b}`;
}

interface EditableNumProps {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}

function EditableNum({ value, onChange, className }: EditableNumProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  if (editing) {
    return (
      <input
        autoFocus
        dir="ltr"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const n = parseFloat(draft);
          if (!isNaN(n) && n >= 0) onChange(n);
          setEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            const n = parseFloat(draft);
            if (!isNaN(n) && n >= 0) onChange(n);
            setEditing(false);
          } else if (e.key === "Escape") {
            setEditing(false);
          }
        }}
        className={cn(
          "num w-16 rounded-md border border-primary/50 bg-surface-raised px-1.5 py-0.5 text-center text-xs font-bold text-primary outline-none",
          className,
        )}
      />
    );
  }

  return (
    <button
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
      className={cn(
        "num group/edit inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold text-accent transition-colors hover:bg-accent/15",
        className,
      )}
      title="کلیک بکە بۆ ئیدیتکردن"
    >
      {value}
      <Pencil className="size-2.5 opacity-0 transition-opacity group-hover/edit:opacity-60" />
    </button>
  );
}

/** Mobile-friendly style card (replaces the table row on small screens). */
function StyleCard({
  before,
  after,
  isNew,
  onEdit,
}: {
  before: AssStyle;
  after: AssStyle;
  isNew: boolean;
  onEdit: (field: "fontsize" | "outline" | "shadow" | "marginV", value: number) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/50 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span
            className="size-3 shrink-0 rounded-full border border-border-strong"
            style={{ background: assColorToCss(before.primaryColour) }}
          />
          {before.name}
        </span>
        <span
          className={cn(
            "rounded-md px-2 py-0.5 text-[11px] font-bold",
            isNew ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground",
          )}
        >
          {isNew ? "نوێ" : "هەیە"}
        </span>
      </div>

      <div className="num mt-2 text-[11px] text-muted-foreground">
        {before.fontname !== after.fontname ? (
          <span>
            <span className="line-through">{before.fontname}</span>{" "}
            <span className="text-primary">{after.fontname}</span>
          </span>
        ) : (
          after.fontname
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          { label: "قەبارە", field: "fontsize" as const, before: before.fontsize, after: after.fontsize },
          { label: "Outline", field: "outline" as const, before: before.outline, after: after.outline },
          { label: "Shadow", field: "shadow" as const, before: before.shadow, after: after.shadow },
          { label: "MarginV", field: "marginV" as const, before: before.marginV, after: after.marginV },
        ]).map((item) => (
          <div key={item.field} className="rounded-lg bg-surface-raised px-2.5 py-2 text-center">
            <div className="text-[10px] text-muted-foreground">{item.label}</div>
            <div className="mt-1 flex items-center justify-center gap-1">
              <span className="num text-xs text-muted-foreground">{item.before}</span>
              <span className="text-border-strong">›</span>
              <EditableNum
                value={item.after}
                onChange={(v) => onEdit(item.field, v)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StyleMergePanel({
  sourceFile,
  targetFile,
  options,
  overrides,
  setOverrides,
}: {
  sourceFile: ParsedAssFile | null;
  targetFile: ParsedAssFile | null;
  options: ScaleOptions;
  overrides: Record<string, Partial<Record<"fontsize" | "outline" | "shadow" | "marginV", number>>>;
  setOverrides: React.Dispatch<React.SetStateAction<Record<string, Partial<Record<"fontsize" | "outline" | "shadow" | "marginV", number>>>>>;
}) {
  const handleEdit = useCallback((styleName: string, field: "fontsize" | "outline" | "shadow" | "marginV", value: number) => {
    setOverrides((prev) => ({
      ...prev,
      [styleName]: { ...prev[styleName], [field]: value },
    }));
  }, [setOverrides]);

  const rows = useMemo(() => {
    if (!sourceFile) return [];
    const targetNames = new Set((targetFile?.styles ?? []).map((s) => s.name));
    return sourceFile.styles.map((s) => {
      const scaled = scaleStyle(
        s,
        options.scaleX,
        options.scaleY,
        options.roundDecimals,
        options.fontOverride || '',
      );
      // Apply user overrides
      const ov = overrides[s.name];
      const after: AssStyle = ov
        ? {
            ...scaled,
            fontsize: ov.fontsize ?? scaled.fontsize,
            outline: ov.outline ?? scaled.outline,
            shadow: ov.shadow ?? scaled.shadow,
            marginV: ov.marginV ?? scaled.marginV,
          }
        : scaled;
      return {
        before: s,
        after,
        isNew: !targetNames.has(s.name),
      };
    });
  }, [sourceFile, targetFile, options, overrides]);

  return (
    <section className="panel p-5 sm:p-6">
      <header className="flex items-center gap-2.5">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Palette className="size-4.5" />
        </span>
        <div>
          <h2 className="text-lg font-bold">تێکەڵکردنی ستایلەکان</h2>
          <p className="text-xs text-muted-foreground">
            ستایلەکانی فایلی ١ گوازراو و زیادکراو بۆ فایلی ٢ — کلیک بکە لەسەر ژمارەکان بۆ ئیدیتکردن
          </p>
        </div>
      </header>

      <div className="mt-5 space-y-3">
        {rows.map(({ before, after, isNew }) => (
          <StyleCard
            key={before.name}
            before={before}
            after={after}
            isNew={isNew}
            onEdit={(field, value) => handleEdit(before.name, field, value)}
          />
        ))}

        {rows.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">هیچ ستایلێک نییە</p>
        )}
      </div>
    </section>
  );
}
