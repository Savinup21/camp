// Barcode scan (FormX feature, D11): EAN-13 / UPC-A → Open Food Facts → the normal portion step in Add food.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { lookupBarcode } from '../src/nutrition/barcode';
import { Button } from '../src/ui/Button';
import { haptics } from '../src/ui/haptics';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const MSG = {
  invalid: 'That code isn’t a food barcode.',
  not_found: 'Not in the database yet. Search for it or add it as a custom food.',
  offline: 'You look offline. Scanning needs a connection.',
};

export default function FoodScan() {
  const { date, meal } = useLocalSearchParams<{ date?: string; meal?: string }>();
  const [perm, ask] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const onScan = async ({ data }: { data: string }) => {
    if (busy.current) return;
    busy.current = true;
    haptics.select();
    const r = await lookupBarcode(data);
    if ('error' in r) {
      setError(MSG[r.error]);
      setTimeout(() => { busy.current = false; }, 1500);
      return;
    }
    router.replace({ pathname: '/food-add', params: { ...(date ? { date } : {}), ...(meal ? { meal } : {}), food: JSON.stringify(r.food), partial: r.complete ? '0' : '1' } });
  };

  if (!perm) return <View style={styles.root} />;
  if (!perm.granted) {
    return (
      <View style={[styles.root, styles.center]}>
        <T variant="title3" center>Camera access</T>
        <T variant="callout" color={color.textMuted} center>Camp uses the camera to read food barcodes.</T>
        <Button label="Allow camera" onPress={() => { void ask(); }} />
        <Button label="Close" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <View style={styles.root}>
      <CameraView style={StyleSheet.absoluteFill} facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'upc_a'] }} onBarcodeScanned={onScan} />
      <View style={styles.frame} pointerEvents="none" />
      <View style={styles.bottom}>
        <T variant="callout" center color={color.text}>{error ?? 'Point at the barcode'}</T>
        <Button label="Close" kind="secondary" size="md" onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: GUTTER, backgroundColor: color.bg },
  frame: { position: 'absolute', top: '35%', left: '12%', right: '12%', height: 140, borderWidth: 2, borderColor: color.accent, borderRadius: radius.md },
  bottom: { position: 'absolute', bottom: 48, left: GUTTER, right: GUTTER, gap: space.md },
}));
