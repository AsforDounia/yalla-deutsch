import { A1 } from './a1';
import { A2 } from './a2';
import { B1 } from './b1';
import type { Art, Level, Phrase, RawUnit, Unit, Word } from './types';

function build(raw: RawUnit): Unit {
  const words: Word[] = raw.words.map((w, i) => {
    const id = `${raw.id}-w${i}`;
    if (w.length === 4) return { id, unitId: raw.id, art: w[0] as Art, de: w[1], fr: w[2], ar: w[3] };
    return { id, unitId: raw.id, de: w[0], fr: w[1], ar: w[2] };
  });
  const phrases: Phrase[] = raw.phrases.map((p, i) => ({
    id: `${raw.id}-p${i}`,
    unitId: raw.id,
    de: p[0],
    fr: p[1],
    ar: p[2],
  }));
  const cloze = raw.cloze.map((c, i) => ({
    id: `${raw.id}-c${i}`,
    q: c[0],
    answer: c[1][0],
    wrong: c[1].slice(1),
    fr: c[2],
    ar: c[3],
  }));
  return { id: raw.id, level: raw.level, de: raw.de, fr: raw.fr, ar: raw.ar, tipFr: raw.tipFr, tipAr: raw.tipAr, words, phrases, cloze };
}

export const UNITS: Unit[] = [...A1, ...A2, ...B1].map(build);
export const LEVELS: Level[] = ['A1', 'A2', 'B1'];

export const UNIT_BY_ID: Record<string, Unit> = Object.fromEntries(UNITS.map((u) => [u.id, u]));
export const WORD_BY_ID: Record<string, Word> = Object.fromEntries(
  UNITS.flatMap((u) => u.words).map((w) => [w.id, w]),
);
export const PHRASE_BY_ID: Record<string, Phrase> = Object.fromEntries(
  UNITS.flatMap((u) => u.phrases).map((p) => [p.id, p]),
);

export const fullDe = (w: Word) => (w.art ? `${w.art} ${w.de}` : w.de);
export * from './types';
