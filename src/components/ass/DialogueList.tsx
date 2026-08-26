import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { CheckSquare, Search, Square, Subtitles } from "lucide-react";
import type { ParsedAssFile, ScaleOptions } from "@/lib/ass/types";
import { scaleDialogueText } from "@/lib/ass/rescaler";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ROWS_PER_PAGE = 80;

export function DialogueList({
  sourceFile,
  selectedDialogueIds,
  options,
  onSelectionChange,
}: {
  sourceFile: ParsedAssFile | null;
  selectedDialogueIds: string[];
  options: ScaleOptions;
  onSelectionChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(ROWS_PER_PAGE);
  const deferredQuery = useDeferredValue(query);
  const dialogues = sourceFile?.dialogues ?? [];

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return dialogues;
    return dialogues.filter(
      (d) => d.text.toLowerCase().includes(q) || d.style.toLowerCase().includes(q),
    );
  }, [dialogues, deferredQuery]);

  useEffect(() => {
    setLimit(ROWS_PER_PAGE);
  }, [deferredQuery, sourceFile]);

  const rows = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const selected = new Set(selectedDialogueIds);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange([...next]);
  };

  return (
    <section className="panel p-5 sm:p-6">
      <header className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Subtitles className="size-4.5" />
          </span>
          <div>
            <h2 className="text-lg font-bold">دێڕەکانی گواستن</h2>
            <p className="text-xs text-muted-foreground">
              <span className="num font-bold text-primary">{selected.size}</span> لە{" "}
              <span className="num">{dialogues.length}</span> دێڕ هەڵبژێردراوە
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-input bg-background/60 px-3 py-1.5">
            <Search className="size-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="گەڕان لە دەق یان ستایل…"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:w-52"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => onSelectionChange(dialogues.map((d) => d.id))}>
            هەمووی
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onSelectionChange([])}>
            هیچ
          </Button>
        </div>
      </header>

      <div className="mt-5 max-h-[30rem] space-y-2 overflow-y-auto pl-1">
        {rows.map((d) => {
          const isOn = selected.has(d.id);
          const after = scaleDialogueText(d.text, options.scaleX, options.scaleY, options);
          const changed = after !== d.text;
          return (
            <button
              key={d.id}
              onClick={() => toggle(d.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-right transition-colors",
                isOn
                  ? "border-primary/40 bg-primary/5"
                  : "border-border bg-background/40 hover:border-border-strong",
              )}
            >
              {isOn ? (
                <CheckSquare className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <Square className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="num rounded-md bg-secondary px-1.5 py-0.5 text-muted-foreground">
                    {d.start} → {d.end}
                  </span>
                  <span className="rounded-md bg-accent/15 px-1.5 py-0.5 font-semibold text-accent">
                    {d.style}
                  </span>
                  {changed && (
                    <span className="rounded-md bg-success/15 px-1.5 py-0.5 font-semibold text-success">
                      گوازراوە
                    </span>
                  )}
                </div>

                <p className="mt-2 truncate text-sm font-medium">
                  {d.text.replace(/\{[^}]*\}/g, "") || "—"}
                </p>

                {changed && (
                  <div className="num mt-2 space-y-1 text-[10.5px] leading-relaxed">
                    <div className="truncate text-destructive/80">− {d.text}</div>
                    <div className="truncate text-success">+ {after}</div>
                  </div>
                )}
              </div>
            </button>
          );
        })}

        {limit < filtered.length && (
          <div className="py-3 text-center">
            <Button variant="secondary" size="sm" onClick={() => setLimit((n) => n + ROWS_PER_PAGE)}>
              زیاتر ({filtered.length - limit})
            </Button>
          </div>
        )}

        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">هیچ دێڕێک نەدۆزرایەوە</p>
        )}
      </div>
    </section>
  );
}
