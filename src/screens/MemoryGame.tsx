import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameLocked, GameOver, GameShell } from '../components/GameShell';
import { Txt } from '../components/ui';
import { fullDe } from '../data';
import { tr } from '../i18n';
import { learnedWords, pick, shuffle } from '../logic';
import { say } from '../speech';
import { useStore, useT } from '../store';
import { C } from '../theme';

const PAIRS = 6;
const XP = 6;

type CardT = { key: string; wordId: string; text: string; german: boolean };

/** Jeu des paires : retourner deux cartes, le mot allemand et sa traduction. Mots deja appris uniquement. */
export default function MemoryGame({ onClose }: { onClose: () => void }) {
  const { progress, settings, finishGame } = useStore();
  const t = useT();
  const [round, setRound] = useState(0);
  const cards = useMemo<CardT[]>(() => {
    const words = pick(learnedWords(progress), PAIRS);
    return shuffle(
      words.flatMap((w) => [
        { key: `${w.id}-de`, wordId: w.id, text: fullDe(w), german: true },
        { key: `${w.id}-x`, wordId: w.id, text: tr(w, settings.lang), german: false },
      ]),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);
  const pairs = cards.length / 2;
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = useRef(false);
  const done = pairs > 0 && matched.length === pairs;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!done || saved.current) return;
    saved.current = true;
    finishGame(XP);
  }, [done, finishGame]);

  if (pairs < 4) {
    return (
      <GameShell title="Paare" onClose={onClose}>
        <GameLocked message={t('game_locked')} onClose={onClose} />
      </GameShell>
    );
  }

  const flip = (i: number) => {
    const c = cards[i];
    if (busy.current || open.includes(i) || matched.includes(c.wordId)) return;
    if (c.german && settings.autoSpeak) say(c.text, settings.slow);
    if (open.length === 0) {
      setOpen([i]);
      return;
    }
    const first = cards[open[0]];
    setMoves((m) => m + 1);
    if (first.wordId === c.wordId) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setMatched((m) => [...m, c.wordId]);
      setOpen([]);
      return;
    }
    // Pas une paire : on laisse voir les deux cartes un instant puis on les retourne.
    busy.current = true;
    setOpen([open[0], i]);
    timer.current = setTimeout(() => {
      setOpen([]);
      busy.current = false;
    }, 900);
  };

  const again = () => {
    saved.current = false;
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setRound((r) => r + 1);
  };

  return (
    <GameShell
      title="Paare"
      onClose={onClose}
      right={
        <Txt w="semi" style={{ fontSize: 16, color: C.gold }}>
          {moves} {t('moves')}
        </Txt>
      }>
      {done ? (
        <GameOver title="Geschafft!" score={String(moves)} sub={t('moves')} onAgain={again} onClose={onClose} />
      ) : (
        <View style={s.grid}>
          {cards.map((c, i) => {
            const isMatched = matched.includes(c.wordId);
            const faceUp = isMatched || open.includes(i);
            return (
              <Pressable
                key={c.key}
                accessibilityRole="button"
                accessibilityLabel={faceUp ? c.text : `Karte ${i + 1}`}
                onPress={() => flip(i)}
                style={[s.card, faceUp ? s.up : s.down, isMatched && s.matched]}>
                {faceUp ? (
                  <Txt w={c.german ? 'semi' : 'reg'} style={s.cardTxt} numberOfLines={3} adjustsFontSizeToFit>
                    {c.text}
                  </Txt>
                ) : (
                  <Txt w="bold" style={s.back}>
                    ?
                  </Txt>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </GameShell>
  );
}

const s = StyleSheet.create({
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 16, alignContent: 'center', justifyContent: 'center' },
  card: { width: '30%', aspectRatio: 0.95, borderRadius: 16, alignItems: 'center', justifyContent: 'center', padding: 6, borderWidth: 2 },
  down: { backgroundColor: C.gold, borderColor: C.gold },
  up: { backgroundColor: C.bg, borderColor: C.bg },
  matched: { backgroundColor: C.greenSoft, borderColor: C.green, opacity: 0.75 },
  cardTxt: { fontSize: 16, lineHeight: 21, textAlign: 'center' },
  back: { fontSize: 34, color: C.ink },
});
