import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { c, r } from '../lib/theme';

type BtnProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, style, testID }: BtnProps) {
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={!!off}
      onPress={onPress}
      style={({ pressed }) => [s.btn, s[variant], off && s.off, pressed && !off && s.pressed, style]}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? c.brandInk : c.brand} /> : <Text style={[s.btnText, variantText[variant]]}>{label}</Text>}
    </Pressable>
  );
}

export function Notice({ kind = 'error', children }: { kind?: 'error' | 'ok' | 'warn'; children: ReactNode }) {
  const bg = kind === 'error' ? c.dangerBg : kind === 'ok' ? c.okBg : c.warnBg;
  return (
    <View style={[s.notice, { backgroundColor: bg }]} accessibilityRole={kind === 'error' ? 'alert' : undefined}>
      <Text style={{ color: kind === 'error' ? c.danger : c.ink }}>{children}</Text>
    </View>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Text style={s.empty}>{children}</Text>;
}

export const text: Record<'title' | 'muted' | 'strong', TextStyle> = {
  title: { fontSize: 20, fontWeight: '700', color: c.ink },
  muted: { color: c.muted, fontSize: 13 },
  strong: { color: c.ink, fontWeight: '600' },
};

const variantText: Record<string, TextStyle> = {
  primary: { color: c.brandInk },
  ghost: { color: c.brand },
  danger: { color: c.danger },
};

const s = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: r.md, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: c.brand },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.line },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.danger },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  btnText: { fontSize: 16, fontWeight: '600' },
  notice: { padding: 12, borderRadius: r.sm, marginBottom: 12 },
  empty: { textAlign: 'center', color: c.muted, padding: 32 },
});
