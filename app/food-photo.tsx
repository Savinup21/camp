// Photo estimate (D8): consent once → camera/library → confirm photo + describe it → estimate → every item editable → log the ones you keep.
// Each item is labelled an estimate. The athlete confirms before anything is logged.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { useAuth } from '../src/auth/AuthProvider';
import { nowIso } from '../src/db/driver';
import { localToday, newId } from '../src/lib/ids';
import { mealForHour } from '../src/nutrition/day';
import { FEATURES } from '../src/config';
import { estimatePhoto, givePhotoConsent, hasPhotoConsent, PHOTO_ERROR_COPY, photoErrorCopy, rescale, takePhoto, type PhotoItem } from '../src/nutrition/photo';
import { MEALS, type Meal } from '../src/nutrition/types';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { Card, Segmented, Stepper } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { MEAL_LABEL } from '../src/ui/premium/NutritionSection';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { SignInButtons } from '../src/ui/SignInButtons';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

type Row = PhotoItem & { id: string; keep: boolean; original: PhotoItem };

type Stage = 'loading' | 'consent' | 'choose' | 'confirm' | 'working' | 'review';

export default function FoodPhoto() {
  const params = useLocalSearchParams<{ date?: string; meal?: Meal }>();
  const date = params.date ?? localToday();
  const [meal, setMeal] = useState<Meal>(params.meal && MEALS.includes(params.meal) ? params.meal : mealForHour(new Date().getHours()));
  const auth = useAuth();
  const { actions } = useApp();
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  // Optional "describe your food" (from FormX): helps name foods and size portions.
  const [hint, setHint] = useState('');
  // The picked photo waits here until the athlete confirms it (and describes it) — taking a photo never auto-submits.
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => { void hasPhotoConsent().then((ok) => setStage(ok ? 'choose' : 'consent')); }, []);

  const shoot = async (from: 'camera' | 'library') => {
    setError(null);
    const shot = await takePhoto(from);
    if ('error' in shot) { if (shot.error !== 'cancelled') setError(photoErrorCopy(shot.error, FEATURES.PRO_UNLOCKED)); return; }
    setPhoto(shot.base64);
    setStage('confirm');
  };

  const estimate = async () => {
    if (!photo) return;
    setError(null);
    setStage('working');
    const res = await estimatePhoto(photo, hint);
    if ('error' in res) { setError(photoErrorCopy(res.error, FEATURES.PRO_UNLOCKED)); setStage('confirm'); return; }
    if (res.items.length === 0) { setError('No food found in that photo. Add a description, or retake closer up.'); setStage('confirm'); return; }
    setRows(res.items.map((i, n) => ({ ...i, id: `ing-${n + 1}`, keep: true, original: i })));
    setStage('review');
    haptics.select();
  };

  const patch = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const kept = rows.filter((r) => r.keep && r.name.trim());
  const log = async () => {
    setSaving(true);
    const ok = await safely('log those foods', async () => {
      for (const r of kept) {
        await actions.logFood({
          id: newId(), date, meal, name: r.name.trim(), source: 'photo', grams: r.grams, kcal: r.kcal,
          proteinG: r.proteinG, carbsG: r.carbsG, fatG: r.fatG, loggedAt: nowIso(),
        });
      }
      return true;
    });
    if (!ok) { setSaving(false); return; }
    const edited = rows.some((r) => !r.keep || r.name !== r.original.name || r.grams !== r.original.grams);
    track('food_photo_estimated', { items: rows.length, logged: kept.length, edited });
    kept.forEach(() => track('food_logged', { source: 'photo', meal }));
    haptics.commit();
    router.back();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Photo estimate</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>

      {stage === 'loading' ? <ActivityIndicator color={color.textMuted} /> : null}

      {stage === 'consent' ? (
        <Card style={{ gap: space.md }}>
          <Icon name="camera.viewfinder" size={28} color={color.accent} />
          <T variant="headline">Before you snap</T>
          <T variant="callout" color={color.textMuted}>
            Your photo is sent to OpenAI to estimate what’s on the plate and roughly how much. It isn’t stored by us or kept on
            your phone afterwards. You check every estimate before it’s logged.
          </T>
          <Button label="OK, use photos" onPress={() => { void givePhotoConsent().then(() => setStage('choose')); }} />
          <Button label="Not now" kind="ghost" size="md" onPress={() => router.back()} />
        </Card>
      ) : null}

      {stage === 'choose' ? (
        <View style={{ gap: space.md }}>
          {!auth.userId ? (
            <Card style={{ gap: space.sm }}>
              <T variant="callout">{PHOTO_ERROR_COPY.sign_in_required}</T>
              <SignInButtons verb="continue" />
            </Card>
          ) : (
            <>
              <Button label="Take a photo" icon="camera" onPress={() => shoot('camera')} />
              <Button label="Choose from library" kind="secondary" icon="photo" onPress={() => shoot('library')} />
              <T variant="caption" color={color.textMuted}>You’ll check the photo and can describe it before anything is sent.</T>
            </>
          )}
          {error ? <T variant="footnote" color={color.warning} accessibilityLiveRegion="polite">{error}</T> : null}
        </View>
      ) : null}

      {stage === 'confirm' && photo ? (
        <View style={{ gap: space.md }}>
          <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={styles.preview} resizeMode="cover" accessibilityLabel="Your food photo" />
          <View style={styles.hintBox}>
            <T variant="subhead" style={{ fontWeight: '600' }}>Describe your food <T variant="footnote" color={color.textMuted}>(optional)</T></T>
            <TextInput value={hint} onChangeText={setHint} placeholder="e.g. chicken burrito, no cheese, large" placeholderTextColor={color.textFaint}
              maxLength={300} multiline style={styles.hint} accessibilityLabel="Describe your food, optional" />
            <T variant="caption" color={color.textMuted}>What's in it, how it's cooked, how big — the estimate gets more accurate.</T>
          </View>
          <Button label="Estimate" icon="checkmark" onPress={estimate} />
          <Button label="Retake" kind="ghost" size="md" onPress={() => { setPhoto(null); setError(null); setStage('choose'); }} />
          {error ? <T variant="footnote" color={color.warning} accessibilityLiveRegion="polite">{error}</T> : null}
        </View>
      ) : null}

      {stage === 'working' ? (
        <View style={styles.working} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.accent} />
          <T variant="callout" color={color.textMuted}>Looking at your plate…</T>
        </View>
      ) : null}

      {stage === 'review' ? (
        <View style={{ gap: space.md }}>
          <Segmented options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))} value={meal} onChange={setMeal} />
          <T variant="footnote" color={color.textMuted}>Estimates — check names and amounts. Untick anything that’s wrong.</T>
          {rows.map((r, i) => (
            <Card key={i} style={[{ gap: space.sm }, !r.keep ? { opacity: 0.5 } : null]}>
              <View style={styles.rowHead}>
                <TextInput value={r.name} onChangeText={(name) => patch(i, { name })} maxLength={60} style={styles.name} accessibilityLabel={`Item ${i + 1} name`} />
                <Pressy onPress={() => patch(i, { keep: !r.keep })} accessibilityRole="checkbox" accessibilityState={{ checked: r.keep }}
                  accessibilityLabel={`Log ${r.name}`} style={styles.check}>
                  <Icon name={r.keep ? 'checkmark.circle.fill' : 'circle'} size={24} color={r.keep ? color.accent : color.textFaint} />
                </Pressy>
              </View>
              <Stepper label="grams" value={r.grams} step={10} min={5} max={2000}
                onChange={(g) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...rescale(x.original, g), name: x.name } : x)))} />
              <T variant="caption" color={color.textMuted} tabular>
                {r.kcal} kcal · P {r.proteinG} · C {r.carbsG} · F {r.fatG} · estimate{r.confidence === 'low' ? ' (unsure)' : ''}
              </T>
            </Card>
          ))}
          <Button label={kept.length ? `Log ${kept.length} item${kept.length === 1 ? '' : 's'}` : 'Nothing to log'} icon="checkmark"
            disabled={kept.length === 0} loading={saving} onPress={log} />
          <Button label="Edit description" kind="ghost" size="md" onPress={() => { setRows([]); setStage('confirm'); }} />
          <Button label="Retake" kind="ghost" size="md" onPress={() => { setRows([]); setPhoto(null); setStage('choose'); }} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: color.surface },
  hintBox: { gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface },
  hint: { minHeight: 64, color: color.text, fontSize: 16, paddingTop: space.xs, textAlignVertical: 'top' },
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  working: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, fontWeight: '600' },
  check: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
