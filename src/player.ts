import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

let current: AudioPlayer | null = null;

export function stopPlay() {
  if (!current) return;
  try {
    current.pause();
    current.remove();
  } catch {}
  current = null;
}

/** Joue un fichier audio local (un enregistrement). */
export function playUri(uri: string, onEnd?: () => void) {
  stopPlay();
  const player = createAudioPlayer(uri);
  current = player;
  const sub = player.addListener('playbackStatusUpdate', (st) => {
    if (!st.didJustFinish) return;
    sub.remove();
    if (current === player) current = null;
    try {
      player.remove();
    } catch {}
    onEnd?.();
  });
  player.play();
}
