import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../store';
import { C } from '../theme';
import { Btn, Txt } from './ui';

type ShellProps = { title: string; onClose: () => void; right?: React.ReactNode; children: React.ReactNode };

/** Cadre commun des jeux : fond noir, titre, bouton fermer, touche retour d'Android. */
export function GameShell({ title, onClose, right, children }: ShellProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  return (
    <View style={[s.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('close')} onPress={onClose} hitSlop={10} style={s.x}>
          <Ionicons name="close" size={26} color={C.gold} />
        </Pressable>
        <Txt w="bold" style={s.title}>
          {title}
        </Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

type OverProps = { title: string; score: string; sub?: string; onAgain: () => void; onClose: () => void };

/** Ecran de fin d'un jeu. */
export function GameOver({ title, score, sub, onAgain, onClose }: OverProps) {
  const t = useT();
  return (
    <View style={s.center}>
      <Txt w="bold" style={s.overTitle}>
        {title}
      </Txt>
      <Txt w="bold" style={s.score}>
        {score}
      </Txt>
      {sub ? <Txt style={s.sub}>{sub}</Txt> : null}
      <Btn kind="gold" label={t('play_again')} onPress={onAgain} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      <Btn kind="ghost" label="Weiter" onPress={onClose} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Affiche quand il n'y a pas encore assez de mots appris pour jouer. */
export function GameLocked({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <View style={s.center}>
      <Ionicons name="lock-closed" size={56} color={C.gold} />
      <Txt style={[s.sub, { textAlign: 'center', lineHeight: 26 }]}>{message}</Txt>
      <Btn kind="gold" label="Weiter" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 16 }} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.black },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 56 },
  x: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 22, color: C.gold },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 14 },
  overTitle: { fontSize: 30, color: C.gold, textAlign: 'center' },
  score: { fontSize: 88, lineHeight: 98, color: C.white },
  sub: { fontSize: 18, color: C.gold },
});
