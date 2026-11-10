// The athlete-facing exercise library (D11): Camp's curated exercises + FormX's 262-exercise catalogue.
// The plan engine still only PLANS from the curated set (it carries hand-checked safety tags). The library is
// for what the athlete picks themselves: "Log a workout", "Add exercise", session editing, history.
// FormX entries carry only id / label / category, so pattern, type, equipment and regions are inferred from the
// category and the name — deterministic, tested.
import { EXERCISES } from './exercises';
import { EXERCISE_LIBRARY, type ExerciseCategory, type ExerciseDefinition } from './formxLibrary';
import type { AgeBand, BodyRegion, Equipment, Exercise, ExerciseType, Pattern } from './types';

const has = (label: string, ...words: string[]) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(label));

function patternOf(d: ExerciseDefinition): Pattern {
  const l = d.label;
  const byCategory: Partial<Record<ExerciseCategory, Pattern>> = {
    'Squat / Knee-Dominant': has(l, 'lunge', 'split', 'step') ? 'lunge' : 'squat',
    'Hinge / Posterior Chain': 'hinge',
    'Horizontal Push': 'push_h',
    'Vertical Push': 'push_v',
    'Horizontal Pull': 'pull_h',
    'Vertical Pull': 'pull_v',
    'Calves / Ankles': 'squat',
    'Rehab / Corrective': 'mobility',
    Cardio: 'mobility',
  };
  if (byCategory[d.category]) return byCategory[d.category]!;
  if (d.category === 'Core / Trunk') {
    if (has(l, 'pallof', 'rotation', 'woodchop', 'chop', 'twist', 'suitcase')) return 'core_anti_rotation';
    if (has(l, 'plank', 'rollout', 'ab wheel', 'dead bug', 'hollow', 'l-sit', 'body saw')) return 'core_anti_extension';
    return 'core_flexion';
  }
  if (d.category === 'Arms') return has(l, 'curl') ? 'pull_h' : 'push_h';
  // Kettlebell / Dumbbell / Bodyweight / Machines / Strongman / Olympic: read the name.
  if (has(l, 'carry', 'walk', 'yoke')) return 'carry';
  if (has(l, 'jump', 'bound', 'hop', 'burpee')) return 'jump';
  if (has(l, 'throw', 'slam', 'toss')) return 'throw';
  if (has(l, 'squat', 'leg press', 'hack', 'thruster', 'wall ball')) return 'squat';
  if (has(l, 'lunge', 'split', 'step')) return 'lunge';
  if (has(l, 'deadlift', 'rdl', 'swing', 'clean', 'snatch', 'thrust', 'bridge', 'good morning', 'pull-through', 'atlas', 'tire', 'stone', 'leg curl', 'hamstring')) return 'hinge';
  if (has(l, 'pull-up', 'pullup', 'chin', 'pulldown', 'lat ')) return 'pull_v';
  if (has(l, 'row', 'face pull', 'rear delt', 'reverse fly', 'pull-apart')) return 'pull_h';
  if (has(l, 'overhead', 'military', 'shoulder press', 'push press', 'jerk', 'handstand', 'pike', 'lateral raise', 'arnold')) return 'push_v';
  if (has(l, 'press', 'bench', 'push-up', 'pushup', 'dip', 'fly', 'flye', 'crossover')) return 'push_h';
  if (has(l, 'curl')) return 'pull_h';
  if (has(l, 'plank', 'crunch', 'sit-up', 'raise', 'v-up', 'mountain')) return 'core_flexion';
  if (has(l, 'extension', 'kickback', 'skull')) return 'push_h';
  return 'mobility';
}

function typeOf(d: ExerciseDefinition, p: Pattern): ExerciseType {
  const l = d.label;
  if (d.category === 'Cardio' || d.category === 'Rehab / Corrective' || p === 'mobility') return 'recovery';
  if (d.category === 'Olympic / Power' || p === 'jump' || p === 'throw' || has(l, 'clean', 'snatch', 'jerk', 'swing', 'push press')) return 'power';
  const isolation = d.category === 'Arms' || d.category === 'Calves / Ankles' || p.startsWith('core')
    || has(l, 'curl', 'extension', 'raise', 'fly', 'flye', 'kickback', 'crossover', 'shrug', 'calf', 'pec deck', 'abduct', 'adduct');
  return isolation ? 'accessory' : 'strength';
}

function equipmentOf(d: ExerciseDefinition): Equipment[] {
  if (d.bodyweight || d.category === 'Bodyweight' || d.category === 'Cardio' || d.category === 'Rehab / Corrective') {
    if (has(d.label, 'pull-up', 'pullup', 'chin', 'hanging', 'muscle-up', 'toes to bar')) return ['pullup_bar'];
    if (has(d.label, 'band')) return ['bands'];
    return ['bodyweight'];
  }
  const l = d.label;
  if (has(l, 'trap bar', 'hex bar')) return ['trap_bar'];
  if (has(l, 'landmine')) return ['landmine'];
  if (has(l, 'kettlebell', 'kb') || d.category === 'Kettlebell') return ['kettlebells'];
  if (has(l, 'dumbbell', 'db') || d.category === 'Dumbbell') return ['dumbbells'];
  if (has(l, 'cable', 'pulldown', 'pushdown', 'face pull', 'crossover') || d.category === 'Machines' || has(l, 'machine', 'leg press', 'smith', 'hack', 'pec deck', 'leg curl', 'leg extension')) return ['cable'];
  if (has(l, 'band')) return ['bands'];
  if (has(l, 'med ball', 'medicine ball', 'wall ball', 'slam')) return ['med_ball'];
  if (has(l, 'pull-up', 'pullup', 'chin')) return ['pullup_bar'];
  if (has(l, 'push-up', 'pushup', 'dip', 'plank', 'crunch', 'sit-up')) return ['bodyweight'];
  return ['barbell'];
}

const REGIONS: Partial<Record<Pattern, BodyRegion[]>> = {
  squat: ['knee', 'hip'], lunge: ['knee', 'hip', 'ankle'], hinge: ['lower_back', 'hip'], push_h: ['shoulder', 'elbow', 'wrist_hand'],
  push_v: ['shoulder', 'elbow', 'wrist_hand'], pull_h: ['shoulder', 'elbow'], pull_v: ['shoulder', 'elbow'], carry: ['wrist_hand', 'lower_back'],
  jump: ['knee', 'ankle'], throw: ['shoulder', 'lower_back'], core_flexion: ['lower_back'], core_anti_extension: ['lower_back'],
  core_anti_rotation: ['lower_back'],
};
const LOADED: readonly Equipment[] = ['barbell', 'trap_bar', 'dumbbells', 'kettlebells', 'landmine', 'cable'];

export function fromFormx(d: ExerciseDefinition): Exercise {
  const pattern = patternOf(d);
  const type = typeOf(d, pattern);
  const equipment = equipmentOf(d);
  const loaded = equipment.some((q) => LOADED.includes(q));
  // Olympic lifts and strongman are coached skills: 16+ in Camp's age bands.
  const minAgeBand: AgeBand = d.category === 'Olympic / Power' || d.category === 'Strongman' ? '16_17' : '13_15';
  const timed = d.category === 'Cardio' ? '10 min' : has(d.label, 'plank', 'hold', 'wall sit', 'hang', 'l-sit') ? '30s' : undefined;
  return {
    id: d.id, name: d.label, pattern, type, equipment, minAgeBand, regions: REGIONS[pattern] ?? [],
    lowerBodyHeavy: (pattern === 'squat' || pattern === 'hinge' || pattern === 'lunge') && type === 'strength' && loaded,
    impact: pattern === 'jump' || has(d.label, 'sprint', 'burpee', 'box jump') ? 'high' : 'low',
    timePerSetSec: d.category === 'Cardio' ? 600 : type === 'power' ? 20 : 40,
    cues: [],
    ...(timed ? { dose: timed } : {}),
  };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const CURATED_IDS = new Set(EXERCISES.map((e) => e.id));
const CURATED_NAMES = new Set(EXERCISES.map((e) => norm(e.name)));

/** FormX entries not already covered by a curated exercise (by id or by name), and not repeated within FormX. */
const seen = new Set(CURATED_NAMES);
export const FORMX_EXERCISES: readonly Exercise[] = EXERCISE_LIBRARY
  .filter((d) => {
    const n = norm(d.label);
    if (CURATED_IDS.has(d.id) || seen.has(n)) return false;
    seen.add(n);
    return true;
  })
  .map(fromFormx);

/** Everything an athlete can pick: curated first (richer cues), then FormX. */
export const LIBRARY: readonly Exercise[] = [...EXERCISES, ...FORMX_EXERCISES];
