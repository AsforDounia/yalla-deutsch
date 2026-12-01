import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './src/components/ui';
import type { LessonMode } from './src/logic';
import ArticleGame from './src/screens/ArticleGame';
import BlitzGame from './src/screens/BlitzGame';
import GamesScreen, { type GameId } from './src/screens/GamesScreen';
import HomeScreen from './src/screens/HomeScreen';
import LessonScreen from './src/screens/LessonScreen';
import MemoryGame from './src/screens/MemoryGame';
import Onboarding from './src/screens/Onboarding';
import SettingsScreen from './src/screens/SettingsScreen';
import SpeakScreen from './src/screens/SpeakScreen';
import TeacherScreen from './src/screens/TeacherScreen';
import WordSaladGame from './src/screens/WordSaladGame';
import { StoreProvider, useStore } from './src/store';
import { C } from './src/theme';

type Tab = 'learn' | 'play' | 'speak' | 'teacher' | 'profile';
type Overlay = { kind: 'lesson'; mode: LessonMode; n: number } | { kind: 'game'; id: GameId } | null;

const TABS: { id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'learn', label: 'Lernen', icon: 'school' },
  { id: 'play', label: 'Spielen', icon: 'game-controller' },
  { id: 'speak', label: 'Sprechen', icon: 'mic' },
  { id: 'teacher', label: 'Lehrer', icon: 'chatbubbles' },
  { id: 'profile', label: 'Profil', icon: 'person' },
];

function Root() {
  const { ready, settings } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('learn');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [count, setCount] = useState(0);

  if (!ready) return <Splash />;
  if (!settings.onboarded) return <Onboarding />;

  if (overlay?.kind === 'lesson') return <LessonScreen key={overlay.n} mode={overlay.mode} onClose={() => setOverlay(null)} />;
  if (overlay?.kind === 'game') {
    const close = () => setOverlay(null);
    if (overlay.id === 'memory') return <MemoryGame onClose={close} />;
    if (overlay.id === 'salad') return <WordSaladGame onClose={close} />;
    if (overlay.id === 'blitz') return <BlitzGame onClose={close} />;
    return <ArticleGame onClose={close} />;
  }

  const startLesson = (mode: LessonMode) => {
    setCount((c) => c + 1);
    setOverlay({ kind: 'lesson', mode, n: count + 1 });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ height: insets.top, backgroundColor: C.gold }} />
      <View style={{ flex: 1 }}>
        {tab === 'learn' ? <HomeScreen onLesson={startLesson} onGames={() => setTab('play')} /> : null}
        {tab === 'play' ? <GamesScreen onPlay={(id) => setOverlay({ kind: 'game', id })} /> : null}
        {tab === 'speak' ? <SpeakScreen /> : null}
        {tab === 'teacher' ? <TeacherScreen onOpenSettings={() => setTab('profile')} /> : null}
        {tab === 'profile' ? <SettingsScreen /> : null}
      </View>
      <View style={[s.tabs, { paddingBottom: insets.bottom + 6 }]}>
        {TABS.map((x) => {
          const on = x.id === tab;
          return (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setTab(x.id)} style={s.tab}>
              <View style={[s.tabIcon, on && { backgroundColor: C.gold }]}>
                <Ionicons name={x.icon} size={22} color={on ? C.ink : C.sub} />
              </View>
              <Txt w={on ? 'semi' : 'reg'} style={{ fontSize: 12, color: on ? C.ink : C.sub }}>
                {x.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.ink} size="large" />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        {fontsLoaded ? <Root /> : <Splash />}
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 2, borderTopColor: C.line, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52, justifyContent: 'center' },
  tabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
