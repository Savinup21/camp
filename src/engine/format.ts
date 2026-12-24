// Plain-text rendering of a week — for coach review and snapshot tests.
import { phaseLabel } from './copy';
import { vocabFor, type Vocab } from '../sports/tokens';
import { weekdayOf, WEEKDAY_NAMES } from './dates';
import { say } from './reasons';
import { restDayReason } from './schedule';
import { getExercise } from './select';
import type { PlannedExercise, PlannedSession, Profile, SportSession, Weekday } from './types';

const KIND_LABEL: Record<PlannedSession['kind'], string> = {
  full_body: 'FULL BODY', upper: 'UPPER', lower: 'LOWER', lower_light: 'LOWER (LIGHT)',
  power: 'POWER', strength_endurance: 'STRENGTH-ENDURANCE', recovery: 'RECOVERY',
};

export function formatExercise(pe: PlannedExercise, i: number, units: Profile['units']): string {
  const ex = getExercise(pe.exerciseId);
  const load = pe.suggestedLoad !== undefined ? ` @ ${pe.suggestedLoad}${units}` : '';
  const notes = pe.notes ? `  — ${pe.notes}` : '';
  const rir = ex.type === 'power' ? '' : `, RIR ${pe.targetRir}`;
  return `    ${i + 1}. ${ex.name}: ${pe.sets} × ${pe.reps}${load}${rir}, rest ${pe.restSec}s${notes}`;
}

export function formatSession(s: PlannedSession, units: Profile['units'], v: Partial<Vocab> = {}): string[] {
  const day = WEEKDAY_NAMES[weekdayOf(s.date)].slice(0, 3);
  const upper = s.variant ? ` ${s.variant}` : '';
  const lines = [`  ${day} ${s.date} · ${KIND_LABEL[s.kind]}${upper} · ${phaseLabel(s.phase, v)} · ${s.minutes} min`];
  lines.push(`    Why: ${s.why}`);
  s.notes.forEach((n) => lines.push(`    Note: ${n}`));
  if (s.warmup.items.length > 0) lines.push(`    Warm-up (${s.warmup.minutes} min): ${s.warmup.items.join('; ')}`);
  s.exercises.forEach((pe, i) => lines.push(formatExercise(pe, i, units)));
  return lines;
}

const INTENSITY_LABEL = { technical: 'technical', moderate: 'moderate', hard: 'HARD', varies: 'varies' } as const;

export function formatWeek(
  title: string, sessions: readonly PlannedSession[], profile: Profile, sport: readonly SportSession[], weekStart: string,
): string {
  const lines = [`=== ${title} ===`];
  for (let d = 0; d < 7; d++) {
    const today = sport.filter((s) => s.weekday === d).map((s) => `${INTENSITY_LABEL[s.intensity]} ${s.timeOfDay}`);
    const lifting = sessions.find((s) => weekdayOf(s.date) === d);
    const sportLine = today.length > 0 ? `sport: ${today.join(', ')}` : 'sport: —';
    if (lifting) {
      lines.push(...formatSession(lifting, profile.units, vocabFor(profile.sport)));
      lines.push(`    (${sportLine})`);
    } else {
      lines.push(`  ${WEEKDAY_NAMES[d].slice(0, 3)} · no lifting · ${sportLine}`);
      lines.push(`    ${say(restDayReason(d as Weekday, sport, profile))}`);
    }
  }
  return [`Week of ${weekStart}`, ...lines].join('\n');
}
