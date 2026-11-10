// Food search (Nutrition, D9): proxies USDA FoodData Central so the FDC_API_KEY never ships in the app.
// GET ?q=chicken%20breast  → { items: FoodItem[] }   (macros per 100 g, generic foods first)
// Callable with the anon key (no sign-in needed). Limits: 60 searches / minute per install
// (x-install-id header, else IP), and a 7-day server cache so FDC's 1,000 req/hour key limit is rarely touched.
// Logs nothing personal.
import { admin, cors, json } from '../_shared/auth.ts';
import { cleanQuery, normalizeSearch, type FdcFood, type FoodItem } from '../_shared/fdc.ts';

const FDC = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const CACHE_DAYS = 7;
const PER_MINUTE = 60;

async function fdc(query: string, dataType: string, pageSize: number): Promise<FdcFood[]> {
  const url = new URL(FDC);
  url.searchParams.set('api_key', Deno.env.get('FDC_API_KEY') ?? '');
  url.searchParams.set('query', query);
  url.searchParams.set('dataType', dataType);
  url.searchParams.set('pageSize', String(pageSize));
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`fdc_${res.status}`);
  const body = await res.json() as { foods?: FdcFood[] };
  return body.foods ?? [];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const raw = req.method === 'GET'
    ? new URL(req.url).searchParams.get('q') ?? ''
    : String(((await req.json().catch(() => ({}))) as { q?: unknown }).q ?? '');
  const query = cleanQuery(raw);
  if (!query) return json({ error: 'bad_query' }, 400);

  const db = admin();
  const who = req.headers.get('x-install-id') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const minute = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
  const { data: allowed } = await db.rpc('bump_rate', { p_bucket: `search:${who}`, p_window_start: minute, p_max: PER_MINUTE });
  if (allowed === false) return json({ error: 'rate_limited' }, 429);

  const { data: hit } = await db.from('food_search_cache').select('items, fetched_at').eq('query', query).maybeSingle();
  if (hit && Date.now() - Date.parse(hit.fetched_at) < CACHE_DAYS * 86_400_000) return json({ items: hit.items, cached: true });

  try {
    // Two queries: FDC's relevance ranking buries generic foods ("Rice, white, cooked") under branded ones.
    const [generic, branded] = await Promise.all([fdc(query, 'Foundation,SR Legacy', 12), fdc(query, 'Branded', 20)]);
    const items: FoodItem[] = normalizeSearch([...generic, ...branded], 25);
    await db.from('food_search_cache').upsert({ query, items, fetched_at: new Date().toISOString() });
    if (Math.random() < 0.01) await db.rpc('prune_rate_limits');
    return json({ items });
  } catch {
    // FDC down / slow: serve a stale cache if there is one.
    if (hit) return json({ items: hit.items, cached: true, stale: true });
    return json({ error: 'search_unavailable' }, 502);
  }
});
