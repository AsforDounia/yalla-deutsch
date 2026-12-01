import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertBox } from '../components/AlertBox';
import { Recorder } from '../components/Recorder';
import { Bar, Btn, Card, SpeakBtn, Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import { fullDe, type Art, type Word } from '../data';
import { tr } from '../i18n';
import { buildSteps, checkTyped, dayNum, liveStreak, norm, stepWord, tokenize, type LessonMode, type Step } from '../logic';
import { say, stopSaying } from '../speech';
import { useStore, useT } from '../store';
import { ART_COLOR, C, F } from '../theme';

type Props = { mode: LessonMode; onClose: () => void };
type Feedback = { ok: boolean; correct: string; note?: string };
type Answer = (ok: boolean, correct: string, note?: string) => void;
type StepOf<K extends Step['kind']> = Extract<Step, { kind: K }>;

const ARTICLES: Art[] = ['der', 'die', 'das'];

export default function LessonScreen({ mode, onClose }: Props) {
  const store = useStore();
  const t = useT();
  const insets = useSafeAreaInsets();
  const alert = useAlert();
  const [queue, setQueue] = useState<Step[]>(() => buildSteps(mode, store.progress));
  const [i, setI] = useState(0);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState<{ xp: number } | null>(null);
  const results = useRef<Record<string, boolean>>({});
  const step: Step | undefined = queue[i];
  const inProgress = !finished && queue.length > 0;

  const askQuit = useCallback(() => {
    if (!inProgress) {
      onClose();
      return;
    }
    alert.show({
      type: 'warning',
      title: t('quit_title'),
      message: t('quit_msg'),
      confirmText: t('quit_yes'),
      cancelText: t('cancel'),
      onConfirm: onClose,
    });
  }, [inProgress, onClose, alert, t]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      askQuit();
      return true;
    });
    return () => sub.remove();
  }, [askQuit]);

  useEffect(() => () => stopSaying(), []);

  const answer: Answer = (ok, correct, note) => {
    if (!step || fb) return;
    Keyboard.dismiss();
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    const w = stepWord(step);
    if (w) results.current[w.id] = (results.current[w.id] ?? true) && ok;
    if (!ok) {
      setMistakes((m) => m + 1);
      // Une question ratee revient une fois a la fin de la lecon.
      if (!step.retry) setQueue((q) => [...q, { ...step, retry: true }]);
    }
    setFb({ ok, correct, note });
  };

  const next = () => {
    setFb(null);
    if (i + 1 < queue.length) {
      setI(i + 1);
      return;
    }
    const bonus = mistakes === 0;
    const xp = mode.type === 'review' ? 5 + (bonus ? 3 : 0) : 10 + (bonus ? 5 : 0);
    store.completeLesson({ unitId: mode.type === 'unit' ? mode.unitId : undefined, xp, words: results.current });
    setFinished({ xp });
  };

  if (queue.length === 0) {
    return (
      <View style={[s.screen, s.center, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
        <Ionicons name="checkmark-done-circle" size={72} color={C.green} />
        <Txt w="semi" style={s.doneTitle}>
          Alles gut!
        </Txt>
        <Txt style={s.doneSub}>{t('nothing_review')}</Txt>
        <Btn label="Weiter" onPress={onClose} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  if (finished) {
    const streak = liveStreak(store.progress, dayNum());
    return (
      <View style={[s.screen, s.center, { backgroundColor: C.gold, paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
        <Txt w="bold" style={s.super}>
          Super!
        </Txt>
        <Txt w="semi" style={s.doneTitle}>
          {t('done_title')}
        </Txt>
        <View style={s.stats}>
          <View style={s.stat}>
            <Txt w="bold" style={s.statNum}>
              +{finished.xp}
            </Txt>
            <Txt style={s.statLabel}>XP</Txt>
          </View>
          <View style={s.stat}>
            <Txt w="bold" style={s.statNum}>
              {mistakes}
            </Txt>
            <Txt style={s.statLabel}>{t('done_mistakes')}</Txt>
          </View>
          <View style={s.stat}>
            <Txt w="bold" style={s.statNum}>
              {streak}
            </Txt>
            <Txt style={s.statLabel}>{t('home_streak')}</Txt>
          </View>
        </View>
        <Btn label="Weiter" onPress={onClose} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[s.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={askQuit} hitSlop={10} style={s.x}>
          <Ionicons name="close" size={26} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Bar value={i / queue.length} color={C.green} height={14} />
        </View>
        <Txt w="semi" style={{ fontSize: 14, color: C.sub }}>
          {i + 1}/{queue.length}
        </Txt>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        {step ? <StepView key={i} step={step} onAnswer={answer} onNext={next} locked={!!fb} /> : null}
      </ScrollView>

      {fb ? (
        <View style={[s.fb, { backgroundColor: fb.ok ? C.greenSoft : C.redSoft, paddingBottom: insets.bottom + 14 }]}>
          <View style={s.fbHead}>
            <Ionicons name={fb.ok ? 'checkmark-circle' : 'close-circle'} size={26} color={fb.ok ? C.green : C.red} />
            <Txt w="bold" style={{ fontSize: 20, color: fb.ok ? C.green : C.red }}>
              {fb.ok ? 'Richtig!' : 'Nicht ganz'}
            </Txt>
          </View>
          {!fb.ok ? <Txt style={s.fbLabel}>{t('correct_is')}</Txt> : null}
          <Txt w="semi" style={{ fontSize: 17 }}>
            {fb.correct}
          </Txt>
          {fb.note ? <Txt style={s.fbNote}>{fb.note}</Txt> : null}
          <Btn label="Weiter" kind={fb.ok ? 'green' : 'red'} onPress={next} style={{ marginTop: 12 }} />
        </View>
      ) : null}
      <AlertBox state={alert.state} onClose={alert.close} />
    </KeyboardAvoidingView>
  );
}

type StepProps = { step: Step; onAnswer: Answer; onNext: () => void; locked: boolean };

function StepView({ step, onAnswer, onNext, locked }: StepProps) {
  switch (step.kind) {
    case 'intro':
      return <IntroStep step={step} onNext={onNext} />;
    case 'phrase':
      return <PhraseStep step={step} onNext={onNext} />;
    case 'tip':
      return <TipStep step={step} onNext={onNext} />;
    case 'speak':
      return <SpeakStep step={step} onNext={onNext} />;
    case 'choice':
      return <ChoiceStep step={step} onAnswer={onAnswer} locked={locked} />;
    case 'listen':
      return <ListenStep step={step} onAnswer={onAnswer} locked={locked} />;
    case 'article':
      return <ArticleStep step={step} onAnswer={onAnswer} locked={locked} />;
    case 'type':
      return <TypeStep step={step} onAnswer={onAnswer} locked={locked} />;
    case 'build':
      return <BuildStep step={step} onAnswer={onAnswer} locked={locked} />;
    case 'cloze':
      return <ClozeStep step={step} onAnswer={onAnswer} locked={locked} />;
  }
}

function WordBig({ word, size = 34 }: { word: Word; size?: number }) {
  return (
    <Txt w="bold" style={{ fontSize: size, lineHeight: size * 1.2, textAlign: 'center' }}>
      {word.art ? (
        <Txt w="bold" style={{ fontSize: size, color: ART_COLOR[word.art] }}>
          {word.art + ' '}
        </Txt>
      ) : null}
      {word.de}
    </Txt>
  );
}

const wordLine = (w: Word, lang: 'fr' | 'ar') => `${fullDe(w)} = ${tr(w, lang)}`;

function IntroStep({ step, onNext }: { step: StepOf<'intro'>; onNext: () => void }) {
  const { settings } = useStore();
  const t = useT();
  const de = fullDe(step.word);
  useEffect(() => {
    if (settings.autoSpeak) say(de, settings.slow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('new_word')}
      </Txt>
      <Card style={s.wordCard}>
        <WordBig word={step.word} />
        <View style={s.speakRow}>
          <SpeakBtn text={de} size={56} />
          <SpeakBtn text={de} slow size={56} dark />
        </View>
        <Txt style={s.trans}>{tr(step.word, settings.lang)}</Txt>
      </Card>
      <Btn label="Weiter" onPress={onNext} />
    </View>
  );
}

/** Presente une phrase (texte, audio, traduction) avant tout exercice qui la reutilise. */
function PhraseStep({ step, onNext }: { step: StepOf<'phrase'>; onNext: () => void }) {
  const { settings } = useStore();
  const t = useT();
  const de = step.phrase.de;
  useEffect(() => {
    if (settings.autoSpeak) say(de, settings.slow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('new_phrase')}
      </Txt>
      <Card style={[s.wordCard, { borderColor: C.ink }]}>
        <Txt w="bold" style={s.phrase}>
          {de}
        </Txt>
        <View style={s.speakRow}>
          <SpeakBtn text={de} size={56} />
          <SpeakBtn text={de} slow size={56} dark />
        </View>
        <Txt style={s.trans}>{tr(step.phrase, settings.lang)}</Txt>
      </Card>
      <Btn label="Weiter" onPress={onNext} />
    </View>
  );
}

function TipStep({ step, onNext }: { step: StepOf<'tip'>; onNext: () => void }) {
  const { settings } = useStore();
  const t = useT();
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('grammar')}
      </Txt>
      <Card style={{ borderColor: C.ink, backgroundColor: C.goldSoft }}>
        <Txt w="bold" style={{ fontSize: 22, marginBottom: 8 }}>
          {step.unit.de}
        </Txt>
        <Txt style={{ fontSize: 17, lineHeight: 26 }}>{settings.lang === 'ar' ? step.unit.tipAr : step.unit.tipFr}</Txt>
      </Card>
      <Btn label="Weiter" onPress={onNext} />
    </View>
  );
}

function SpeakStep({ step, onNext }: { step: StepOf<'speak'>; onNext: () => void }) {
  const { settings } = useStore();
  const t = useT();
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('q_speak')}
      </Txt>
      <Card style={s.wordCard}>
        <Txt w="bold" style={s.phrase}>
          {step.phrase.de}
        </Txt>
        <Txt style={s.trans}>{tr(step.phrase, settings.lang)}</Txt>
      </Card>
      <Recorder phrase={step.phrase} />
      <Btn label="Weiter" kind="green" onPress={onNext} />
    </View>
  );
}

function Option({ label, state, onPress, center }: { label: string; state: 'idle' | 'right' | 'wrong' | 'dim'; onPress: () => void; center?: boolean }) {
  const st =
    state === 'right'
      ? { backgroundColor: C.greenSoft, borderColor: C.green }
      : state === 'wrong'
        ? { backgroundColor: C.redSoft, borderColor: C.red }
        : state === 'dim'
          ? { opacity: 0.5 }
          : null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.option, st, pressed && state === 'idle' && { borderColor: C.ink }]}>
      <Txt w="med" style={{ fontSize: 18, textAlign: center ? 'center' : undefined }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function optionState(id: string, rightId: string, picked: string | null): 'idle' | 'right' | 'wrong' | 'dim' {
  if (!picked) return 'idle';
  if (id === rightId) return 'right';
  if (id === picked) return 'wrong';
  return 'dim';
}

function ChoiceStep({ step, onAnswer, locked }: { step: StepOf<'choice'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const de2x = step.dir === 'de2x';
  const de = fullDe(step.word);
  useEffect(() => {
    if (de2x && settings.autoSpeak) say(de, settings.slow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const press = (o: Word) => {
    if (locked || picked) return;
    setPicked(o.id);
    if (!de2x && settings.autoSpeak) say(de, settings.slow);
    onAnswer(o.id === step.word.id, wordLine(step.word, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t(de2x ? 'q_choose_tr' : 'q_choose_de')}
      </Txt>
      <Card style={s.wordCard}>
        {de2x ? <WordBig word={step.word} /> : <Txt w="semi" style={s.phrase}>{tr(step.word, settings.lang)}</Txt>}
        {de2x ? <SpeakBtn text={de} /> : null}
      </Card>
      {step.options.map((o) => (
        <Option
          key={o.id}
          label={de2x ? tr(o, settings.lang) : fullDe(o)}
          state={optionState(o.id, step.word.id, picked)}
          onPress={() => press(o)}
        />
      ))}
    </View>
  );
}

function ListenStep({ step, onAnswer, locked }: { step: StepOf<'listen'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const de = fullDe(step.word);
  useEffect(() => {
    say(de, settings.slow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const press = (o: Word) => {
    if (locked || picked) return;
    setPicked(o.id);
    onAnswer(o.id === step.word.id, wordLine(step.word, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('q_listen')}
      </Txt>
      <View style={s.speakRow}>
        <SpeakBtn text={de} size={84} />
        <SpeakBtn text={de} slow size={56} dark />
      </View>
      {step.options.map((o) => (
        <Option key={o.id} label={fullDe(o)} state={optionState(o.id, step.word.id, picked)} onPress={() => press(o)} />
      ))}
    </View>
  );
}

function ArticleStep({ step, onAnswer, locked }: { step: StepOf<'article'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [picked, setPicked] = useState<Art | null>(null);
  const press = (a: Art) => {
    if (locked || picked) return;
    setPicked(a);
    if (settings.autoSpeak) say(fullDe(step.word), settings.slow);
    onAnswer(a === step.word.art, wordLine(step.word, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('q_article')}
      </Txt>
      <Card style={s.wordCard}>
        <Txt w="bold" style={s.big}>
          {step.word.de}
        </Txt>
        <Txt style={s.trans}>{tr(step.word, settings.lang)}</Txt>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {ARTICLES.map((a) => {
          const reveal = picked !== null;
          const right = a === step.word.art;
          return (
            <Pressable
              key={a}
              accessibilityRole="button"
              onPress={() => press(a)}
              style={[s.artBtn, { backgroundColor: ART_COLOR[a], opacity: reveal && !right ? 0.3 : 1 }]}>
              <Txt w="bold" style={{ fontSize: 24, color: C.white }}>
                {a}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TypeStep({ step, onAnswer, locked }: { step: StepOf<'type'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [text, setText] = useState('');
  const check = () => {
    if (locked || !text.trim()) return;
    if (settings.autoSpeak) say(fullDe(step.word), settings.slow);
    onAnswer(checkTyped(step.word, text), wordLine(step.word, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('q_type')}
      </Txt>
      <Card style={s.wordCard}>
        <Txt w="semi" style={s.phrase}>
          {tr(step.word, settings.lang)}
        </Txt>
      </Card>
      <TextInput
        value={text}
        onChangeText={setText}
        editable={!locked}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Deutsch..."
        placeholderTextColor={C.sub}
        onSubmitEditing={check}
        returnKeyType="done"
        style={s.input}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['ä', 'ö', 'ü', 'ß'].map((ch) => (
          <Pressable key={ch} accessibilityRole="button" onPress={() => !locked && setText((x) => x + ch)} style={s.key}>
            <Txt w="semi" style={{ fontSize: 20 }}>
              {ch}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Btn label="Prüfen" onPress={check} disabled={locked || !text.trim()} />
    </View>
  );
}

function BuildStep({ step, onAnswer, locked }: { step: StepOf<'build'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [chosen, setChosen] = useState<number[]>([]);
  useEffect(() => {
    if (step.audioOnly) say(step.phrase.de, settings.slow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const check = () => {
    if (locked || chosen.length === 0) return;
    const mine = norm(chosen.map((k) => step.tiles[k]).join(' '));
    const target = norm(tokenize(step.phrase.de).join(' '));
    say(step.phrase.de, settings.slow);
    onAnswer(mine === target, step.phrase.de, tr(step.phrase, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t(step.audioOnly ? 'q_build_audio' : 'q_build')}
      </Txt>
      {step.audioOnly ? (
        <View style={s.speakRow}>
          <SpeakBtn text={step.phrase.de} size={84} />
          <SpeakBtn text={step.phrase.de} slow size={56} dark />
        </View>
      ) : (
        <Card style={s.wordCard}>
          <Txt w="semi" style={s.phrase}>
            {tr(step.phrase, settings.lang)}
          </Txt>
        </Card>
      )}
      <View style={s.answerArea}>
        {chosen.map((k) => (
          <Pressable key={k} accessibilityRole="button" onPress={() => !locked && setChosen((c) => c.filter((x) => x !== k))} style={[s.tile, s.tileOn]}>
            <Txt w="med" style={s.tileTxt}>
              {step.tiles[k]}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={s.bank}>
        {step.tiles.map((tile, k) => {
          const used = chosen.includes(k);
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              disabled={used || locked}
              onPress={() => setChosen((c) => [...c, k])}
              style={[s.tile, used && { opacity: 0.15 }]}>
              <Txt w="med" style={s.tileTxt}>
                {tile}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <Btn label="Prüfen" onPress={check} disabled={locked || chosen.length === 0} />
    </View>
  );
}

function ClozeStep({ step, onAnswer, locked }: { step: StepOf<'cloze'>; onAnswer: Answer; locked: boolean }) {
  const { settings } = useStore();
  const t = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const c = step.cloze;
  const [before, after] = c.q.split('___');
  const full = c.q.replace('___', c.answer);
  const press = (o: string) => {
    if (locked || picked) return;
    setPicked(o);
    if (settings.autoSpeak) say(full, settings.slow);
    onAnswer(o === c.answer, full, tr(c, settings.lang));
  };
  return (
    <View style={s.gap}>
      <Txt w="semi" style={s.instr}>
        {t('q_cloze')}
      </Txt>
      <Card style={s.wordCard}>
        <Txt w="semi" style={s.phrase}>
          {before}
          <Txt w="bold" style={{ fontSize: 24, color: picked ? C.green : C.red }}>
            {picked ? c.answer : ' ____ '}
          </Txt>
          {after}
        </Txt>
      </Card>
      {step.options.map((o) => (
        <Option key={o} label={o} center state={optionState(o, c.answer, picked)} onPress={() => press(o)} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 56 },
  x: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 18, paddingBottom: 28 },
  gap: { gap: 12 },
  instr: { fontSize: 20, lineHeight: 26, marginBottom: 2 },
  wordCard: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  big: { fontSize: 38, lineHeight: 46, textAlign: 'center' },
  phrase: { fontSize: 24, lineHeight: 32, textAlign: 'center' },
  trans: { fontSize: 19, color: C.sub, textAlign: 'center' },
  speakRow: { flexDirection: 'row', gap: 14, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  option: { minHeight: 56, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: C.card },
  artBtn: { flex: 1, height: 72, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, paddingHorizontal: 16, fontSize: 20, fontFamily: F.med, color: C.ink },
  key: { width: 48, height: 48, borderRadius: 12, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  answerArea: { minHeight: 112, borderRadius: 16, borderWidth: 2, borderColor: C.line, borderStyle: 'dashed', padding: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignContent: 'flex-start' },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tile: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: C.line, backgroundColor: C.card },
  tileOn: { borderColor: C.ink, backgroundColor: C.goldSoft },
  tileTxt: { fontSize: 18 },
  fb: { paddingHorizontal: 18, paddingTop: 14, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  fbHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  fbLabel: { fontSize: 13, color: C.sub },
  fbNote: { fontSize: 15, color: C.sub, marginTop: 2 },
  super: { fontSize: 64, lineHeight: 72 },
  doneTitle: { fontSize: 24, textAlign: 'center' },
  doneSub: { fontSize: 16, color: C.sub, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginVertical: 10 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 16, borderWidth: 2, borderColor: C.ink, paddingVertical: 14, alignItems: 'center' },
  statNum: { fontSize: 28 },
  statLabel: { fontSize: 13, color: C.sub, textAlign: 'center' },
});
