// The draft plate (FormX's NutritionContext draft, on Camp's offline storage): a photo or description is estimated
// into items, the athlete fixes portions, removes what's wrong, adds what's missing, then logs it as one meal.
// Lives above the screens so analysis keeps going while they move between Vision Lab and the plate, and so an
// unfinished plate can be resumed from Fuel. Memory only: a plate is never written until the athlete logs it.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { FEATURES } from '../config';
import { newId } from '../lib/ids';
import { estimatePhoto, photoErrorCopy } from '../nutrition/photo';
import { itemsFromPhoto, plateItem, scaleItem, swapAlternative, type PlateItem } from '../nutrition/plate';
import type { Meal } from '../nutrition/types';

import { EMPTY_DRAFT, type DraftOrigin, type PlateDraft } from './plateDraftCore';

export { EMPTY_DRAFT, hasResumableDraft, type DraftOrigin, type DraftStatus, type PlateDraft } from './plateDraftCore';

interface Ctx {
  draft: PlateDraft;
  /** Photos (≤ 3 angles) and/or a description → estimate. Replaces the whole draft. */
  analyze(photos: string[], hint: string): Promise<void>;
  retry(): Promise<void>;
  /** Start from known items (a meal eaten before, or a logged meal being edited). */
  seed(items: PlateItem[], o: { origin: DraftOrigin; name?: string; meal?: Meal | null; date?: string | null; edit?: PlateDraft['edit'] }): void;
  setGrams(id: string, grams: number): void;
  rename(id: string, name: string): void;
  /** Replace an estimated item with one of its alternatives (same portion). */
  swap(id: string, alternative: number): void;
  add(item: Omit<PlateItem, 'id' | 'base' | 'source'>): void;
  remove(id: string): void;
  setMeta(m: Partial<Pick<PlateDraft, 'name' | 'meal' | 'date'>>): void;
  discard(): void;
}

const PlateCtx = createContext<Ctx | null>(null);

export function PlateDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<PlateDraft>(EMPTY_DRAFT);
  // A newer analysis (or a discard) makes an older one's answer stale: it's dropped when it lands.
  const run = useRef(0);

  const analyze = useCallback(async (photos: string[], hint: string) => {
    const ticket = ++run.current;
    // Meal and day picked on Vision log before analysing survive the reset.
    setDraft((d) => ({ ...EMPTY_DRAFT, status: 'analyzing', origin: photos.length ? 'photo' : 'text', photos, hint, meal: d.meal, date: d.date }));
    const res = await estimatePhoto(photos, hint);
    if (ticket !== run.current) return;
    if ('error' in res) {
      setDraft((d) => ({ ...d, status: 'error', error: photoErrorCopy(res.error, FEATURES.PRO_UNLOCKED) }));
      return;
    }
    // The estimate's meal name fills the name field unless the athlete already typed one.
    setDraft((d) => ({ ...d, status: 'draft', items: itemsFromPhoto(res.items, () => newId()), error: null, name: d.name || res.mealName || '' }));
  }, []);

  const value = useMemo<Ctx>(() => ({
    draft,
    analyze,
    retry: () => analyze(draft.photos, draft.hint),
    seed: (items, o) => {
      run.current++;
      setDraft({ ...EMPTY_DRAFT, status: 'draft', origin: o.origin, items, name: o.name ?? '', meal: o.meal ?? null, date: o.date ?? null, edit: o.edit ?? null });
    },
    setGrams: (id, grams) => setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? scaleItem(i, grams) : i)) })),
    swap: (id, n) => setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? swapAlternative(i, n) : i)) })),
    rename: (id, name) => setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, name } : i)) })),
    add: (item) => setDraft((d) => ({ ...d, status: 'draft', error: null, items: [...d.items, plateItem(newId(), item.name, item)] })),
    remove: (id) => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) })),
    setMeta: (m) => setDraft((d) => ({ ...d, ...m })),
    discard: () => { run.current++; setDraft(EMPTY_DRAFT); },
  }), [draft, analyze]);

  return <PlateCtx.Provider value={value}>{children}</PlateCtx.Provider>;
}

export function usePlateDraft(): Ctx {
  const c = useContext(PlateCtx);
  if (!c) throw new Error('usePlateDraft outside PlateDraftProvider');
  return c;
}

