// FormX exercise library (D11), copied verbatim: types + catalogue. Mapped to Camp's Exercise shape in library.ts.
export type ExerciseCategory =
  | 'Squat / Knee-Dominant'
  | 'Hinge / Posterior Chain'
  | 'Horizontal Push'
  | 'Vertical Push'
  | 'Horizontal Pull'
  | 'Vertical Pull'
  | 'Arms'
  | 'Calves / Ankles'
  | 'Core / Trunk'
  | 'Olympic / Power'
  | 'Machines'
  | 'Kettlebell'
  | 'Dumbbell'
  | 'Bodyweight'
  | 'Rehab / Corrective'
  | 'Strongman'
  | 'Cardio';

export type ExerciseDefinition = {
  id: string;
  label: string;
  category: ExerciseCategory;
  bodyweight?: true;
  /** Suppress amber flash + heavy haptic on VALIDATED_DEPTH (ballistic/isometric/plyometric). */
  visualFeedback?: 'QUIET';
};

export type ExerciseAnalysisAvailability = {
  mode: 'ai_scored' | 'log_only';
  badgeLabel: 'AI scored' | 'Log only';
  detail: string;
};

export const EXERCISE_LIBRARY: ExerciseDefinition[] = [
  // ── Squat / Knee-Dominant ──────────────────────────────────────────
  { id: 'squat',                      label: 'Back Squat',                     category: 'Squat / Knee-Dominant' },
  { id: 'front_squat',                label: 'Front Squat',                    category: 'Squat / Knee-Dominant' },
  { id: 'goblet_squat',               label: 'Goblet Squat',                   category: 'Squat / Knee-Dominant' },
  { id: 'hack_squat',                 label: 'Hack Squat',                     category: 'Squat / Knee-Dominant' },
  { id: 'bulgarian_split_squat',      label: 'Bulgarian Split Squat',          category: 'Squat / Knee-Dominant' },
  { id: 'box_squat',                  label: 'Box Squat',                      category: 'Squat / Knee-Dominant' },
  { id: 'pause_squat',                label: 'Pause Squat',                    category: 'Squat / Knee-Dominant' },
  { id: 'safety_bar_squat',           label: 'Safety Bar Squat',               category: 'Squat / Knee-Dominant' },
  { id: 'zercher_squat',              label: 'Zercher Squat',                  category: 'Squat / Knee-Dominant' },
  { id: 'overhead_squat',             label: 'Overhead Squat',                 category: 'Squat / Knee-Dominant' },
  { id: 'leg_press',                  label: 'Leg Press',                      category: 'Squat / Knee-Dominant' },
  { id: 'leg_extension',              label: 'Leg Extension',                  category: 'Squat / Knee-Dominant' },
  { id: 'step_up',                    label: 'Step-Up',                        category: 'Squat / Knee-Dominant' },
  { id: 'walking_lunge',              label: 'Walking Lunge',                  category: 'Squat / Knee-Dominant' },
  { id: 'reverse_lunge',              label: 'Reverse Lunge',                  category: 'Squat / Knee-Dominant' },
  { id: 'lateral_lunge',              label: 'Lateral Lunge',                  category: 'Squat / Knee-Dominant' },
  { id: 'lunge',                      label: 'Forward Lunge',                  category: 'Squat / Knee-Dominant' },
  { id: 'pistol_squat',               label: 'Pistol Squat',                   category: 'Squat / Knee-Dominant',  bodyweight: true },
  { id: 'wall_sit',                   label: 'Wall Sit',                       category: 'Squat / Knee-Dominant',  bodyweight: true },
  { id: 'sissy_squat',                label: 'Sissy Squat',                    category: 'Squat / Knee-Dominant',  bodyweight: true },
  { id: 'landmine_squat',             label: 'Landmine Squat',                 category: 'Squat / Knee-Dominant' },
  { id: 'belt_squat',                 label: 'Belt Squat',                     category: 'Squat / Knee-Dominant' },

  // ── Hinge / Posterior Chain ─────────────────────────────────────────
  { id: 'deadlift',                   label: 'Deadlift',                       category: 'Hinge / Posterior Chain' },
  { id: 'romanian_deadlift',          label: 'Romanian Deadlift',              category: 'Hinge / Posterior Chain' },
  { id: 'sumo_deadlift',              label: 'Sumo Deadlift',                  category: 'Hinge / Posterior Chain' },
  { id: 'hex_bar_deadlift',           label: 'Hex Bar Deadlift',               category: 'Hinge / Posterior Chain' },
  { id: 'stiff_leg_deadlift',         label: 'Stiff-Leg Deadlift',             category: 'Hinge / Posterior Chain' },
  { id: 'single_leg_rdl',             label: 'Single-Leg RDL',                 category: 'Hinge / Posterior Chain' },
  { id: 'deficit_deadlift',           label: 'Deficit Deadlift',               category: 'Hinge / Posterior Chain' },
  { id: 'rack_pull',                  label: 'Rack Pull',                      category: 'Hinge / Posterior Chain' },
  { id: 'snatch_grip_deadlift',       label: 'Snatch-Grip Deadlift',           category: 'Hinge / Posterior Chain' },
  { id: 'trap_bar_deadlift',          label: 'Trap Bar Deadlift',              category: 'Hinge / Posterior Chain' },
  { id: 'good_morning',               label: 'Good Morning',                   category: 'Hinge / Posterior Chain' },
  { id: 'hip_thrust',                 label: 'Hip Thrust',                     category: 'Hinge / Posterior Chain' },
  { id: 'glute_bridge',               label: 'Glute Bridge',                   category: 'Hinge / Posterior Chain' },
  { id: 'single_leg_glute_bridge',    label: 'Single-Leg Glute Bridge',        category: 'Hinge / Posterior Chain' },
  { id: 'back_extension',             label: 'Back Extension',                 category: 'Hinge / Posterior Chain' },
  { id: 'reverse_hyper',              label: 'Reverse Hyper',                  category: 'Hinge / Posterior Chain' },
  { id: 'nordics',                    label: 'Nordic Curl',                    category: 'Hinge / Posterior Chain', bodyweight: true },
  { id: 'leg_curl',                   label: 'Leg Curl',                       category: 'Hinge / Posterior Chain' },
  { id: 'seated_leg_curl',            label: 'Seated Leg Curl',                category: 'Hinge / Posterior Chain' },
  { id: 'cable_pull_through',         label: 'Cable Pull-Through',             category: 'Hinge / Posterior Chain' },
  { id: 'glute_ham_raise',            label: 'Glute-Ham Raise',                category: 'Hinge / Posterior Chain', bodyweight: true },

  // ── Horizontal Push ──────────────────────────────────────────────────
  { id: 'bench',                      label: 'Bench Press',                    category: 'Horizontal Push' },
  { id: 'incline_bench_press',        label: 'Incline Bench Press',            category: 'Horizontal Push' },
  { id: 'decline_bench_press',        label: 'Decline Bench Press',            category: 'Horizontal Push' },
  { id: 'dumbbell_bench_press',       label: 'Dumbbell Bench Press',           category: 'Horizontal Push' },
  { id: 'incline_dumbbell_press',     label: 'Incline Dumbbell Press',         category: 'Horizontal Push' },
  { id: 'decline_dumbbell_press',     label: 'Decline Dumbbell Press',         category: 'Horizontal Push' },
  { id: 'close_grip_bench_press',     label: 'Close-Grip Bench Press',         category: 'Horizontal Push' },
  { id: 'floor_press',                label: 'Floor Press',                    category: 'Horizontal Push' },
  { id: 'dumbbell_floor_press',       label: 'Dumbbell Floor Press',           category: 'Horizontal Push' },
  { id: 'push_up',                    label: 'Push-Up',                        category: 'Horizontal Push',         bodyweight: true },
  { id: 'weighted_push_up',           label: 'Weighted Push-Up',               category: 'Horizontal Push' },
  { id: 'incline_push_up',            label: 'Incline Push-Up',                category: 'Horizontal Push',         bodyweight: true },
  { id: 'decline_push_up',            label: 'Decline Push-Up',                category: 'Horizontal Push',         bodyweight: true },
  { id: 'diamond_push_up',            label: 'Diamond Push-Up',                category: 'Horizontal Push',         bodyweight: true },
  { id: 'archer_push_up',             label: 'Archer Push-Up',                 category: 'Horizontal Push',         bodyweight: true },
  { id: 'dips',                       label: 'Chest Dips',                     category: 'Horizontal Push',         bodyweight: true },
  { id: 'weighted_dip',               label: 'Weighted Dip',                   category: 'Horizontal Push' },
  { id: 'cable_chest_press',          label: 'Cable Chest Press',              category: 'Horizontal Push' },
  { id: 'machine_chest_press',        label: 'Machine Chest Press',            category: 'Horizontal Push' },
  { id: 'dumbbell_fly',               label: 'Dumbbell Fly',                   category: 'Horizontal Push' },
  { id: 'incline_dumbbell_fly',       label: 'Incline Dumbbell Fly',           category: 'Horizontal Push' },
  { id: 'cable_fly',                  label: 'Cable Fly',                      category: 'Horizontal Push' },
  { id: 'pec_deck',                   label: 'Pec Deck',                       category: 'Horizontal Push' },
  { id: 'landmine_press',             label: 'Landmine Press',                 category: 'Horizontal Push' },

  // ── Vertical Push ──────────────────────────────────────────────────
  { id: 'overhead_press',             label: 'Overhead Press',                 category: 'Vertical Push' },
  { id: 'seated_overhead_press',      label: 'Seated Overhead Press',          category: 'Vertical Push' },
  { id: 'dumbbell_shoulder_press',    label: 'Dumbbell Shoulder Press',        category: 'Vertical Push' },
  { id: 'seated_dumbbell_press',      label: 'Seated Dumbbell Shoulder Press', category: 'Vertical Push' },
  { id: 'arnold_press',               label: 'Arnold Press',                   category: 'Vertical Push' },
  { id: 'push_press',                 label: 'Push Press',                     category: 'Vertical Push' },
  { id: 'machine_shoulder_press',     label: 'Machine Shoulder Press',         category: 'Vertical Push' },
  { id: 'lateral_raise',              label: 'Lateral Raise',                  category: 'Vertical Push' },
  { id: 'cable_lateral_raise',        label: 'Cable Lateral Raise',            category: 'Vertical Push' },
  { id: 'front_raise',                label: 'Front Raise',                    category: 'Vertical Push' },
  { id: 'face_pull',                  label: 'Face Pull',                      category: 'Vertical Push' },
  { id: 'upright_row',                label: 'Upright Row',                    category: 'Vertical Push' },
  { id: 'handstand_push_up',          label: 'Handstand Push-Up',              category: 'Vertical Push',           bodyweight: true },
  { id: 'pike_push_up',               label: 'Pike Push-Up',                   category: 'Vertical Push',           bodyweight: true },
  { id: 'db_lateral_raise',           label: 'Dumbbell Lateral Raise',         category: 'Vertical Push' },

  // ── Horizontal Pull ──────────────────────────────────────────────────
  { id: 'barbell_row',                label: 'Barbell Row',                    category: 'Horizontal Pull' },
  { id: 'dumbbell_row',               label: 'Dumbbell Row',                   category: 'Horizontal Pull' },
  { id: 'single_arm_dumbbell_row',    label: 'Single-Arm Dumbbell Row',        category: 'Horizontal Pull' },
  { id: 'cable_row',                  label: 'Cable Row',                      category: 'Horizontal Pull' },
  { id: 'machine_row',                label: 'Machine Row',                    category: 'Horizontal Pull' },
  { id: 'chest_supported_row',        label: 'Chest-Supported Row',            category: 'Horizontal Pull' },
  { id: 'pendlay_row',                label: 'Pendlay Row',                    category: 'Horizontal Pull' },
  { id: 'kroc_row',                   label: 'Kroc Row',                       category: 'Horizontal Pull' },
  { id: 'inverted_row',               label: 'Inverted Row',                   category: 'Horizontal Pull',         bodyweight: true },
  { id: 't_bar_row',                  label: 'T-Bar Row',                      category: 'Horizontal Pull' },
  { id: 'seal_row',                   label: 'Seal Row',                       category: 'Horizontal Pull' },
  { id: 'meadows_row',                label: 'Meadows Row',                    category: 'Horizontal Pull' },
  { id: 'seated_cable_row',           label: 'Seated Cable Row',               category: 'Horizontal Pull' },

  // ── Vertical Pull ──────────────────────────────────────────────────
  { id: 'pull_up',                    label: 'Pull-Up',                        category: 'Vertical Pull',           bodyweight: true },
  { id: 'weighted_pull_up',           label: 'Weighted Pull-Up',               category: 'Vertical Pull' },
  { id: 'chin_up',                    label: 'Chin-Up',                        category: 'Vertical Pull',           bodyweight: true },
  { id: 'weighted_chin_up',           label: 'Weighted Chin-Up',               category: 'Vertical Pull' },
  { id: 'neutral_grip_pull_up',       label: 'Neutral-Grip Pull-Up',           category: 'Vertical Pull',           bodyweight: true },
  { id: 'wide_grip_pull_up',          label: 'Wide-Grip Pull-Up',              category: 'Vertical Pull',           bodyweight: true },
  { id: 'assisted_pull_up',           label: 'Assisted Pull-Up',               category: 'Vertical Pull' },
  { id: 'lat_pulldown',               label: 'Lat Pulldown',                   category: 'Vertical Pull' },
  { id: 'wide_grip_pulldown',         label: 'Wide-Grip Pulldown',             category: 'Vertical Pull' },
  { id: 'close_grip_pulldown',        label: 'Close-Grip Pulldown',            category: 'Vertical Pull' },
  { id: 'straight_arm_pulldown',      label: 'Straight-Arm Pulldown',          category: 'Vertical Pull' },
  { id: 'cable_pullover',             label: 'Cable Pullover',                 category: 'Vertical Pull' },
  { id: 'muscle_up',                  label: 'Muscle-Up',                      category: 'Vertical Pull',           bodyweight: true },

  // ── Arms ──────────────────────────────────────────────────────────
  { id: 'barbell_curl',               label: 'Barbell Curl',                   category: 'Arms' },
  { id: 'ez_bar_curl',                label: 'EZ Bar Curl',                    category: 'Arms' },
  { id: 'dumbbell_curl',              label: 'Dumbbell Curl',                  category: 'Arms' },
  { id: 'hammer_curl',                label: 'Hammer Curl',                    category: 'Arms' },
  { id: 'preacher_curl',              label: 'Preacher Curl',                  category: 'Arms' },
  { id: 'concentration_curl',         label: 'Concentration Curl',             category: 'Arms' },
  { id: 'incline_dumbbell_curl',      label: 'Incline Dumbbell Curl',          category: 'Arms' },
  { id: 'cable_curl',                 label: 'Cable Curl',                     category: 'Arms' },
  { id: 'cable_hammer_curl',          label: 'Cable Hammer Curl',              category: 'Arms' },
  { id: 'reverse_curl',               label: 'Reverse Curl',                   category: 'Arms' },
  { id: 'spider_curl',                label: 'Spider Curl',                    category: 'Arms' },
  { id: 'skull_crusher',              label: 'Skull Crusher',                  category: 'Arms' },
  { id: 'ez_bar_skull_crusher',       label: 'EZ Bar Skull Crusher',           category: 'Arms' },
  { id: 'tricep_dip',                 label: 'Tricep Dip',                     category: 'Arms',                    bodyweight: true },
  { id: 'cable_tricep_pushdown',      label: 'Cable Tricep Pushdown',          category: 'Arms' },
  { id: 'rope_pushdown',              label: 'Rope Pushdown',                  category: 'Arms' },
  { id: 'overhead_tricep_extension',  label: 'Overhead Tricep Extension',      category: 'Arms' },
  { id: 'tricep_kickback',            label: 'Tricep Kickback',                category: 'Arms' },
  { id: 'jm_press',                   label: 'JM Press',                       category: 'Arms' },
  { id: 'tate_press',                 label: 'Tate Press',                     category: 'Arms' },
  { id: 'wrist_curl',                 label: 'Wrist Curl',                     category: 'Arms' },
  { id: 'reverse_wrist_curl',         label: 'Reverse Wrist Curl',             category: 'Arms' },

  // ── Calves / Ankles ───────────────────────────────────────────────
  { id: 'standing_calf_raise',        label: 'Standing Calf Raise',            category: 'Calves / Ankles' },
  { id: 'seated_calf_raise',          label: 'Seated Calf Raise',              category: 'Calves / Ankles' },
  { id: 'single_leg_calf_raise',      label: 'Single-Leg Calf Raise',          category: 'Calves / Ankles' },
  { id: 'donkey_calf_raise',          label: 'Donkey Calf Raise',              category: 'Calves / Ankles' },
  { id: 'leg_press_calf_raise',       label: 'Leg Press Calf Raise',           category: 'Calves / Ankles' },
  { id: 'tib_raise',                  label: 'Tibialis Raise',                 category: 'Calves / Ankles' },
  { id: 'ankle_dorsiflexion',         label: 'Ankle Dorsiflexion',             category: 'Calves / Ankles' },

  // ── Core / Trunk ──────────────────────────────────────────────────
  { id: 'plank',                      label: 'Plank',                          category: 'Core / Trunk',            bodyweight: true },
  { id: 'side_plank',                 label: 'Side Plank',                     category: 'Core / Trunk',            bodyweight: true },
  { id: 'ab_wheel',                   label: 'Ab Wheel Rollout',               category: 'Core / Trunk',            bodyweight: true },
  { id: 'hanging_leg_raise',          label: 'Hanging Leg Raise',              category: 'Core / Trunk',            bodyweight: true },
  { id: 'hanging_knee_raise',         label: 'Hanging Knee Raise',             category: 'Core / Trunk',            bodyweight: true },
  { id: 'cable_crunch',               label: 'Cable Crunch',                   category: 'Core / Trunk' },
  { id: 'sit_up',                     label: 'Sit-Up',                         category: 'Core / Trunk',            bodyweight: true },
  { id: 'crunch',                     label: 'Crunch',                         category: 'Core / Trunk',            bodyweight: true },
  { id: 'hollow_hold',                label: 'Hollow Hold',                    category: 'Core / Trunk',            bodyweight: true },
  { id: 'v_up',                       label: 'V-Up',                           category: 'Core / Trunk',            bodyweight: true },
  { id: 'dragon_flag',                label: 'Dragon Flag',                    category: 'Core / Trunk',            bodyweight: true },
  { id: 'pallof_press',               label: 'Pallof Press',                   category: 'Core / Trunk' },
  { id: 'woodchop',                   label: 'Cable Woodchop',                 category: 'Core / Trunk' },
  { id: 'russian_twist',              label: 'Russian Twist',                  category: 'Core / Trunk',            bodyweight: true },
  { id: 'dead_bug',                   label: 'Dead Bug',                       category: 'Core / Trunk',            bodyweight: true },
  { id: 'bird_dog',                   label: 'Bird Dog',                       category: 'Core / Trunk',            bodyweight: true },
  { id: 'copenhagen_plank',           label: 'Copenhagen Plank',               category: 'Core / Trunk',            bodyweight: true },
  { id: 'stir_the_pot',               label: 'Stir the Pot',                   category: 'Core / Trunk',            bodyweight: true },
  { id: 'l_sit',                      label: 'L-Sit',                          category: 'Core / Trunk',            bodyweight: true },
  { id: 'toes_to_bar',                label: 'Toes to Bar',                    category: 'Core / Trunk',            bodyweight: true },
  { id: 'windshield_wiper',           label: 'Windshield Wiper',               category: 'Core / Trunk',            bodyweight: true },
  { id: 'decline_sit_up',             label: 'Decline Sit-Up',                 category: 'Core / Trunk',            bodyweight: true },
  { id: 'suitcase_carry',             label: 'Suitcase Carry',                 category: 'Core / Trunk' },

  // ── Olympic / Power ───────────────────────────────────────────────
  { id: 'power_clean',                label: 'Power Clean',                    category: 'Olympic / Power' },
  { id: 'hang_power_clean',           label: 'Hang Power Clean',               category: 'Olympic / Power' },
  { id: 'hang_clean',                 label: 'Hang Clean',                     category: 'Olympic / Power' },
  { id: 'clean',                      label: 'Clean',                          category: 'Olympic / Power' },
  { id: 'clean_and_jerk',             label: 'Clean & Jerk',                   category: 'Olympic / Power' },
  { id: 'power_snatch',               label: 'Power Snatch',                   category: 'Olympic / Power' },
  { id: 'hang_power_snatch',          label: 'Hang Power Snatch',              category: 'Olympic / Power' },
  { id: 'snatch',                     label: 'Snatch',                         category: 'Olympic / Power' },
  { id: 'push_jerk',                  label: 'Push Jerk',                      category: 'Olympic / Power' },
  { id: 'split_jerk',                 label: 'Split Jerk',                     category: 'Olympic / Power' },
  { id: 'high_pull',                  label: 'High Pull',                      category: 'Olympic / Power' },
  { id: 'muscle_clean',               label: 'Muscle Clean',                   category: 'Olympic / Power' },
  { id: 'box_jump',                   label: 'Box Jump',                       category: 'Olympic / Power',         bodyweight: true },
  { id: 'broad_jump',                 label: 'Broad Jump',                     category: 'Olympic / Power',         bodyweight: true },
  { id: 'med_ball_throw',             label: 'Medicine Ball Throw',            category: 'Olympic / Power' },

  // ── Machines ─────────────────────────────────────────────────────
  { id: 'smith_machine_squat',        label: 'Smith Machine Squat',            category: 'Machines' },
  { id: 'smith_machine_bench',        label: 'Smith Machine Bench Press',      category: 'Machines' },
  { id: 'smith_machine_row',          label: 'Smith Machine Row',              category: 'Machines' },
  { id: 'hip_abduction_machine',      label: 'Hip Abduction Machine',          category: 'Machines' },
  { id: 'hip_adduction_machine',      label: 'Hip Adduction Machine',          category: 'Machines' },
  { id: 'glute_kickback_machine',     label: 'Glute Kickback Machine',         category: 'Machines' },
  { id: 'cable_glute_kickback',       label: 'Cable Glute Kickback',           category: 'Machines' },
  { id: 'chest_fly_machine',          label: 'Chest Fly Machine',              category: 'Machines' },
  { id: 'assisted_dip_machine',       label: 'Assisted Dip Machine',           category: 'Machines' },
  { id: 'neck_machine',               label: 'Neck Machine',                   category: 'Machines' },

  // ── Kettlebell ───────────────────────────────────────────────────
  { id: 'kettlebell_swing',           label: 'Kettlebell Swing',               category: 'Kettlebell' },
  { id: 'kettlebell_snatch',          label: 'Kettlebell Snatch',              category: 'Kettlebell' },
  { id: 'kettlebell_clean',           label: 'Kettlebell Clean',               category: 'Kettlebell' },
  { id: 'kettlebell_press',           label: 'Kettlebell Press',               category: 'Kettlebell' },
  { id: 'double_kettlebell_press',    label: 'Double Kettlebell Press',        category: 'Kettlebell' },
  { id: 'turkish_get_up',             label: 'Turkish Get-Up',                 category: 'Kettlebell' },
  { id: 'kettlebell_row',             label: 'Kettlebell Row',                 category: 'Kettlebell' },
  { id: 'kettlebell_deadlift',        label: 'Kettlebell Deadlift',            category: 'Kettlebell' },
  { id: 'kettlebell_front_squat',     label: 'Kettlebell Front Squat',         category: 'Kettlebell' },
  { id: 'kettlebell_windmill',        label: 'Kettlebell Windmill',            category: 'Kettlebell' },
  { id: 'kettlebell_halo',            label: 'Kettlebell Halo',                category: 'Kettlebell' },
  { id: 'bottoms_up_press',           label: 'Bottoms-Up Press',               category: 'Kettlebell' },
  { id: 'kettlebell_lunge',           label: 'Kettlebell Lunge',               category: 'Kettlebell' },

  // ── Dumbbell ─────────────────────────────────────────────────────
  { id: 'dumbbell_deadlift',          label: 'Dumbbell Deadlift',              category: 'Dumbbell' },
  { id: 'dumbbell_rdl',               label: 'Dumbbell RDL',                   category: 'Dumbbell' },
  { id: 'dumbbell_lunge',             label: 'Dumbbell Lunge',                 category: 'Dumbbell' },
  { id: 'dumbbell_hip_thrust',        label: 'Dumbbell Hip Thrust',            category: 'Dumbbell' },
  { id: 'dumbbell_step_up',           label: 'Dumbbell Step-Up',               category: 'Dumbbell' },
  { id: 'dumbbell_pullover',          label: 'Dumbbell Pullover',              category: 'Dumbbell' },
  { id: 'dumbbell_lateral_raise',     label: 'Dumbbell Lateral Raise',         category: 'Dumbbell' },
  { id: 'dumbbell_shrug',             label: 'Dumbbell Shrug',                 category: 'Dumbbell' },
  { id: 'renegade_row',               label: 'Renegade Row',                   category: 'Dumbbell' },
  { id: 'dumbbell_clean',             label: 'Dumbbell Clean',                 category: 'Dumbbell' },
  { id: 'dumbbell_snatch',            label: 'Dumbbell Snatch',                category: 'Dumbbell' },
  { id: 'dumbbell_swing',             label: 'Dumbbell Swing',                 category: 'Dumbbell' },
  { id: 'farmers_carry_db',           label: 'Dumbbell Farmer\'s Carry',       category: 'Dumbbell' },

  // ── Bodyweight ───────────────────────────────────────────────────
  { id: 'bodyweight_squat',           label: 'Bodyweight Squat',               category: 'Bodyweight',              bodyweight: true },
  { id: 'bodyweight_lunge',           label: 'Bodyweight Lunge',               category: 'Bodyweight',              bodyweight: true },
  { id: 'glute_bridge_bw',            label: 'Bodyweight Glute Bridge',        category: 'Bodyweight',              bodyweight: true },
  { id: 'hip_thrust_bw',              label: 'Bodyweight Hip Thrust',          category: 'Bodyweight',              bodyweight: true },
  { id: 'nordic_curl',                label: 'Nordic Curl',                    category: 'Bodyweight',              bodyweight: true },
  { id: 'burpee',                     label: 'Burpee',                         category: 'Bodyweight',              bodyweight: true },
  { id: 'mountain_climber',           label: 'Mountain Climber',               category: 'Bodyweight',              bodyweight: true },
  { id: 'bear_crawl',                 label: 'Bear Crawl',                     category: 'Bodyweight',              bodyweight: true },
  { id: 'crab_walk',                  label: 'Crab Walk',                      category: 'Bodyweight',              bodyweight: true },
  { id: 'superman',                   label: 'Superman',                       category: 'Bodyweight',              bodyweight: true },
  { id: 'inchworm',                   label: 'Inchworm',                       category: 'Bodyweight',              bodyweight: true },
  { id: 'jump_squat',                 label: 'Jump Squat',                     category: 'Bodyweight',              bodyweight: true },
  { id: 'jump_lunge',                 label: 'Jump Lunge',                     category: 'Bodyweight',              bodyweight: true },
  { id: 'single_leg_hip_thrust_bw',   label: 'Single-Leg Hip Thrust',          category: 'Bodyweight',              bodyweight: true },

  // ── Rehab / Corrective ───────────────────────────────────────────
  { id: 'band_pull_apart',            label: 'Band Pull-Apart',                category: 'Rehab / Corrective' },
  { id: 'external_rotation',          label: 'External Rotation',              category: 'Rehab / Corrective' },
  { id: 'internal_rotation',          label: 'Internal Rotation',              category: 'Rehab / Corrective' },
  { id: 'clamshell',                  label: 'Clamshell',                      category: 'Rehab / Corrective' },
  { id: 'fire_hydrant',               label: 'Fire Hydrant',                   category: 'Rehab / Corrective' },
  { id: 'monster_walk',               label: 'Monster Walk',                   category: 'Rehab / Corrective' },
  { id: 'y_t_w',                      label: 'Y-T-W',                          category: 'Rehab / Corrective' },
  { id: 'shoulder_dislocates',        label: 'Shoulder Dislocates',            category: 'Rehab / Corrective' },
  { id: 'jefferson_curl',             label: 'Jefferson Curl',                 category: 'Rehab / Corrective' },
  { id: 'reverse_nordic',             label: 'Reverse Nordic',                 category: 'Rehab / Corrective' },
  { id: 'hip_flexor_stretch',         label: 'Hip Flexor Stretch',             category: 'Rehab / Corrective' },
  { id: 'ankle_mobility',             label: 'Ankle Mobility Drill',           category: 'Rehab / Corrective' },
  { id: 'thoracic_extension',         label: 'Thoracic Extension',             category: 'Rehab / Corrective' },
  { id: 'scapular_pushup',            label: 'Scapular Push-Up',               category: 'Rehab / Corrective',      bodyweight: true },
  { id: 'prone_yt',                   label: 'Prone Y-T Raise',                category: 'Rehab / Corrective' },

  // ── Strongman ────────────────────────────────────────────────────
  { id: 'farmers_walk',               label: 'Farmer\'s Walk',                 category: 'Strongman' },
  { id: 'yoke_carry',                 label: 'Yoke Carry',                     category: 'Strongman' },
  { id: 'atlas_stone',                label: 'Atlas Stone',                    category: 'Strongman' },
  { id: 'log_press',                  label: 'Log Press',                      category: 'Strongman' },
  { id: 'tire_flip',                  label: 'Tire Flip',                      category: 'Strongman' },
  { id: 'sled_push',                  label: 'Sled Push',                      category: 'Strongman' },
  { id: 'sled_pull',                  label: 'Sled Pull',                      category: 'Strongman' },
  { id: 'sandbag_carry',              label: 'Sandbag Carry',                  category: 'Strongman' },
  { id: 'axle_deadlift',              label: 'Axle Deadlift',                  category: 'Strongman' },
  { id: 'husafell_carry',             label: 'Husafell Carry',                 category: 'Strongman' },
  { id: 'keg_carry',                  label: 'Keg Carry',                      category: 'Strongman' },

  // ── Cardio ───────────────────────────────────────────────────────
  { id: 'running',                    label: 'Running',                        category: 'Cardio' },
  { id: 'cycling',                    label: 'Cycling',                        category: 'Cardio' },
  { id: 'rowing_machine',             label: 'Rowing Machine',                 category: 'Cardio' },
  { id: 'jump_rope',                  label: 'Jump Rope',                      category: 'Cardio' },
  { id: 'stair_climber',              label: 'Stair Climber',                  category: 'Cardio' },
  { id: 'assault_bike',               label: 'Assault Bike',                   category: 'Cardio' },
  { id: 'ski_erg',                    label: 'SkiErg',                         category: 'Cardio' },
  { id: 'elliptical',                 label: 'Elliptical',                     category: 'Cardio' },
  { id: 'swimming',                   label: 'Swimming',                       category: 'Cardio' },
  { id: 'sprint',                     label: 'Sprint',                         category: 'Cardio' },
  { id: 'walking',                    label: 'Walking',                        category: 'Cardio' },
];
