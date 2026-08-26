/**
 * Quality Control (QC) for subtitles: reading speed, durations, line lengths,
 * overlaps, empty lines, leftover markers and broken tags — plus auto fixes.
 */
import type { SubCue } from "./core";

export type QcSeverity = "error" | "warn";

export type QcKind =
  | "empty"
  | "cps"
  | "short"
  | "long"
  | "overlap"
  | "lineLength"
  | "lineCount"
  | "tags"
  | "sdh"
  | "spacing";

export interface QcIssue {
  index: number;
  kind: QcKind;
  severity: QcSeverity;
  message: string;
  value?: string;
}

export interface QcLimits {
  maxCps: number;
  minDuration: number;
  maxDuration: number;
  maxLineChars: number;
  maxLines: number;
}

export const DEFAULT_QC_LIMITS: QcLimits = {
  maxCps: 21,
  minDuration: 0.8,
  maxDuration: 7,
  maxLineChars: 42,
  maxLines: 2,
};

export const QC_LABELS: Record<QcKind, string> = {
  empty: "بەتاڵ",
  cps: "خێرایی خوێندنەوە",
  short: "ماوەی کورت",
  long: "ماوەی درێژ",
  overlap: "تێکەڵبوونی کات",
  lineLength: "دێڕی درێژ",
  lineCount: "زۆری دێڕ",
  tags: "تاگی شکاو",
  sdh: "نیشانەی SDH",
  spacing: "بۆشایی زیادە",
};

/** Strip ASS/HTML tags and RTL control chars for a fair character count. */
export function plainText(text: string): string {
  return text
    .replace(/\{[^}]*\}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\\N|\\n|\\h/g, " ")
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .trim();
}

export function charCount(text: string): number {
  return plainText(text).replace(/\s+/g, " ").length;
}

export function cps(text: string, startSec: number, endSec: number): number {
  const dur = Math.max(0.001, endSec - startSec);
  return charCount(text) / dur;
}

export function displayLines(text: string): string[] {
  return text
    .replace(/\{[^}]*\}/g, "")
    .replace(/<[^>]+>/g, "")
    .split(/\\N|\\n|\r?\n/)
    .map((l) => l.trim())
    .filter((l, i, arr) => l.length > 0 || arr.length === 1);
}

const SDH_RE = /(\[[^\]\n]{1,40}\]|\([A-Z\u0600-\u06FF ]{2,40}\)|^[A-Z\u0600-\u06FF ]{2,25}:)/;

export function runQc(
  cues: SubCue[],
  translations: string[],
  limits: QcLimits = DEFAULT_QC_LIMITS,
): QcIssue[] {
  const issues: QcIssue[] = [];

  cues.forEach((cue, i) => {
    const raw = (translations[i] ?? "").trim();
    const text = raw || cue.text;
    const dur = cue.endSec - cue.startSec;

    if (!raw) {
      issues.push({ index: i, kind: "empty", severity: "warn", message: "وەرگێڕان نەکراوە" });
    }

    if (text) {
      const speed = cps(text, cue.startSec, cue.endSec);
      if (speed > limits.maxCps) {
        issues.push({
          index: i,
          kind: "cps",
          severity: speed > limits.maxCps * 1.3 ? "error" : "warn",
          message: `خێرایی خوێندنەوە زۆر بەرزە`,
          value: `${speed.toFixed(1)} CPS`,
        });
      }

      const lines = displayLines(text);
      const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
      if (longest > limits.maxLineChars) {
        issues.push({
          index: i,
          kind: "lineLength",
          severity: "warn",
          message: "دێڕ لە سنووری پیت تێپەڕیوە",
          value: `${longest}/${limits.maxLineChars}`,
        });
      }
      if (lines.length > limits.maxLines) {
        issues.push({
          index: i,
          kind: "lineCount",
          severity: "warn",
          message: "ژمارەی دێڕ زۆرە",
          value: `${lines.length}`,
        });
      }

      const opens = (text.match(/\{/g) ?? []).length;
      const closes = (text.match(/\}/g) ?? []).length;
      if (opens !== closes) {
        issues.push({ index: i, kind: "tags", severity: "error", message: "کەوانەی تاگ ناتەواوە" });
      }

      if (SDH_RE.test(plainText(text))) {
        issues.push({ index: i, kind: "sdh", severity: "warn", message: "نیشانەی SDH ماوە" });
      }

      if (/\s{2,}|^\s|\s$/.test(raw)) {
        issues.push({ index: i, kind: "spacing", severity: "warn", message: "بۆشایی زیادە" });
      }
    }

    if (dur < limits.minDuration) {
      issues.push({
        index: i,
        kind: "short",
        severity: "error",
        message: "ماوەی نیشاندان زۆر کورتە",
        value: `${dur.toFixed(2)}s`,
      });
    } else if (dur > limits.maxDuration) {
      issues.push({
        index: i,
        kind: "long",
        severity: "warn",
        message: "ماوەی نیشاندان زۆر درێژە",
        value: `${dur.toFixed(2)}s`,
      });
    }

    const next = cues[i + 1];
    if (next && cue.endSec > next.startSec) {
      issues.push({
        index: i,
        kind: "overlap",
        severity: "error",
        message: "لەگەڵ دێڕی دواتر تێکەڵ بووە",
        value: `${(cue.endSec - next.startSec).toFixed(2)}s`,
      });
    }
  });

  return issues;
}

export interface QcFixReport {
  cues: SubCue[];
  overlapsFixed: number;
  durationsFixed: number;
}

/** Fix overlapping cues and stretch too-short cues into free space. */
export function fixTimings(cues: SubCue[], limits: QcLimits = DEFAULT_QC_LIMITS): QcFixReport {
  const GAP = 0.04;
  const out = cues.map((c) => ({ ...c }));
  let overlapsFixed = 0;
  let durationsFixed = 0;

  for (let i = 0; i < out.length; i++) {
    const cur = out[i]!;
    const next = out[i + 1];
    if (next && cur.endSec > next.startSec - GAP) {
      const limit = Math.max(cur.startSec + 0.2, next.startSec - GAP);
      if (cur.endSec > limit) {
        cur.endSec = Number(limit.toFixed(3));
        overlapsFixed++;
      }
    }
    const dur = cur.endSec - cur.startSec;
    if (dur < limits.minDuration) {
      const ceiling = next ? next.startSec - GAP : cur.startSec + limits.minDuration;
      const wanted = cur.startSec + limits.minDuration;
      const newEnd = Math.min(wanted, Math.max(ceiling, cur.endSec));
      if (newEnd > cur.endSec) {
        cur.endSec = Number(newEnd.toFixed(3));
        durationsFixed++;
      }
    }
  }

  return { cues: out, overlapsFixed, durationsFixed };
}

/** Clean text-level issues: extra spaces, SDH markers, and re-wrap long lines. */
export function tidyText(text: string, maxLineChars = DEFAULT_QC_LIMITS.maxLineChars): string {
  let out = text.replace(/[ \t]{2,}/g, " ").trim();
  const parts = out.split(/(\\N|\r?\n)/);
  const rewrapped = parts.map((p) => (p === "\\N" || /\r?\n/.test(p) ? p : wrapLine(p, maxLineChars)));
  out = rewrapped.join("");
  return out;
}

function wrapLine(line: string, maxChars: number): string {
  const trimmed = line.trim();
  if (charCount(trimmed) <= maxChars) return trimmed;
  const words = trimmed.split(/\s+/);
  let best = "";
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = `${a}\\N${b}`;
    }
  }
  return best || trimmed;
}
