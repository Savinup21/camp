// Onboarding draft — saved to SQLite after every change and every screen, so a killed app resumes where it stopped.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setAnalyticsSport } from '../analytics/track';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { DRAFT_KEY, FIRST_STEP, INITIAL_DRAFT, parseDraft, serializeDraft, type Draft, type Step } from './onboardingDraft';

export { INITIAL_DRAFT, STEPS, type Draft, type Step, type SplitChoice } from './onboardingDraft';

interface Ctx {
  draft: Draft;
  /** The step saved last time (for resume). */
  savedStep: Step;
  update: (p: Partial<Draft>) => void;
  setStep: (s: Step) => void;
  /** Save the step and WAIT until it's on disk — for a hand-off that re-mounts onboarding (re-colouring). */
  saveStepNow: (s: Step) => Promise<void>;
}

const DraftCtx = createContext<Ctx | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState<Draft>(INITIAL_DRAFT);
  const [savedStep, setSavedStep] = useState<Step>(FIRST_STEP);
  const state = useRef<{ draft: Draft; step: Step }>({ draft: INITIAL_DRAFT, step: FIRST_STEP });

  useEffect(() => {
    void (async () => {
      try {
        const saved = parseDraft(await kvGet(await getDb(), DRAFT_KEY));
        if (saved) {
          state.current = saved;
          setDraft(saved.draft);
          setSavedStep(saved.step);
        }
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const persist = useCallback(() => {
    void getDb().then((db) => kvSet(db, DRAFT_KEY, serializeDraft(state.current))).catch(() => undefined);
  }, []);

  const update = useCallback((p: Partial<Draft>) => {
    state.current = { ...state.current, draft: { ...state.current.draft, ...p } };
    setDraft(state.current.draft);
    persist();
  }, [persist]);

  const setStep = useCallback((s: Step) => {
    if (state.current.step === s) return;
    state.current = { ...state.current, step: s };
    persist();
  }, [persist]);

  const saveStepNow = useCallback(async (s: Step) => {
    state.current = { ...state.current, step: s };
    try { await kvSet(await getDb(), DRAFT_KEY, serializeDraft(state.current)); } catch { /* resume falls back to the last saved step */ }
  }, []);

  // Onboarding events carry the sport picked so far (Part 6), also after a resumed draft.
  useEffect(() => { if (draft.sport) setAnalyticsSport(draft.sport); }, [draft.sport]);
  const value = useMemo(() => ({ draft, savedStep, update, setStep, saveStepNow }), [draft, savedStep, update, setStep, saveStepNow]);
  if (!loaded) return null;
  return <DraftCtx.Provider value={value}>{children}</DraftCtx.Provider>;
}

export function useDraft(): Ctx {
  const ctx = useContext(DraftCtx);
  if (!ctx) throw new Error('useDraft must be used inside OnboardingProvider');
  return ctx;
}
