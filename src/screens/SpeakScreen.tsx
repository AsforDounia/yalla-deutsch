import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertBox } from '../components/AlertBox';
import { Recorder } from '../components/Recorder';
import { Card, Chip, SpeakBtn, Txt } from '../components/ui';
import { useAlert } from '../components/useAlert';
import { PHRASE_BY_ID, UNITS, type Phrase } from '../data';
import { tr } from '../i18n';
import { currentUnit, learnedPhrases } from '../logic';
import { playUri, stopPlay } from '../player';
import { deleteTake, listTakes, type Take } from '../recordings';
import { useStore, useT } from '../store';
import { C } from '../theme';

/** Onglet Sprechen : ecouter, s'enregistrer, comparer, et retrouver ses enregistrements. */
export default function SpeakScreen() {
  const { progress, settings } = useStore();
  const t = useT();
  const alert = useAlert();
  const [tab, setTab] = useState<'phrases' | 'takes'>('phrases');
  const [unitId, setUnitId] = useState(() => currentUnit(progress).id);
  const [open, setOpen] = useState<string | null>(null);
  const [takes, setTakes] = useState<Take[]>([]);
  // Seulement les phrases que les lecons ont deja presentees.
  const learned = learnedPhrases(progress);
  const units = UNITS.filter((u) => learned.some((p) => p.unitId === u.id));
  const unit = units.find((u) => u.id === unitId) ?? units[units.length - 1];
  const list = unit ? learned.filter((p) => p.unitId === unit.id) : [];

  const refresh = useCallback(() => {
    listTakes().then(setTakes);
  }, []);
  useEffect(() => {
    refresh();
    return () => stopPlay();
  }, [refresh]);

  const hasTake = (id: string) => takes.some((x) => x.id === id);

  const askDelete = (take: Take) =>
    alert.show({
      type: 'warning',
      title: t('delete_take'),
      message: take.de,
      confirmText: t('delete'),
      cancelText: t('cancel'),
      onConfirm: () => deleteTake(take.id).then(setTakes),
    });

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        <Txt w="bold" style={s.title}>
          Sprechen
        </Txt>
        <Txt style={s.sub}>{t('speak_sub')}</Txt>
        <View style={s.tabs}>
          <Chip label={t('tab_phrases')} active={tab === 'phrases'} onPress={() => setTab('phrases')} />
          <Chip label={`${t('tab_takes')} (${takes.length})`} active={tab === 'takes'} onPress={() => setTab('takes')} />
        </View>
      </View>

      {tab === 'phrases' ? (
        <ScrollView contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
            {units.map((u) => (
              <Chip
                key={u.id}
                label={`${u.level} ${u.de}`}
                active={u.id === unit?.id}
                onPress={() => {
                  setUnitId(u.id);
                  setOpen(null);
                }}
              />
            ))}
          </ScrollView>
          {list.length === 0 ? <Txt style={{ color: C.sub, textAlign: 'center', marginTop: 40, lineHeight: 24 }}>{t('speak_empty')}</Txt> : null}
          {list.map((p: Phrase) => {
            const isOpen = open === p.id;
            return (
              <Card key={p.id} style={isOpen ? { borderColor: C.ink } : undefined}>
                <Pressable accessibilityRole="button" onPress={() => setOpen(isOpen ? null : p.id)} style={s.phraseRow}>
                  <View style={{ flex: 1 }}>
                    <Txt w="semi" style={{ fontSize: 19, lineHeight: 26 }}>
                      {p.de}
                    </Txt>
                    <Txt style={{ fontSize: 15, color: C.sub, marginTop: 2 }}>{tr(p, settings.lang)}</Txt>
                  </View>
                  {hasTake(p.id) ? <Ionicons name="mic-circle" size={26} color={C.green} /> : null}
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={22} color={C.sub} />
                </Pressable>
                {isOpen ? (
                  <View style={{ marginTop: 14 }}>
                    <Recorder phrase={p} onSaved={refresh} />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={s.list}>
          {takes.length === 0 ? <Txt style={{ color: C.sub, textAlign: 'center', marginTop: 40 }}>{t('no_takes')}</Txt> : null}
          {takes.map((take) => {
            const p = PHRASE_BY_ID[take.id];
            return (
              <Card key={take.id}>
                <Txt w="semi" style={{ fontSize: 18, lineHeight: 25 }}>
                  {take.de}
                </Txt>
                {p ? <Txt style={{ fontSize: 14, color: C.sub }}>{tr(p, settings.lang)}</Txt> : null}
                <View style={s.takeRow}>
                  <SpeakBtn text={take.de} />
                  <Pressable accessibilityRole="button" accessibilityLabel={t('rec_play')} onPress={() => playUri(take.uri)} style={s.play}>
                    <Ionicons name="play" size={20} color={C.gold} />
                    <Txt w="semi" style={{ color: C.gold }}>
                      {t('rec_play')}
                    </Txt>
                  </Pressable>
                  <Txt style={{ flex: 1, fontSize: 13, color: C.sub, textAlign: 'right' }}>
                    {new Date(take.at).toLocaleDateString()}
                  </Txt>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('delete')} onPress={() => askDelete(take)} hitSlop={8} style={s.trash}>
                    <Ionicons name="trash-outline" size={22} color={C.red} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
      <AlertBox state={alert.state} onClose={alert.close} />
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, backgroundColor: C.gold, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  title: { fontSize: 34, lineHeight: 40 },
  sub: { fontSize: 15, marginTop: 2 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  list: { padding: 16, gap: 12, paddingBottom: 28 },
  phraseRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  takeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.black },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
