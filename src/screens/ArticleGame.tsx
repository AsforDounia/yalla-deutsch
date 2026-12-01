import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameLocked, GameOver, GameShell } from '../components/GameShell';
import { Bar, Txt } from '../components/ui';
import type { Art, Word } from '../data';
import { tr } from '../i18n';
import { learnedWords, shuffle } from '../logic';
import { useStore, useT } from '../store';
import { ART_COLOR, C } from '../theme';

const SECONDS = 45;
const ARTICLES: Art[] = ['der', 'die', 'das'];
export const MIN_NOUNS = 4;

/** Jeu de vitesse : trouver l'article des noms deja appris avant la fin du temps. */
export default function ArticleGame({ onClose }: { onClose: () => void }) {
  const { progress, settings, finishGame } = useStore();
  const t = useT();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pool = useMemo(() => shuffle(learnedWords(progress).filter((w) => w.art)), []);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [flash, setFlash] = useState<Art | null>(null);
  const [round, setRound] = useState(0);
  const saved = useRef(false);
  const [best, setBest] = useState(progress.bestArticle);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = pool.length < MIN_NOUNS;
  const over = left <= 0;

  useEffect(() => {
    if (over || locked) return;
    const id = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [over, locked, round]);

  useEffect(() => {
    if (!over || saved.current) return;
    saved.current = true;
    finishGame(Math.min(15, 3 + Math.floor(score / 3)), { key: 'bestArticle', score });
  }, [over, score, finishGame]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (locked) {
    return (
      <GameShell title="der die das" onClose={onClose}>
        <GameLocked message={t('game_locked_nouns')} onClose={onClose} />
      </GameShell>
    );
  }

  const word: Word = pool[n % pool.length];

  const press = (a: Art) => {
    if (over || flash) return;
    const ok = a === word.art;
    Haptics.impactAsync(ok ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    if (ok) {
      setScore((x) => x + 1);
      setN((x) => x + 1);
      return;
    }
    // Erreur : on montre le bon article un court instant.
    setFlash(word.art ?? null);
    timer.current = setTimeout(() => {
      setFlash(null);
      setN((x) => x + 1);
    }, 700);
  };

  const again = () => {
    setBest((b) => Math.max(b, score));
    saved.current = false;
    setScore(0);
    setN((x) => x + 1);
    setLeft(SECONDS);
    setRound((r) => r + 1);
  };

  return (
    <GameShell
      title="der die das"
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
            <Txt w="bold" style={[s.word, flash ? { color: ART_COLOR[flash] } : null]}>
              {flash ? `${flash} ${word.de}` : word.de}
            </Txt>
            <Txt style={{ fontSize: 18, color: C.sub, textAlign: 'center' }}>{tr(word, settings.lang)}</Txt>
          </View>
          <View style={s.row}>
            {ARTICLES.map((a) => (
              <Pressable key={a} accessibilityRole="button" onPress={() => press(a)} style={[s.art, { backgroundColor: ART_COLOR[a] }]}>
                <Txt w="bold" style={{ fontSize: 26, color: C.white }}>
                  {a}
                </Txt>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </GameShell>
  );
}

const s = StyleSheet.create({
  clock: { fontSize: 20, color: C.gold, width: 40, textAlign: 'right' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 14 },
  card: { alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 24, paddingVertical: 36, paddingHorizontal: 16, gap: 8 },
  word: { fontSize: 38, lineHeight: 46, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  art: { flex: 1, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
