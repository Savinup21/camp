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
