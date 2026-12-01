import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertBox } from '../components/AlertBox';
import { Bar, Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import { LEVELS, UNITS, type Level } from '../data';
import { tr } from '../i18n';
import {
  dayNum,
  dueWords,
  isUnlocked,
  levelProgress,
  liveStreak,
  liveTodayXp,
  nextRound,
  ROUNDS_PER_UNIT,
  type LessonMode,
} from '../logic';
import { useStore, useT } from '../store';
import { C } from '../theme';

type Props = { onLesson: (mode: LessonMode) => void; onArticleGame: () => void };

const LEVEL_COLOR: Record<Level, { bg: string; fg: string }> = {
  A1: { bg: C.gold, fg: C.ink },
  A2: { bg: C.red, fg: C.white },
  B1: { bg: C.black, fg: C.gold },
};

export default function HomeScreen({ onLesson, onArticleGame }: Props) {
  const { progress, settings } = useStore();
  const t = useT();
  const alert = useAlert();
  const today = dayNum();
  const streak = liveStreak(progress, today);
  const todayXp = liveTodayXp(progress, today);
  const due = dueWords(progress, today, 99).length;
  const firstOpen = UNITS.findIndex((u) => (progress.units[u.id] ?? 0) < ROUNDS_PER_UNIT);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
      <View style={s.hero}>
        <View style={s.heroTop}>
          <Txt w="bold" style={s.hello}>
            Hallo!
          </Txt>
          <View style={s.pill}>
            <Ionicons name="flame" size={18} color={C.red} />
            <Txt w="bold" style={{ fontSize: 17 }}>
              {streak}
            </Txt>
          </View>
          <View style={s.pill}>
            <Ionicons name="star" size={17} color={C.gold} />
            <Txt w="bold" style={{ fontSize: 17 }}>
              {progress.xp}
            </Txt>
          </View>
        </View>
        <View style={s.goal}>
          <View style={s.goalRow}>
            <Txt w="semi" style={{ fontSize: 15 }}>
              {t('home_goal')}
            </Txt>
            <Txt w="semi" style={{ fontSize: 15 }}>
              {Math.min(todayXp, settings.dailyGoal)} / {settings.dailyGoal} XP
            </Txt>
          </View>
          <Bar value={todayXp / settings.dailyGoal} color={C.black} />
          <Txt style={{ fontSize: 13, color: C.ink, marginTop: 6 }}>
            {streak} {t('home_streak')}
          </Txt>
        </View>
      </View>

      <View style={s.quick}>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [s.quickCard, { opacity: pressed ? 0.85 : 1 }]}
          onPress={() => onLesson({ type: 'review' })}>
          <Ionicons name="refresh-circle" size={30} color={C.ink} />
          <Txt w="semi" style={{ fontSize: 16 }}>
            {t('review')}
          </Txt>
          <Txt style={s.quickSub}>{due > 0 ? `${due} ${t('review_due')}` : t('review_none')}</Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [s.quickCard, { opacity: pressed ? 0.85 : 1 }]}
          onPress={onArticleGame}>
          <Ionicons name="game-controller" size={30} color={C.ink} />
          <Txt w="semi" style={{ fontSize: 16 }}>
            {t('article_game')}
          </Txt>
          <Txt style={s.quickSub}>{t('article_sub')}</Txt>
        </Pressable>
      </View>

      {LEVELS.map((level) => {
        const lp = levelProgress(progress, level);
        const col = LEVEL_COLOR[level];
        return (
          <View key={level} style={{ marginTop: 22 }}>
            <View style={[s.levelHead, { backgroundColor: col.bg }]}>
              <Txt w="bold" style={{ fontSize: 26, color: col.fg }}>
                {level}
              </Txt>
              <View style={{ flex: 1 }}>
                <Bar value={lp.done / lp.total} color={col.fg} height={10} />
              </View>
              <Txt w="semi" style={{ fontSize: 14, color: col.fg }}>
                {Math.round((lp.done / lp.total) * 100)}%
              </Txt>
            </View>
            {UNITS.map((u, i) => {
              if (u.level !== level) return null;
              const done = Math.min(ROUNDS_PER_UNIT, progress.units[u.id] ?? 0);
              const open = isUnlocked(i, progress, settings.unlockAll);
              const isNext = i === firstOpen && open;
              return (
                <Pressable
                  key={u.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (!open) {
                      alert.show({ type: 'info', title: t('locked_title'), message: t('locked'), confirmText: t('ok') });
                      return;
                    }
                    onLesson({ type: 'unit', unitId: u.id, round: nextRound(progress, u.id) });
                  }}
                  style={({ pressed }) => [
                    s.unit,
                    isNext && s.unitNext,
                    !open && { opacity: 0.5 },
                    pressed && open && { transform: [{ translateY: 2 }] },
                  ]}>
                  <View style={[s.num, { backgroundColor: done >= ROUNDS_PER_UNIT ? C.green : open ? col.bg : C.line }]}>
                    {done >= ROUNDS_PER_UNIT ? (
                      <Ionicons name="checkmark" size={22} color={C.white} />
                    ) : open ? (
                      <Txt w="bold" style={{ fontSize: 18, color: col.fg }}>
                        {i + 1}
                      </Txt>
                    ) : (
                      <Ionicons name="lock-closed" size={18} color={C.sub} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt w="semi" style={{ fontSize: 18 }}>
                      {u.de}
                    </Txt>
                    <Txt style={{ fontSize: 14, color: C.sub }}>{tr(u, settings.lang)}</Txt>
                  </View>
                  <View style={s.dots}>
                    {Array.from({ length: ROUNDS_PER_UNIT }, (_, k) => (
                      <View key={k} style={[s.dot, k < done && { backgroundColor: C.green, borderColor: C.green }]} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
      <AlertBox state={alert.state} onClose={alert.close} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.gold, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hello: { fontSize: 36, lineHeight: 42, flex: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.card, borderRadius: 18, paddingHorizontal: 12, height: 36, borderWidth: 2, borderColor: C.ink },
  goal: { marginTop: 14, backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 16, padding: 12 },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  quick: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 16 },
  quickCard: { flex: 1, backgroundColor: C.card, borderRadius: 18, borderWidth: 2, borderColor: C.ink, padding: 14, gap: 2 },
  quickSub: { fontSize: 13, color: C.sub },
  levelHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  unit: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 10, backgroundColor: C.card, borderRadius: 18, borderWidth: 2, borderColor: C.line, padding: 12 },
  unitNext: { borderColor: C.ink, borderWidth: 3 },
  num: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: C.line },
});
