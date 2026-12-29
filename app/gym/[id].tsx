// camp://gym/<id> — a gym referral link (Camp 2.0 §13). Saves the gym id, then carries on as a normal open.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { cleanGymId, saveGymRef } from '../../src/analytics/gym';
import { track } from '../../src/analytics/track';
import { useApp } from '../../src/state/AppData';

export default function GymLink() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useApp();
  useEffect(() => {
    const gym = cleanGymId(id);
    if (!gym) return;
    void saveGymRef(gym).then((kept) => track('gym_referral_opened', { gym: kept, onboarded: !!data.profile }));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Redirect href={data.profile ? '/today' : '/sport'} />;
}
