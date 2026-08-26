/**
 * Subtitle text transforms: SDH cleaning, RTL embedding fix, smart tag copying
 * and ASS style normalisation. Pure functions — safe on the client and server.
 */

const SOUND_KEYWORDS =
  /sighs?|gasping|gasps?|screams?|screaming|groans?|groaning|chuckles?|whispering|whispers?|crying|cries|applause|laughter|coughs?|coughing|clears throat|panting|grunts?|grunting|shouts?|shouting|snickers?|giggles?|snorts?|sobbing|thud|footsteps?|creaking|rustling|door opens?|door closes?|thunder|wind|barks?|growls?|buzzing|sirens?|beeping|beep|engine revs?|cheering|yelling|clatter|inaudible|muffled|static|humming|splash|dripping|gunshot|bullet|explosion|boom|bang|chime|music|song|theme|tune|melody|lyrics|singing|audio|sound effect|sfx|on radio|on tv|over phone|over pa|off-screen|breaking news|speaking [a-z]+|in [a-z]+|موسيقى|ضحك|صراخ|تنهد|تصفيق|همس|بكاء|مؤثرات|هتاف|نباح|انفجار|إطلاق نار|مۆسیقا|هاوار|پێکەنین|گریان|هەناسەبڕکێ|چەپڵە|تەقینەوە/i;

/** Strip hearing-impaired annotations from an array of subtitle lines. */
export function cleanSdhLines(lines: string[]): string[] {
  const cleaned = lines
    .map((line) => {
      let l = line.trim();
      if (!l) return "";

      // Speaker labels at start: (JOHN) / [JOHN] / JOHN:
      l = l.replace(
        /^(\{\\[^}]+\})?\s*([-–—•]\s*)?[([][A-Za-z0-9\u0600-\u06FF\s.,_&/'"-]+[)\]]\s*(?=[A-Za-z0-9\u0600-\u06FF"'«»])/i,
        (_m, tag: string, dash: string) => (tag || "") + (dash || ""),
      );
      l = l.replace(
        /^(\{\\[^}]+\})?\s*([-–—•]\s*)?[A-Z0-9\u0600-\u06FF\s.,_&/'"-]+:\s*(?=[A-Za-z0-9\u0600-\u06FF"'«»])/,
        (_m, tag: string, dash: string) => (tag || "") + (dash || ""),
      );

      // Sound effects inside [...]
      l = l.replace(/\[([^\]]+)\]/g, (match, inside: string) => {
        const inner = inside.trim();
        if (SOUND_KEYWORDS.test(inner)) return "";
        if (/^(sign|text|note|title|notice|chapter|episode)\b/i.test(inner)) return match;
        if (/\b(later|morning|evening|night|afternoon|ago|meanwhile|\d{4})\b/i.test(inner)) return match;
        if (/['"«»]/.test(inner)) return match;
        return "";
      });

      // Sound effects inside (...)
      l = l.replace(/\(([^)]+)\)/g, (match, inside: string) => {
        const inner = inside.trim();
        if (/['"«»]/.test(inner)) return match;
        if (/^(sign|text|note|title|notice|chapter|episode|part)\b/i.test(inner)) return match;
        if (
          /\b(later|morning|evening|night|afternoon|ago|meanwhile|yesterday|tomorrow|hours|days|years?|b\.?c|a\.?d|\d{4})\b/i.test(
            inner,
          )
        )
          return match;
        if (SOUND_KEYWORDS.test(inner)) return "";
        return match;
      });

      l = l.replace(/\*[^*]+\*/g, "");
      l = l.replace(/~[^~]+~/g, "");
      l = l.replace(/[♪♫♩♬♯♭#][^♪♫♩♬♯♭#]*[♪♫♩♬♯♭#]/g, "");
      l = l.replace(/[♪♫♩♬♯♭]/g, "");
      l = l.replace(/<([a-z]+)[^>]*>\s*<\/\1>/gi, "");

      l = l.trim();
      if (/^(?:\{\\[^}]+\}|[-–—•\s,.:])+$/.test(l)) l = "";
      return l;
    })
    .filter((l) => l.length > 0);

  if (cleaned.length === 1) {
    cleaned[0] = (cleaned[0] ?? "")
      .replace(/^(\{\\[^}]+\})?\s*[-–—•]\s*/, (_m, tag: string) => (tag ? `${tag} ` : ""))
      .trim();
  }

  return cleaned;
}

export function cleanSdhText(text: string): string {
  return cleanSdhLines(text.split(/\r?\n|\\N/)).join("\n");
}

/** Insert an RTL embedding mark after any leading ASS override blocks. */
export function applyRtlFixToLine(text: string): string {
  if (!text) return text;
  if (!/[\u0600-\u06FF\u0750-\u077F]/.test(text)) return text;
  const clean = text.replace(/[\u200f\u202b]/g, "");
  const leading = clean.match(/^(\{[^}]*\})+/);
  if (leading) {
    const tags = leading[0];
    return tags + "\u202b" + clean.substring(tags.length);
  }
  return "\u202b" + clean;
}

/** Apply the RTL fix to an entire subtitle file, preserving all structure. */
export function rtlFixContent(content: string, isAss: boolean): string {
  const lines = content.split(/\r?\n/);
  if (isAss) {
    return lines
      .map((line) => {
        if (!line.startsWith("Dialogue:") && !line.startsWith("Comment:")) return line;
        let commaCount = 0;
        let splitIdx = -1;
        for (let c = 0; c < line.length; c++) {
          if (line[c] === ",") {
            commaCount++;
            if (commaCount === 9) {
              splitIdx = c;
              break;
            }
          }
        }
        if (splitIdx === -1) return line;
        const prefix = line.substring(0, splitIdx + 1);
        const body = line.substring(splitIdx + 1);
        return prefix + body.split("\\N").map(applyRtlFixToLine).join("\\N");
      })
      .join("\n");
  }
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (
        !trimmed ||
        /^\d+$/.test(trimmed) ||
        trimmed.includes("-->") ||
        trimmed.startsWith("WEBVTT") ||
        trimmed.startsWith("NOTE")
      ) {
        return line;
      }
      return applyRtlFixToLine(line);
    })
    .join("\n");
}

/** Clean SDH markers across a whole file while keeping timings and structure. */
export function sdhCleanContent(content: string, isAss: boolean): string {
  const lines = content.split(/\r?\n/);
  if (isAss) {
    return lines
      .map((line) => {
        if (!line.startsWith("Dialogue:") && !line.startsWith("Comment:")) return line;
        let commaCount = 0;
        let splitIdx = -1;
        for (let c = 0; c < line.length; c++) {
          if (line[c] === ",") {
            commaCount++;
            if (commaCount === 9) {
              splitIdx = c;
              break;
            }
          }
        }
        if (splitIdx === -1) return line;
        const prefix = line.substring(0, splitIdx + 1);
        const body = line.substring(splitIdx + 1);
        const fixed = cleanSdhLines(body.split("\\N")).join("\\N");
        return fixed.trim() ? prefix + fixed : null;
      })
      .filter((l): l is string => l !== null)
      .join("\n");
  }

  // SRT / VTT: rebuild blocks, drop empty ones and renumber from 1
  const isVtt = /^WEBVTT/.test(content.trim());
  const blocks = content.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/);
  const out: string[] = [];
  let n = 1;
  for (const block of blocks) {
    const bl = block.trim().split("\n");
    const timeIdx = bl.findIndex((x) => x.includes("-->"));
    if (timeIdx === -1) continue;
    const cleanedText = cleanSdhLines(bl.slice(timeIdx + 1));
    if (!cleanedText.length) continue;
    const time = bl[timeIdx] ?? "";
    out.push(isVtt ? `${time}\n${cleanedText.join("\n")}` : `${n++}\n${time}\n${cleanedText.join("\n")}`);
  }
  return `${isVtt ? "WEBVTT\n\n" : ""}${out.join("\n\n")}\n`;
}

/** Copy formatting tags from the source line onto a translated line. */
export function smartApplyTags(origText: string, transText: string): string {
  if (!origText || !transText) return transText;
  let result = transText;

  if (/<i>(.*?)<\/i>/i.test(origText) && !/<i>/i.test(result)) result = `<i>${result}</i>`;
  if (/<b>(.*?)<\/b>/i.test(origText) && !/<b>/i.test(result)) result = `<b>${result}</b>`;
  if (/<u>(.*?)<\/u>/i.test(origText) && !/<u>/i.test(result)) result = `<u>${result}</u>`;

  const assTags = origText.match(/\{[^}]+\}/g);
  if (assTags && !/\{/.test(result)) result = assTags.join("") + result;

  const dash = origText.match(/^\s*([-–—])\s*/);
  if (dash && !/^\s*(\{[^}]*\})*\s*[-–—]/.test(result)) {
    result = result.replace(/^((?:\{[^}]*\})*)\s*/, (_m, tags: string) => `${tags}${dash[1]} `);
  }

  return result;
}

const TECH_STYLE = /sign|title|ep_|show_|op|ed|song|insert|credit|staff|karaoke|logo|preview|sponsor/i;

/** Normalise an ASS `Style:` line to broadcast-safe values (size 26, bord 0.6, shad 0.5). */
export function processAssStyleLine(line: string): string {
  if (!line) return line;
  const cleanLine = line.trim();
  if (!cleanLine.startsWith("Style:")) return line;

  const parts = cleanLine.substring(6).trim().split(",").map((p) => p.trim());
  if (parts.length < 18) return line;

  const styleName = parts[0] ?? "";
  if (TECH_STYLE.test(styleName)) return line;

  const alignVal = parts[18] ?? "2";
  const isTop = /top|سەرەوە/i.test(styleName) || ["7", "8", "9"].includes(alignVal);

  parts[2] = "26";
  if (parts.length > 15) parts[15] = "1";
  if (parts.length > 16) parts[16] = "0.6";
  if (parts.length > 17) parts[17] = "0.5";
  if (parts.length > 18 && isTop) parts[18] = "8";
  if (parts.length > 21) parts[21] = "20";

  return `Style: ${parts.join(",")}`;
}

/** Normalise inline ASS tags of a dialogue line, skipping typesetting/sign lines. */
export function processAssSmartText(rawText: string, styleName?: string): string {
  if (!rawText) return rawText;
  const isTech =
    /\\p[1-9]|\\clip|\\iclip|\\org/i.test(rawText) || TECH_STYLE.test(styleName || "");
  if (isTech) return rawText;

  let text = rawText
    .replace(/\\bord[0-9.]+/gi, "\\bord0.6")
    .replace(/\\shad[0-9.]+/gi, "\\shad0.5");

  if (/\\an[789]|\\a[567]/i.test(text) && !text.includes("\\bord0.6")) {
    text = text.startsWith("{")
      ? text.replace(/^\{/, "{\\bord0.6\\shad0.5")
      : `{\\bord0.6\\shad0.5}${text}`;
  }

  return applyRtlFixToLine(text);
}

/** Parse an AI/translator paste block of the form `[12] translated text`. */
export function parseIndexedPaste(input: string): Map<number, string> {
  const map = new Map<number, string>();
  const regex = /(?:^|\n)\s*\[(\d+)\][ \t]*([\s\S]*?)(?=(?:\r?\n\s*\[\d+\]|$))/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(input)) !== null) {
    const idx = parseInt(m[1] ?? "0", 10) - 1;
    if (idx >= 0) map.set(idx, (m[2] ?? "").trim());
  }
  return map;
}

/** Build a copy-for-AI payload from cue texts. */
export function buildAiPayload(texts: string[]): string {
  return texts.map((t, i) => `[${i + 1}] ${t.replace(/\n/g, " ")}`).join("\n");
}
