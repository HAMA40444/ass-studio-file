import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRightLeft,
  Clock,
  Download,
  Eraser,
  FileUp,
  Languages,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  detectFormat,
  downloadText,
  parseSubtitle,
  replaceExt,
  serializeSubtitle,
  shiftCues,
  type SubFormat,
} from "@/lib/sub/core";
import {
  processAssSmartText,
  processAssStyleLine,
  rtlFixContent,
  sdhCleanContent,
} from "@/lib/sub/transform";

export const Route = createFileRoute("/tools")({
  head: () => ({
    meta: [
      { title: "ئامرازەکانی ژێرنووس — گۆڕین، SDH، RTL و کات" },
      {
        name: "description",
        content:
          "گۆڕینی کۆمەڵی ژێرنووس نێوان SRT، VTT و ASS، پاککردنەوەی SDH، چاککردنی ئاراستەی RTL، گواستنی کات و ڕێکخستنی ستایلی ASS.",
      },
      { property: "og:title", content: "ئامرازەکانی ژێرنووس" },
      {
        property: "og:description",
        content: "گۆڕین، پاککردنەوەی SDH، چاککردنی RTL و گواستنی کات بۆ چەند فایل بەیەکەوە.",
      },
    ],
  }),
  component: ToolsPage,
});

function FilePicker({
  files,
  onFiles,
  label,
}: {
  files: File[];
  onFiles: (f: File[]) => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-2xl border border-dashed border-border-strong bg-card/60 p-5 text-center">
      <FileUp className="mx-auto size-6 text-primary" />
      <p className="mt-2 text-sm font-bold">{label}</p>
      <p className="num mt-1 text-[11px] text-muted-foreground">SRT · VTT · ASS · SSA</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={() => ref.current?.click()}>
        هەڵبژاردنی فایلەکان
      </Button>
      {files.length > 0 && (
        <ul className="num mt-3 space-y-1 text-right text-[11px] text-muted-foreground">
          {files.map((f) => (
            <li key={f.name} className="truncate">
              • {f.name}
            </li>
          ))}
        </ul>
      )}
      <input
        ref={ref}
        type="file"
        multiple
        accept=".srt,.vtt,.ass,.ssa,.txt"
        hidden
        onChange={(e) => onFiles(Array.from(e.target.files ?? []))}
      />
    </div>
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function ToolsPage() {
  const [convFiles, setConvFiles] = useState<File[]>([]);
  const [target, setTarget] = useState<SubFormat>("srt");
  const [shift, setShift] = useState("0");
  const [cleanTags, setCleanTags] = useState(false);
  const [convRtl, setConvRtl] = useState(false);

  const [sdhFiles, setSdhFiles] = useState<File[]>([]);
  const [rtlFiles, setRtlFiles] = useState<File[]>([]);
  const [styleFiles, setStyleFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const runBatch = async (files: File[], fn: (content: string, file: File) => { out: string; name: string }) => {
    if (!files.length) {
      toast.error("تکایە سەرەتا فایل هەڵبژێرە!");
      return;
    }
    setBusy(true);
    try {
      for (const f of files) {
        const { out, name } = fn(await f.text(), f);
        downloadText(out, name);
        await sleep(500);
      }
      toast.success(`${files.length} فایل تەواو بوو`);
    } finally {
      setBusy(false);
    }
  };

  const convert = () =>
    runBatch(convFiles, (content, file) => {
      const parsed = parseSubtitle(content, file.name);
      const seconds = parseFloat(shift) || (parsed.format === "vtt" && target !== "vtt" ? 0.1 : 0);
      let out = serializeSubtitle(shiftCues(parsed.cues, seconds), target, {
        cleanTags,
        assHeaderLines: parsed.format === "ass" ? parsed.assHeaderLines : [],
      });
      if (convRtl) out = rtlFixContent(out, target === "ass");
      return { out, name: replaceExt(file.name, "", target) };
    });

  const cleanSdh = () =>
    runBatch(sdhFiles, (content, file) => ({
      out: sdhCleanContent(content, detectFormat(file.name, content) === "ass"),
      name: replaceExt(file.name, "_NoSDH", file.name.split(".").pop() ?? "srt"),
    }));

  const fixRtl = () =>
    runBatch(rtlFiles, (content, file) => ({
      out: rtlFixContent(content, detectFormat(file.name, content) === "ass"),
      name: replaceExt(file.name, "_RTL_Fixed", file.name.split(".").pop() ?? "srt"),
    }));

  const normalizeAss = () =>
    runBatch(styleFiles, (content, file) => {
      const out = content
        .split(/\r?\n/)
        .map((line) => {
          if (line.trim().startsWith("Style:")) return processAssStyleLine(line);
          if (!line.startsWith("Dialogue:") && !line.startsWith("Comment:")) return line;
          let commas = 0;
          let idx = -1;
          for (let i = 0; i < line.length; i++) {
            if (line[i] === ",") {
              commas++;
              if (commas === 9) {
                idx = i;
                break;
              }
            }
          }
          if (idx === -1) return line;
          const style = line.split(",")[3] ?? "";
          return line.substring(0, idx + 1) + processAssSmartText(line.substring(idx + 1), style);
        })
        .join("\n");
      return { out, name: replaceExt(file.name, "_Styled", "ass") };
    });

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3 sm:px-6">
          <Button asChild variant="ghost" size="sm" className="gap-2">
            <Link to="/">
              <ArrowLeft className="size-4 rotate-180" />
              <span className="hidden sm:inline">گەڕانەوە</span>
            </Link>
          </Button>
          <div className="leading-tight">
            <div className="text-sm font-extrabold">ئامرازەکانی ژێرنووس</div>
            <div className="num text-[10px] text-muted-foreground">CONVERT · SDH · RTL · STYLE</div>
          </div>
          <span className="flex-1" />
          <Button asChild size="sm" variant="secondary">
            <Link to="/editor">ئێدیتەر</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-extrabold sm:text-3xl">ئامرازە کۆمەڵییەکان</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          چەند فایل پێکەوە پرۆسێس بکە — هەمووی لە وێبگەڕی خۆتدا، بەبێ ئەپلۆد.
        </p>

        <Tabs defaultValue="convert" className="mt-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="convert" className="gap-1.5">
              <ArrowRightLeft className="size-4" /> گۆڕین
            </TabsTrigger>
            <TabsTrigger value="sdh" className="gap-1.5">
              <Eraser className="size-4" /> SDH
            </TabsTrigger>
            <TabsTrigger value="rtl" className="gap-1.5">
              <Languages className="size-4" /> RTL
            </TabsTrigger>
            <TabsTrigger value="style" className="gap-1.5">
              <Sparkles className="size-4" /> ستایل
            </TabsTrigger>
          </TabsList>

          <TabsContent value="convert" className="mt-4 space-y-4">
            <FilePicker files={convFiles} onFiles={setConvFiles} label="فایلەکان بۆ گۆڕین" />
            <div className="grid gap-4 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label className="text-xs">فۆرماتی ئامانج</Label>
                <Select value={target} onValueChange={(v) => setTarget(v as SubFormat)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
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
                <Input className="num h-9" value={shift} onChange={(e) => setShift(e.target.value)} inputMode="decimal" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs">پاککردنی تاگەکان</Label>
                <Switch checked={cleanTags} onCheckedChange={setCleanTags} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs">چاککردنی ئاراستەی RTL</Label>
                <Switch checked={convRtl} onCheckedChange={setConvRtl} />
              </div>
            </div>
            <Button className="w-full gap-2 font-bold" disabled={busy} onClick={convert}>
              <Download className="size-4" /> گۆڕین و داگرتن
            </Button>
          </TabsContent>

          <TabsContent value="sdh" className="mt-4 space-y-4">
            <FilePicker files={sdhFiles} onFiles={setSdhFiles} label="فایلەکان بۆ پاککردنەوەی SDH" />
            <p className="rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
              ناوی بێژەر، دەنگەکان [ ... ]، هێمای مۆسیقا ♪ و دێڕی بەتاڵ لادەبرێن — کات و ستایلەکان
              دەمێننەوە و ژمارەکان لە ١ەوە ڕیز دەکرێنەوە.
            </p>
            <Button className="w-full gap-2 font-bold" disabled={busy} onClick={cleanSdh}>
              <Eraser className="size-4" /> پاککردنەوە و داگرتن
            </Button>
          </TabsContent>

          <TabsContent value="rtl" className="mt-4 space-y-4">
            <FilePicker files={rtlFiles} onFiles={setRtlFiles} label="فایلەکان بۆ چاککردنی ئاراستە" />
            <p className="rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
              نیشانەی RTL Embedding دادەنێت دوای هەموو تاگەکانی ASS، بۆیە خاڵبەندی و ژمارە لە
              شوێنی دروست دەردەکەون بەبێ دەستکاری هیچ کۆدێک.
            </p>
            <Button className="w-full gap-2 font-bold" disabled={busy} onClick={fixRtl}>
              <Languages className="size-4" /> چاککردن و داگرتن
            </Button>
          </TabsContent>

          <TabsContent value="style" className="mt-4 space-y-4">
            <FilePicker files={styleFiles} onFiles={setStyleFiles} label="فایلی ASS بۆ ڕێکخستنی ستایل" />
            <p className="rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
              قەبارەی فۆنت ٢٦، دەوروبەر ٠.٦، سێبەر ٠.٥ و بەرزی ٢٠ — ستایلی تابلۆ و تایپسێتینگ
              (sign، logo، op، ed…) دەست لێ نەدراو دەمێنێتەوە.
            </p>
            <Button className="w-full gap-2 font-bold" disabled={busy} onClick={normalizeAss}>
              <Sparkles className="size-4" /> ڕێکخستن و داگرتن
            </Button>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
