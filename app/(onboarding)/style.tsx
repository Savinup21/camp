// "How do you want to lift?" — Camp builds the sessions, or the athlete builds their own workouts and picks the
// weights while Camp still schedules them around their sport days with every safety rule. Changeable any time in
// Plan settings. Either way "Create workout" is always on Today.
import { router } from 'expo-router';
import { View } from 'react-native';
import { sportFill } from '../../src/sports/tokens';
import { useDraft } from '../../src/state/onboarding';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

export default function StyleStep() {
  const { draft, update } = useDraft();
  const t = (s: string) => sportFill(s, draft.sport);
  const own = draft.planStyle === 'own';
  return (
    <OnboardingFrame
      step="style"
      title="How do you want to lift?"
      subtitle={t('Either way, Camp keeps heavy work away from your hard {session} days.')}
      cta="Continue"
      onNext={() => router.push('/equipment')}
    >
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        <OptionRow label="Camp builds my sessions" detail="Exercises, sets and weights picked for you, and adjusted as you go."
          selected={!own} onPress={() => update({ planStyle: 'camp' })} />
        <OptionRow label="I’ll build my own" detail="Make your own workouts and pick the weights. Camp puts them on your lifting days."
          selected={own} onPress={() => update({ planStyle: 'own' })} />
      </View>
      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <Icon name={own ? 'hammer.fill' : 'sparkles'} size={18} color={color.accent} />
          <T variant="headline" style={{ flex: 1 }}>{own ? 'You build, Camp schedules' : 'You lift, Camp plans'}</T>
        </View>
        <T variant="footnote" color={color.textMuted}>
          {own
            ? 'After setup, build your first workout from Today. Until then, Camp’s session fills the day. Taper weeks and protective days stay Camp’s, for safety.'
            : 'You can still create your own workouts any time from Today — and switch to building your own in Plan settings.'}
        </T>
      </Card>
    </OnboardingFrame>
  );
}
