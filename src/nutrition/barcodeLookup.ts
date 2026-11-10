// Ported from FormX (D11).
/**
 * barcodeLookup.ts — pure helpers for Pro-tier batch Task 14 (barcode
 * scanning). No network, no DB, no next/server — safe to import and execute
 * directly from BOTH sides of the stack:
 *   - server: src/app/api/nutrition/barcode/[code]/route.ts (`@/lib/nutrition/barcodeLookup`)
 *   - mobile: mobile/src/components/nutrition/BarcodeScanSheet.tsx
 *     (`@web/lib/nutrition/barcodeLookup` — same cross-package pure-logic
 *     sharing idiom as mobile/src/lib/calorieGoalUtils.ts re-exporting
 *     `@web/lib/calorieGoal`, not a duplicated copy).
 *
 * HONESTY RULE THREADED THROUGH THIS WHOLE FILE: Open Food Facts is
 * crowd-sourced and a product's macros are frequently incomplete. Every
 * function here treats "missing" as `null`, never `0` — a real 0 (e.g.
 * water's 0 kcal/100g) and an absent field must never collapse into the
 * same value, or the caller (the confirm screen) would silently log a
 * fabricated zero and present it as a measured fact.
 */

// ── Barcode format validation ────────────────────────────────────────────────

/**
 * EAN-13 (13 digits) or UPC-A (12 digits) ONLY — the two symbologies
 * mobile's useCodeScanner is configured for (BarcodeScanSheet.tsx's
 * `codeTypes: ['ean-13', 'upc-a']`). Digits-only, exact length, no other
 * characters permitted at all — this is what stands between a scanned (or
 * client-supplied) string and the outbound Open Food Facts URL the server
 * route builds from it. Deliberately format-only (no mod-10 check-digit
 * verification) — same "shape, not semantics" scope as
 * src/app/api/analysis/[id]/route.ts's UUID_PATTERN.
 */
export function isValidBarcode(code: string): boolean {
  return /^\d{12,13}$/.test(code);
}

// ── OFF response-shape mapping ───────────────────────────────────────────────

export interface Per100gMacros {
  caloriesPer100g: number | null;
  proteinPer100g:  number | null;
  carbsPer100g:    number | null;
  fatPer100g:      number | null;
}

export interface OffProductLookup extends Per100gMacros {
  found:          boolean;
  name:           string | null;
  /** true ONLY when all 4 macros are present numbers. A partial product
   *  (e.g. calories known, protein missing) is NOT complete — the caller
   *  must disclose the gap, never silently treat it as fully known. */
  macrosComplete: boolean;
  /** Grams in ONE SERVING (OFF `serving_quantity`) / in the WHOLE PACKAGE
   *  (OFF `product_quantity`) — so the confirm screen can prefill grams for
   *  the common single-use scan (a shake, a bar) instead of forcing manual
   *  entry. Same honesty rule as the macros: missing, free-text,
   *  non-g/ml-unit, or absurd values are `null`, never a guessed number. */
  servingSizeG:   number | null;
  packageSizeG:   number | null;
}

const NOT_FOUND: OffProductLookup = {
  found: false, name: null,
  caloriesPer100g: null, proteinPer100g: null, carbsPer100g: null, fatPer100g: null,
  macrosComplete: false,
  servingSizeG: null, packageSizeG: null,
};

/** A finite number, or null for anything else (missing/undefined/NaN/string/
 *  non-finite) — OFF's `nutriments` object is community-entered free-form
 *  data, so a field can be present but not actually a usable number. */
function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Sanity ceiling for a serving/package gram amount. Anything at or above
 *  10kg is community data-entry noise (a barcode for a pallet, a typo) — a
 *  wrong prefill is WORSE than no prefill, so it maps to null. */
const MAX_QUANTITY_G = 10000;

/**
 * OFF's `serving_quantity` / `product_quantity` fields are community-entered
 * and arrive as a number OR a numeric string ("330"); their `_unit` partners
 * are usually 'g' or 'ml', often absent. Accepted: a finite quantity in
 * (0, MAX_QUANTITY_G) whose unit is g, ml, or missing — ml is treated 1:1
 * with g because OFF's per-100g nutriment keys are per-100ml for liquids, so
 * the confirm screen's grams × per-100g arithmetic stays consistent. Any
 * other unit (oz, lb) is null rather than silently mis-scaled; free-text
 * ("1 bar (50 g)"), zero, negative, and absurd values are null too.
 */
function quantityGramsOrNull(value: unknown, unit: unknown): number | null {
  if (unit !== undefined && unit !== null) {
    if (typeof unit !== 'string') return null;
    const normalized = unit.trim().toLowerCase();
    if (normalized !== '' && normalized !== 'g' && normalized !== 'ml') return null;
  }
  let quantity: number | null = null;
  if (typeof value === 'number') {
    quantity = value;
  } else if (typeof value === 'string' && value.trim() !== '') {
    quantity = Number(value.trim());
  }
  if (quantity === null || !Number.isFinite(quantity)) return null;
  return quantity > 0 && quantity < MAX_QUANTITY_G ? quantity : null;
}

/**
 * Maps a raw Open Food Facts v2 product-lookup response
 * (`GET https://world.openfoodfacts.org/api/v2/product/{barcode}.json`) to
 * our normalized shape. `status: 0` is OFF's OWN "not in our database"
 * signal (a normal 200 response, not an error) — mapped to `found: false`,
 * never treated as a failure. Never throws: any malformed/unexpected shape
 * (null body, missing `product`, non-object) also maps to `found: false`
 * rather than propagating a TypeError up through the route.
 */
export function mapOffProduct(offBody: unknown): OffProductLookup {
  if (!offBody || typeof offBody !== 'object') return NOT_FOUND;
  const body = offBody as { status?: unknown; product?: unknown };
  if (body.status !== 1 || !body.product || typeof body.product !== 'object') return NOT_FOUND;

  const product = body.product as {
    product_name?: unknown; nutriments?: unknown;
    serving_quantity?: unknown; serving_quantity_unit?: unknown;
    product_quantity?: unknown; product_quantity_unit?: unknown;
  };
  const nutriments = (product.nutriments && typeof product.nutriments === 'object'
    ? product.nutriments
    : {}) as Record<string, unknown>;

  const caloriesPer100g = finiteOrNull(nutriments['energy-kcal_100g']);
  const proteinPer100g  = finiteOrNull(nutriments['proteins_100g']);
  const carbsPer100g    = finiteOrNull(nutriments['carbohydrates_100g']);
  const fatPer100g      = finiteOrNull(nutriments['fat_100g']);

  const rawName = typeof product.product_name === 'string' ? product.product_name.trim() : '';

  return {
    found: true,
    name: rawName.length > 0 ? rawName : null,
    caloriesPer100g, proteinPer100g, carbsPer100g, fatPer100g,
    macrosComplete:
      caloriesPer100g !== null && proteinPer100g !== null &&
      carbsPer100g !== null && fatPer100g !== null,
    servingSizeG: quantityGramsOrNull(product.serving_quantity, product.serving_quantity_unit),
    packageSizeG: quantityGramsOrNull(product.product_quantity, product.product_quantity_unit),
  };
}

// ── Per-100g × grams arithmetic ──────────────────────────────────────────────

export interface LoggedMacros {
  calories:  number | null;
  protein_g: number | null;
  carbs_g:   number | null;
  fat_g:     number | null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Exact per-100g -> user-entered-grams arithmetic, rounded to 1 decimal
 * (same convention as scaleIngredients.ts's round1) so the number shown to
 * the user before they log matches, to the decimal, what api.logMeal
 * actually sends — no separate display-rounding vs stored-value drift.
 *
 * A null per-100g field (macro missing from OFF) PROPAGATES as null, never
 * silently computed as 0 — grams=0 (the user hasn't typed an amount yet, or
 * genuinely entered 0) is the one case that legitimately produces a real
 * `0` for every KNOWN macro, since multiplying a real per-100g value by 0
 * grams is exact, honest arithmetic, not an invented number.
 */
export function computeMacrosForGrams(per100g: Per100gMacros, grams: number): LoggedMacros {
  const factor = grams / 100;
  const scale = (v: number | null): number | null => (v === null ? null : round1(v * factor));
  return {
    calories:  scale(per100g.caloriesPer100g),
    protein_g: scale(per100g.proteinPer100g),
    carbs_g:   scale(per100g.carbsPer100g),
    fat_g:     scale(per100g.fatPer100g),
  };
}

// ── Cache TTL / staleness policy ─────────────────────────────────────────────

/**
 * 30 days. Open Food Facts is community-editable — a product's listed
 * macros CAN change (a correction, a reformulation) — so caching forever
 * would let a stale/wrong value sit indefinitely. 30 days is chosen as the
 * middle ground: nutrition facts panels are not volatile data (unlike,
 * say, a price), so re-fetching on every single scan would just hammer a
 * shared community API for no real freshness benefit; a month bounds how
 * long a correction can take to reach a FormX user without turning this
 * into a live/no-cache lookup. Exported so the route and this module's own
 * tests share one source of truth — never a hand-typed duplicate literal.
 */
export const BARCODE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Whether a cached row fetched at `fetchedAtIso` is still servable at
 * `nowMs` (defaults to `Date.now()` — a parameter only so this is
 * deterministically testable). Strictly less-than the TTL boundary (a row
 * fetched EXACTLY `BARCODE_CACHE_TTL_MS` ago is stale, not fresh) — the
 * boundary itself belongs to "re-fetch", not "still good". An unparseable
 * or missing timestamp is treated as stale (never throws, never treated as
 * fresh) — the safe failure direction is an extra OFF fetch, not silently
 * serving a row of unknown age forever.
 */
export function isCacheFresh(fetchedAtIso: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (!fetchedAtIso) return false;
  const fetchedAtMs = Date.parse(fetchedAtIso);
  if (!Number.isFinite(fetchedAtMs)) return false;
  return nowMs - fetchedAtMs < BARCODE_CACHE_TTL_MS;
}
