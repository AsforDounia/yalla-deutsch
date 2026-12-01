import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Chip, Txt } from '../components/ui';
import type { Lang } from '../data';
import { translate } from '../i18n';
import { useStore } from '../store';
import { C } from '../theme';

export const GOALS = [
  { xp: 20, key: 'goal_light' },
  { xp: 30, key: 'goal_normal' },
  { xp: 50, key: 'goal_intense' },
] as const;

export default function Onboarding() {
  const { setSettings } = useStore();
  const insets = useSafeAreaInsets();
  const [lang, setLang] = useState<Lang>('fr');
  const [goal, setGoal] = useState(30);
  const t = (k: Parameters<typeof translate>[1]) => translate(lang, k);

  return (
    <View style={{ flex: 1, backgroundColor: C.gold }}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}>
        <View style={s.flag}>
          <View style={{ flex: 1, backgroundColor: C.black }} />
          <View style={{ flex: 1, backgroundColor: C.red }} />
          <View style={{ flex: 1, backgroundColor: C.gold }} />
        </View>
        <Txt w="bold" style={s.brand}>
          Yalla Deutsch
        </Txt>
        <Txt w="semi" style={s.title}>
          {t('onb_title')}
        </Txt>
        <Txt style={s.sub}>{t('onb_sub')}</Txt>

        <View style={s.panel}>
          <Txt w="semi" style={s.label}>
            {t('onb_lang')}
          </Txt>
          <View style={s.row}>
            <Chip label="Français" active={lang === 'fr'} onPress={() => setLang('fr')} />
            <Chip label="العربية" active={lang === 'ar'} onPress={() => setLang('ar')} />
          </View>
          <Txt w="semi" style={[s.label, { marginTop: 18 }]}>
            {t('onb_goal')}
          </Txt>
          <View style={s.row}>
            {GOALS.map((g) => (
              <Chip key={g.xp} label={`${t(g.key)} ${g.xp} XP`} active={goal === g.xp} onPress={() => setGoal(g.xp)} />
            ))}
          </View>
        </View>

        <Btn label="Los geht's!" onPress={() => setSettings({ lang, dailyGoal: goal, onboarded: true })} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 22, gap: 12, flexGrow: 1, justifyContent: 'center' },
  flag: { width: 84, height: 56, borderRadius: 10, overflow: 'hidden', borderWidth: 3, borderColor: C.black },
  brand: { fontSize: 44, lineHeight: 50, color: C.ink, marginTop: 8 },
  title: { fontSize: 22, lineHeight: 28 },
  sub: { color: C.ink, fontSize: 16, marginBottom: 8 },
  panel: { backgroundColor: C.bg, borderRadius: 20, borderWidth: 3, borderColor: C.black, padding: 16, marginBottom: 8 },
  label: { fontSize: 16, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
