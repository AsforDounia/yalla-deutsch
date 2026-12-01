import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { AiError, listGeminiModels } from '../ai';
import { AlertBox } from '../components/AlertBox';
import { Btn, Card, Chip, Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import { learnedWords } from '../logic';
import { hasGermanVoice, say } from '../speech';
import { getApiKey, setApiKey, useStore, useT, type Provider } from '../store';
import { C, F } from '../theme';
import { GOALS } from './Onboarding';

/** Onglet Profil : statistiques et reglages. */
export default function SettingsScreen() {
  const { settings, progress, setSettings, resetProgress } = useStore();
  const t = useT();
  const alert = useAlert();
  const [voice, setVoice] = useState<boolean | null>(null);
  const [keys, setKeys] = useState<Record<Provider, string>>({ gemini: '', claude: '' });
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const p = settings.provider;
  const learned = learnedWords(progress).length;

  useEffect(() => {
    hasGermanVoice().then(setVoice);
    Promise.all([getApiKey('gemini'), getApiKey('claude')]).then(([gemini, claude]) => setKeys({ gemini, claude }));
  }, []);

  const testVoice = async () => {
    say('Guten Tag! Ich lerne Deutsch.', settings.slow);
    setVoice(await hasGermanVoice());
  };

  const saveKey = async () => {
    try {
      await setApiKey(p, keys[p]);
      alert.show({ type: 'success', title: t('saved'), message: t('saved_msg'), confirmText: t('ok') });
    } catch {
      alert.show({ type: 'error', title: t('error'), confirmText: t('ok') });
    }
  };

  const findModels = async () => {
    if (!keys.gemini.trim()) return;
    setBusy(true);
    try {
      setModels(await listGeminiModels(keys.gemini.trim()));
    } catch (e) {
      const message = e instanceof AiError && e.kind !== 'network' ? e.message : t('net_error');
      alert.show({ type: 'error', title: t('error'), message, confirmText: t('ok') });
    } finally {
      setBusy(false);
    }
  };

  const askReset = () =>
    alert.show({
      type: 'error',
      title: t('reset'),
      message: t('reset_msg'),
      confirmText: t('reset_yes'),
      cancelText: t('cancel'),
      isDismissable: false,
      onConfirm: resetProgress,
    });

  const modelKey = p === 'gemini' ? 'geminiModel' : 'claudeModel';

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <Txt w="bold" style={s.title}>
          Profil
        </Txt>
      </View>
      <ScrollView contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
        <Card>
          <Txt w="semi" style={s.h}>
            {t('stats')}
          </Txt>
          <View style={s.grid}>
            {[
              [progress.xp, t('stat_xp')],
              [progress.lessons, t('stat_lessons')],
              [learned, t('stat_words')],
              [progress.bestArticle, t('stat_best')],
            ].map(([n, label]) => (
              <View key={String(label)} style={s.stat}>
                <Txt w="bold" style={{ fontSize: 26 }}>
                  {n}
                </Txt>
                <Txt style={{ fontSize: 13, color: C.sub }}>{label}</Txt>
              </View>
            ))}
          </View>
        </Card>

        <Card>
          <Txt w="semi" style={s.h}>
            {t('set_lang')}
          </Txt>
          <View style={s.row}>
            <Chip label="Français" active={settings.lang === 'fr'} onPress={() => setSettings({ lang: 'fr' })} />
            <Chip label="العربية" active={settings.lang === 'ar'} onPress={() => setSettings({ lang: 'ar' })} />
          </View>
          <Txt w="semi" style={[s.h, { marginTop: 16 }]}>
            {t('set_goal')}
          </Txt>
          <View style={s.row}>
            {GOALS.map((g) => (
              <Chip key={g.xp} label={`${t(g.key)} ${g.xp} XP`} active={settings.dailyGoal === g.xp} onPress={() => setSettings({ dailyGoal: g.xp })} />
            ))}
          </View>
        </Card>

        <Card>
          <Txt w="semi" style={s.h}>
            {t('set_voice')}
          </Txt>
          <Txt style={[s.note, voice === false && { color: C.red }]}>
            {voice === true ? t('voice_ok') : voice === false ? t('voice_missing') : t('voice_unknown')}
          </Txt>
          <Btn small kind="gold" icon="volume-high" label={t('voice_test')} onPress={testVoice} style={{ marginTop: 10 }} />
          <View style={s.switchRow}>
            <Txt style={{ flex: 1 }}>{t('set_slow')}</Txt>
            <Switch value={settings.slow} onValueChange={(v) => setSettings({ slow: v })} trackColor={{ true: C.green, false: C.line }} />
          </View>
          <View style={s.switchRow}>
            <Txt style={{ flex: 1 }}>{t('set_auto')}</Txt>
            <Switch value={settings.autoSpeak} onValueChange={(v) => setSettings({ autoSpeak: v })} trackColor={{ true: C.green, false: C.line }} />
          </View>
        </Card>

        <Card>
          <Txt w="semi" style={s.h}>
            {t('set_ai')}
          </Txt>
          <View style={s.row}>
            <Chip label="Gemini" active={p === 'gemini'} onPress={() => setSettings({ provider: 'gemini' })} />
            <Chip label="Claude" active={p === 'claude'} onPress={() => setSettings({ provider: 'claude' })} />
          </View>
          <Txt w="med" style={s.label}>
            {t(p === 'gemini' ? 'key_gemini' : 'key_claude')}
          </Txt>
          <TextInput
            value={keys[p]}
            onChangeText={(v) => setKeys((k) => ({ ...k, [p]: v }))}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="API key"
            placeholderTextColor={C.sub}
            style={s.input}
          />
          <Txt style={s.note}>{t(p === 'gemini' ? 'key_help_gemini' : 'key_help_claude')}</Txt>
          <Btn small label={t('save')} icon="save-outline" onPress={saveKey} style={{ marginTop: 10 }} />
          <Txt w="med" style={s.label}>
            {t('model')}
          </Txt>
          <TextInput
            value={settings[modelKey]}
            onChangeText={(v) => setSettings({ [modelKey]: v.trim() })}
            autoCapitalize="none"
            autoCorrect={false}
            style={s.input}
          />
          {p === 'gemini' ? (
            <>
              <Btn small kind="ghost" icon="search" label={t('find_models')} onPress={findModels} disabled={busy || !keys.gemini.trim()} style={{ marginTop: 10 }} />
              {models.length > 0 ? (
                <View style={[s.row, { marginTop: 10 }]}>
                  {models.map((m) => (
                    <Chip key={m} label={m} active={m === settings.geminiModel} onPress={() => setSettings({ geminiModel: m })} />
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
        </Card>

        <Card>
          <View style={[s.switchRow, { marginTop: 0 }]}>
            <Txt style={{ flex: 1 }}>{t('set_unlock')}</Txt>
            <Switch value={settings.unlockAll} onValueChange={(v) => setSettings({ unlockAll: v })} trackColor={{ true: C.green, false: C.line }} />
          </View>
          <Btn small kind="ghost" icon="trash-outline" label={t('reset')} onPress={askReset} style={{ marginTop: 14 }} />
        </Card>

        <Txt style={[s.note, { textAlign: 'center' }]}>{t('offline_note')}</Txt>
        <Txt style={[s.note, { textAlign: 'center' }]}>Yalla Deutsch 1.1.0</Txt>
      </ScrollView>
      <AlertBox state={alert.state} onClose={alert.close} />
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, backgroundColor: C.gold, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  title: { fontSize: 34, lineHeight: 40 },
  list: { padding: 16, gap: 12, paddingBottom: 28 },
  h: { fontSize: 18, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '47%', flexGrow: 1, backgroundColor: C.bg, borderRadius: 14, padding: 12 },
  note: { fontSize: 13, lineHeight: 19, color: C.sub, marginTop: 6 },
  label: { fontSize: 15, marginTop: 16, marginBottom: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, minHeight: 44 },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 2, borderColor: C.line, backgroundColor: C.bg, paddingHorizontal: 14, fontSize: 16, fontFamily: F.reg, color: C.ink },
});
