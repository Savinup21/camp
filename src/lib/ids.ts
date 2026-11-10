import { randomUUID } from 'expo-crypto';

export const newId = (): string => randomUUID();

/** Today as a local ISO date (YYYY-MM-DD) — the athlete's calendar day, not UTC. */
export function localToday(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
