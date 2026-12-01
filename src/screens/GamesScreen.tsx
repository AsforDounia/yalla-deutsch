import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertBox } from '../components/AlertBox';
import { Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import type { StrKey } from '../i18n';
import { learnedWords } from '../logic';
import { useStore, useT } from '../store';
import { C } from '../theme';
import { MIN_NOUNS } from './ArticleGame';
import { MIN_WORDS } from './BlitzGame';
import { SALAD_OK } from './WordSaladGame';

export type GameId = 'memory' | 'salad' | 'blitz' | 'article';

type Entry = { id: GameId; name: string; desc: StrKey; icon: keyof typeof Ionicons.glyphMap; color: string; fg: string };

const GAMES: Entry[] = [
  { id: 'memory', name: 'Paare', desc: 'g_memory', icon: 'grid', color: C.gold, fg: C.ink },
  { id: 'salad', name: 'Wortsalat', desc: 'g_salad', icon: 'shuffle', color: C.red, fg: C.white },
  { id: 'blitz', name: 'Blitz', desc: 'g_blitz', icon: 'flash', color: C.black, fg: C.gold },
  { id: 'article', name: 'der die das', desc: 'g_article', icon: 'pricetags', color: C.der, fg: C.white },
];

/** Onglet Spielen : les jeux, ouverts seulement quand assez de mots ont ete appris. */
export default function GamesScreen({ onPlay }: { onPlay: (id: GameId) => void }) {
  const { progress } = useStore();
  const t = useT();
  const alert = useAlert();
  const learned = learnedWords(progress);
  const nouns = learned.filter((w) => w.art).length;
  const ready: Record<GameId, boolean> = {
    memory: learned.length >= MIN_WORDS,
    salad: learned.filter(SALAD_OK).length >= MIN_WORDS,
    blitz: learned.length >= MIN_WORDS,
    article: nouns >= MIN_NOUNS,
  };
  const best: Partial<Record<GameId, number>> = { blitz: progress.bestBlitz ?? 0, article: progress.bestArticle };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <Txt w="bold" style={s.title}>
          Spielen
        </Txt>
        <Txt style={s.sub}>{t('games_sub')}</Txt>
        <Txt w="semi" style={s.count}>
          {learned.length} {t('learned_words')}
        </Txt>
      </View>
      <ScrollView contentContainerStyle={s.list}>
        {GAMES.map((g) => {
          const open = ready[g.id];
          return (
            <Pressable
              key={g.id}
              accessibilityRole="button"
              accessibilityLabel={g.name}
              onPress={() => {
                if (open) {
                  onPlay(g.id);
                  return;
                }
                alert.show({
                  type: 'info',
                  title: t('game_locked_title'),
                  message: t(g.id === 'article' ? 'game_locked_nouns' : 'game_locked'),
                  confirmText: t('ok'),
                });
              }}
              style={({ pressed }) => [s.card, !open && { opacity: 0.55 }, pressed && open && { transform: [{ translateY: 2 }] }]}>
              <View style={[s.icon, { backgroundColor: g.color }]}>
                <Ionicons name={open ? g.icon : 'lock-closed'} size={28} color={g.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w="bold" style={{ fontSize: 22 }}>
                  {g.name}
                </Txt>
                <Txt style={{ fontSize: 14, lineHeight: 20, color: C.sub }}>{t(g.desc)}</Txt>
              </View>
              {open && best[g.id] ? (
                <View style={s.best}>
                  <Txt w="bold" style={{ fontSize: 18 }}>
                    {best[g.id]}
                  </Txt>
                  <Txt style={{ fontSize: 11, color: C.sub }}>{t('best')}</Txt>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <AlertBox state={alert.state} onClose={alert.close} />
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14, backgroundColor: C.gold, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  title: { fontSize: 34, lineHeight: 40 },
  sub: { fontSize: 15, marginTop: 2 },
  count: { fontSize: 15, marginTop: 8 },
  list: { padding: 16, gap: 12, paddingBottom: 28 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 20, borderWidth: 2, borderColor: C.ink, padding: 14 },
  icon: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  best: { alignItems: 'center', minWidth: 48 },
});
