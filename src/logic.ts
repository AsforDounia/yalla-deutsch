// Logique pure (sans React ni modules natifs) : facile a tester.
import { fullDe, UNITS, UNIT_BY_ID, WORD_BY_ID } from './data';
import type { Cloze, Phrase, Unit, Word } from './data';

export type WordState = { box: number; due: number };

export type Progress = {
  xp: number;
  streak: number;
  lastDay: number | null;
  todayXp: number;
  units: Record<string, number>; // nombre de lecons terminees par unite (0 a 3)
  words: Record<string, WordState>;
  bestArticle: number;
  lessons: number;
};

export const EMPTY_PROGRESS: Progress = {
  xp: 0,
  streak: 0,
  lastDay: null,
  todayXp: 0,
  units: {},
  words: {},
  bestArticle: 0,
  lessons: 0,
};

export const ROUNDS_PER_UNIT = 3;
const SRS_DAYS = [1, 2, 4, 7, 14, 30];

/** Numero du jour local (jours depuis 1970). */
export const dayNum = (d: Date = new Date()) =>
  Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

/** A appeler quand on gagne des XP : met a jour la serie de jours. */
export function touchDay(p: Progress, today: number): Progress {
  if (p.lastDay === today) return p;
  const streak = p.lastDay === today - 1 ? p.streak + 1 : 1;
  return { ...p, lastDay: today, streak, todayXp: 0 };
}

export const liveStreak = (p: Progress, today: number) =>
  p.lastDay !== null && p.lastDay >= today - 1 ? p.streak : 0;

export const liveTodayXp = (p: Progress, today: number) => (p.lastDay === today ? p.todayXp : 0);

export function applyWordResult(prev: WordState | undefined, ok: boolean, today: number): WordState {
  const box = prev?.box ?? 0;
  if (!ok) return { box: 0, due: today };
  const next = Math.min(SRS_DAYS.length - 1, box + 1);
  return { box: next, due: today + SRS_DAYS[next] };
}

export type LessonResult = { unitId?: string; xp: number; words: Record<string, boolean> };

export function applyLesson(p0: Progress, r: LessonResult, today: number): Progress {
  let p = touchDay(p0, today);
  const words = { ...p.words };
  for (const [id, ok] of Object.entries(r.words)) words[id] = applyWordResult(words[id], ok, today);
  const units = { ...p.units };
  if (r.unitId) units[r.unitId] = Math.min(ROUNDS_PER_UNIT, (units[r.unitId] ?? 0) + 1);
  p = { ...p, xp: p.xp + r.xp, todayXp: p.todayXp + r.xp, lessons: p.lessons + 1, words, units };
  return p;
}

export function isUnlocked(index: number, p: Progress, unlockAll: boolean) {
  if (unlockAll || index === 0) return true;
  return (p.units[UNITS[index - 1].id] ?? 0) >= 1;
}

export function dueWords(p: Progress, today: number, max = 10): Word[] {
  return Object.entries(p.words)
    .filter(([id, s]) => s.due <= today && WORD_BY_ID[id])
    .sort((a, b) => a[1].due - b[1].due)
    .slice(0, max)
    .map(([id]) => WORD_BY_ID[id]);
}

// ---------- Texte ----------

export const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:]/g, '')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ');

/** Accepte le mot avec ou sans article, avec ae/oe/ue/ss a la place des caracteres speciaux. */
export function checkTyped(word: Word, input: string): boolean {
  const n = norm(input);
  if (!n) return false;
  const accepted = [norm(fullDe(word)), norm(word.de)];
  if (word.de.startsWith('sich ')) accepted.push(norm(word.de.slice(5)));
  return accepted.includes(n);
}

export const tokenize = (de: string) =>
  de
    .split(/\s+/)
    .map((t) => t.replace(/^[.,!?;:]+|[.,!?;:]+$/g, ''))
    .filter(Boolean);

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(arr: T[], n: number) => shuffle(arr).slice(0, n);

// ---------- Etapes d'une lecon ----------

export type Step = { retry?: boolean } & (
  | { kind: 'intro'; word: Word }
  | { kind: 'choice'; word: Word; dir: 'de2x' | 'x2de'; options: Word[] }
  | { kind: 'listen'; word: Word; options: Word[] }
  | { kind: 'article'; word: Word }
  | { kind: 'type'; word: Word }
  | { kind: 'build'; phrase: Phrase; tiles: string[]; audioOnly: boolean }
  | { kind: 'cloze'; cloze: Cloze; options: string[] }
  | { kind: 'tip'; unit: Unit }
  | { kind: 'speak'; phrase: Phrase }
);

export type LessonMode = { type: 'unit'; unitId: string; round: number } | { type: 'review' };

function options(word: Word): Word[] {
  const unit = UNIT_BY_ID[word.unitId];
  const others = unit.words.filter((w) => w.id !== word.id);
  return shuffle([word, ...pick(others, 3)]);
}

const choice = (word: Word, dir: 'de2x' | 'x2de'): Step => ({ kind: 'choice', word, dir, options: options(word) });
const listen = (word: Word): Step => ({ kind: 'listen', word, options: options(word) });
const typeStep = (word: Word): Step => ({ kind: 'type', word });

function build(phrase: Phrase, audioOnly = false): Step {
  const unit = UNIT_BY_ID[phrase.unitId];
  const target = tokenize(phrase.de);
  const lower = new Set(target.map((t) => t.toLowerCase()));
  const extra = unit.phrases
    .filter((p) => p.id !== phrase.id)
    .flatMap((p) => tokenize(p.de))
    .filter((t) => !lower.has(t.toLowerCase()));
  const distractors = pick([...new Set(extra)], Math.min(3, Math.max(1, 8 - target.length)));
  return { kind: 'build', phrase, tiles: shuffle([...target, ...distractors]), audioOnly };
}

const cloze = (c: Cloze): Step => ({ kind: 'cloze', cloze: c, options: shuffle([c.answer, ...c.wrong]) });

function newWordsRound(unit: Unit, half: Word[], phrases: Phrase[], clozes: Cloze[]): Step[] {
  const [w0, w1, w2, w3, w4] = half;
  const noun = shuffle(half).find((w) => w.art);
  const steps: Step[] = [
    { kind: 'intro', word: w0 },
    { kind: 'intro', word: w1 },
    choice(w0, 'de2x'),
    choice(w1, 'x2de'),
    { kind: 'intro', word: w2 },
    { kind: 'intro', word: w3 },
    listen(w2),
    choice(w3, 'de2x'),
    { kind: 'intro', word: w4 },
    choice(w4, 'x2de'),
  ];
  if (noun) steps.push({ kind: 'article', word: noun });
  steps.push(build(phrases[0]));
  steps.push(typeStep(pick(half, 1)[0]));
  steps.push(listen(pick(half, 1)[0]));
  steps.push(build(phrases[1]));
  for (const c of clozes) steps.push(cloze(c));
  steps.push({ kind: 'speak', phrase: phrases[0] });
  return steps;
}

function mixedRound(unit: Unit): Step[] {
  const nouns = pick(unit.words.filter((w) => w.art), 2);
  const steps: Step[] = [{ kind: 'tip', unit }];
  for (const c of unit.cloze) steps.push(cloze(c));
  steps.push(build(unit.phrases[4]));
  for (const w of pick(unit.words, 3)) steps.push(choice(w, 'x2de'));
  steps.push(build(pick(unit.phrases.slice(0, 4), 1)[0], true));
  for (const w of pick(unit.words, 3)) steps.push(typeStep(w));
  for (const w of nouns) steps.push({ kind: 'article', word: w });
  steps.push({ kind: 'speak', phrase: unit.phrases[4] });
  return steps;
}

export function buildSteps(mode: LessonMode, p: Progress, today: number = dayNum()): Step[] {
  if (mode.type === 'review') {
    const kinds = ['x2de', 'type', 'listen', 'de2x'] as const;
    return dueWords(p, today).map((w, i) => {
      const k = kinds[i % kinds.length];
      if (k === 'type') return typeStep(w);
      if (k === 'listen') return listen(w);
      return choice(w, k);
    });
  }
  const unit = UNIT_BY_ID[mode.unitId];
  if (mode.round === 0) return newWordsRound(unit, unit.words.slice(0, 5), unit.phrases.slice(0, 2), []);
  if (mode.round === 1) return newWordsRound(unit, unit.words.slice(5, 10), unit.phrases.slice(2, 4), unit.cloze.slice(0, 1));
  return mixedRound(unit);
}

/** Mot concerne par une etape (pour la repetition espacee). */
export const stepWord = (s: Step): Word | undefined =>
  s.kind === 'choice' || s.kind === 'listen' || s.kind === 'article' || s.kind === 'type' ? s.word : undefined;

export const isGraded = (s: Step) => s.kind !== 'intro' && s.kind !== 'tip' && s.kind !== 'speak';

export function nextRound(p: Progress, unitId: string) {
  return Math.min(p.units[unitId] ?? 0, ROUNDS_PER_UNIT - 1);
}

export function levelProgress(p: Progress, level: string) {
  const us = UNITS.filter((u) => u.level === level);
  const done = us.reduce((n, u) => n + Math.min(ROUNDS_PER_UNIT, p.units[u.id] ?? 0), 0);
  return { done, total: us.length * ROUNDS_PER_UNIT, units: us.length };
}

export function currentUnit(p: Progress): Unit {
  return UNITS.find((u) => (p.units[u.id] ?? 0) < ROUNDS_PER_UNIT) ?? UNITS[UNITS.length - 1];
}
