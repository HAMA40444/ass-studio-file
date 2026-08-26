import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bot,
  ClipboardPaste,
  Clock,
  Download,
  FileUp,
  History,
  Keyboard,
  Redo2,
  Replace,
  Save,
  Search,
  Trash2,
  Undo2,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SubtitleCard } from "@/components/sub/SubtitleCard";
import { QcPanel } from "@/components/sub/QcPanel";
import { fixTimings, tidyText, type QcLimits } from "@/lib/sub/qc";
import {
  buildAiPayload,
  parseIndexedPaste,
  processAssStyleLine,
  rtlFixContent,
  smartApplyTags,
} from "@/lib/sub/transform";
import {
  downloadText,
  formatClock,
  parseSubtitle,
  replaceExt,
  serializeSubtitle,
  shiftCues,
  type ParsedSubtitle,
  type SubFormat,
} from "@/lib/sub/core";
import {
  clearHistory,
  clearSession,
  deleteHistoryItem,
  getHistory,
  loadSession,
  saveSession,
  saveToHistory,
  type HistoryEntry,
} from "@/lib/sub/session";

export const Route = createFileRoute("/editor")({
  head: () => ({
    meta: [
      { title: "ئێدیتەری وەرگێڕانی ژێرنووس — ستودیۆی ژێرنووس" },
      {
        name: "description",
        content:
          "ئێدیتەری وەرگێڕانی ژێرنووس بۆ SRT، VTT و ASS: پێشاندانی ڤیدیۆ، گەڕان و گۆڕین، undo/redo، پاشەکەوتی خۆکار و دەرهێنان بە هەر فۆرماتێک.",
      },
      { property: "og:title", content: "ئێدیتەری وەرگێڕانی ژێرنووس" },
      {
        property: "og:description",
        content: "وەرگێڕانی ژێرنووس لەگەڵ ڤیدیۆ، پاشەکەوتی خۆکار و دەرهێنانی خێرا — هەمووی لە وێبگەڕدا.",
      },
    ],
  }),
  component: EditorPage,
});

const SHORTCUTS: Array<[string, string]> = [
  ["Ctrl + S", "پاشەکەوتکردن لە مێژوو"],
  ["Ctrl + Z", "گەڕانەوە"],
  ["Ctrl + Y", "دووبارەکردنەوە"],
  ["Ctrl + F", "گەڕان و گۆڕین"],
  ["Ctrl + Enter", "چوونە دێڕی داهاتوو"],
  ["Esc", "داخستنی پەنجەرەکان"],
];

const PAGE_SIZE = 60;

function EditorPage() {
  const [parsed, setParsed] = useState<ParsedSubtitle | null>(null);
  const [rawContent, setRawContent] = useState("");
  const [translations, setTranslations] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<string[][]>([]);
  const [redoStack, setRedoStack] = useState<string[][]>([]);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceWith, setReplaceWith] = useState("");

  const [aiOpen, setAiOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [currentSec, setCurrentSec] = useState(0);

  const [exportFormat, setExportFormat] = useState<SubFormat | "keep">("keep");
  const [cleanTags, setCleanTags] = useState(false);
  const [rtlFix, setRtlFix] = useState(true);
  const [normalizeStyles, setNormalizeStyles] = useState(true);
  const [timeShift, setTimeShift] = useState("0");

  const fileRef = useRef<HTMLInputElement>(null);
  const transFileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingSession = useRef<ReturnType<typeof loadSession>>(null);

  const cues = parsed?.cues ?? [];
  const doneCount = translations.filter((t) => t.trim().length > 0).length;
  const progress = cues.length ? Math.round((doneCount / cues.length) * 100) : 0;

  const activeIndex = useMemo(
    () => cues.findIndex((c) => currentSec >= c.startSec && currentSec <= c.endSec),
    [cues, currentSec],
  );

  const deferredQuery = useDeferredValue(query);

  const visible = useMemo(() => {
    if (!deferredQuery.trim()) return cues.map((c, i) => ({ cue: c, index: i }));
    const q = deferredQuery.trim().toLowerCase();
    return cues
      .map((c, i) => ({ cue: c, index: i }))
      .filter(
        ({ cue, index }) =>
          cue.text.toLowerCase().includes(q) || (translations[index] ?? "").toLowerCase().includes(q),
      );
  }, [cues, deferredQuery, translations]);

  // Only a window of cards is mounted: long files (1000+ cues) otherwise make
  // every keystroke re-render thousands of textareas.
  const [windowSize, setWindowSize] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const rendered = useMemo(() => visible.slice(0, windowSize), [visible, windowSize]);

  useEffect(() => {
    setWindowSize(PAGE_SIZE);
  }, [deferredQuery, parsed]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || windowSize >= visible.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWindowSize((n) => n + PAGE_SIZE);
        }
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [windowSize, visible.length]);

  // ---------- session ----------
  useEffect(() => {
    setHistory(getHistory());
    const s = loadSession();
    if (s?.content) {
      pendingSession.current = s;
      setResumeOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!parsed) return;
    const t = setTimeout(
      () =>
        saveSession({
          filename: parsed.filename,
          format: parsed.format,
          content: rawContent,
          translations,
          savedAt: Date.now(),
        }),
      1500,
    );
    return () => clearTimeout(t);
  }, [parsed, rawContent, translations]);

  const pushUndo = useCallback((prev: string[]) => {
    setUndoStack((s) => [...s.slice(-49), prev]);
    setRedoStack([]);
  }, []);

  const commit = useCallback(
    (updater: (prev: string[]) => string[]) => {
      setTranslations((prev) => {
        pushUndo(prev);
        return updater(prev);
      });
    },
    [pushUndo],
  );

  const undo = useCallback(() => {
    setUndoStack((stack) => {
      if (!stack.length) return stack;
      const last = stack[stack.length - 1]!;
      setTranslations((cur) => {
        setRedoStack((r) => [...r, cur]);
        return last;
      });
      return stack.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack((stack) => {
      if (!stack.length) return stack;
      const last = stack[stack.length - 1]!;
      setTranslations((cur) => {
        setUndoStack((u) => [...u, cur]);
        return last;
      });
      return stack.slice(0, -1);
    });
  }, []);

  // ---------- files ----------
  const loadContent = (content: string, filename: string, keepTranslations?: string[]) => {
    const p = parseSubtitle(content, filename);
    if (!p.cues.length) {
      toast.error("هیچ دێڕێکی ژێرنووس نەدۆزرایەوە لەم فایلەدا");
      return;
    }
    setParsed(p);
    setRawContent(content);
    setTranslations(keepTranslations ?? p.cues.map(() => ""));
    setUndoStack([]);
    setRedoStack([]);
    toast.success(`${p.cues.length} دێڕ بارکرا · ${p.format.toUpperCase()}`);
  };

  const onPickFile = async (file?: File) => {
    if (!file) return;
    loadContent(await file.text(), file.name);
  };

  const onPickTranslation = async (file?: File) => {
    if (!file || !parsed) return;
    const p = parseSubtitle(await file.text(), file.name);
    commit(() => parsed.cues.map((_, i) => p.cues[i]?.text ?? ""));
    toast.success("فایلی وەرگێڕان تێکەڵ کرا");
  };

  // ---------- editing ----------
  const setLine = useCallback((index: number, value: string) => {
    setTranslations((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const copyOriginal = useCallback(
    (index: number) => commit((prev) => prev.map((v, i) => (i === index ? (cues[index]?.text ?? "") : v))),
    [commit, cues],
  );

  const applySmartTags = useCallback(
    (index: number) =>
      commit((prev) =>
        prev.map((v, i) => (i === index ? smartApplyTags(cues[index]?.rawText ?? "", v) : v)),
      ),
    [commit, cues],
  );

  const clearLine = useCallback(
    (index: number) => commit((prev) => prev.map((v, i) => (i === index ? "" : v))),
    [commit],
  );

  const seek = useCallback((sec: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = sec + 0.01;
      void videoRef.current.play();
    }
  }, []);

  const runReplace = (all: boolean) => {
    if (!findText) return;
    let hits = 0;
    commit((prev) =>
      prev.map((v) => {
        if (!v.includes(findText)) return v;
        if (!all && hits > 0) return v;
        hits++;
        return all ? v.split(findText).join(replaceWith) : v.replace(findText, replaceWith);
      }),
    );
    toast.success(hits ? `${hits} دێڕ گۆڕدرا` : "هیچ نەدۆزرایەوە");
  };

  const copyForAi = async () => {
    const payload = buildAiPayload(cues.map((c) => c.text));
    try {
      await navigator.clipboard.writeText(payload);
      toast.success("دەقەکان کۆپی کران بۆ AI");
    } catch {
      setAiText(payload);
      setAiOpen(true);
    }
  };

  const applyAiPaste = () => {
    const map = parseIndexedPaste(aiText);
    if (!map.size) {
      toast.error("هیچ دێڕێکی بە شێوەی [1] نەدۆزرایەوە");
      return;
    }
    commit((prev) => prev.map((v, i) => map.get(i) ?? v));
    setAiOpen(false);
    setAiText("");
    toast.success(`${map.size} دێڕ دانرا`);
  };

  const saveNow = useCallback(() => {
    if (!parsed) return;
    saveToHistory({
      filename: parsed.filename,
      format: parsed.format,
      content: rawContent,
      translations,
      savedAt: Date.now(),
      done: translations.filter((t) => t.trim()).length,
      total: parsed.cues.length,
    });
    setHistory(getHistory());
    toast.success("پاشەکەوت کرا لە مێژوو");
  }, [parsed, rawContent, translations]);

  // ---------- QC ----------
  const scrollToCue = useCallback((index: number) => {
    const el = document.getElementById(`cue-${index}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.classList.add("ring-2", "ring-primary");
    setTimeout(() => el?.classList.remove("ring-2", "ring-primary"), 1600);
  }, []);

  const jumpToLine = useCallback((index: number) => {
    const target = visible.findIndex((v) => v.index === index);
    if (target >= 0 && target >= windowSize) {
      setWindowSize(target + PAGE_SIZE);
    }
    requestAnimationFrame(() => scrollToCue(index));
  }, [visible, windowSize]);


  const applyFixTimings = useCallback(
    (limits: QcLimits) => {
      if (!parsed) return;
      const report = fixTimings(parsed.cues, limits);
      if (!report.overlapsFixed && !report.durationsFixed) {
        toast.info("کاتەکان پێشتر ڕێکن");
        return;
      }
      setParsed({ ...parsed, cues: report.cues });
      toast.success(
        `${report.overlapsFixed} تێکەڵبوون و ${report.durationsFixed} ماوەی کورت چاککرا`,
      );
    },
    [parsed],
  );

  const applyTidyText = useCallback(
    (limits: QcLimits) => {
      let changed = 0;
      commit((prev) =>
        prev.map((v) => {
          if (!v.trim()) return v;
          const next = tidyText(v, limits.maxLineChars);
          if (next !== v) changed++;
          return next;
        }),
      );
      toast.success(changed ? `${changed} دێڕ ڕێکخرا` : "هیچ گۆڕانکارییەک پێویست نەبوو");
    },
    [commit],
  );

  // ---------- export ----------
  const buildOutput = () => {
    if (!parsed) return "";
    const fmt = exportFormat === "keep" ? parsed.format : exportFormat;
    const shift = parseFloat(timeShift) || 0;
    const merged = parsed.cues.map((c, i) => {
      const t = translations[i]?.trim();
      const text = t && t.length ? t : c.text;
      return { ...c, text, rawText: t && t.length ? text : c.rawText };
    });
    const header =
      normalizeStyles && parsed.assHeaderLines.length
        ? parsed.assHeaderLines.map(processAssStyleLine)
        : parsed.assHeaderLines;

    let out = serializeSubtitle(shiftCues(merged, shift), fmt, {
      cleanTags,
      assHeaderLines: header,
    });
    if (rtlFix) out = rtlFixContent(out, fmt === "ass");
    return out;
  };

  const doExport = () => {
    if (!parsed) return;
    const fmt = exportFormat === "keep" ? parsed.format : exportFormat;
    downloadText(buildOutput(), replaceExt(parsed.filename, "_KU", fmt));
    toast.success("فایل داگیرا");
  };

  // ---------- shortcuts ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey;
      if (meta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNow();
      } else if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (meta && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (meta && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveNow, undo, redo]);

  const activeText = activeIndex >= 0 ? translations[activeIndex] || cues[activeIndex]?.text : "";

  return (
    <div dir="rtl" className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Button asChild variant="ghost" size="sm" className="gap-2">
            <Link to="/">
              <ArrowLeft className="size-4 rotate-180" />
              <span className="hidden sm:inline">گەڕانەوە</span>
            </Link>
          </Button>
          <div className="leading-tight">
            <div className="text-sm font-extrabold">ئێدیتەری وەرگێڕان</div>
            <div className="num text-[10px] text-muted-foreground">
              {parsed ? `${parsed.filename} · ${cues.length}` : "هیچ فایلێک نییە"}
            </div>
          </div>
          <span className="flex-1" />
          <Button variant="ghost" size="icon" onClick={undo} disabled={!undoStack.length} title="گەڕانەوە">
            <Undo2 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={redo} disabled={!redoStack.length} title="دووبارە">
            <Redo2 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen((v) => !v)} title="گەڕان">
            <Search className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setHistoryOpen(true)} title="مێژوو">
            <History className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setShortcutsOpen(true)} title="کورتەڕێکان">
            <Keyboard className="size-4" />
          </Button>
          <Button size="sm" variant="secondary" className="gap-2" onClick={saveNow} disabled={!parsed}>
            <Save className="size-4" />
            <span className="hidden sm:inline">پاشەکەوت</span>
          </Button>
        </div>

        {parsed && (
          <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Progress value={progress} className="h-1.5 flex-1" />
              <span className="num text-[11px] font-bold text-muted-foreground">
                {doneCount}/{cues.length} · {progress}%
              </span>
            </div>
          </div>
        )}

        {searchOpen && (
          <div className="border-t border-border bg-surface/80">
            <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:px-6">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="فلتەری دێڕەکان…"
                className="h-9 w-full sm:w-56"
              />
              <Input
                value={findText}
                onChange={(e) => setFindText(e.target.value)}
                placeholder="بگەڕێ بۆ…"
                className="h-9 w-full sm:w-40"
              />
              <Input
                value={replaceWith}
                onChange={(e) => setReplaceWith(e.target.value)}
                placeholder="بیگۆڕە بە…"
                className="h-9 w-full sm:w-40"
              />
              <Button size="sm" variant="secondary" className="gap-2" onClick={() => runReplace(false)}>
                <Replace className="size-4" /> یەکەم
              </Button>
              <Button size="sm" className="gap-2" onClick={() => runReplace(true)}>
                <Replace className="size-4" /> هەموو
              </Button>
              <Button size="icon" variant="ghost" className="size-9" onClick={() => setSearchOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-3 py-4 sm:px-6 sm:py-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-3">
          {!parsed && (
            <div className="rounded-3xl border border-dashed border-border-strong bg-card p-10 text-center">
              <FileUp className="mx-auto size-8 text-primary" />
              <h2 className="mt-4 text-lg font-extrabold">فایلی ژێرنووس باربکە</h2>
              <p className="mt-2 text-sm text-muted-foreground">SRT · VTT · ASS · SSA</p>
              <Button className="mt-5 gap-2" onClick={() => fileRef.current?.click()}>
                <FileUp className="size-4" /> هەڵبژاردنی فایل
              </Button>
            </div>
          )}

          {rendered.map(({ cue, index }) => (
            <div key={cue.id} id={`cue-${index}`} className="rounded-3xl transition-shadow">
            <SubtitleCard
              cue={cue}
              index={index}
              value={translations[index] ?? ""}
              active={index === activeIndex}
              onChange={setLine}
              onSeek={seek}
              onCopyOriginal={copyOriginal}
              onSmartTags={applySmartTags}
              onClear={clearLine}
            />
            </div>
          ))}

          {windowSize < visible.length && (
            <div ref={sentinelRef} className="py-6 text-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setWindowSize((n) => n + PAGE_SIZE)}
              >
                زیاتر ({visible.length - windowSize})
              </Button>
            </div>
          )}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <QcPanel
            cues={cues}
            translations={translations}
            onJump={jumpToLine}
            onFixTimings={applyFixTimings}
            onTidyText={applyTidyText}
          />

          <div className="rounded-2xl border border-border bg-card p-4">
            <h3 className="mb-3 text-sm font-extrabold">فایلەکان</h3>
            <div className="grid gap-2">
              <Button variant="secondary" className="justify-start gap-2" onClick={() => fileRef.current?.click()}>
                <FileUp className="size-4" /> فایلی ڕەسەن
              </Button>
              <Button
                variant="secondary"
                className="justify-start gap-2"
                disabled={!parsed}
                onClick={() => transFileRef.current?.click()}
              >
                <ClipboardPaste className="size-4" /> فایلی وەرگێڕدراو
              </Button>
              <Button variant="secondary" className="justify-start gap-2" disabled={!parsed} onClick={copyForAi}>
                <Bot className="size-4" /> کۆپی بۆ AI
              </Button>
              <Button
                variant="secondary"
                className="justify-start gap-2"
                disabled={!parsed}
                onClick={() => setAiOpen(true)}
              >
                <ClipboardPaste className="size-4" /> پەیستکردنی وەرگێڕان
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".srt,.vtt,.ass,.ssa,.txt"
              hidden
              onChange={(e) => {
                void onPickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={transFileRef}
              type="file"
              accept=".srt,.vtt,.ass,.ssa,.txt"
              hidden
              onChange={(e) => {
                void onPickTranslation(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold">
              <Video className="size-4 text-accent" /> پێشبینینی ڤیدیۆ
            </h3>
            {videoUrl ? (
              <div className="space-y-2">
                <div className="relative overflow-hidden rounded-xl bg-black">
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    controls
                    className="w-full"
                    onTimeUpdate={(e) => {
                      const t = e.currentTarget.currentTime;
                      setCurrentSec((prev) => (Math.abs(t - prev) > 0.25 ? t : prev));
                    }}
                  />
                  {activeText ? (
                    <div className="pointer-events-none absolute inset-x-0 bottom-12 px-4 text-center">
                      <span className="ass-preview-text inline-block rounded bg-black/45 px-2 py-1 text-[15px] leading-snug text-white">
                        {activeText}
                      </span>
                    </div>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className="num text-[11px] text-muted-foreground">{formatClock(currentSec)}</span>
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" className="gap-2" onClick={() => setVideoUrl(null)}>
                    <X className="size-4" /> لابردن
                  </Button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong px-4 py-6 text-center text-xs text-muted-foreground transition-colors hover:border-primary/50">
                <Video className="size-5 text-muted-foreground" />
                ڤیدیۆیەک هەڵبژێرە بۆ هاوکاتکردن
                <input
                  type="file"
                  accept="video/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setVideoUrl(URL.createObjectURL(f));
                  }}
                />
              </label>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <h3 className="mb-3 text-sm font-extrabold">دەرهێنان</h3>
            <div className="space-y-3">
              <div className="grid gap-1.5">
                <Label className="text-xs">فۆرمات</Label>
                <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as SubFormat | "keep")}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">وەک خۆی</SelectItem>
                    <SelectItem value="srt">SRT</SelectItem>
                    <SelectItem value="vtt">VTT</SelectItem>
                    <SelectItem value="ass">ASS</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label className="flex items-center gap-1.5 text-xs">
                  <Clock className="size-3.5" /> گواستنی کات (چرکە)
                </Label>
                <Input
                  className="num h-9"
                  value={timeShift}
                  onChange={(e) => setTimeShift(e.target.value)}
                  inputMode="decimal"
                />
              </div>

              {[
                ["پاککردنی تاگەکان", cleanTags, setCleanTags] as const,
                ["چاککردنی ئاراستەی RTL", rtlFix, setRtlFix] as const,
                ["ڕێکخستنی ستایلی ASS", normalizeStyles, setNormalizeStyles] as const,
              ].map(([label, val, set]) => (
                <div key={label} className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-medium">{label}</Label>
                  <Switch checked={val} onCheckedChange={set} />
                </div>
              ))}

              <Button className="w-full gap-2 font-bold" disabled={!parsed} onClick={doExport}>
                <Download className="size-4" /> داگرتنی فایل
              </Button>
            </div>
          </div>
        </aside>
      </main>

      {/* Resume session */}
      <Dialog open={resumeOpen} onOpenChange={setResumeOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>کارێکی ناتەواو هەیە</DialogTitle>
            <DialogDescription>
              {pendingSession.current?.filename} — دەتەوێت بەردەوام بیت؟
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                const s = pendingSession.current;
                if (s) loadContent(s.content, s.filename, s.translations);
                setResumeOpen(false);
              }}
            >
              بەردەوامبوون
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                clearSession();
                setResumeOpen(false);
              }}
            >
              دەستپێکردنی نوێ
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI paste */}
      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>پەیستکردنی وەرگێڕان</DialogTitle>
            <DialogDescription>هەر دێڕێک بەم شێوەیە: [1] دەقی وەرگێڕدراو</DialogDescription>
          </DialogHeader>
          <textarea
            dir="rtl"
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            rows={12}
            className="w-full rounded-xl border border-input bg-background/60 p-3 text-sm outline-none focus:border-primary/60"
          />
          <Button onClick={applyAiPaste} className="gap-2">
            <ClipboardPaste className="size-4" /> جێبەجێکردن
          </Button>
        </DialogContent>
      </Dialog>

      {/* History */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent dir="rtl" className="max-w-lg">
          <DialogHeader>
            <DialogTitle>مێژووی کارەکان</DialogTitle>
            <DialogDescription>پاشەکەوتکراوە لە وێبگەڕی خۆتدا</DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] space-y-2 overflow-y-auto">
            {history.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">هیچ تۆمارێک نییە</p>
            )}
            {history.map((h) => (
              <div key={h.id} className="flex items-center gap-2 rounded-xl border border-border p-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{h.filename}</div>
                  <div className="num text-[11px] text-muted-foreground">
                    {h.done}/{h.total} · {new Date(h.savedAt).toLocaleString("en-GB")}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    loadContent(h.content, h.filename, h.translations);
                    setHistoryOpen(false);
                  }}
                >
                  کردنەوە
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  onClick={() => {
                    deleteHistoryItem(h.id);
                    setHistory(getHistory());
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          {history.length > 0 && (
            <Button
              variant="ghost"
              className="gap-2 text-destructive"
              onClick={() => {
                clearHistory();
                setHistory([]);
              }}
            >
              <Trash2 className="size-4" /> سڕینەوەی هەموو
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {/* Shortcuts */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>کورتەڕێی کیبۆرد</DialogTitle>
            <DialogDescription>خێراتر کار بکە</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <span className="text-sm">{v}</span>
                <span className="num rounded-md bg-secondary px-2 py-1 text-[11px] font-bold">{k}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
