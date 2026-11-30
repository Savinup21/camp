// Start a workout the athlete built (Log a workout, My workouts). Today opens the Logger; a past day is saved as
// finished and opens the editor. If the day already has a planned lift, ask: "This was the planned lift"
// (replaces it; the week re-plans) or "Extra session" (plan unchanged).
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS } from 'react-native';
import { track } from '../analytics/track';
import { customSession, startOfWeek, type PlannedExercise, type PlannedSession } from '../engine';
import { localToday, newId } from '../lib/ids';
import { haptics } from '../ui/haptics';
import { sessionTitle } from '../ui/labels';
import { safely } from '../ui/safely';
import { useApp, type AppData } from './AppData';
import { planWeek } from './plan';

/** The still-planned session on `date`, if any. */
export function plannedOn(data: AppData, date: string, today = localToday()): PlannedSession | null {
  const week = planWeek(data, startOfWeek(date), 'full', today);
  return week?.sessions.find((s) => s.date === date && week.status[s.id] === 'planned') ?? null;
}

export function useStartCustomWorkout(): { go(date: string, list: PlannedExercise[], from: string): void; saving: boolean } {
  const { data, actions } = useApp();
  const [saving, setSaving] = useState(false);

  const start = async (date: string, list: PlannedExercise[], from: string, planned: PlannedSession | null, extra: boolean) => {
    const today = localToday();
    setSaving(true);
    const backfill = date < today;
    const plan = customSession(newId(), date, list, planned?.phase ?? 'general');
    const startedAt = backfill ? `${date}T12:00:00.000Z` : new Date().toISOString();
    const w = await safely('start the workout', () => actions.startWorkout(plan, { extra, startedAt }));
    if (!w) { setSaving(false); return; }
    track('workout_custom_started', { extra, backfill, from });
    haptics.commit();
    if (backfill) {
      // A past day: record it as finished (1 h by default — editable) and open the editor to add the sets.
      await safely('save the workout', () => actions.finishWorkout(w.id, `${date}T13:00:00.000Z`));
      router.replace({ pathname: '/summary/[id]', params: { id: w.id, edit: '1' } });
    } else {
      router.replace({ pathname: '/session/[id]', params: { id: w.id } });
    }
  };

  const go = (date: string, list: PlannedExercise[], from: string) => {
    const today = localToday();
    const planned = plannedOn(data, date, today);
    if (!planned) { void start(date, list, from, null, false); return; }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `${date === today ? 'Today' : 'That day'} already has ${sessionTitle(planned).toLowerCase()} planned`,
        message: 'Was this workout instead of it, or on top of it?',
        options: ['Cancel', 'This was the planned lift', 'Extra session'], cancelButtonIndex: 0,
      },
      (i) => { if (i === 1) void start(date, list, from, planned, false); if (i === 2) void start(date, list, from, planned, true); },
    );
  };

  return { go, saving };
}
