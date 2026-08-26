/**
 * Subtitle core: parsing, serializing and time helpers for SRT / VTT / ASS.
 * Ported and hardened from the original SubEdit logic.
 */

export type SubFormat = "srt" | "vtt" | "ass";

export interface SubLinePart {
  tags: string;
  text: string;
}

export interface SubCue {
  id: number;
  startSec: number;
  endSec: number;
  rawText: string;
  text: string;
  parsedLines: SubLinePart[];
  assPrefix: string;
  assMeta?: {
    layer: string;
    style: string;
    name: string;
    marginL: string;
    marginR: string;
    marginV: string;
    effect: string;
  };
}

export interface ParsedSubtitle {
  filename: string;
  format: SubFormat;
  cues: SubCue[];
  assHeaderLines: string[];
}

export const DEFAULT_ASS_HEADER = `[Script Info]
Title: Converted Subtitle
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: None

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,KurdForest,26,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0.6,0.5,2,10,10,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

export function timeToSeconds(str: string): number {
  if (!str) return 0;
  const cleaned = str.replace(",", ".").trim();
  const parts = cleaned.split(":");
  if (parts.length === 3) {
    return (
      (parseFloat(parts[0] ?? "0") || 0) * 3600 +
      (parseFloat(parts[1] ?? "0") || 0) * 60 +
      (parseFloat(parts[2] ?? "0") || 0)
    );
  }
  if (parts.length === 2) {
    return (parseFloat(parts[0] ?? "0") || 0) * 60 + (parseFloat(parts[1] ?? "0") || 0);
  }
  return parseFloat(parts[0] ?? "0") || 0;
}

function hms(sec: number, unitsPerSec: number) {
  const safe = sec < 0 ? 0 : sec;
  const total = Math.round(safe * unitsPerSec);
  const frac = total % unitsPerSec;
  const totalS = Math.floor(total / unitsPerSec);
  const s = totalS % 60;
  const totalM = Math.floor(totalS / 60);
  const m = totalM % 60;
  const h = Math.floor(totalM / 60);
  return { h, m, s, frac };
}

export function formatTimeSRT(sec: number): string {
  const { h, m, s, frac } = hms(sec, 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(frac).padStart(3, "0")}`;
}

export function formatTimeVTT(sec: number): string {
  const { h, m, s, frac } = hms(sec, 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(frac).padStart(3, "0")}`;
}

export function formatTimeASS(sec: number): string {
  const { h, m, s, frac } = hms(sec, 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(frac).padStart(2, "0")}`;
}

export function formatClock(sec: number): string {
  const { h, m, s } = hms(sec, 1000);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function extLines(raw: string): SubLinePart[] {
  return raw.split(/\\[Nn]/).map((l) => ({
    tags: (l.match(/\{[^}]+\}/g) || []).join(""),
    text: l.replace(/\{[^}]+\}/g, "").trim(),
  }));
}

export function cleanSubtitleTags(text: string): string {
  if (!text) return "";
  return text
    .replace(/\{[^}]+\}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function detectFormat(filename: string, content = ""): SubFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".ass") || lower.endsWith(".ssa")) return "ass";
  if (lower.endsWith(".vtt")) return "vtt";
  if (lower.endsWith(".srt")) return "srt";
  if (/\[Script Info\]/i.test(content)) return "ass";
  if (/^WEBVTT/.test(content.trim())) return "vtt";
  return "srt";
}

function blockCues(data: string, skipHeaders: boolean): SubCue[] {
  const normalized = data.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const blocks = normalized.split(/\n\s*\n/);
  const items: SubCue[] = [];
  let idCounter = 1;

  for (const b of blocks) {
    if (skipHeaders && /^(WEBVTT|NOTE|STYLE|REGION)/.test(b.trim())) continue;
    const lines = b.trim().split("\n");
    const timeLineIdx = lines.findIndex((x) => x.includes("-->"));
    if (timeLineIdx === -1) continue;
    const t = (lines[timeLineIdx] ?? "").split("-->");
    const st = (t[0] ?? "0").trim();
    const en = (t[1] ?? "0").trim().split(/\s+/)[0] ?? "0";
    const rawText = lines.slice(timeLineIdx + 1).join("\n");
    const pl = extLines(rawText.replace(/\n/g, "\\N"));
    items.push({
      id: idCounter++,
      startSec: timeToSeconds(st),
      endSec: timeToSeconds(en),
      rawText,
      assPrefix: "",
      parsedLines: pl,
      text: pl.map((x) => x.text).join("\n"),
    });
  }
  return items;
}

export function parseSRTContent(data: string): SubCue[] {
  return blockCues(data, false);
}

export function parseVTTContent(data: string): SubCue[] {
  return blockCues(data, true);
}

export function parseASSContent(data: string): { cues: SubCue[]; headerLines: string[] } {
  const cues: SubCue[] = [];
  const headerLines: string[] = [];
  let id = 1;
  let inEvents = false;

  for (const line of data.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("[Events]")) {
      inEvents = true;
      headerLines.push(line);
      continue;
    }
    if (trimmed.startsWith("Format:") && inEvents) {
      headerLines.push(line);
      continue;
    }
    if (trimmed.startsWith("Dialogue:")) {
      const m = line.match(
        /^Dialogue:\s*([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),(.*)$/,
      );
      if (!m) continue;
      const [, layer, st, en, style, name, marginL, marginR, marginV, effect, rawText] = m as unknown as string[];
      const parsed = extLines(rawText ?? "");
      cues.push({
        id: id++,
        startSec: timeToSeconds((st ?? "").trim()),
        endSec: timeToSeconds((en ?? "").trim()),
        rawText: rawText ?? "",
        assMeta: {
          layer: (layer ?? "0").trim(),
          style: (style ?? "Default").trim(),
          name: (name ?? "").trim(),
          marginL: (marginL ?? "0").trim(),
          marginR: (marginR ?? "0").trim(),
          marginV: (marginV ?? "0").trim(),
          effect: (effect ?? "").trim(),
        },
        assPrefix: `Dialogue: ${(layer ?? "0").trim()},${(st ?? "").trim()},${(en ?? "").trim()},${(style ?? "Default").trim()},${(name ?? "").trim()},${(marginL ?? "0").trim()},${(marginR ?? "0").trim()},${(marginV ?? "0").trim()},${(effect ?? "").trim()},`,
        parsedLines: parsed,
        text: parsed.map((l) => l.text).join("\n"),
      });
    } else if (!inEvents) {
      headerLines.push(line);
    }
  }

  return { cues, headerLines };
}

export function parseSubtitle(content: string, filename: string): ParsedSubtitle {
  const format = detectFormat(filename, content);
  if (format === "ass") {
    const { cues, headerLines } = parseASSContent(content);
    return { filename, format, cues, assHeaderLines: headerLines };
  }
  return {
    filename,
    format,
    cues: format === "vtt" ? parseVTTContent(content) : parseSRTContent(content),
    assHeaderLines: [],
  };
}

export function shiftCues(cues: SubCue[], seconds: number): SubCue[] {
  if (!seconds) return cues;
  return cues.map((c) => ({
    ...c,
    startSec: Math.max(0, parseFloat((c.startSec + seconds).toFixed(3))),
    endSec: Math.max(0, parseFloat((c.endSec + seconds).toFixed(3))),
  }));
}

function htmlToAssTags(text: string) {
  return text
    .replace(/<i>/gi, "{\\i1}")
    .replace(/<\/i>/gi, "{\\i0}")
    .replace(/<b>/gi, "{\\b1}")
    .replace(/<\/b>/gi, "{\\b0}")
    .replace(/<u>/gi, "{\\u1}")
    .replace(/<\/u>/gi, "{\\u0}")
    .replace(/<[^>]+>/g, "");
}

export interface SerializeOptions {
  cleanTags?: boolean;
  assHeaderLines?: string[];
}

export function serializeSubtitle(
  cues: SubCue[],
  format: SubFormat,
  options: SerializeOptions = {},
): string {
  const pick = (c: SubCue, preferRaw = false) => {
    const base = options.cleanTags
      ? cleanSubtitleTags(c.text)
      : preferRaw
        ? c.rawText || c.text
        : c.text;
    return base;
  };

  if (format === "srt") {
    return cues
      .map((c, idx) => {
        const lines = pick(c)
          .replace(/\\[Nn]/g, "\n")
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        return `${idx + 1}\n${formatTimeSRT(c.startSec)} --> ${formatTimeSRT(c.endSec)}\n${
          lines.length ? lines.join("\n") : "..."
        }\n`;
      })
      .join("\n");
  }

  if (format === "vtt") {
    const body = cues
      .map((c) => {
        const lines = pick(c)
          .replace(/\\[Nn]/g, "\n")
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        return `${formatTimeVTT(c.startSec)} --> ${formatTimeVTT(c.endSec)}\n${
          lines.length ? lines.join("\n") : "..."
        }\n`;
      })
      .join("\n");
    return `WEBVTT\n\n${body}`;
  }

  const header =
    options.assHeaderLines && options.assHeaderLines.length
      ? `${options.assHeaderLines.join("\n")}${
          options.assHeaderLines.join("\n").includes("[Events]")
            ? ""
            : "\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"
        }\n`
      : DEFAULT_ASS_HEADER;

  const body = cues
    .map((c) => {
      const text = htmlToAssTags(pick(c, true)).replace(/\n/g, "\\N");
      const prefix =
        c.assPrefix ||
        `Dialogue: 0,${formatTimeASS(c.startSec)},${formatTimeASS(c.endSec)},Default,,0,0,0,,`;
      const rebuilt = c.assMeta
        ? `Dialogue: ${c.assMeta.layer},${formatTimeASS(c.startSec)},${formatTimeASS(c.endSec)},${c.assMeta.style},${c.assMeta.name},${c.assMeta.marginL},${c.assMeta.marginR},${c.assMeta.marginV},${c.assMeta.effect},`
        : prefix;
      return rebuilt + text;
    })
    .join("\n");

  return `${header}${body}\n`;
}

export function downloadText(content: string, filename: string) {
  const blob = new Blob([`\ufeff${content}`], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function replaceExt(filename: string, suffix: string, ext: string) {
  return `${filename.replace(/\.[^/.]+$/, "")}${suffix}.${ext}`;
}
