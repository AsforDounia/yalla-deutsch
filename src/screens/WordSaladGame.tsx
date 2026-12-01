import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameLocked, GameOver, GameShell } from '../components/GameShell';
import { Btn, Txt } from '../components/ui';
import { fullDe, type Word } from '../data';
import { tr } from '../i18n';
import { learnedWords, pick, shuffle } from '../logic';
import { say } from '../speech';
import { useStore, useT } from '../store';
import { ART_COLOR, C } from '../theme';

const ROUNDS = 8;
export const SALAD_OK = (w: Word) => /^[A-Za-zÄÖÜäöüß]{3,12}$/.test(w.de);

/** Melange les lettres d'un mot en evitant de retomber sur le mot lui-meme. */
function scramble(word: string): string[] {
  const letters = word.split('');
  for (let k = 0; k < 6; k++) {
    const mixed = shuffle(letters);
    if (mixed.join('') !== word) return mixed;
  }
  return letters.reverse();
}

/** Jeu d'orthographe : remettre les lettres d'un mot deja appris dans le bon ordre. */
export default function WordSaladGame({ onClose }: { onClose: () => void }) {
  const { progress, settings, finishGame } = useStore();
  const t = useT();
  const [round, setRound] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => pick(learnedWords(progress).filter(SALAD_OK), ROUNDS), [round]);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [chosen, setChosen] = useState<number[]>([]);
  const [status, setStatus] = useState<'play' | 'right' | 'wrong' | 'shown'>('play');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = useRef(false);
  const word: Word | undefined = words[n];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const letters = useMemo(() => (word ? scramble(word.de) : []), [word?.id, round]);
  const done = words.length > 0 && n >= words.length;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!done || saved.current) return;
    saved.current = true;
    finishGame(Math.max(2, score));
  }, [done, score, finishGame]);

  if (words.length < 4) {
    return (
      <GameShell title="Wortsalat" onClose={onClose}>
        <GameLocked message={t('game_locked')} onClose={onClose} />
      </GameShell>
    );
  }

  const next = () => {
    setChosen([]);
    setStatus('play');
    setN((x) => x + 1);
  };

  const tap = (i: number) => {
    if (!word || status !== 'play' || chosen.includes(i)) return;
    const now = [...chosen, i];
    setChosen(now);
    if (now.length < letters.length) return;
    const ok = now.map((k) => letters[k]).join('') === word.de;
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (ok) {
      setStatus('right');
      setScore((x) => x + 1);
      say(fullDe(word), settings.slow);
      timer.current = setTimeout(next, 900);
    } else {
      setStatus('wrong');
      timer.current = setTimeout(() => {
        setChosen([]);
        setStatus('play');
      }, 700);
    }
  };

  const show = () => {
    if (!word || status !== 'play') return;
    setStatus('shown');
    say(fullDe(word), settings.slow);
  };

  const again = () => {
    saved.current = false;
    setN(0);
    setScore(0);
    setChosen([]);
    setStatus('play');
    setRound((r) => r + 1);
  };

  const slotColor = status === 'right' ? C.green : status === 'wrong' ? C.red : C.gold;

  return (
    <GameShell
      title="Wortsalat"
      onClose={onClose}
      right={
        <Txt w="semi" style={{ fontSize: 16, color: C.gold }}>
          {Math.min(n + 1, words.length)}/{words.length}
        </Txt>
      }>
      {done || !word ? (
        <GameOver title="Geschafft!" score={`${score}/${words.length}`} onAgain={again} onClose={onClose} />
      ) : (
        <View style={s.center}>
          <View style={s.prompt}>
            <Txt w="semi" style={s.meaning}>
              {tr(word, settings.lang)}
            </Txt>
            {word.art ? (
              <Txt w="bold" style={{ fontSize: 20, color: ART_COLOR[word.art] }}>
                {word.art}
              </Txt>
            ) : null}
          </View>

          {status === 'shown' ? (
            <Txt w="bold" style={s.answer}>
              {word.de}
            </Txt>
          ) : (
            <View style={s.slots}>
              {letters.map((_, k) => (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityLabel={`Feld ${k + 1}`}
                  onPress={() => status === 'play' && k === chosen.length - 1 && setChosen((c) => c.slice(0, -1))}
                  style={[s.slot, { borderColor: slotColor }]}>
                  <Txt w="bold" style={s.slotTxt}>
                    {chosen[k] !== undefined ? letters[chosen[k]] : ''}
                  </Txt>
                </Pressable>
              ))}
            </View>
          )}

          <View style={s.bank}>
            {letters.map((ch, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Buchstabe ${ch}`}
                disabled={chosen.includes(i) || status !== 'play'}
                onPress={() => tap(i)}
                style={[s.letter, chosen.includes(i) && { opacity: 0.15 }]}>
                <Txt w="bold" style={s.letterTxt}>
                  {ch}
                </Txt>
              </Pressable>
            ))}
          </View>

          {status === 'shown' ? (
            <Btn kind="gold" label="Weiter" onPress={next} style={{ alignSelf: 'stretch' }} />
          ) : (
            <Btn kind="ghost" small label={t('show_answer')} onPress={show} disabled={status !== 'play'} />
          )}
        </View>
      )}
    </GameShell>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 22 },
  prompt: { alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 22, paddingVertical: 24, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  meaning: { fontSize: 26, lineHeight: 34, textAlign: 'center' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  slot: { width: 34, height: 46, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  slotTxt: { fontSize: 26, color: C.white },
  answer: { fontSize: 36, color: C.gold },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  letter: { width: 48, height: 52, borderRadius: 12, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  letterTxt: { fontSize: 24, color: C.ink },
});
