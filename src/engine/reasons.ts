// Every sentence the engine says, keyed by reason code. The UI renders these; it never invents explanations.
// Copy rules: short, plain, coach voice. No medical words, no shaming.
import { fill, type Vocab } from '../sports/tokens';
import type { Reason, ReasonCode, ReasonParams } from './types';

type Copy = (p: ReasonParams) => string;
const s = (p: ReasonParams, k: string): string => String(p[k] ?? '');
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
/** Fill sport tokens from the reason's own params (session / hard / event / block); missing words fall back to generic ones. */
const w = (t: string, p: ReasonParams): string => fill(t, p as Partial<Vocab>);

export const REASONS: Record<ReasonCode, Copy> = {
  // ---- placement ----
  heavy_before_hard: (p) => `${s(p, 'what')} on ${s(p, 'day')} — ${s(p, 'hours')}h before ${s(p, 'next')} ${s(p, 'hard')}.`,
  heavy_rest_day: (p) => `${s(p, 'what')} on ${s(p, 'day')} — a day off training, so you’re fresh for it.`,
  heavy_training_day: (p) => `${s(p, 'what')} on ${s(p, 'day')} — check in that day and we’ll ease off if training’s hard.`,
  light_before_hard: (p) => `${cap(s(p, 'hard'))} tomorrow — keeping legs light today.`,
  upper_day: (p) => `${s(p, 'label')} on ${s(p, 'day')} — legs stay fresh for ${s(p, 'for')}.`,
  lower_light_day: (p) => `Light legs on ${s(p, 'day')} — power and single-leg work, nothing heavy.`,
  power_rest_day: (p) => `Power on ${s(p, 'day')} — fresh legs, nothing else on.`,
  power_training_day: (p) => `Power on ${s(p, 'day')} — short and sharp around training.`,
  power_skill_day: (p) => `Power on ${s(p, 'day')} — short and sharp after skill work.`,
  full_body_c_day: (p) => `Full body on ${s(p, 'day')} — power first, lighter lifting after.`,
  se_day: (p) => `Strength-endurance on ${s(p, 'day')} — builds work capacity without heavy loading.`,
  recovery_day: (p) => `Recovery on ${s(p, 'day')} — move well, nothing heavy.`,
  schedule_conflict: () => 'No clean slot for heavy legs this week — swapped to lighter strength-endurance.',
  schedule_conflict_light: () => 'No clean slot for a second heavy leg day — power and single-leg work instead.',
  groups_light_today: (p) => `${cap(s(p, 'what'))} light today — fresh for ${s(p, 'next')}’s ${s(p, 'session')}.`,
  no_clean_slot_group: (p) => `No clean slot for ${s(p, 'what')} this week — kept it light.`,
  groups_light_spacing: (p) => `${cap(s(p, 'what'))} kept light — not on back-to-back days.`,
  many_hard_days: (p) => `${s(p, 'count')} hard days this week — only 2 lifts go heavy, the rest stay light.`,
  // ---- same-day timing ----
  same_day: () => 'Lift after skill work, or at least 6 hours apart.',
  same_day_hard: () => 'Hard session today — lift after it, never before.',
  same_day_varies: () => 'Training today too — if it turns out hard, your check-in will ease this off.',
  // ---- camp ----
  phase_purpose: (p) => w(s(p, 'text'), p),
  post_event: (p) => w('{Event}’s done — a week of easy recovery before we build again.', p),
  fight_week_primer: (p) => w('{Event} week — a few crisp jumps and throws, then mobility. Nothing loaded.', p),
  fight_week_rest: (p) => w('Right before the {event} — rest, or 10 minutes of mobility. Both are fine.', p),
  power_phase_volume: () => 'Power phase — strength volume down 30% so you stay fast.',
  in_season_volume: () => 'In-season — fewer sets, same strength, so you stay fresh.',
  post_season_volume: () => 'Post-season — lighter lifting while you recover from the season.',
  taper_volume: () => 'Taper — half the volume, keep it sharp.',
  // ---- check-in ----
  low_readiness: () => 'Bit beat up today — one less set and a little more in the tank.',
  very_low_readiness: () => 'You’re running on empty — today is recovery. You can still do the original if you’re sure.',
  sharp_pain: () => 'Sharp pain: rest from lifting today and get it assessed by a qualified professional, like a physio or doctor.',
  pain_region: (p) => `Easy on the ${s(p, 'region')} — swapped out anything that loads it.`,
  hard_training_soon: (p) => `Hard training coming up — ${s(p, 'what') || 'heavy legs'} kept light so you’re fresh for it.`,
  lift_before_training: (p) => `Training after this — ${s(p, 'what') || 'heavy legs'} kept light so you’re fresh for it.`,
  hard_sport_today: (p) => `Hard session already done today — ${s(p, 'what') || 'heavy legs'} kept light.`,
  // ---- deloads ----
  deload_scheduled: () => 'Deload week — less volume and more in the tank, so the next block lands.',
  deload_early: () => 'A few rough check-ins this week — backing off now so you bounce back.',
  // ---- safety ----
  safety_youth: () => 'Under-16 plan — 6+ reps with plenty left in the tank.',
  safety_teen: () => 'Under-18 plan — no grinders, always 2+ reps in the tank.',
  safety_new_lifter: () => 'Technique weeks — learning the lifts before loading them up.',
  safety_min_age: () => 'Swapped a lift that isn’t right for your age group yet.',
  safety_neck: () => 'Neck work stays light — isometric holds only.',
  safety_heavy_legs: (p) => w('{Event}’s close — no heavy legs within 5 days.', p),
  safety_no_loading: (p) => w('{Event}’s days away — nothing loaded, just move well.', p),
  safety_jumps: () => 'Capped jump contacts to look after your knees and ankles.',
  safety_recovery: () => 'Recovery day — keep everything easy.',
  safety_weekly_cap: () => 'Already two heavy-leg days this week — this one stays lighter.',
  safety_phase: () => 'No max-strength block for you yet — building the base instead.',
  // ---- rest days ----
  // "Hard {session} today" ("Hard rolling", not "Hard hard rolling"); reasons stored before `session` existed use `hard`.
  rest_hard_today: (p) => (s(p, 'session') ? `Hard ${s(p, 'session')} today — that’s your training. No lifting.` : `Hard ${s(p, 'hard')} today — that’s your training. No lifting.`),
  rest_hard_tomorrow: (p) => `${cap(s(p, 'hard'))} tomorrow — resting so you show up fresh.`,
  rest_varies_today: () => 'Training today — that’s enough for one day.',
  rest_skill_today: () => 'Skill work today — no lifting needed on top.',
  rest_plain: () => 'Rest day — recovery is where the work pays off.',
  rest_before_start: (p) => `Your plan starts ${s(p, 'date')}. Train as normal until then.`,
  // ---- split recommendation ----
  split_2: () => 'Two full-body days — the most from two sessions.',
  split_3: () => 'Three full-body days — the third leads with power.',
  split_4: () => 'Upper / lower — each muscle twice a week, legs kept to two days.',
  split_5: () => 'Upper / lower plus a power day — legs stay at two, one of them light.',
  split_6: () => 'Upper / lower, a power day and a recovery day — enough rest between heavy days.',
  // ---- exercise notes ----
  ex_power: () => 'Fast and crisp — full rest, stop before you slow down.',
  ex_speed: () => 'Light weight — move it fast.',
  ex_tempo: () => 'Slow 3-second lowering.',
  ex_goal_power: () => 'Move it fast — end the set when it slows.',
  ex_swapped: (p) => `Swapped in for ${s(p, 'name')}.`,
  // ---- nutrition: fuel follows training, never a cut ----
  fuel_rest: () => 'Rest day — normal meals, protein at each one.',
  fuel_light: () => 'Light day — steady carbs, protein at each meal.',
  fuel_moderate: () => 'Training day — carbs up a little to fuel the session.',
  fuel_hard: () => 'Hard training today — carbs are up to fuel it and recover.',
  chosen_today: (p) => `Your call: ${s(p, 'what')} today.`,
  layout_day: (p) => `${cap(s(p, 'what'))} on ${s(p, 'day')}s — your weekly layout.`,
  never_slot_dropped: (p) => `No ${s(p, 'what')} today — everything that fits is on your Never list.`,
  favourite_skipped: (p) => `${cap(s(p, 'what'))} skipped: ${s(p, 'why')}.`,
  favourite_unavailable: (p) => `${cap(s(p, 'what'))} skipped: ${s(p, 'why')}.`,
  saved_workout: (p) => `Your workout: ${s(p, 'name')}.`,
  never_safety_fallback: (p) => `${cap(s(p, 'what'))} is on your Never list, but it was the only safe swap.`,
  // ---- shadow timeline (a scheduling heuristic, not a measurement of the body) ----
  shadow_severe: (p) => `${cap(s(p, 'what'))} ${s(p, 'hours')} hours before ${s(p, 'session')} — you’ll arrive flat.`,
  shadow_moderate: (p) => `Still carrying ${s(p, 'what')} into ${s(p, 'session')}.`,
  shadow_same_day: (p) => `${cap(s(p, 'what'))} the same day as ${s(p, 'session')} — fine after it, not before.`,
  shadow_clear: (p) => `Your hard ${s(p, 'session')} days are clear of heavy work.`,
  shadow_moved: (p) => `Moved ${s(p, 'what')} to ${s(p, 'day')} so it clears ${s(p, 'session')}.`,
  shadow_removed: (p) => `No heavy work your ${s(p, 'session')} needs this week, so nothing shadows it.`,
  shadow_none_possible: (p) => `You train hard most days, so some overlap is unavoidable. Camp keeps the worst of it off your hardest ${s(p, 'session')}.`,
  // Week screen: this week's changes (not the usual week) leave no clean slot.
  shadow_none_possible_week: (p) => `This week’s ${s(p, 'session')} leaves no clean slot for heavy legs. Camp keeps the worst of it off your hardest day.`,
  legacy_text: (p) => s(p, 'text'),
};

/** Render one reason to its sentence. */
export function say(r: Reason): string {
  return REASONS[r.code](r.params ?? {});
}

export const reason = (code: ReasonCode, params?: ReasonParams): Reason => (params ? { code, params } : { code });

/** Every reason code — used by the "every reason code has copy" test. */
export const REASON_CODES = Object.keys(REASONS) as ReasonCode[];
