import { AssStyle, AssDialogue, ScaleOptions, ParsedAssFile } from './types';
import { serializeAssFile } from './parser';

/**
 * Helper to round floating point numbers according to scale options
 */
export function roundVal(val: number, decimals: number = 2): number {
  if (isNaN(val)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

/**
 * Scale a single AssStyle by scale factors
 */
export function scaleStyle(
  style: AssStyle,
  scaleX: number,
  scaleY: number,
  decimals: number = 2,
  fontOverride: string = ''
): AssStyle {
  const fontname =
    fontOverride && style.name.trim().toLowerCase() !== 'logo-kurdforest'
      ? fontOverride
      : style.fontname;

  return {
    ...style,
    fontname,
    fontsize: roundVal(style.fontsize * scaleY, decimals),
    outline: roundVal(style.outline * scaleY, decimals),
    shadow: roundVal(style.shadow * scaleY, decimals),
    marginL: Math.round(style.marginL * scaleX),
    marginR: Math.round(style.marginR * scaleX),
    marginV: Math.round(style.marginV * scaleY),
  };
}

/**
 * Rescale ASS text containing tags like \pos, \move, \clip, \fs, \bord, \shad, vector drawings, etc.
 */
export function scaleDialogueText(
  text: string,
  scaleX: number,
  scaleY: number,
  options: ScaleOptions
): string {
  if (!text) return text;

  const decimals = options.roundDecimals ?? 2;

  // Process override blocks {...}
  let result = text.replace(/\{([^}]+)\}/g, (_match, tagBlock: string) => {
    let scaledBlock = tagBlock;

    // 1. \pos(x, y)
    if (options.scalePosAndMove) {
      scaledBlock = scaledBlock.replace(
        /\\pos\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/gi,
        (_m, x, y) => {
          const newX = roundVal(parseFloat(x) * scaleX, decimals);
          const newY = roundVal(parseFloat(y) * scaleY, decimals);
          return `\\pos(${newX},${newY})`;
        }
      );

      // 2. \move(x1, y1, x2, y2, t1, t2) or \move(x1, y1, x2, y2)
      scaledBlock = scaledBlock.replace(
        /\\move\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?))?\s*\)/gi,
        (_m, x1, y1, x2, y2, t1, t2) => {
          const nx1 = roundVal(parseFloat(x1) * scaleX, decimals);
          const ny1 = roundVal(parseFloat(y1) * scaleY, decimals);
          const nx2 = roundVal(parseFloat(x2) * scaleX, decimals);
          const ny2 = roundVal(parseFloat(y2) * scaleY, decimals);
          if (t1 !== undefined && t2 !== undefined) {
            return `\\move(${nx1},${ny1},${nx2},${ny2},${t1},${t2})`;
          }
          return `\\move(${nx1},${ny1},${nx2},${ny2})`;
        }
      );

      // 3. \org(x, y)
      scaledBlock = scaledBlock.replace(
        /\\org\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/gi,
        (_m, x, y) => {
          const nx = roundVal(parseFloat(x) * scaleX, decimals);
          const ny = roundVal(parseFloat(y) * scaleY, decimals);
          return `\\org(${nx},${ny})`;
        }
      );
    }

    // 4. \clip(x1, y1, x2, y2) or \iclip(x1, y1, x2, y2) or vector clip \clip([scale,] drawing)
    if (options.scaleClip) {
      scaledBlock = scaledBlock.replace(
        /\\(iclip|clip)\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/gi,
        (_m, tag, x1, y1, x2, y2) => {
          const nx1 = roundVal(parseFloat(x1) * scaleX, decimals);
          const ny1 = roundVal(parseFloat(y1) * scaleY, decimals);
          const nx2 = roundVal(parseFloat(x2) * scaleX, decimals);
          const ny2 = roundVal(parseFloat(y2) * scaleY, decimals);
          return `\\${tag}(${nx1},${ny1},${nx2},${ny2})`;
        }
      );
    }

    // 5. Inline tags: \fs, \bord, \shad, \xbord, \ybord, \xshad, \yshad
    if (options.scaleTagsInline) {
      // \fs<num>
      scaledBlock = scaledBlock.replace(/\\fs(\d+(?:\.\d+)?)/gi, (_m, fs) => {
        const nfs = roundVal(parseFloat(fs) * scaleY, decimals);
        return `\\fs${nfs}`;
      });

      // \bord<num>
      scaledBlock = scaledBlock.replace(/\\bord(\d+(?:\.\d+)?)/gi, (_m, b) => {
        const nb = roundVal(parseFloat(b) * scaleY, decimals);
        return `\\bord${nb}`;
      });

      // \xbord<num>
      scaledBlock = scaledBlock.replace(/\\xbord(\d+(?:\.\d+)?)/gi, (_m, b) => {
        const nb = roundVal(parseFloat(b) * scaleX, decimals);
        return `\\xbord${nb}`;
      });

      // \ybord<num>
      scaledBlock = scaledBlock.replace(/\\ybord(\d+(?:\.\d+)?)/gi, (_m, b) => {
        const nb = roundVal(parseFloat(b) * scaleY, decimals);
        return `\\ybord${nb}`;
      });

      // \shad<num>
      scaledBlock = scaledBlock.replace(/\\shad(\d+(?:\.\d+)?)/gi, (_m, s) => {
        const ns = roundVal(parseFloat(s) * scaleY, decimals);
        return `\\shad${ns}`;
      });

      // \xshad<num>
      scaledBlock = scaledBlock.replace(/\\xshad(-?\d+(?:\.\d+)?)/gi, (_m, s) => {
        const ns = roundVal(parseFloat(s) * scaleX, decimals);
        return `\\xshad${ns}`;
      });

      // \yshad<num>
      scaledBlock = scaledBlock.replace(/\\yshad(-?\d+(?:\.\d+)?)/gi, (_m, s) => {
        const ns = roundVal(parseFloat(s) * scaleY, decimals);
        return `\\yshad${ns}`;
      });
    }

    return `{${scaledBlock}}`;
  });

  // 6. Vector Drawings: if \p1 ... \p0 exists, scale drawing commands
  if (options.scaleDrawing && /\\p\d+/.test(text)) {
    result = scaleDrawingText(result, scaleX, scaleY, decimals);
  }

  return result;
}

/**
 * Rescale ASS vector drawing paths (e.g. m 0 0 l 100 0 100 100 0 100)
 */
function scaleDrawingText(text: string, scaleX: number, scaleY: number, decimals: number): string {
  // Simple state machine for text parts outside override blocks or drawing text
  let isDrawingMode = false;
  let drawingScaleFactor = 1;

  // Split by override blocks
  const parts = text.split(/(\{([^}]+)\})/g);
  const reordered: string[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;

    if (part.startsWith('{') && part.endsWith('}')) {
      const pMatch = part.match(/\\p(\d+)/i);
      if (pMatch) {
        const pLevel = parseInt(pMatch[1] ?? '1', 10);
        isDrawingMode = pLevel > 0;
        drawingScaleFactor = pLevel > 0 ? Math.pow(2, pLevel - 1) : 1;
      }
      reordered.push(part);
    } else if (isDrawingMode) {
      // Drawing text! Commands: m, l, b, s, p, c, etc. followed by coordinates
      const scaledDrawing = scaleDrawingCoordinates(part, scaleX, scaleY, decimals);
      reordered.push(scaledDrawing);
    } else {
      reordered.push(part);
    }
  }

  return reordered.join('');
}

function scaleDrawingCoordinates(drawing: string, scaleX: number, scaleY: number, decimals: number): string {
  // Tokens in ASS drawing commands: commands (m, l, b, s, p, c) or numbers
  const tokens = drawing.trim().split(/\s+/);
  let isX = true;
  const scaledTokens: string[] = [];

  for (const token of tokens) {
    if (/^[a-zA-Z]$/.test(token)) {
      scaledTokens.push(token);
      // Command reset to expect X coordinate next
      isX = true;
    } else {
      const val = parseFloat(token);
      if (!isNaN(val)) {
        const factor = isX ? scaleX : scaleY;
        scaledTokens.push(roundVal(val * factor, decimals).toString());
        isX = !isX;
      } else {
        scaledTokens.push(token);
      }
    }
  }

  return scaledTokens.join(' ');
}

/**
 * Process scaling & merging dialogues and styles from Source to Target File
 */
export function convertAndMergeAss(
  source: ParsedAssFile,
  target: ParsedAssFile,
  selectedDialogueIds: string[],
  options: ScaleOptions,
  styleOverrides: Record<string, Partial<AssStyle>> = {}
): {
  mergedFile: ParsedAssFile;
  mergedContent: string;
  transplantedStylesCount: number;
  scaledDialoguesCount: number;
  scaledStylesCount: number;
} {
  const scaleX = options.scaleX;
  const scaleY = options.scaleY;
  const fontOverride = options.fontOverride ?? '';

  // Filter selected dialogues from source
  const dialoguesToProcess = source.dialogues.filter(
    (d) => selectedDialogueIds.length === 0 || selectedDialogueIds.includes(d.id)
  );

  // Identify styles referenced by selected dialogues
  const usedStyleNames = new Set(dialoguesToProcess.map((d) => d.style));

  // Start with target styles, but we will overwrite them if they come from source
  const targetStyleMap = new Map(target.styles.map((s) => {
    // Apply global font override to original target styles too if they aren't Logo
    if (fontOverride && s.name.trim().toLowerCase() !== 'logo-kurdforest') {
      return [s.name, { ...s, fontname: fontOverride }];
    }
    return [s.name, { ...s }];
  }));
  
  let scaledStylesCount = 0;
  let transplantedStylesCount = 0;

  // Rescale and merge styles from Source to Target
  if (options.scaleStyles) {
    for (const sourceStyle of source.styles) {
      if (usedStyleNames.has(sourceStyle.name) || options.autoMergeMissingStyles) {
        let scaled = scaleStyle(sourceStyle, scaleX, scaleY, options.roundDecimals, fontOverride);
        scaledStylesCount++;

        // Apply specific user overrides for this style
        const ov = styleOverrides[scaled.name];
        if (ov) {
          scaled = {
            ...scaled,
            fontsize: ov.fontsize ?? scaled.fontsize,
            outline: ov.outline ?? scaled.outline,
            shadow: ov.shadow ?? scaled.shadow,
            marginV: ov.marginV ?? scaled.marginV,
          };
        }

        if (!targetStyleMap.has(scaled.name)) {
          transplantedStylesCount++;
        }
        // ALWAYS overwrite/set the style in the map so it reflects the scaled source!
        targetStyleMap.set(scaled.name, scaled);
      }
    }
  }

  const newTargetStyles = Array.from(targetStyleMap.values());

  // Rescale selected dialogues
  const scaledDialogues: AssDialogue[] = dialoguesToProcess.map((d, index) => {
    const scaledText = scaleDialogueText(d.text, scaleX, scaleY, options);
    return {
      ...d,
      id: `merged_${index}_${Date.now()}`,
      marginL: Math.round(d.marginL * scaleX),
      marginR: Math.round(d.marginR * scaleX),
      marginV: Math.round(d.marginV * scaleY),
      text: scaledText,
    };
  });

  // Place scaled dialogues from Source file 1 at the beginning or end of Target file
  const insertAtStart = options.insertPosition !== 'end';
  const newTargetDialogues = insertAtStart
    ? [...scaledDialogues, ...target.dialogues]
    : [...target.dialogues, ...scaledDialogues];

  const mergedFile: ParsedAssFile = {
    ...target,
    styles: newTargetStyles,
    dialogues: newTargetDialogues,
  };

  const mergedContent = serializeAssFile(mergedFile);

  return {
    mergedFile,
    mergedContent,
    transplantedStylesCount,
    scaledDialoguesCount: scaledDialogues.length,
    scaledStylesCount,
  };
}

/**
 * Standalone Conversion (Scale File 1 to a new resolution without merging into File 2)
 */
export function scaleStandaloneAss(
  source: ParsedAssFile,
  targetResX: number,
  targetResY: number,
  options: ScaleOptions
): {
  scaledFile: ParsedAssFile;
  scaledContent: string;
} {
  const scaleX = targetResX / source.scriptInfo.playResX;
  const scaleY = targetResY / source.scriptInfo.playResY;
  const fontOverride = options.fontOverride ?? '';

  const scaledStyles = source.styles.map((s) =>
    scaleStyle(s, scaleX, scaleY, options.roundDecimals, fontOverride)
  );

  const scaledDialogues = source.dialogues.map((d) => ({
    ...d,
    marginL: Math.round(d.marginL * scaleX),
    marginR: Math.round(d.marginR * scaleX),
    marginV: Math.round(d.marginV * scaleY),
    text: scaleDialogueText(d.text, scaleX, scaleY, options),
  }));

  const scaledFile: ParsedAssFile = {
    ...source,
    scriptInfo: {
      ...source.scriptInfo,
      playResX: targetResX,
      playResY: targetResY,
    },
    styles: scaledStyles,
    dialogues: scaledDialogues,
  };

  return {
    scaledFile,
    scaledContent: serializeAssFile(scaledFile),
  };
}
