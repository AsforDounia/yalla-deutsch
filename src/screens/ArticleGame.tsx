import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bar, Btn, Txt } from '../components/ui';
import { UNITS, type Art, type Word } from '../data';
import { tr } from '../i18n';
import { isUnlocked, shuffle } from '../logic';
import { useStore, useT } from '../store';
import { ART_COLOR, C } from '../theme';

const SECONDS = 45;
const ARTICLES: Art[] = ['der', 'die', 'das'];

/** Jeu de vitesse : trouver l'article de chaque nom avant la fin du temps. */
export default function ArticleGame({ onClose }: { onClose: () => void }) {
  const { progress, settings, finishArticleGame } = useStore();
  const t = useT();
  const insets = useSafeAreaInsets();
  const pool = useMemo(() => {
    const open = UNITS.filter((_, i) => isUnlocked(i, progress, settings.unlockAll));
    const nouns = open.flatMap((u) => u.words).filter((w) => w.art);
    const all = nouns.length >= 8 ? nouns : UNITS.slice(0, 4).flatMap((u) => u.words).filter((w) => w.art);
    return shuffle(all);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [flash, setFlash] = useState<Art | null>(null);
  const [round, setRound] = useState(0);
  const saved = useRef(false);
  const best = useRef(progress.bestArticle);
  const over = left <= 0;
  const word: Word = pool[n % pool.length];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  useEffect(() => {
    if (over) return;
    const id = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(id);
  }, [over, round]);

  useEffect(() => {
    if (!over || saved.current) return;
    saved.current = true;
    finishArticleGame(score, Math.min(15, 3 + Math.floor(score / 3)));
  }, [over, score, finishArticleGame]);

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
    setTimeout(() => {
      setFlash(null);
      setN((x) => x + 1);
    }, 700);
  };

  const again = () => {
    best.current = Math.max(best.current, score);
    saved.current = false;
    setScore(0);
    setN((x) => x + 1);
    setLeft(SECONDS);
    setRound((r) => r + 1);
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={onClose} hitSlop={10} style={s.x}>
          <Ionicons name="close" size={26} color={C.gold} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Bar value={left / SECONDS} color={C.gold} height={14} />
        </View>
        <Txt w="bold" style={{ fontSize: 18, color: C.gold, width: 34, textAlign: 'right' }}>
          {Math.max(0, left)}
        </Txt>
      </View>

      {over ? (
        <View style={s.center}>
          <Txt w="bold" style={s.title}>
            {t('time_up')}
          </Txt>
          <Txt w="bold" style={s.score}>
            {score}
          </Txt>
          <Txt style={s.sub}>
            {t('best')} : {Math.max(best.current, score)}
          </Txt>
          <Btn kind="gold" label={t('play_again')} onPress={again} style={{ alignSelf: 'stretch', marginTop: 16 }} />
          <Btn kind="ghost" label="Weiter" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </View>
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
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.black },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 56 },
  x: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 14 },
  card: { alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 24, paddingVertical: 36, paddingHorizontal: 16, gap: 8 },
  word: { fontSize: 38, lineHeight: 46, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  art: { flex: 1, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, color: C.gold, textAlign: 'center' },
  score: { fontSize: 96, lineHeight: 104, color: C.white },
  sub: { fontSize: 18, color: C.gold },
});
