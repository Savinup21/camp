// Keeps lifting-day reminders in step with the plan (D21): rebuilds the next 7 days on launch, on returning
// to the app and whenever the plan data changes. Renders nothing.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { addDays, startOfWeek } from '../engine';
import { localToday } from '../lib/ids';
import { reminderPlan } from '../lib/reminderPlan';
import { getReminderTime, scheduleReminders } from '../lib/reminders';
import { useApp } from './AppData';
import { planWeek } from './planCore';

const hm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function ReminderSync() {
  const { data } = useApp();
  const latest = useRef(data);
  latest.current = data;

  useEffect(() => {
    let alive = true;
    const run = async () => {
      const time = await getReminderTime();
      const d = latest.current;
      if (!alive || !time || !d.profile) return;
      const today = localToday();
      const ws = startOfWeek(today);
      const weeks = [planWeek(d, ws, 'full', today), planWeek(d, addDays(ws, 7))];
      const sessions = weeks.flatMap((w) => w?.sessions ?? []);
      const sport = weeks[0]?.sport ?? d.sport;
      await scheduleReminders(reminderPlan(sessions, sport, time, today, hm()));
    };
    void run();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void run(); });
    return () => { alive = false; sub.remove(); };
  }, [data]);

  return null;
}
