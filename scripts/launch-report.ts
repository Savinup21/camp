// Yesterday's launch numbers in one command (docs/LAUNCH_METRICS.md):
//   SUPABASE_SERVICE_ROLE_KEY=... node --env-file=.env scripts/launch-report.ts [YYYY-MM-DD]
// Reads the launch_daily view with the service-role key (dashboard-only data). Never commit the key.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL (in .env) and SUPABASE_SERVICE_ROLE_KEY (in your shell, not a file).');
  process.exit(1);
}
const day = process.argv[2] ?? new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const res = await fetch(`${url}/rest/v1/launch_daily?day=eq.${day}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
if (!res.ok) {
  console.error(`Supabase said ${res.status}: ${await res.text()}`);
  process.exit(1);
}
const [row] = (await res.json()) as Record<string, number | string>[];
console.log(`Camp — ${day} (UTC)`);
if (!row) {
  console.log('No events that day.');
} else {
  for (const [k, v] of Object.entries(row)) if (k !== 'day') console.log(`  ${k.replace(/_/g, ' ').padEnd(22)} ${v}`);
}

// All sports (Parts 6 and 10e): totals by sport since launch. Each view is optional: a project that hasn't pushed
// 20261219010000_conversion_by_sport.sql yet just skips these tables.
async function view(name: string): Promise<Record<string, number | string | null>[] | null> {
  const r = await fetch(`${url}/rest/v1/${name}`, { headers: { apikey: key!, Authorization: `Bearer ${key}` } });
  return r.ok ? ((await r.json().catch(() => null)) as Record<string, number | string | null>[] | null) : null;
}
function table(title: string, rows: Record<string, number | string | null>[] | null, cols: string[]): void {
  if (!rows) { console.log(`\n${title}: view not found (push the migrations).`); return; }
  console.log(`\n${title}`);
  if (!rows.length) { console.log('  (no rows)'); return; }
  const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] ?? '–').length)));
  console.log('  ' + cols.map((c, i) => c.padEnd(w[i]!)).join('  '));
  for (const r of rows) console.log('  ' + cols.map((c, i) => String(r[c] ?? '–').padEnd(w[i]!)).join('  '));
}
table('Funnel by sport (all time)', await view('funnel_by_sport'),
  ['sport', 'started', 'onboarded', 'first_plan_viewed', 'activated', 'replan_gate_hit', 'paywall_viewed', 'trials', 'purchases', 'purchase_pct_of_started']);
table('Day 1 / 7 / 30 active by sport', await view('active_days_by_sport'),
  ['sport', 'cohort_d1', 'active_d1', 'cohort_d7', 'active_d7', 'cohort_d30', 'active_d30']);
table('Paywall by placement and sport', await view('paywall_by_placement_sport'),
  ['placement', 'sport', 'views', 'viewers', 'plan_switches', 'trials', 'purchases']);
table('Revenue by sport (signed-in subscribers only; see docs/LAUNCH_METRICS.md)', await view('revenue_by_sport'),
  ['sport', 'started', 'paying_users', 'revenue_usd', 'revenue_per_started_install', 'revenue_per_paying_user']);
