import { SymbolView, type SFSymbol, type SymbolWeight } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { color as palette } from './theme';

interface Props {
  name: SFSymbol;
  size?: number;
  color?: ColorValue;
  weight?: SymbolWeight;
}

/** SF Symbols (iPhone-only app). */
export function Icon({ name, size = 20, color = palette.text, weight = 'semibold' }: Props) {
  return <SymbolView name={name} size={size} tintColor={color} weight={weight} style={{ width: size, height: size }} />;
}
