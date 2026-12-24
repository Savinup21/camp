// Which sports real users can pick (rule 11). A sport joins only after its config is reviewed by someone with
// coaching knowledge (reviewed: true). TestFlight builds list every config, drafts included.
// Pure: also read by app.config.ts for the production build guard.
import type { SportId } from './index';

export const PRODUCTION_SPORTS: readonly SportId[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];

/** True in a production build (EXPO_PUBLIC_APP_ENV, inlined at build time). */
export const IS_PRODUCTION_BUILD = process.env.EXPO_PUBLIC_APP_ENV === 'production';
