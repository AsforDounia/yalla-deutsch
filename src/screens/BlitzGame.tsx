import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameLocked, GameOver, GameShell } from '../components/GameShell';
import { Bar, Txt } from '../components/ui';
import { fullDe, type Word } from '../data';
import { tr } from '../i18n';
import { learnedWords, shuffle } from '../logic';
import { say } from '../speech';
import { useStore, useT } from '../store';
import { C } from '../theme';

const SECONDS = 45;
export const MIN_WORDS = 4;

type Card = { word: Word; shown: Word };

/** Tire une carte : le mot allemand avec sa vraie traduction (1 fois sur 2) ou celle d'un autre mot appris. */
function draw(pool: Word[], previous?: Word): Card {
  const candidates = pool.filter((w) => w.id !== previous?.id);
  const word = candidates[Math.floor(Math.random() * candidates.length)];
  if (Math.random() < 0.5) return { word, shown: word };
  const others = pool.filter((w) => w.id !== word.id);
  return { word, shown: others[Math.floor(Math.random() * others.length)] };
}

/** Jeu de vitesse : la traduction affichee est-elle la bonne ? Mots deja appris uniquement. */
export default function BlitzGame({ onClose }: { onClose: () => void }) {
  const { progress, settings, finishGame } = useStore();
  const t = useT();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pool = useMemo(() => shuffle(learnedWords(progress)), []);
  const locked = pool.length < MIN_WORDS;
  const [card, setCard] = useState<Card | null>(() => (locked ? null : draw(pool)));
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [reveal, setReveal] = useState(false);
  const [round, setRound] = useState(0);
  const saved = useRef(false);
  const [best, setBest] = useState(progress.bestBlitz ?? 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const over = left <= 0;

  useEffect(() => {
    if (over || locked) return;
    const id = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [over, locked, round]);

  useEffect(() => {
    if (!over || saved.current) return;
    saved.current = true;
    finishGame(Math.min(15, 3 + Math.floor(score / 3)), { key: 'bestBlitz', score });
  }, [over, score, finishGame]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (locked || !card) {
    return (
      <GameShell title="Blitz" onClose={onClose}>
        <GameLocked message={t('game_locked')} onClose={onClose} />
      </GameShell>
    );
  }

  const isRight = card.shown.id === card.word.id;

  const press = (answer: boolean) => {
    if (over || reveal) return;
    const ok = answer === isRight;
    Haptics.impactAsync(ok ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    if (ok) {
      setScore((x) => x + 1);
      setCard(draw(pool, card.word));
      return;
    }
    // Erreur : on montre la vraie traduction un court instant.
    setReveal(true);
    if (settings.autoSpeak) say(fullDe(card.word), settings.slow);
    timer.current = setTimeout(() => {
      setReveal(false);
      setCard(draw(pool, card.word));
    }, 900);
  };

  const again = () => {
    setBest((b) => Math.max(b, score));
    saved.current = false;
    setScore(0);
    setCard(draw(pool, card.word));
    setLeft(SECONDS);
    setRound((r) => r + 1);
  };

  return (
    <GameShell
      title="Blitz"
      onClose={onClose}
      right={
        <Txt w="bold" style={s.clock}>
          {Math.max(0, left)}
        </Txt>
      }>
      <View style={{ paddingHorizontal: 16 }}>
        <Bar value={left / SECONDS} color={C.gold} height={10} />
      </View>
      {over ? (
        <GameOver
          title={t('time_up')}
          score={String(score)}
          sub={`${t('best')} : ${Math.max(best, score)}`}
          onAgain={again}
          onClose={onClose}
        />
      ) : (
        <View style={s.center}>
          <Txt w="bold" style={{ fontSize: 22, color: C.gold }}>
            {score}
          </Txt>
          <View style={s.card}>
            <Txt w="bold" style={s.word}>
              {fullDe(card.word)}
            </Txt>
            <Txt w="semi" style={[s.shown, reveal && { color: C.green }]}>
              {tr(reveal ? card.word : card.shown, settings.lang)}
            </Txt>
          </View>
          <View style={s.row}>
            <Pressable accessibilityRole="button" onPress={() => press(false)} style={[s.btn, { backgroundColor: C.red }]}>
              <Txt w="bold" style={s.btnTxt}>
                Falsch
              </Txt>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => press(true)} style={[s.btn, { backgroundColor: C.green }]}>
              <Txt w="bold" style={s.btnTxt}>
                Richtig
              </Txt>
            </Pressable>
          </View>
        </View>
      )}
    </GameShell>
  );
}

const s = StyleSheet.create({
  clock: { fontSize: 20, color: C.gold, width: 40, textAlign: 'right' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 14 },
  card: { alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 24, paddingVertical: 32, paddingHorizontal: 16, gap: 14 },
  word: { fontSize: 34, lineHeight: 42, textAlign: 'center' },
  shown: { fontSize: 24, lineHeight: 32, textAlign: 'center', color: C.sub },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  btn: { flex: 1, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontSize: 24, color: C.white },
});
