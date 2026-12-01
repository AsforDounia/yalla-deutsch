// Professeur IA : appels directs a l'API Gemini ou a l'API Claude avec la cle de l'utilisateur.
import type { Lang, Level } from './data';
import type { Provider } from './store';

export type Msg = { role: 'user' | 'assistant'; text: string };

export class AiError extends Error {
  kind: 'network' | 'auth' | 'rate' | 'model' | 'api';
  constructor(kind: AiError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

export function teacherPrompt(lang: Lang, level: Level, unitTitle: string, vocab: string[] = []) {
  const explain = lang === 'ar' ? 'Arabic' : 'French';
  const known = vocab.length
    ? `Words the learner has studied so far (build your sentences mostly from these, and gloss any other word in ${explain}): ${vocab.slice(-80).join(', ')}.`
    : `The learner has not studied any word yet: start with greetings and translate every German word into ${explain}.`;
  return [
    'You are a patient German teacher talking with one learner.',
    'Learner: native Arabic speaker, fluent in French, software developer from Morocco, starting from zero and preparing the Goethe B1 exam to work in Germany.',
    `Current level: ${level}. Current unit: "${unitTitle}".`,
    known,
    'Rules:',
    `1. Answer mainly in simple German adapted to level ${level}: short sentences, at most 60 words of German.`,
    `2. Then add a line starting with "Korrektur:" that corrects the mistakes of the learner's last message (wrong form, then right form) with a one-line explanation in ${explain}. If there is no mistake, write "Korrektur: alles richtig!".`,
    '3. Always finish with one easy question in German to keep the conversation going.',
    `4. If the learner writes in French or Arabic, answer briefly in ${explain}, then show how to say it in German.`,
    '5. Plain text only: no markdown, no asterisks, no emojis.',
  ].join('\n');
}

/** Garde les derniers messages et commence toujours par un message utilisateur. */
export function trimHistory(history: Msg[], max = 16): Msg[] {
  const h = history.slice(-max);
  while (h.length && h[0].role !== 'user') h.shift();
  return h;
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}
    return { status: res.status, data };
  } catch {
    throw new AiError('network', 'network');
  } finally {
    clearTimeout(timer);
  }
}

function fail(status: number, data: any): never {
  const message: string = data?.error?.message || `HTTP ${status}`;
  if (status === 401 || status === 403) throw new AiError('auth', message);
  if (status === 429) throw new AiError('rate', message);
  if (status === 404) throw new AiError('model', message);
  throw new AiError('api', message);
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

export async function listGeminiModels(key: string): Promise<string[]> {
  let res: Response;
  try {
    res = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  } catch {
    throw new AiError('network', 'network');
  }
  const data: any = await res.json().catch(() => null);
  if (!res.ok) fail(res.status, data);
  const models: any[] = data?.models ?? [];
  return models
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => String(m.name).replace(/^models\//, ''))
    .filter((n) => n.startsWith('gemini') && !/tts|image|live|embedding|audio/.test(n));
}

/** Choisit un modele gratuit et rapide : flash-lite d'abord, sinon flash. */
export function pickGeminiModel(names: string[]): string | null {
  const sorted = [...names].sort().reverse();
  return sorted.find((n) => n.includes('flash-lite')) ?? sorted.find((n) => n.includes('flash')) ?? sorted[0] ?? null;
}

async function gemini(key: string, model: string, system: string, history: Msg[]) {
  const { status, data } = await post(
    `${GEMINI}/models/${encodeURIComponent(model)}:generateContent`,
    { 'x-goog-api-key': key },
    {
      system_instruction: { parts: [{ text: system }] },
      contents: history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
    },
  );
  if (status !== 200) fail(status, data);
  const parts: any[] = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
  if (!text) throw new AiError('api', 'empty');
  return text;
}

async function claude(key: string, model: string, system: string, history: Msg[]) {
  const { status, data } = await post(
    'https://api.anthropic.com/v1/messages',
    { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    { model, max_tokens: 1024, system, messages: history.map((m) => ({ role: m.role, content: m.text })) },
  );
  if (status !== 200) fail(status, data);
  const blocks: any[] = data?.content ?? [];
  const text = blocks
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  if (!text) throw new AiError('api', 'empty');
  return text;
}

export type AskConfig = { provider: Provider; key: string; model: string };

/** Envoie la discussion au professeur. Renvoie la reponse et le modele reellement utilise. */
export async function askTeacher(cfg: AskConfig, system: string, history: Msg[]): Promise<{ text: string; model: string }> {
  const h = trimHistory(history);
  if (cfg.provider === 'claude') return { text: await claude(cfg.key, cfg.model, system, h), model: cfg.model };
  try {
    return { text: await gemini(cfg.key, cfg.model, system, h), model: cfg.model };
  } catch (e) {
    // Nom de modele perime : on cherche un modele disponible et on reessaie une fois.
    if (!(e instanceof AiError) || e.kind !== 'model') throw e;
    const alt = pickGeminiModel(await listGeminiModels(cfg.key));
    if (!alt || alt === cfg.model) throw e;
    return { text: await gemini(cfg.key, alt, system, h), model: alt };
  }
}

/** Partie allemande d'une reponse (sans la correction), pour la lecture a voix haute. */
export const germanPart = (text: string) => text.split(/\n?Korrektur:/)[0].trim();
