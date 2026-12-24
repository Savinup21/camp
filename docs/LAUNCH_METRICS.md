# Launch metrics

First-party only (docs/ANALYTICS.md). Days are UTC. Everything below is service-role / dashboard only.

## One command
```sh
# PowerShell: $env:SUPABASE_SERVICE_ROLE_KEY = '<from Supabase → Project settings → API>'
node --env-file=.env scripts/launch-report.ts            # yesterday
node --env-file=.env scripts/launch-report.ts 2027-01-02 # a given day
```
Set the key in the shell for that session only. Never put it in `.env` or commit it.

After the day's row, the report prints all-time tables by sport (all-sports Parts 6 and 10e): the funnel, day 1/7/30
active, paywall by placement, and revenue per started install and per paying user (`docs/ANALYTICS.md → By sport`).
Revenue counts signed-in subscribers only. Read "revenue per download" next to App Store Connect, where downloads
and proceeds per custom product page live; the app never learns which page someone came from.

## `launch_daily` (one row per day)
| Column | Meaning |
|---|---|
| `onboarding_started` | Installs that saw their first onboarding step that day (≈ installs that opened the app) |
| `onboarding_completed` | Installs that finished onboarding that day |
| `activated` | Installs whose first completed session (after onboarding) was that day |
| `active_installs` | Installs that sent any event that day |
| `checkins` / `sessions_completed` | Event counts |
| `free_week_ended` | Installs that first hit the Pro lock on Today that day |
| `paywall_views` | Paywall opens (by source: `paywall_conversion_by_source`) |
| `trials_started` / `purchases_monthly` / `purchases_yearly` | From the paywall |
| `offer_codes_redeemed` | Apple offer codes (gym codes included; by gym: `subscriptions_by_gym`) |

App Store "installs" come from App Store Connect → Analytics; `onboarding_started` is the in-app equivalent.

## Saved queries (SQL editor)
```sql
-- Last 14 days
select * from public.launch_daily limit 14;

-- Funnel so far
select sum(onboarding_started) started, sum(onboarding_completed) onboarded, sum(activated) activated,
       sum(purchases_monthly + purchases_yearly) purchases
from public.launch_daily;

-- Paywall → purchase by where the paywall opened
select * from public.paywall_conversion_by_source;

-- Weekly cohorts
select * from public.onboarding_completion;
select * from public.activation;
select * from public.retention_week1;
```
