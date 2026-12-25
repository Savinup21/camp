// Draft plate state shape and pure helpers (kept apart from the provider so tests load without native modules).
import type { PlateItem } from '../nutrition/plate';
import type { Meal } from '../nutrition/types';

export type DraftStatus = 'idle' | 'analyzing' | 'draft' | 'error';
/** Where the plate came from: a photo (± description), a description only, a meal you've eaten before, or an edit. */
export type DraftOrigin = 'photo' | 'text' | 'frequent' | 'edit';

export interface PlateDraft {
  status: DraftStatus;
  origin: DraftOrigin | null;
  /** Kept so Retry doesn't need new photos (up to 3 angles of one meal). */
  photos: string[];
  hint: string;
  items: PlateItem[];
  error: string | null;
  name: string;
  meal: Meal | null;
  date: string | null;
  /** Editing a logged meal: the entry ids it replaces, and when it was first logged. */
  edit: { ids: string[]; loggedAt: string } | null;
}

export const EMPTY_DRAFT: PlateDraft = { status: 'idle', origin: null, photos: [], hint: '', items: [], error: null, name: '', meal: null, date: null, edit: null };

/** Fuel's "resume your plate" banner: an unfinished plate with something on it, or one still being estimated. */
export const hasResumableDraft = (d: PlateDraft): boolean => d.status === 'analyzing' || (d.status === 'draft' && d.items.length > 0) || (d.status === 'error' && (d.photos.length > 0 || !!d.hint));
