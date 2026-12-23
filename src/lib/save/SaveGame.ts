import type { SaveBlob } from "../types";

const KEY = "nightspire.save.v1";

export function loadSave(): SaveBlob | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SaveBlob;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSave(blob: SaveBlob): void {
  localStorage.setItem(KEY, JSON.stringify(blob));
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}

export function hasSave(): boolean {
  return loadSave() !== null;
}
