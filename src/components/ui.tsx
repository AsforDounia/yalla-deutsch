import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { say } from '../speech';
import { C, F } from '../theme';

const ARABIC = /[؀-ۿ]/;

function flatten(children: React.ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(flatten).join('');
  return '';
}

type TxtProps = TextProps & { w?: keyof typeof F; children?: React.ReactNode };

/** Texte : police Fredoka pour le latin, police systeme pour l'arabe. */
export function Txt({ w = 'reg', style, children, ...rest }: TxtProps) {
  const arabic = ARABIC.test(flatten(children));
  const font: TextStyle = arabic
    ? { fontWeight: w === 'reg' ? '400' : '700', writingDirection: 'rtl' }
    : { fontFamily: F[w] };
  return (
    <Text {...rest} style={[s.txt, font, style]}>
      {children}
    </Text>
  );
}

type BtnProps = {
  label: string;
  onPress: () => void;
  kind?: 'dark' | 'gold' | 'ghost' | 'green' | 'red';
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

const KIND = {
  dark: { bg: C.black, fg: C.gold, border: C.black },
  gold: { bg: C.gold, fg: C.ink, border: C.ink },
  ghost: { bg: C.card, fg: C.ink, border: C.line },
  green: { bg: C.green, fg: C.white, border: C.green },
  red: { bg: C.red, fg: C.white, border: C.red },
};

export function Btn({ label, onPress, kind = 'dark', disabled, icon, style, small }: BtnProps) {
  const k = KIND[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: k.bg, borderColor: k.border, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        pressed && { transform: [{ translateY: 2 }] },
        style,
      ]}>
      {icon ? <Ionicons name={icon} size={small ? 18 : 20} color={k.fg} /> : null}
      <Txt w="semi" style={{ color: k.fg, fontSize: small ? 15 : 17 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Bar({ value, color = C.gold, height = 12 }: { value: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={[s.bar, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

/** Bouton haut-parleur : lit le texte allemand. */
export function SpeakBtn({ text, slow, size = 44, dark }: { text: string; slow?: boolean; size?: number; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={slow ? 'Langsam anhören' : 'Anhören'}
      onPress={() => say(text, slow)}
      style={({ pressed }) => [
        s.speak,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? C.black : C.gold, opacity: pressed ? 0.8 : 1 },
      ]}>
      <Ionicons name={slow ? 'hourglass-outline' : 'volume-high'} size={size * 0.5} color={dark ? C.gold : C.ink} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[s.chip, active && { backgroundColor: C.black, borderColor: C.black }]}>
      <Txt w="med" style={{ fontSize: 14, color: active ? C.gold : C.ink }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  txt: { color: C.ink, fontSize: 16 },
  btn: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 18,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSmall: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14 },
  card: { backgroundColor: C.card, borderRadius: 18, borderWidth: 2, borderColor: C.line, padding: 16 },
  bar: { backgroundColor: C.line, overflow: 'hidden' },
  speak: { alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 2, borderColor: C.line, backgroundColor: C.card },
});
