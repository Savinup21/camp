// One-shot message handed from a sheet to the screen under it (e.g. "Moved Thursday sparring to Friday — …").
import { useSyncExternalStore } from 'react';

let message: { key: string; text: string } | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const flash = {
  set(key: string, text: string) { message = { key, text }; emit(); },
  clear() { message = null; emit(); },
};

export function useFlash(key: string): string | null {
  const m = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => message);
  return m?.key === key ? m.text : null;
}
