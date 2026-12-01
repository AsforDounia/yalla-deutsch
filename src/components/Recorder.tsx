import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { playUri, stopPlay } from '../player';
import { listTakes, saveTake } from '../recordings';
import { say, stopSaying } from '../speech';
import { useStore, useT } from '../store';
import { C } from '../theme';
import { AlertBox } from './AlertBox';
import { Btn, Txt } from './ui';
import { useAlert } from './useAlert';

type Props = { phrase: { id: string; de: string }; onSaved?: () => void };

/** Ecouter la phrase, enregistrer sa voix, puis reecouter pour comparer. */
export function Recorder({ phrase, onSaved }: Props) {
  const t = useT();
  const { settings } = useStore();
  const alert = useAlert();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder, 250);
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setUri(null);
    listTakes().then((takes) => {
      const mine = takes.find((x) => x.id === phrase.id);
      if (alive && mine) setUri(mine.uri);
    });
    return () => {
      alive = false;
      stopPlay();
    };
  }, [phrase.id]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        alert.show({ type: 'warning', title: t('mic_denied_title'), message: t('mic_denied_msg'), confirmText: t('ok') });
        return;
      }
      stopSaying();
      stopPlay();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      alert.show({ type: 'error', title: t('error'), message: t('rec_error'), confirmText: t('ok') });
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const src = recorder.uri;
      if (src) {
        const take = await saveTake(phrase, src);
        setUri(take.uri);
        onSaved?.();
      }
    } catch {
      alert.show({ type: 'error', title: t('error'), message: t('rec_error'), confirmText: t('ok') });
    } finally {
      setBusy(false);
    }
  };

  const seconds = Math.floor((rec.durationMillis ?? 0) / 1000);

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn small kind="gold" icon="volume-high" label={t('listen')} onPress={() => say(phrase.de, settings.slow)} style={{ flex: 1 }} />
        <Btn small kind="ghost" icon="hourglass-outline" label={t('slow')} onPress={() => say(phrase.de, true)} style={{ flex: 1 }} />
      </View>
      {rec.isRecording ? (
        <Btn kind="red" icon="stop" label={`${t('rec_stop')}  0:${String(seconds).padStart(2, '0')}`} onPress={stop} />
      ) : (
        <Btn kind="dark" icon="mic" label={t('rec_start')} onPress={start} disabled={busy} />
      )}
      {uri && !rec.isRecording ? (
        <Btn kind="ghost" icon="play" label={t('rec_play')} onPress={() => playUri(uri)} />
      ) : (
        <Txt style={{ color: C.sub, fontSize: 13, textAlign: 'center' }}> </Txt>
      )}
      <AlertBox state={alert.state} onClose={alert.close} />
    </View>
  );
}
