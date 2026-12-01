import * as Speech from 'expo-speech';

/** Lit un texte allemand avec la voix du telephone (hors ligne si la voix Deutsch est installee). */
export function say(text: string, slow = false) {
  Speech.stop().catch(() => {});
  Speech.speak(text, { language: 'de-DE', rate: slow ? 0.6 : 0.95, pitch: 1 });
}

export function stopSaying() {
  Speech.stop().catch(() => {});
}

export async function hasGermanVoice(): Promise<boolean | null> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (!voices.length) return null;
    return voices.some((v) => (v.language || '').toLowerCase().startsWith('de'));
  } catch {
    return null;
  }
}
