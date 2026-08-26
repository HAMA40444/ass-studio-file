import { ParsedAssFile, AssScriptInfo, AssStyle, AssDialogue } from './types';

const at = (arr: string[], i: number): string => arr[i] ?? '';

export function parseAssFile(content: string, filename: string = 'file.ass'): ParsedAssFile {
  const lines = content.split(/\r?\n/);

  let currentSection = '';
  const scriptInfoRaw: string[] = [];
  const styles: AssStyle[] = [];
  let stylesFormatHeader = 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding';
  
  const dialogues: AssDialogue[] = [];
  let eventsFormatHeader = 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text';

  const otherSections: { [key: string]: string[] } = {};

  let playResX = 0;
  let playResY = 0;

  let dialogueIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      currentSection = trimmed.slice(1, -1).trim();
      if (!['Script Info', 'V4+ Styles', 'Events'].includes(currentSection) && !otherSections[currentSection]) {
        otherSections[currentSection] = [];
      }
      continue;
    }

    if (currentSection === 'Script Info') {
      scriptInfoRaw.push(rawLine);
      const playXMatch = trimmed.match(/^PlayResX\s*:\s*(\d+)/i);
      if (playXMatch) {
        playResX = parseInt(playXMatch[1] ?? '0', 10);
      }
      const playYMatch = trimmed.match(/^PlayResY\s*:\s*(\d+)/i);
      if (playYMatch) {
        playResY = parseInt(playYMatch[1] ?? '0', 10);
      }
    } else if (currentSection === 'V4+ Styles' || currentSection === 'V4 Styles') {
      if (trimmed.startsWith('Format:')) {
        stylesFormatHeader = rawLine;
      } else if (trimmed.startsWith('Style:')) {
        const style = parseStyleLine(trimmed, rawLine);
        if (style) styles.push(style);
      }
    } else if (currentSection === 'Events') {
      if (trimmed.startsWith('Format:')) {
        eventsFormatHeader = rawLine;
      } else if (trimmed.startsWith('Dialogue:')) {
        const dialogue = parseDialogueLine(trimmed, rawLine, dialogueIndex++);
        if (dialogue) dialogues.push(dialogue);
      }
    } else if (currentSection) {
      if (!otherSections[currentSection]) {
        otherSections[currentSection] = [];
      }
      otherSections[currentSection]!.push(rawLine);
    }
  }

  // Fallbacks for PlayRes if missing
  if (playResX === 0 && playResY === 0) {
    playResX = 1280;
    playResY = 720;
  } else if (playResX === 0 && playResY > 0) {
    playResX = Math.round((playResY * 16) / 9);
  } else if (playResY === 0 && playResX > 0) {
    playResY = Math.round((playResX * 9) / 16);
  }

  const scriptInfo: AssScriptInfo = {
    playResX,
    playResY,
    rawLines: scriptInfoRaw,
  };

  return {
    filename,
    scriptInfo,
    styles,
    stylesFormatHeader,
    dialogues,
    eventsFormatHeader,
    otherSections,
    rawContent: content,
  };
}

function parseStyleLine(line: string, rawLine: string): AssStyle | null {
  const content = line.substring(line.indexOf(':') + 1).trim();
  const parts = content.split(',').map((p) => p.trim());

  if (parts.length < 23) {
    // If standard 23 fields
    return null;
  }

  return {
    name: at(parts, 0) || 'Default',
    fontname: at(parts, 1) || 'Arial',
    fontsize: parseFloat(at(parts, 2)) || 36,
    primaryColour: at(parts, 3) || '&H00FFFFFF',
    secondaryColour: at(parts, 4) || '&H00000000',
    outlineColour: at(parts, 5) || '&H00000000',
    backColour: at(parts, 6) || '&H00000000',
    bold: parseInt(at(parts, 7), 10) || 0,
    italic: parseInt(at(parts, 8), 10) || 0,
    underline: parseInt(at(parts, 9), 10) || 0,
    strikeout: parseInt(at(parts, 10), 10) || 0,
    scaleX: parseFloat(at(parts, 11)) || 100,
    scaleY: parseFloat(at(parts, 12)) || 100,
    spacing: parseFloat(at(parts, 13)) || 0,
    angle: parseFloat(at(parts, 14)) || 0,
    borderStyle: parseInt(at(parts, 15), 10) || 1,
    outline: parseFloat(at(parts, 16)) || 2,
    shadow: parseFloat(at(parts, 17)) || 2,
    alignment: parseInt(at(parts, 18), 10) || 2,
    marginL: parseInt(at(parts, 19), 10) || 10,
    marginR: parseInt(at(parts, 20), 10) || 10,
    marginV: parseInt(at(parts, 21), 10) || 10,
    encoding: parseInt(at(parts, 22), 10) || 1,
    rawLine,
  };
}

function parseDialogueLine(line: string, rawLine: string, index: number): AssDialogue | null {
  const content = line.substring(line.indexOf(':') + 1).trim();
  
  // Format is Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
  // Note that Text can contain commas! So split by maximum 9 commas.
  const parts: string[] = [];
  let current = '';
  let commaCount = 0;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (char === ',' && commaCount < 9) {
      parts.push(current.trim());
      current = '';
      commaCount++;
    } else {
      current += char;
    }
  }
  parts.push(current); // The remaining text part

  if (parts.length < 10) {
    return null;
  }

  return {
    id: `dlg_${index}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    layer: parseInt(at(parts, 0), 10) || 0,
    start: at(parts, 1) || '0:00:00.00',
    end: at(parts, 2) || '0:00:05.00',
    style: at(parts, 3) || 'Default',
    name: at(parts, 4) || '',
    marginL: parseInt(at(parts, 5), 10) || 0,
    marginR: parseInt(at(parts, 6), 10) || 0,
    marginV: parseInt(at(parts, 7), 10) || 0,
    effect: at(parts, 8) || '',
    text: at(parts, 9) || '',
    rawLine,
    isSelected: true,
  };
}

export function serializeAssFile(file: ParsedAssFile): string {
  const lines: string[] = [];

  // [Script Info]
  lines.push('[Script Info]');
  let hasPlayResX = false;
  let hasPlayResY = false;

  for (const infoLine of file.scriptInfo.rawLines) {
    if (infoLine.trim().startsWith('[Script Info]')) continue;
    if (infoLine.trim().match(/^PlayResX\s*:/i)) {
      lines.push(`PlayResX: ${file.scriptInfo.playResX}`);
      hasPlayResX = true;
    } else if (infoLine.trim().match(/^PlayResY\s*:/i)) {
      lines.push(`PlayResY: ${file.scriptInfo.playResY}`);
      hasPlayResY = true;
    } else {
      lines.push(infoLine);
    }
  }

  if (!hasPlayResX) lines.push(`PlayResX: ${file.scriptInfo.playResX}`);
  if (!hasPlayResY) lines.push(`PlayResY: ${file.scriptInfo.playResY}`);
  lines.push('');

  // Other sections prior to styles if any
  for (const [sectionName, sectionLines] of Object.entries(file.otherSections)) {
    if (sectionName === 'Aegisub Project Garbage') {
      lines.push(`[${sectionName}]`);
      lines.push(...sectionLines);
      lines.push('');
    }
  }

  // [V4+ Styles]
  lines.push('[V4+ Styles]');
  lines.push(file.stylesFormatHeader || 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding');
  for (const style of file.styles) {
    lines.push(serializeStyleLine(style));
  }
  lines.push('');

  // Remaining other sections except Aegisub Garbage which was placed before
  for (const [sectionName, sectionLines] of Object.entries(file.otherSections)) {
    if (sectionName !== 'Aegisub Project Garbage') {
      lines.push(`[${sectionName}]`);
      lines.push(...sectionLines);
      lines.push('');
    }
  }

  // [Events]
  lines.push('[Events]');
  lines.push(file.eventsFormatHeader || 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text');
  for (const dialogue of file.dialogues) {
    lines.push(serializeDialogueLine(dialogue));
  }

  return lines.join('\n');
}

export function serializeStyleLine(style: AssStyle): string {
  return `Style: ${style.name},${style.fontname},${style.fontsize},${style.primaryColour},${style.secondaryColour},${style.outlineColour},${style.backColour},${style.bold},${style.italic},${style.underline},${style.strikeout},${style.scaleX},${style.scaleY},${style.spacing},${style.angle},${style.borderStyle},${style.outline},${style.shadow},${style.alignment},${style.marginL},${style.marginR},${style.marginV},${style.encoding}`;
}

export function serializeDialogueLine(dialogue: AssDialogue): string {
  return `Dialogue: ${dialogue.layer},${dialogue.start},${dialogue.end},${dialogue.style},${dialogue.name},${dialogue.marginL},${dialogue.marginR},${dialogue.marginV},${dialogue.effect},${dialogue.text}`;
}
