import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

/** Un enregistrement de la voix de l'utilisateur : un seul (le plus recent) par phrase. */
export type Take = { id: string; de: string; uri: string; at: number };

const KEY = 'yd.takes.v1';

export async function listTakes(): Promise<Take[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Take[]) : [];
  } catch {
    return [];
  }
}

function removeFile(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

export async function saveTake(phrase: { id: string; de: string }, srcUri: string): Promise<Take> {
  const dir = new Directory(Paths.document, 'takes');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = (srcUri.split('.').pop() || 'm4a').split('?')[0];
  const dest = new File(dir, `${phrase.id}-${Date.now()}.${ext}`);
  await new File(srcUri).copy(dest);
  const takes = await listTakes();
  const old = takes.find((t) => t.id === phrase.id);
  if (old) removeFile(old.uri);
  const take: Take = { id: phrase.id, de: phrase.de, uri: dest.uri, at: Date.now() };
  const next = [take, ...takes.filter((t) => t.id !== phrase.id)];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return take;
}

export async function deleteTake(id: string): Promise<Take[]> {
  const takes = await listTakes();
  const old = takes.find((t) => t.id === id);
  if (old) removeFile(old.uri);
  const next = takes.filter((t) => t.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
