import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { generateAegisubLuaScript } from "@/lib/ass/lua";
import { generatePythonScript } from "@/lib/ass/python";
import { toast } from "sonner";

const GUIDE: { q: string; a: string }[] = [
  {
    q: "بۆچی ژێرنووسم لە مۆبایل بچووک یان گەورە دەردەکەوێت؟",
    a: "چونکە PlayResX/PlayResY ی فایلەکە لەگەڵ ڕێزۆلوشنی ڕاستەقینەی ڤیدیۆ ناگونجێت. ئەم ئامرازە هەموو ژمارەکان (Fontsize، Outline، Shadow، Margin، \\pos، \\move، \\clip، \\fs) بە ڕێژەی دروست دەگوازێت.",
  },
  {
    q: "چۆن دوو فایل تێکەڵ بکەم؟",
    a: "فایلی سەرچاوە (١) ئەوەیە کە دێڕ و ستایلی لێ دەبرێت، فایلی ئامانج (٢) ئەوەیە کە ڕێزۆلوشنی دەمێنێت. دواتر تەنها دێڕەکانی پێویست هەڵبژێرە و فایلی نوێ دابەزێنە.",
  },
  {
    q: "ستایلی هاوناو چی لێ دەکرێت؟",
    a: "ئەگەر ستایلێک بە هەمان ناو لە فایلی ٢ بوونی هەبێت، ستایلی فایلی ٢ دەپارێزرێت و ستایلی نوێ زیاد ناکرێت — بۆیە دەرئەنجام تێکنەچووە.",
  },
  {
    q: "\\p1 ڤێکتۆرەکان دەگوازرێن؟",
    a: "بەڵێ. هەموو خاڵەکانی وێنەکێشان (m, l, b, s) بە ڕێژەی X و Y جیاواز دەگوازرێن، بۆیە شێوەکان ناشکێن.",
  },
  {
    q: "داتاکانم دەچێت بۆ سێرڤەر؟",
    a: "نەخێر. هەموو پرۆسێسکردن ١٠٠٪ لە وێبگەڕی خۆتدا ڕوودەدات و هیچ فایلێک ئەپلۆد ناکرێت.",
  },
];

function CodeBlock({ code, filename }: { code: string; filename: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="gap-2"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            toast.success("کۆدەکە کۆپی کرا");
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          کۆپی
        </Button>
        <Button
          size="sm"
          className="gap-2"
          onClick={() => {
            const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download className="size-3.5" />
          {filename}
        </Button>
      </div>
      <pre
        dir="ltr"
        className="num max-h-[55vh] overflow-auto rounded-xl border border-border bg-background p-4 text-left text-[11.5px] leading-relaxed text-muted-foreground"
      >
        {code}
      </pre>
    </div>
  );
}

export function ToolsDialog({
  open,
  onOpenChange,
  initialTab = "guide",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialTab?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-right text-lg">ئامرازەکان و ڕێنمایی</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue={initialTab} className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="guide" className="flex-1">
              ڕێنمایی کوردی
            </TabsTrigger>
            <TabsTrigger value="lua" className="flex-1">
              Aegisub Lua
            </TabsTrigger>
            <TabsTrigger value="python" className="flex-1">
              Python
            </TabsTrigger>
          </TabsList>

          <TabsContent value="guide" className="mt-4 max-h-[55vh] space-y-3 overflow-y-auto">
            {GUIDE.map((g, i) => (
              <div key={i} className="rounded-xl border border-border bg-background/50 p-4">
                <h4 className="text-sm font-bold text-primary">{g.q}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{g.a}</p>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="lua" className="mt-4">
            <CodeBlock code={generateAegisubLuaScript()} filename="ass-rescaler.lua" />
          </TabsContent>

          <TabsContent value="python" className="mt-4">
            <CodeBlock code={generatePythonScript()} filename="ass_rescaler.py" />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
