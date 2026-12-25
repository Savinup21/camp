// Vision Lab (FormX's photo log, Pro): a photo, a description, or both → estimate → the draft plate, where every
// item is checked before anything is logged. Meals you eat a lot skip the estimate entirely: they open on the plate
// straight from your own history. The photo is sent only after one-time consent and never stored.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, TextInput, View } from 'react-native';
import { useAuth } from '../src/auth/AuthProvider';
import { FEATURES } from '../src/config';
import { localToday, newId } from '../src/lib/ids';
import { givePhotoConsent, hasPhotoConsent, MAX_PHOTOS, PHOTO_ERROR_COPY, photoErrorCopy, takePhoto } from '../src/nutrition/photo';
import { frequentMeals, groupMeals, itemsFromEntries, type FrequentMeal } from '../src/nutrition/plate';
import { MEALS, type Meal } from '../src/nutrition/types';
import { useApp } from '../src/state/AppData';
import { usePlateDraft } from '../src/state/PlateDraft';
import { Button } from '../src/ui/Button';
import { Card } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { Pressy } from '../src/ui/Pressy';
import { SignInButtons } from '../src/ui/SignInButtons';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

type Stage = 'loading' | 'consent' | 'ready';

export default function VisionLab() {
  const params = useLocalSearchParams<{ date?: string; meal?: Meal }>();
  const date = params.date ?? localToday();
  const meal = params.meal && MEALS.includes(params.meal) ? params.meal : null;
  const auth = useAuth();
  const { data } = useApp();
  const plate = usePlateDraft();
  const [stage, setStage] = useState<Stage>('loading');
  // Up to 3 angles of the same meal: more angles → better portion sizes.
  const [photos, setPhotos] = useState<string[]>([]);
  const [shown, setShown] = useState(0);
  const photo = photos[Math.min(shown, photos.length - 1)] ?? null;
  const [hint, setHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  const today = localToday();
  const frequent = useMemo(() => frequentMeals(groupMeals(data.food), today), [data.food, today]);

  useEffect(() => { void hasPhotoConsent().then((ok) => setStage(ok ? 'ready' : 'consent')); }, []);

  const shoot = async (from: 'camera' | 'library') => {
    setError(null);
    const shot = await takePhoto(from);
    if ('error' in shot) { if (shot.error !== 'cancelled') setError(photoErrorCopy(shot.error, FEATURES.PRO_UNLOCKED)); return; }
    setPhotos((p) => { const next = [...p, shot.base64].slice(0, MAX_PHOTOS); setShown(next.length - 1); return next; });
    haptics.select();
  };

  const removeShown = () => {
    setPhotos((p) => p.filter((_, i) => i !== Math.min(shown, p.length - 1)));
    setShown(0);
    haptics.select();
  };
  const canAnalyse = photos.length > 0 || hint.trim().length >= 2;
  const analyse = () => {
    if (!canAnalyse) return;
    plate.setMeta({ date, meal });
    void plate.analyze(photos, hint.trim());
    router.replace('/plate');
  };

  const pickFrequent = (m: FrequentMeal) => {
    plate.seed(itemsFromEntries(m.entries, () => newId()), { origin: 'frequent', name: m.label, meal: meal ?? m.meal, date });
    haptics.select();
    router.replace('/plate');
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Pressy onPress={() => router.back()} accessibilityLabel="Close" style={styles.close}>
          <Icon name="xmark" size={16} color={color.textMuted} weight="bold" />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T variant="eyebrow" color={color.textMuted}>Nutrition lab</T>
          <T variant="headline" accessibilityRole="header">Vision log</T>
        </View>
        <View style={styles.close} />
      </View>

      {stage === 'loading' ? <ActivityIndicator color={color.textMuted} /> : null}

      {stage === 'consent' ? (
        <Card style={{ gap: space.md }}>
          <Icon name="camera.viewfinder" size={28} color={color.accent} />
          <T variant="headline">Before you snap</T>
          <T variant="callout" color={color.textMuted}>
            Your photo (or description) is sent to OpenAI to estimate what’s on the plate and roughly how much. It isn’t stored
            by us or kept on your phone afterwards. You check every item before it’s logged.
          </T>
          <Button label="OK, continue" onPress={() => { void givePhotoConsent().then(() => setStage('ready')); }} />
          <Button label="Not now" kind="ghost" size="md" onPress={() => router.back()} />
        </Card>
      ) : null}

      {stage === 'ready' && !auth.userId ? (
        <Card style={{ gap: space.sm }}>
          <T variant="callout">{PHOTO_ERROR_COPY.sign_in_required}</T>
          <SignInButtons verb="continue" />
        </Card>
      ) : null}

      {stage === 'ready' && auth.userId ? (
        <>
          {/* Frame: the photo, or a placeholder with corner brackets. */}
          <View style={styles.frame}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[styles.bracket, styles[c]]} />)}
            {photo ? (
              <>
                <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={styles.photo} resizeMode="cover"
                  accessibilityLabel={photos.length > 1 ? `Food photo ${Math.min(shown, photos.length - 1) + 1} of ${photos.length}` : 'Your food photo'} />
                <Pressy onPress={removeShown} style={styles.retake} accessibilityLabel="Remove this photo">
                  <Icon name="arrow.counterclockwise" size={13} color="#fff" weight="bold" />
                  <T variant="caption" color="#fff" style={{ fontWeight: '600' }}>Retake</T>
                </Pressy>
                {photos.length > 1 ? (
                  <View style={styles.thumbs}>
                    {photos.map((p, i) => (
                      <Pressy key={i} onPress={() => setShown(i)} accessibilityLabel={`Show photo ${i + 1}`}
                        style={[styles.thumb, i === Math.min(shown, photos.length - 1) && styles.thumbOn]}>
                        <Image source={{ uri: `data:image/jpeg;base64,${p}` }} style={styles.photo} resizeMode="cover" />
                      </Pressy>
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <View style={styles.placeholder}>
                <Icon name="camera" size={36} color={color.textFaint} />
                <T variant="subhead" color={color.textMuted} style={{ fontWeight: '600' }}>Capture your food</T>
                <T variant="caption" color={color.textFaint} center>A photo plus a few words gives the best breakdown</T>
              </View>
            )}
          </View>

          {photos.length < MAX_PHOTOS ? (
            <View style={styles.captureRow}>
              <Button label={photos.length ? 'Add angle' : 'Camera'} kind="secondary" size="md" icon="camera" style={{ flex: 1 }} onPress={() => { void shoot('camera'); }} />
              <Button label="Library" kind="secondary" size="md" icon="photo" style={{ flex: 1 }} onPress={() => { void shoot('library'); }} />
            </View>
          ) : null}
          {photos.length > 0 ? (
            <T variant="caption" color={color.textFaint} center>
              {photos.length < MAX_PHOTOS ? `${photos.length} of ${MAX_PHOTOS} · a side-on shot helps judge depth, a label shot gets exact numbers` : `${MAX_PHOTOS} angles — that’s the most one estimate uses`}
            </T>
          ) : null}

          {frequent.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <T variant="eyebrow" color={color.textMuted}>You eat these a lot</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.bleed} contentContainerStyle={styles.chips}>
                {frequent.map((m) => (
                  <Pressy key={m.key} onPress={() => pickFrequent(m)} style={styles.chip} pressedStyle={{ backgroundColor: color.surfacePressed }}
                    accessibilityRole="button" accessibilityLabel={`${m.label}, about ${m.kcal} calories. Logged ${m.count} times. Opens it to check before logging.`}>
                    <T variant="footnote" numberOfLines={1} style={{ fontWeight: '600', maxWidth: 160 }}>{m.label}</T>
                    <T variant="caption" color={color.textMuted} tabular>{m.kcal.toLocaleString()} kcal</T>
                  </Pressy>
                ))}
              </ScrollView>
              <T variant="caption" color={color.textFaint}>Straight from your history — no photo needed. You can change it before it logs.</T>
            </View>
          ) : null}

          <View style={styles.hintBox}>
            <T variant="eyebrow" color={color.textMuted}>Describe it</T>
            <TextInput value={hint} onChangeText={setHint} placeholder={'e.g. "cooked in 1 tbsp olive oil" or "this is 1% milk"'}
              placeholderTextColor={color.textFaint} multiline maxLength={300} style={styles.hint} accessibilityLabel="Describe your food" />
            <T variant="caption" color={color.textMuted}>Name hidden oils, sauces and how it’s cooked — the estimate gets more accurate.</T>
          </View>

          {error ? <T variant="footnote" color={color.warning} accessibilityLiveRegion="polite">{error}</T> : null}

          <Button label="Analyse this plate" icon="sparkles" disabled={!canAnalyse} onPress={analyse} />
          {!photos.length ? <T variant="caption" color={color.textFaint} center>No photo? Describe the food above and tap Analyse.</T> : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const FRAME_H = 220;
const BR = 20;
const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface },
  frame: { height: FRAME_H, borderRadius: radius.lg, backgroundColor: color.surface, overflow: 'hidden', justifyContent: 'center' },
  photo: { ...{ position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 } },
  placeholder: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl },
  retake: { position: 'absolute', right: space.sm, bottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.55)', minHeight: 32 },
  bracket: { position: 'absolute', width: BR, height: BR, borderColor: color.textFaint, zIndex: 1 },
  tl: { top: space.sm, left: space.sm, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 6 },
  tr: { top: space.sm, right: space.sm, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 6 },
  bl: { bottom: space.sm, left: space.sm, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 6 },
  br: { bottom: space.sm, right: space.sm, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 6 },
  captureRow: { flexDirection: 'row', gap: space.sm },
  thumbs: { position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', gap: 6 },
  thumb: { width: 40, height: 40, borderRadius: 8, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)' },
  thumbOn: { borderColor: '#fff' },
  bleed: { marginHorizontal: -GUTTER },
  chips: { gap: space.sm, paddingHorizontal: GUTTER },
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: color.surface, gap: 2, minHeight: 44 },
  hintBox: { gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface },
  hint: { minHeight: 64, color: color.text, fontSize: 16, paddingTop: space.xs, textAlignVertical: 'top' },
}));
