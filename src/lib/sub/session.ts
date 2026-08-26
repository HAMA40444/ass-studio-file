/**
 * Local-only persistence for the editor: autosaved session + project history.
 * Everything stays in the browser — no uploads.
 */

import type { SubFormat } from "./core";

const SESSION_KEY = "subedit:session:v1";
const HISTORY_KEY = "subedit:history:v1";
const MAX_HISTORY = 20;

export interface EditorSession {
  filename: string;
  format: SubFormat;
  content: string;
  translations: string[];
  savedAt: number;
}

export interface HistoryEntry extends EditorSession {
  id: string;
  done: number;
  total: number;
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveSession(session: EditorSession) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* storage full — ignore */
  }
}

export function loadSession(): EditorSession | null {
  if (typeof window === "undefined") return null;
  return safeParse<EditorSession>(localStorage.getItem(SESSION_KEY));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_KEY);
}

export function getHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  return safeParse<HistoryEntry[]>(localStorage.getItem(HISTORY_KEY)) ?? [];
}

export function saveToHistory(entry: Omit<HistoryEntry, "id">) {
  if (typeof window === "undefined") return;
  const list = getHistory().filter((h) => h.filename !== entry.filename);
  list.unshift({ ...entry, id: `${Date.now()}` });
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  } catch {
    /* ignore */
  }
}

export function deleteHistoryItem(id: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(HISTORY_KEY, JSON.stringify(getHistory().filter((h) => h.id !== id)));
}

export function clearHistory() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(HISTORY_KEY);
}
