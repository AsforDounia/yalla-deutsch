import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from './data';
import { translate, type StrKey } from './i18n';
import { applyLesson, dayNum, EMPTY_PROGRESS, touchDay, type LessonResult, type Progress } from './logic';

export type Provider = 'gemini' | 'claude';

export type Settings = {
  lang: Lang;
  onboarded: boolean;
  dailyGoal: number;
  slow: boolean;
  autoSpeak: boolean;
  provider: Provider;
  geminiModel: string;
  claudeModel: string;
  unlockAll: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  lang: 'fr',
  onboarded: false,
  dailyGoal: 30,
  slow: false,
  autoSpeak: true,
  provider: 'gemini',
  geminiModel: 'gemini-3.5-flash-lite',
  claudeModel: 'claude-haiku-5-5',
  unlockAll: false,
};

type Store = {
  ready: boolean;
  settings: Settings;
  progress: Progress;
  setSettings: (patch: Partial<Settings>) => void;
  completeLesson: (r: LessonResult) => void;
  /** Fin d'un jeu : XP gagnes et, si le jeu a un record, le score a comparer. */
  finishGame: (xp: number, best?: { key: 'bestArticle' | 'bestBlitz'; score: number }) => void;
  resetProgress: () => void;
};

const KEY = 'yd.state.v1';
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const data = JSON.parse(raw);
          setSettingsState({ ...DEFAULT_SETTINGS, ...(data.settings ?? {}) });
          setProgress({ ...EMPTY_PROGRESS, ...(data.progress ?? {}) });
        }
      } catch {}
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify({ settings, progress })).catch(() => {});
  }, [settings, progress]);

  const setSettings = useCallback((patch: Partial<Settings>) => setSettingsState((s) => ({ ...s, ...patch })), []);
  const completeLesson = useCallback((r: LessonResult) => setProgress((p) => applyLesson(p, r, dayNum())), []);
  const finishGame = useCallback((xp: number, best?: { key: 'bestArticle' | 'bestBlitz'; score: number }) => {
    setProgress((p0) => {
      const p = touchDay(p0, dayNum());
      const next = { ...p, xp: p.xp + xp, todayXp: p.todayXp + xp };
      if (best) next[best.key] = Math.max(p[best.key] ?? 0, best.score);
      return next;
    });
  }, []);
  const resetProgress = useCallback(() => setProgress(EMPTY_PROGRESS), []);

  const value = useMemo(
    () => ({ ready, settings, progress, setSettings, completeLesson, finishGame, resetProgress }),
    [ready, settings, progress, setSettings, completeLesson, finishGame, resetProgress],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider manquant');
  return s;
}

/** Traductions de l'interface dans la langue choisie. */
export function useT() {
  const { settings } = useStore();
  return useCallback((k: StrKey) => translate(settings.lang, k), [settings.lang]);
}

// Cles API : stockage chiffre du telephone, jamais dans AsyncStorage.
const keyName = (p: Provider) => (p === 'gemini' ? 'yd_gemini_key' : 'yd_claude_key');

export async function getApiKey(p: Provider): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(keyName(p))) ?? '';
  } catch {
    return '';
  }
}

export async function setApiKey(p: Provider, value: string): Promise<void> {
  const v = value.trim();
  if (v) await SecureStore.setItemAsync(keyName(p), v);
  else await SecureStore.deleteItemAsync(keyName(p));
}
