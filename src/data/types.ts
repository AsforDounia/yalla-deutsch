export type Level = 'A1' | 'A2' | 'B1';
export type Art = 'der' | 'die' | 'das';
export type Lang = 'fr' | 'ar';

export type Word = { id: string; unitId: string; de: string; art?: Art; fr: string; ar: string };
export type Phrase = { id: string; unitId: string; de: string; fr: string; ar: string };
export type Cloze = { id: string; q: string; answer: string; wrong: string[]; fr: string; ar: string };

export type Unit = {
  id: string;
  level: Level;
  de: string;
  fr: string;
  ar: string;
  tipFr: string;
  tipAr: string;
  words: Word[];
  phrases: Phrase[];
  cloze: Cloze[];
};

/**
 * Format compact pour ecrire le contenu.
 * words:   ["mot", "fr", "ar"]  ou  ["der|die|das", "Nom", "fr", "ar"]
 * phrases: ["Satz", "fr", "ar"]
 * cloze:   ["Phrase avec ___", ["bonne reponse", "faux 1", "faux 2"], "explication fr", "explication ar"]
 */
export type RawUnit = {
  id: string;
  level: Level;
  de: string;
  fr: string;
  ar: string;
  tipFr: string;
  tipAr: string;
  words: string[][];
  phrases: string[][];
  cloze: [string, string[], string, string][];
};
