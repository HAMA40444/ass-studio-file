import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Code2, Github, PenLine, RotateCcw, Wand2, Wrench, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UploadPanel } from "@/components/ass/UploadPanel";
import { ResolutionPanel } from "@/components/ass/ResolutionPanel";
import { PreviewStage } from "@/components/ass/PreviewStage";
import { DialogueList } from "@/components/ass/DialogueList";
import { StyleMergePanel } from "@/components/ass/StyleMergePanel";
import { ExportDock } from "@/components/ass/ExportDock";
import { ToolsDialog } from "@/components/ass/ToolsDialog";
import { AdminDashboard } from "@/components/license/AdminDashboard";
import { parseAssFile } from "@/lib/ass/parser";
import { convertAndMergeAss } from "@/lib/ass/rescaler";
import { SAMPLE_SOURCE_ASS_1080P, SAMPLE_TARGET_ASS_360P } from "@/lib/ass/samples";
import { OWNER_SOURCE_ASS, OWNER_HAMA_ASS } from "@/lib/ass/owner-sources";
import type { ParsedAssFile, ScaleOptions } from "@/lib/ass/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ستودیۆی ژێرنووس ASS — گواستنی ڕێزۆلوشن و تێکەڵکردنی ستایل" },
      {
        name: "description",
        content:
          "ئامرازێکی خێرا بۆ گواستنی ڕێزۆلوشنی فایلی ASS و تێکەڵکردنی ستایل و دێڕەکان: pos، move، clip، fs، bord، shad و ڤێکتۆر — هەمووی لە وێبگەڕدا.",
      },
      { property: "og:title", content: "ستودیۆی ژێرنووس ASS — Rescaler & Style Merger" },
      {
        property: "og:description",
        content:
          "گواستنی ڕێزۆلوشنی ژێرنووسی ASS، تێکەڵکردنی ستایلەکان، پێشبینینی چاوی و دەرهێنانی خێرا — بێ ئەپلۆد.",
      },
    ],
  }),
  component: Index,
});

const DEFAULT_OPTIONS: ScaleOptions = {
  scaleX: 1,
  scaleY: 1,
  scaleStyles: true,
  scalePosAndMove: true,
  scaleClip: true,
  scaleDrawing: true,
  scaleTagsInline: true,
  autoMergeMissingStyles: true,
  roundDecimals: 2,
  insertPosition: "start",
  fontOverride: "KurdForest",
};

function Index() {
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminClicks, setAdminClicks] = useState(0);
  const [sourceFile, setSourceFile] = useState<ParsedAssFile | null>(null);
  const [targetFile, setTargetFile] = useState<ParsedAssFile | null>(null);
  const [exportName, setExportName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [options, setOptions] = useState<ScaleOptions>(DEFAULT_OPTIONS);
  const [overrides, setOverrides] = useState<Record<string, Partial<Record<"fontsize" | "outline" | "shadow" | "marginV", number>>>>({});

  const [srcX, setSrcX] = useState(1920);
  const [srcY, setSrcY] = useState(1080);
  const [tgtX, setTgtX] = useState(640);
  const [tgtY, setTgtY] = useState(360);

  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsTab, setToolsTab] = useState("guide");

  const loadSample = () => {
    const s = parseAssFile(SAMPLE_SOURCE_ASS_1080P, "Sample_1080p.ass");
    const t = parseAssFile(SAMPLE_TARGET_ASS_360P, "Sample_360p.ass");
    setSourceFile(s);
    setTargetFile(t);
    setSrcX(s.scriptInfo.playResX);
    setSrcY(s.scriptInfo.playResY);
    setTgtX(t.scriptInfo.playResX);
    setTgtY(t.scriptInfo.playResY);
    setSelectedIds(s.dialogues.map((d) => d.id));
    setExportName(`Rescaled_${t.filename}`);
    setOptions(DEFAULT_OPTIONS);
  };

  useEffect(() => {
    loadSample();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSource = (f: ParsedAssFile) => {
    setSourceFile(f);
    setSrcX(f.scriptInfo.playResX || 1920);
    setSrcY(f.scriptInfo.playResY || 1080);
    setSelectedIds(f.dialogues.map((d) => d.id));
  };

  const handleTarget = (f: ParsedAssFile) => {
    setTargetFile(f);
    setTgtX(f.scriptInfo.playResX || 640);
    setTgtY(f.scriptInfo.playResY || 360);
    setExportName(`Rescaled_${f.filename}`);
  };

  const swap = () => {
    if (!sourceFile || !targetFile) return;
    const s = sourceFile;
    const t = targetFile;
    setSourceFile(t);
    setTargetFile(s);
    setSrcX(t.scriptInfo.playResX);
    setSrcY(t.scriptInfo.playResY);
    setTgtX(s.scriptInfo.playResX);
    setTgtY(s.scriptInfo.playResY);
    setSelectedIds(t.dialogues.map((d) => d.id));
    setExportName(`Rescaled_${s.filename}`);
  };

  const liveOptions = useMemo<ScaleOptions>(
    () => ({
      ...options,
      scaleX: srcX && tgtX ? tgtX / srcX : 1,
      scaleY: srcY && tgtY ? tgtY / srcY : 1,
    }),
    [options, srcX, srcY, tgtX, tgtY],
  );

  // Full re-merge is O(all dialogues); defer so resolution typing stays responsive.
  const deferredOptions = useDeferredValue(liveOptions);
  const deferredSelected = useDeferredValue(selectedIds);

  const merged = useMemo(() => {
    if (!sourceFile || !targetFile) return null;
    return convertAndMergeAss(
      sourceFile,
      { ...targetFile, scriptInfo: { ...targetFile.scriptInfo, playResX: tgtX, playResY: tgtY } },
      deferredSelected,
      deferredOptions,
      overrides
    );
  }, [sourceFile, targetFile, deferredSelected, deferredOptions, tgtX, tgtY, overrides]);

  const openTools = (tab: string) => {
    setToolsTab(tab);
    setToolsOpen(true);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border-strong bg-background/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="term-dots" />
            <span className="inline-flex size-9 items-center justify-center rounded-md border border-border-strong bg-primary/10 text-primary">
              <Wand2 className="size-4.5" />
            </span>
            <div className="leading-tight">
              <div 
                className="num text-xs font-bold text-primary cursor-pointer select-none"
                onClick={() => {
                  if (adminClicks >= 2) {
                    setAdminOpen(true);
                    setAdminClicks(0);
                  } else {
                    setAdminClicks(c => c + 1);
                  }
                }}
              >
                root@ass-studio<span className="text-muted-foreground">:~#</span>
              </div>
              <div className="num text-[10px] tracking-wide text-muted-foreground">
                ASS RESCALER · STYLE MERGER
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-1.5">
            <Button asChild variant="ghost" size="sm" className="num gap-2 text-xs">
              <Link to="/editor">
                <PenLine className="size-4" />
                <span className="hidden sm:inline">editor</span>
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="num gap-2 text-xs">
              <Link to="/tools">
                <Wrench className="size-4" />
                <span className="hidden sm:inline">tools</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="num gap-2 text-xs"
              onClick={() => openTools("guide")}
            >
              <BookOpen className="size-4" />
              <span className="hidden sm:inline">man</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="num gap-2 text-xs"
              onClick={() => openTools("lua")}
            >
              <Code2 className="size-4" />
              <span className="hidden sm:inline">scripts</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="num gap-2 border border-border-strong text-xs"
              onClick={loadSample}
            >
              <RotateCcw className="size-4" />
              <span className="hidden sm:inline">--demo</span>
            </Button>
          </nav>
        </div>
      </header>

      <section className="bg-hero-glow scanlines border-b border-border-strong">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="panel scanlines mx-auto max-w-4xl overflow-hidden">
            <div className="flex items-center gap-3 border-b border-border bg-background/60 px-4 py-2.5">
              <span className="term-dots" />
              <span className="num text-[11px] text-muted-foreground">
                ass-studio — rescale --keep-styles
              </span>
            </div>

            <div className="px-4 py-6 text-center sm:px-10 sm:py-12">
              <span className="num inline-flex items-center gap-2 rounded-md border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
                <Zap className="size-3.5" />
                no-upload · 100% local browser
              </span>
              <p className="prompt caret mt-6 text-xs sm:text-sm">
                rescale --from 1920x1080 --to 640x360 --merge-styles
              </p>
              <h1 className="mx-auto mt-5 max-w-3xl text-2xl font-extrabold leading-[1.35] sm:text-5xl sm:leading-[1.3]">
                ژێرنووسی <span className="text-gradient-primary">ASS</span> بگوازە بۆ هەر ڕێزۆلوشنێک
                <br className="hidden sm:block" /> بەبێ تێکچوونی ستایل
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                قەبارەی فۆنت، دەوروبەر، سێبەر، ‎\pos، ‎\move، ‎\clip، ‎\fs و ڤێکتۆرەکان — هەمووی بە
                ڕێژەی دروست دەگوازرێن و ستایلەکانی فایلی یەکەم بۆ فایلی دووەم دەگوازرێنەوە.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button size="lg" className="gap-2 font-bold glow-ring" onClick={loadSample}>
                  <Zap className="size-4" />
                  تاقیکردنەوە بە نموونە
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  className="gap-2 border border-border-strong"
                  onClick={() => openTools("guide")}
                >
                  <BookOpen className="size-4" />
                  چۆن کار دەکات؟
                </Button>
              </div>
            </div>
          </div>

          <div className="mx-auto mt-8 grid max-w-4xl gap-3 text-right sm:grid-cols-2">
            <Link
              to="/editor"
              className="panel group p-5 transition-colors hover:border-primary/50"
            >
              <div className="flex items-center justify-between">
                <span className="num text-[10px] text-muted-foreground">./editor</span>
                <PenLine className="size-5 text-primary" />
              </div>
              <h2 className="mt-3 text-base font-extrabold">ئێدیتەری وەرگێڕان</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                SRT · VTT · ASS لەگەڵ پێشبینینی ڤیدیۆ، گەڕان و گۆڕین، undo/redo، پاشەکەوتی خۆکار،
                کۆپی بۆ AI و دەرهێنان بە هەر فۆرماتێک.
              </p>
            </Link>
            <Link to="/tools" className="panel group p-5 transition-colors hover:border-accent/60">
              <div className="flex items-center justify-between">
                <span className="num text-[10px] text-muted-foreground">./tools</span>
                <Wrench className="size-5 text-accent" />
              </div>
              <h2 className="mt-3 text-base font-extrabold">ئامرازە کۆمەڵییەکان</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                گۆڕینی کۆمەڵی فۆرمات، پاککردنەوەی SDH، چاککردنی ئاراستەی RTL، گواستنی کات و
                ڕێکخستنی ستایلی ASS.
              </p>
            </Link>
          </div>
        </div>
      </section>



      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <UploadPanel
          sourceFile={sourceFile}
          targetFile={targetFile}
          onSourceChange={handleSource}
          onTargetChange={handleTarget}
          onClearSource={() => {
            setSourceFile(null);
            setSelectedIds([]);
          }}
          onClearTarget={() => setTargetFile(null)}
          onSwap={() => {
            swap();
            setOptions(DEFAULT_OPTIONS);
          }}
          sourceTemplates={
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs"
                onClick={() => handleSource(parseAssFile(OWNER_SOURCE_ASS, "Owner_1080p.ass"))}
              >
                <Zap className="size-3 text-primary" />
                دانانی فایلی Owner
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 text-xs"
                onClick={() => handleSource(parseAssFile(OWNER_HAMA_ASS, "Hama_1080p.ass"))}
              >
                <Zap className="size-3 text-accent" />
                دانانی فایلی Hama
              </Button>
            </>
          }
        />

        <ResolutionPanel
          sourceResX={srcX}
          sourceResY={srcY}
          targetResX={tgtX}
          targetResY={tgtY}
          options={liveOptions}
          onSourceResChange={(x, y) => {
            setSrcX(x);
            setSrcY(y);
          }}
          onTargetResChange={(x, y) => {
            setTgtX(x);
            setTgtY(y);
          }}
          onOptionsChange={setOptions}
        />

        <PreviewStage
          sourceFile={sourceFile}
          sourceResX={srcX}
          sourceResY={srcY}
          targetResX={tgtX}
          targetResY={tgtY}
          options={liveOptions}
        />

        <DialogueList
          sourceFile={sourceFile}
          selectedDialogueIds={selectedIds}
          options={liveOptions}
          onSelectionChange={setSelectedIds}
        />

        <StyleMergePanel 
          sourceFile={sourceFile} 
          targetFile={targetFile} 
          options={liveOptions} 
          overrides={overrides}
          setOverrides={setOverrides}
        />

        {merged && (
          <ExportDock
            content={merged.mergedContent}
            dialoguesCount={merged.scaledDialoguesCount}
            stylesCount={merged.transplantedStylesCount}
            filename={exportName}
            onFilenameChange={setExportName}
          />
        )}
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 text-center text-xs text-muted-foreground sm:px-6">
          <p>ستودیۆی ژێرنووس ASS — دروستکراوە بۆ وەرگێڕان و ژێرنووسنووسانی کورد</p>
          <p className="num flex items-center gap-1.5 opacity-70">
            <Github className="size-3.5" /> Aegisub Lua & Python scripts included
          </p>
        </div>
      </footer>

      <AdminDashboard open={adminOpen} onOpenChange={setAdminOpen} />

      <ToolsDialog
        key={toolsTab}
        open={toolsOpen}
        onOpenChange={setToolsOpen}
        initialTab={toolsTab}
      />
    </div>
  );
}
