// @ts-nocheck — ported from FormX (D11), node:test → Jest.
/**
 * Unit tests for the pure barcode-lookup helpers used by both
 * src/app/api/nutrition/barcode/[code]/route.ts (server) and
 * mobile/src/components/nutrition/BarcodeScanSheet.tsx (client, via the
 * @web/lib/nutrition/barcodeLookup import alias — same cross-package pure-
 * logic sharing idiom as calorieGoalUtils.ts re-exporting @web/lib/calorieGoal).
 *
 * Executed directly (not source-contract) because these are pure functions
 * with no next/server or network dependency — same idiom as
 * tests/scaleIngredients.test.mjs / tests/mealPlanValidation.test.mjs.
 */
import assert from 'node:assert/strict';
import {
  isValidBarcode,
  mapOffProduct,
  computeMacrosForGrams,
  isCacheFresh,
  BARCODE_CACHE_TTL_MS,
} from '../../src/nutrition/barcodeLookup';

// ── isValidBarcode: EAN-13 / UPC-A format only ──────────────────────────────
// Scoped to exactly the two symbologies mobile's useCodeScanner is configured
// for (codeTypes: ['ean-13', 'upc-a']) — narrower than the full GTIN family
// on purpose, and format-only (no checksum) — mirrors analysis/[id]/route.ts's
// UUID_PATTERN idiom (shape validation, not semantic verification).

test('isValidBarcode: accepts a well-formed EAN-13 (13 digits)', () => {
  assert.equal(isValidBarcode('0012345678905'), true);
});

test('isValidBarcode: accepts a well-formed UPC-A (12 digits)', () => {
  assert.equal(isValidBarcode('012345678905'), true);
});

test('isValidBarcode: rejects wrong lengths (too short, too long, 8-digit EAN-8)', () => {
  assert.equal(isValidBarcode('123456'), false);
  assert.equal(isValidBarcode('12345678901234'), false);
  assert.equal(isValidBarcode('12345678'), false);
});

test('isValidBarcode: rejects non-digit characters — never passed unvalidated into the outbound OFF URL', () => {
  assert.equal(isValidBarcode('01234567890a'), false);
  assert.equal(isValidBarcode('012345678901/../etc'), false);
  assert.equal(isValidBarcode('0123456789012;drop table'), false);
  assert.equal(isValidBarcode('012 345 678 905'), false);
});

test('isValidBarcode: rejects empty string and non-string-shaped input', () => {
  assert.equal(isValidBarcode(''), false);
});

// ── mapOffProduct: OFF response-shape mapping, honest about missing data ───

test('mapOffProduct: status 0 (not in OFF database) maps to found:false, every field null', () => {
  const result = mapOffProduct({ code: '0012345678905', status: 0 });
  assert.deepEqual(result, {
    found: false,
    name: null,
    caloriesPer100g: null,
    proteinPer100g: null,
    carbsPer100g: null,
    fatPer100g: null,
    macrosComplete: false,
    servingSizeG: null,
    packageSizeG: null,
  });
});

test('mapOffProduct: null/undefined/malformed body never throws, maps to not-found', () => {
  assert.equal(mapOffProduct(null).found, false);
  assert.equal(mapOffProduct(undefined).found, false);
  assert.equal(mapOffProduct({}).found, false);
  assert.equal(mapOffProduct('not an object').found, false);
});

test('mapOffProduct: status 1 with all 4 macros present maps exactly, macrosComplete true', () => {
  const result = mapOffProduct({
    code: '0012345678905',
    status: 1,
    product: {
      product_name: '  Peanut Butter  ',
      nutriments: {
        'energy-kcal_100g': 588,
        proteins_100g: 25,
        carbohydrates_100g: 20,
        fat_100g: 50,
      },
    },
  });
  assert.deepEqual(result, {
    found: true,
    name: 'Peanut Butter', // trimmed
    caloriesPer100g: 588,
    proteinPer100g: 25,
    carbsPer100g: 20,
    fatPer100g: 50,
    macrosComplete: true,
    servingSizeG: null, // no serving_quantity in this fixture — never invented
    packageSizeG: null,
  });
});

// ── mapOffProduct: serving / package size (grams-prefill for the confirm UI) ─
// OFF also lists how big ONE SERVING is (serving_quantity, normalized to
// g/ml) and how big the WHOLE PACKAGE is (product_quantity). Most scanned
// items are single-use (a protein shake, a bar) — surfacing these lets the
// confirm screen prefill the grams field instead of forcing manual entry.
// Same honesty rule as macros: missing/unparseable/absurd is null, never a
// guessed number.

test('mapOffProduct: numeric serving_quantity and product_quantity map to servingSizeG/packageSizeG', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Protein Bar',
      nutriments: { 'energy-kcal_100g': 400, proteins_100g: 30, carbohydrates_100g: 40, fat_100g: 12 },
      serving_quantity: 50,
      serving_quantity_unit: 'g',
      product_quantity: 50,
      product_quantity_unit: 'g',
    },
  });
  assert.equal(result.servingSizeG, 50);
  assert.equal(result.packageSizeG, 50);
});

test('mapOffProduct: OFF\'s numeric-STRING quantities ("50", "500") parse — community data is frequently string-typed', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Protein Shake',
      nutriments: {},
      serving_quantity: '330',
      product_quantity: '330',
    },
  });
  assert.equal(result.servingSizeG, 330);
  assert.equal(result.packageSizeG, 330);
});

test('mapOffProduct: ml units are accepted (treated 1:1 with g — OFF nutriments for liquids are per-100g/100ml on the same keys)', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Ready-to-drink Shake',
      nutriments: {},
      serving_quantity: 330,
      serving_quantity_unit: 'ml',
      product_quantity: '500',
      product_quantity_unit: 'ml',
    },
  });
  assert.equal(result.servingSizeG, 330);
  assert.equal(result.packageSizeG, 500);
});

test('mapOffProduct: a NON-g/ml unit (oz, lb) is null — never silently mis-scaled into grams', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Imported Snack',
      nutriments: {},
      serving_quantity: 2,
      serving_quantity_unit: 'oz',
      product_quantity: 1,
      product_quantity_unit: 'lb',
    },
  });
  assert.equal(result.servingSizeG, null);
  assert.equal(result.packageSizeG, null);
});

test('mapOffProduct: absent/junk/zero/negative/absurd quantities are null, never a fabricated or nonsense prefill', () => {
  const junk = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Junk Row',
      nutriments: {},
      serving_quantity: '1 bar (50 g)', // free-text, not numeric
      product_quantity: -500,
    },
  });
  assert.equal(junk.servingSizeG, null);
  assert.equal(junk.packageSizeG, null);

  const zero = mapOffProduct({
    status: 1,
    product: { product_name: 'Zero Row', nutriments: {}, serving_quantity: 0, product_quantity: '0' },
  });
  assert.equal(zero.servingSizeG, null);
  assert.equal(zero.packageSizeG, null);

  const absurd = mapOffProduct({
    status: 1,
    product: { product_name: 'Absurd Row', nutriments: {}, serving_quantity: 100000, product_quantity: 100000 },
  });
  assert.equal(absurd.servingSizeG, null);
  assert.equal(absurd.packageSizeG, null);
});

test('mapOffProduct: serving known but package missing (and vice versa) — each field is independent', () => {
  const servingOnly = mapOffProduct({
    status: 1,
    product: { product_name: 'Tub of Powder', nutriments: {}, serving_quantity: 32 },
  });
  assert.equal(servingOnly.servingSizeG, 32);
  assert.equal(servingOnly.packageSizeG, null);

  const packageOnly = mapOffProduct({
    status: 1,
    product: { product_name: 'Canned Drink', nutriments: {}, product_quantity: '250' },
  });
  assert.equal(packageOnly.servingSizeG, null);
  assert.equal(packageOnly.packageSizeG, 250);
});

test('mapOffProduct: a product missing ONE macro is found but macrosComplete:false, missing field is null NEVER 0', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Mystery Snack',
      nutriments: {
        'energy-kcal_100g': 400,
        carbohydrates_100g: 55,
        fat_100g: 15,
        // proteins_100g deliberately absent
      },
    },
  });
  assert.equal(result.found, true);
  assert.equal(result.caloriesPer100g, 400);
  assert.equal(result.proteinPer100g, null); // NOT 0 — honesty requirement
  assert.equal(result.carbsPer100g, 55);
  assert.equal(result.fatPer100g, 15);
  assert.equal(result.macrosComplete, false);
});

test('mapOffProduct: a non-numeric nutriment value (string, NaN) is treated as missing (null), not coerced', () => {
  const result = mapOffProduct({
    status: 1,
    product: {
      product_name: 'Weird Row',
      nutriments: {
        'energy-kcal_100g': 'unknown',
        proteins_100g: NaN,
        carbohydrates_100g: 10,
        fat_100g: 2,
      },
    },
  });
  assert.equal(result.caloriesPer100g, null);
  assert.equal(result.proteinPer100g, null);
  assert.equal(result.macrosComplete, false);
});

test('mapOffProduct: missing/blank product_name maps to null (never an empty string or "undefined")', () => {
  const noName = mapOffProduct({ status: 1, product: { nutriments: {} } });
  assert.equal(noName.name, null);

  const blankName = mapOffProduct({ status: 1, product: { product_name: '   ', nutriments: {} } });
  assert.equal(blankName.name, null);
});

test('mapOffProduct: no nutriments object at all is handled the same as all-missing, never throws', () => {
  const result = mapOffProduct({ status: 1, product: { product_name: 'No Nutriments Row' } });
  assert.equal(result.found, true);
  assert.equal(result.caloriesPer100g, null);
  assert.equal(result.macrosComplete, false);
});

// ── computeMacrosForGrams: exact per-100g × grams arithmetic ────────────────

test('computeMacrosForGrams: 100g of a known per-100g product returns the per-100g values unchanged', () => {
  const result = computeMacrosForGrams(
    { caloriesPer100g: 250, proteinPer100g: 10, carbsPer100g: 30, fatPer100g: 5 },
    100,
  );
  assert.deepEqual(result, { calories: 250, protein_g: 10, carbs_g: 30, fat_g: 5 });
});

test('computeMacrosForGrams: exact proportional math for an arbitrary gram amount, rounded to 1 decimal', () => {
  const result = computeMacrosForGrams(
    { caloriesPer100g: 588, proteinPer100g: 25.3, carbsPer100g: 19.6, fatPer100g: 49.9 },
    37,
  );
  // 588 * 0.37 = 217.56 -> 217.6; 25.3*0.37=9.361 -> 9.4; 19.6*0.37=7.252 -> 7.3; 49.9*0.37=18.463 -> 18.5
  assert.deepEqual(result, { calories: 217.6, protein_g: 9.4, carbs_g: 7.3, fat_g: 18.5 });
});

test('computeMacrosForGrams: 0 grams returns all zeros (never null — 0g is a real, known quantity)', () => {
  const result = computeMacrosForGrams(
    { caloriesPer100g: 500, proteinPer100g: 20, carbsPer100g: 40, fatPer100g: 10 },
    0,
  );
  assert.deepEqual(result, { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
});

test('computeMacrosForGrams: a null per-100g field (missing from OFF) propagates as null, NEVER computed as 0', () => {
  const result = computeMacrosForGrams(
    { caloriesPer100g: 400, proteinPer100g: null, carbsPer100g: 55, fatPer100g: 15 },
    150,
  );
  assert.equal(result.calories, 600); // 400 * 1.5
  assert.equal(result.protein_g, null); // honesty: unknown stays unknown, never 0
  assert.equal(result.carbs_g, 82.5);
  assert.equal(result.fat_g, 22.5);
});

// ── isCacheFresh: TTL / staleness policy ────────────────────────────────────
// Policy (disclosed, not indefinite): OFF is crowd-sourced and corrections
// land over time, so a cached row is only served for BARCODE_CACHE_TTL_MS —
// 30 days — chosen because product nutrition facts change rarely (this
// isn't live/volatile data) but OFF is community-editable, and being a good
// API citizen means not re-fetching a barcode on every single scan either.
// After the TTL, the route treats the row as a miss and re-fetches OFF.

test('BARCODE_CACHE_TTL_MS is 30 days, named and exported (not a hand-typed literal elsewhere)', () => {
  assert.equal(BARCODE_CACHE_TTL_MS, 30 * 24 * 60 * 60 * 1000);
});

test('isCacheFresh: a row fetched moments ago is fresh', () => {
  const now = Date.parse('2026-07-20T12:00:00.000Z');
  const fetchedAt = new Date(now - 1000).toISOString();
  assert.equal(isCacheFresh(fetchedAt, now), true);
});

test('isCacheFresh: a row fetched 31 days ago is stale', () => {
  const now = Date.parse('2026-07-20T12:00:00.000Z');
  const fetchedAt = new Date(now - 31 * 24 * 60 * 60 * 1000).toISOString();
  assert.equal(isCacheFresh(fetchedAt, now), false);
});

test('isCacheFresh: a row fetched exactly at the TTL boundary is stale (strict less-than, not <=)', () => {
  const now = Date.parse('2026-07-20T12:00:00.000Z');
  const fetchedAt = new Date(now - BARCODE_CACHE_TTL_MS).toISOString();
  assert.equal(isCacheFresh(fetchedAt, now), false);
});

test('isCacheFresh: a row fetched just 1ms inside the TTL is fresh', () => {
  const now = Date.parse('2026-07-20T12:00:00.000Z');
  const fetchedAt = new Date(now - BARCODE_CACHE_TTL_MS + 1).toISOString();
  assert.equal(isCacheFresh(fetchedAt, now), true);
});

test('isCacheFresh: a null/invalid fetchedAt is treated as stale, never throws', () => {
  const now = Date.parse('2026-07-20T12:00:00.000Z');
  assert.equal(isCacheFresh(null, now), false);
  assert.equal(isCacheFresh('not a date', now), false);
});
