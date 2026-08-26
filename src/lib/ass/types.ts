export interface AssScriptInfo {
  playResX: number;
  playResY: number;
  title?: string;
  wrapStyle?: string;
  scaledBorderAndShadow?: string;
  rawLines: string[];
}

export interface AssStyle {
  name: string;
  fontname: string;
  fontsize: number;
  primaryColour: string;
  secondaryColour: string;
  outlineColour: string;
  backColour: string;
  bold: number;
  italic: number;
  underline: number;
  strikeout: number;
  scaleX: number;
  scaleY: number;
  spacing: number;
  angle: number;
  borderStyle: number;
  outline: number;
  shadow: number;
  alignment: number;
  marginL: number;
  marginR: number;
  marginV: number;
  encoding: number;
  rawLine?: string;
}

export interface AssDialogue {
  id: string;
  layer: number;
  start: string;
  end: string;
  style: string;
  name: string;
  marginL: number;
  marginR: number;
  marginV: number;
  effect: string;
  text: string;
  rawLine: string;
  isSelected?: boolean;
}

export interface ParsedAssFile {
  filename: string;
  scriptInfo: AssScriptInfo;
  styles: AssStyle[];
  stylesFormatHeader?: string;
  dialogues: AssDialogue[];
  eventsFormatHeader?: string;
  otherSections: { [sectionName: string]: string[] };
  rawContent: string;
}

export interface ScaleOptions {
  scaleX: number;
  scaleY: number;
  scaleStyles: boolean;
  scalePosAndMove: boolean;
  scaleClip: boolean;
  scaleDrawing: boolean;
  scaleTagsInline: boolean;
  autoMergeMissingStyles: boolean;
  roundDecimals: number;
  insertPosition?: 'start' | 'end';
  enforceKurdForestFont?: boolean;
}
