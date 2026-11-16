// Clock assumptions shared by placement copy and the shadow timeline. Change them here, nowhere else.

/** Neither sport sessions nor lifting carry a clock time — only an am/pm marker, or nothing at all. */
export const SESSION_HOUR = { am: 7, pm: 18 } as const;
/** A lift with no am/pm marker (every Camp session, every prior-schedule day) is assumed to start at 18:00 local. */
export const UNKNOWN_HOUR = 18;
