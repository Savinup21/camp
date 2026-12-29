// The server CHECK constraint must accept every event the app sends, or the local queue stalls on the first reject.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { EVENT_NAMES, withSport } from '../../src/analytics/queue';

// The newest migration that (re)defines the constraint is the one in force.
const dir = join(__dirname, '../../supabase/migrations');
const latest = readdirSync(dir).sort().reverse().map((f) => readFileSync(join(dir, f), 'utf8')).find((t) => t.includes('add constraint events_name_check'))!;
const sql = latest;
const start = sql.indexOf('add constraint events_name_check');
const check = sql.slice(start, sql.indexOf('));', start) + 3);

describe('analytics event list', () => {
  it('matches §6.2 + Nutrition exactly', () => {
    expect([...EVENT_NAMES].sort()).toEqual([
      'account_deleted', 'camp_created', 'camp_edited', 'camp_ended', 'checkin_submitted', 'deload_started', 'exercise_swapped',
      'onboarding_completed', 'onboarding_step_viewed', 'paywall_viewed', 'purchase_completed', 'restore_completed',
      'session_adjusted', 'session_completed', 'session_override_red', 'session_started', 'set_undone', 'trial_started', 'week_changed',
      'food_logged', 'food_photo_estimated', 'nutrition_viewed', 'workout_custom_started', 'session_edited', 'training_logged', 'training_marked', 'day_choice', 'plan_settings_saved',
      'onboarding_pains', 'onboarding_source', 'reminder_permission', 'onboarding_committed', 'review_prompted',
      'offer_code_redeemed', 'weekly_recap_viewed', 'weekly_recap_dismissed', 'palette_chosen',
      'onboarding_prior_lifting', 'reveal_shown', 'reveal_interacted', 'week_shadow_viewed',
      'free_week_ended', 'sport_selected',
      'first_plan_viewed', 'plan_selected', 'replan_gate_hit',
      'onboarding_started', 'first_workout_started', 'first_workout_completed', 'first_week_completed', 'week3_active', 'gym_referral_opened',
    ].sort());
  });
  it.each(EVENT_NAMES)('server accepts %s', (name) => expect(check).toContain(`'${name}'`));
});

describe('every event carries the sport (all-sports Part 6)', () => {
  it('adds the current sport', () => expect(withSport({ a: 1 }, 'bjj')).toEqual({ a: 1, sport: 'bjj' }));
  it('an explicit sport prop wins', () => expect(withSport({ sport: 'mma' }, 'bjj')).toEqual({ sport: 'mma' }));
  it('no sport yet → unchanged', () => expect(withSport({ a: 1 }, null)).toEqual({ a: 1 }));
});
