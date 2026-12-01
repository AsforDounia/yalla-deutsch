import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AiError, askTeacher, germanPart, teacherPrompt, type Msg } from '../ai';
import { AlertBox } from '../components/AlertBox';
import { Btn, Chip, SpeakBtn, Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import { fullDe } from '../data';
import { currentUnit, learnedWords } from '../logic';
import { getApiKey, useStore, useT } from '../store';
import { C, F } from '../theme';

const CHAT_KEY = 'yd.chat.v1';

const SCENES = [
  { de: 'Sich vorstellen', msg: 'Hallo! Ich möchte üben, mich vorzustellen.' },
  { de: 'Im Café', msg: 'Spielen wir eine Szene: Ich bin im Café und du bist der Kellner.' },
  { de: 'Vorstellungsgespräch', msg: 'Spielen wir ein Vorstellungsgespräch für eine Stelle als Entwicklerin.' },
  { de: 'Beim Arzt', msg: 'Spielen wir eine Szene: Ich bin beim Arzt.' },
  { de: 'Wohnung suchen', msg: 'Spielen wir eine Szene: Ich suche eine Wohnung und du bist der Vermieter.' },
  { de: 'Quiz', msg: 'Mach bitte ein kleines Quiz mit mir über die Wörter aus meiner Lektion.' },
];

/** Onglet Lehrer : discussion avec le professeur IA (seule partie qui a besoin d'Internet). */
export default function TeacherScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { settings, progress, setSettings } = useStore();
  const t = useT();
  const alert = useAlert();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiKey, setKey] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const loaded = useRef(false);

  const unit = currentUnit(progress);
  const system = teacherPrompt(settings.lang, unit.level, unit.de, learnedWords(progress).map(fullDe));
  const model = settings.provider === 'gemini' ? settings.geminiModel : settings.claudeModel;

  useEffect(() => {
    AsyncStorage.getItem(CHAT_KEY)
      .then((raw) => {
        if (raw) setMsgs(JSON.parse(raw) as Msg[]);
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
      });
  }, []);

  useEffect(() => {
    getApiKey(settings.provider).then(setKey);
  }, [settings.provider]);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-40))).catch(() => {});
  }, [msgs]);

  const send = async (raw: string) => {
    const content = raw.trim();
    if (!content || loading) return;
    if (!apiKey) {
      alert.show({ type: 'info', title: t('set_ai'), message: t('teacher_need_key'), confirmText: t('add_key'), cancelText: t('close'), onConfirm: onOpenSettings });
      return;
    }
    const before = msgs;
    const next: Msg[] = [...before, { role: 'user', text: content }];
    setMsgs(next);
    setText('');
    setLoading(true);
    try {
      const r = await askTeacher({ provider: settings.provider, key: apiKey, model }, system, next);
      if (settings.provider === 'gemini' && r.model !== model) setSettings({ geminiModel: r.model });
      setMsgs([...next, { role: 'assistant', text: r.text }]);
    } catch (e) {
      setMsgs(before);
      setText(content);
      const message = e instanceof AiError && e.kind !== 'network' ? e.message : t('net_error');
      alert.show({ type: 'error', title: t('error'), message, confirmText: t('ok') });
    } finally {
      setLoading(false);
    }
  };

  const openClaude = async () => {
    const prompt = `${system}\n\nStart now: greet me in German and ask your first question.`;
    try {
      await Clipboard.setStringAsync(prompt);
      await Linking.openURL(`https://claude.ai/new?q=${encodeURIComponent(prompt)}`);
    } catch {}
    alert.show({ type: 'info', title: t('open_claude'), message: t('open_claude_hint'), confirmText: t('ok') });
  };

  const clear = () =>
    alert.show({
      type: 'warning',
      title: t('clear_chat'),
      message: t('clear_chat_msg'),
      confirmText: t('delete'),
      cancelText: t('cancel'),
      onConfirm: () => setMsgs([]),
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Txt w="bold" style={s.title}>
            Lehrer
          </Txt>
          <Txt style={{ fontSize: 13 }}>
            {settings.provider === 'gemini' ? 'Gemini' : 'Claude'} · {unit.level} {unit.de}
          </Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('open_claude')} onPress={openClaude} style={s.headBtn}>
          <Ionicons name="open-outline" size={18} color={C.gold} />
          <Txt w="semi" style={{ color: C.gold, fontSize: 14 }}>
            Claude
          </Txt>
        </Pressable>
        {msgs.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('clear_chat')} onPress={clear} hitSlop={8} style={s.icon}>
            <Ionicons name="trash-outline" size={22} color={C.ink} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {msgs.length === 0 ? (
          <View style={{ gap: 12 }}>
            <Txt style={{ fontSize: 16, lineHeight: 24, color: C.sub }}>{apiKey === '' ? t('teacher_need_key') : t('teacher_empty')}</Txt>
            {apiKey === '' ? (
              <View style={{ gap: 10 }}>
                <Btn label={t('add_key')} icon="key" onPress={onOpenSettings} />
                <Btn kind="ghost" label={t('open_claude')} icon="open-outline" onPress={openClaude} />
              </View>
            ) : (
              <View style={s.scenes}>
                {SCENES.map((sc) => (
                  <Chip key={sc.de} label={sc.de} onPress={() => send(sc.msg)} />
                ))}
              </View>
            )}
          </View>
        ) : null}
        {msgs.map((m, k) =>
          m.role === 'user' ? (
            <View key={k} style={[s.bubble, s.me]}>
              <Txt style={{ color: C.white, fontSize: 16, lineHeight: 23 }}>{m.text}</Txt>
            </View>
          ) : (
            <View key={k} style={[s.bubble, s.bot]}>
              <Txt style={{ fontSize: 16, lineHeight: 24 }}>{m.text}</Txt>
              <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
                <SpeakBtn text={germanPart(m.text)} size={36} />
              </View>
            </View>
          ),
        )}
        {loading ? <ActivityIndicator color={C.ink} style={{ alignSelf: 'flex-start', margin: 8 }} /> : null}
      </ScrollView>

      <View style={s.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('type_msg')}
          placeholderTextColor={C.sub}
          multiline
          style={s.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Senden"
          onPress={() => send(text)}
          disabled={loading || !text.trim()}
          style={[s.send, { opacity: loading || !text.trim() ? 0.4 : 1 }]}>
          <Ionicons name="arrow-up" size={24} color={C.gold} />
        </Pressable>
      </View>
      <AlertBox state={alert.state} onClose={alert.close} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, backgroundColor: C.gold, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  title: { fontSize: 34, lineHeight: 40 },
  headBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.black },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, gap: 10, paddingBottom: 20 },
  scenes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bubble: { maxWidth: '88%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  me: { alignSelf: 'flex-end', backgroundColor: C.black, borderBottomRightRadius: 6 },
  bot: { alignSelf: 'flex-start', backgroundColor: C.card, borderWidth: 2, borderColor: C.line, borderBottomLeftRadius: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 2, borderTopColor: C.line, backgroundColor: C.bg },
  input: { flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontFamily: F.reg, color: C.ink },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
});
