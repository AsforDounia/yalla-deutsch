import assert from 'node:assert/strict';
import { test } from 'node:test';
import { germanPart, pickGeminiModel, trimHistory } from '../src/ai';
import { UNITS, WORD_BY_ID } from '../src/data';
import { translate } from '../src/i18n';
import {
  applyLesson,
  buildSteps,
  checkTyped,
  dueWords,
  EMPTY_PROGRESS,
  isUnlocked,
  learnedPhrases,
  learnedWords,
  liveStreak,
  liveTodayXp,
  norm,
  tokenize,
  touchDay,
} from '../src/logic';

const ARABIC = /[؀-ۿ]/;

test('contenu : 22 unites completes et coherentes', () => {
  assert.equal(UNITS.length, 22);
  const ids = new Set<string>();
  for (const u of UNITS) {
    assert.equal(u.words.length, 10, `${u.id} mots`);
    assert.equal(u.phrases.length, 5, `${u.id} phrases`);
    assert.equal(u.cloze.length, 3, `${u.id} cloze`);
    assert.ok(u.tipFr.length > 20 && ARABIC.test(u.tipAr), `${u.id} tip`);
    assert.ok(ARABIC.test(u.ar) && u.fr && u.de, `${u.id} titre`);
    for (const w of u.words) {
      assert.ok(!ids.has(w.id));
      ids.add(w.id);
      assert.ok(w.de && w.fr, `${w.id} vide`);
      assert.ok(ARABIC.test(w.ar), `${w.id} ar`);
      assert.ok(!ARABIC.test(w.de) && !ARABIC.test(w.fr), `${w.id} melange`);
      if (w.art) {
        assert.ok(['der', 'die', 'das'].includes(w.art), `${w.id} article`);
        assert.match(w.de, /^[A-ZÄÖÜ]/, `${w.id} majuscule du nom`);
      }
    }
    assert.equal(new Set(u.words.map((w) => w.de + (w.art ?? ''))).size, 10, `${u.id} doublon`);
    for (const p of u.phrases) {
      assert.ok(ARABIC.test(p.ar) && p.fr && p.de, `${p.id}`);
      assert.ok(tokenize(p.de).length >= 2, `${p.id} trop court`);
    }
    for (const c of u.cloze) {
      assert.equal(c.q.split('___').length, 2, `${c.id} un seul trou`);
      assert.equal(c.wrong.length, 2, `${c.id} 2 mauvaises reponses`);
      assert.ok(!c.wrong.includes(c.answer), `${c.id} reponse en double`);
      assert.ok(c.fr && ARABIC.test(c.ar), `${c.id} explication`);
    }
  }
});

test('pas de mot en double entre les unites', () => {
  const seen = new Map<string, string>();
  for (const w of Object.values(WORD_BY_ID)) {
    const k = (w.art ?? '') + w.de;
    assert.ok(!seen.has(k), `${k} dans ${seen.get(k)} et ${w.unitId}`);
    seen.set(k, w.unitId);
  }
});

test('lecons : on enseigne toujours avant de questionner', () => {
  for (const u of UNITS) {
    for (const round of [0, 1, 2]) {
      // Plusieurs tirages : la generation est aleatoire.
      for (let run = 0; run < 5; run++) {
        const steps = buildSteps({ type: 'unit', unitId: u.id, round }, EMPTY_PROGRESS, 100);
        assert.ok(steps.length >= 14 && steps.length <= 22, `${u.id} r${round}: ${steps.length} etapes`);
        // Ce que les lecons precedentes de l'unite ont deja enseigne
        const words = new Set(u.words.slice(0, round * 5).map((w) => w.id));
        const phrases = new Set(u.phrases.slice(0, round * 2).map((p) => p.id));
        let tipSeen = false;
        for (const st of steps) {
          const where = `${u.id} r${round} ${st.kind}`;
          if (st.kind === 'intro') words.add(st.word.id);
          if (st.kind === 'phrase') phrases.add(st.phrase.id);
          if (st.kind === 'tip') tipSeen = true;
          if (st.kind === 'choice' || st.kind === 'listen') {
            assert.ok(words.has(st.word.id), `${where}: mot pas encore enseigne ${st.word.de}`);
            assert.ok(st.options.length >= 3 && st.options.length <= 4, `${where}: ${st.options.length} options`);
            assert.equal(new Set(st.options.map((o) => o.id)).size, st.options.length);
            assert.ok(st.options.some((o) => o.id === st.word.id));
            for (const o of st.options) assert.ok(words.has(o.id), `${where}: option pas encore enseignee ${o.de}`);
          }
          if (st.kind === 'article' || st.kind === 'type') {
            assert.ok(words.has(st.word.id), `${where}: mot pas encore enseigne ${st.word.de}`);
            if (st.kind === 'article') assert.ok(st.word.art);
          }
          if (st.kind === 'build' || st.kind === 'speak') {
            assert.ok(phrases.has(st.phrase.id), `${where}: phrase pas encore enseignee ${st.phrase.de}`);
          }
          if (st.kind === 'build') {
            const target = tokenize(st.phrase.de);
            const bank = [...st.tiles];
            for (const tok of target) {
              const k = bank.indexOf(tok);
              assert.ok(k >= 0, `${st.phrase.id}: tuile manquante ${tok}`);
              bank.splice(k, 1);
            }
            assert.ok(bank.length >= 1, `${st.phrase.id}: pas de tuile piege`);
            for (const extra of bank) assert.ok(!target.some((x) => x.toLowerCase() === extra.toLowerCase()));
          }
          if (st.kind === 'cloze') {
            assert.ok(tipSeen, `${where}: phrase a trou avant la regle de grammaire`);
            assert.equal(st.options.length, 3);
            assert.ok(st.options.includes(st.cloze.answer));
          }
        }
        if (round < 2) {
          assert.equal(steps.filter((x) => x.kind === 'intro').length, 5);
          assert.equal(steps.filter((x) => x.kind === 'phrase').length, 2);
        }
        assert.equal(steps[steps.length - 1].kind, 'speak');
        // A la fin de la lecon 3, toute l'unite a ete enseignee.
        if (round === 2) assert.equal(phrases.size, 5);
      }
    }
  }
});

test('mots et phrases appris : suivent les lecons terminees', () => {
  const u0 = UNITS[0];
  const u1 = UNITS[1];
  assert.equal(learnedWords(EMPTY_PROGRESS).length, 0);
  const p = { ...EMPTY_PROGRESS, units: { [u0.id]: 3, [u1.id]: 1 } };
  assert.equal(learnedWords(p).length, 15);
  assert.deepEqual(learnedWords(p).slice(10).map((w) => w.id), u1.words.slice(0, 5).map((w) => w.id));
  assert.equal(learnedPhrases(p).length, 7);
  assert.equal(learnedPhrases({ ...EMPTY_PROGRESS, units: { [u0.id]: 2 } }).length, 4);
});

test('saisie : articles, majuscules et caracteres speciaux', () => {
  const name = UNITS[1].words.find((w) => w.de === 'Name')!;
  assert.ok(checkTyped(name, 'der Name'));
  assert.ok(checkTyped(name, ' name '));
  assert.ok(!checkTyped(name, 'die Name'));
  assert.ok(!checkTyped(name, ''));
  const tschuess = UNITS[0].words.find((w) => w.de === 'Tschüss')!;
  assert.ok(checkTyped(tschuess, 'tschuess'));
  assert.ok(checkTyped(tschuess, 'Tschüss!'));
  const strasse = UNITS[8].words.find((w) => w.de === 'Straße')!;
  assert.ok(checkTyped(strasse, 'die strasse'));
  const bewerben = UNITS[16].words.find((w) => w.de === 'sich bewerben')!;
  assert.ok(checkTyped(bewerben, 'bewerben'));
  assert.equal(norm('Größe  ÄÖÜ?'), 'groesse aeoeue');
  assert.deepEqual(tokenize("Hallo, wie geht's?"), ['Hallo', 'wie', "geht's"]);
});

test('serie de jours et XP du jour', () => {
  let p = touchDay(EMPTY_PROGRESS, 10);
  assert.equal(p.streak, 1);
  p = touchDay(p, 10);
  assert.equal(p.streak, 1);
  p = touchDay({ ...p, todayXp: 20 }, 11);
  assert.equal(p.streak, 2);
  assert.equal(p.todayXp, 0);
  assert.equal(liveStreak(p, 12), 2);
  assert.equal(liveStreak(p, 13), 0);
  assert.equal(liveTodayXp({ ...p, todayXp: 15 }, 11), 15);
  assert.equal(liveTodayXp({ ...p, todayXp: 15 }, 12), 0);
  p = touchDay(p, 14);
  assert.equal(p.streak, 1);
});

test('fin de lecon : progression, deblocage et revision espacee', () => {
  const u0 = UNITS[0];
  const [w0, w1] = u0.words;
  assert.ok(isUnlocked(0, EMPTY_PROGRESS, false));
  assert.ok(!isUnlocked(1, EMPTY_PROGRESS, false));
  assert.ok(isUnlocked(5, EMPTY_PROGRESS, true));
  let p = applyLesson(EMPTY_PROGRESS, { unitId: u0.id, xp: 15, words: { [w0.id]: true, [w1.id]: false } }, 50);
  assert.equal(p.xp, 15);
  assert.equal(p.todayXp, 15);
  assert.equal(p.units[u0.id], 1);
  assert.equal(p.lessons, 1);
  assert.ok(isUnlocked(1, p, false));
  assert.deepEqual(p.words[w0.id], { box: 1, due: 52 });
  assert.deepEqual(p.words[w1.id], { box: 0, due: 50 });
  assert.deepEqual(dueWords(p, 50).map((w) => w.id), [w1.id]);
  assert.equal(dueWords(p, 52).length, 2);
  for (let k = 0; k < 5; k++) p = applyLesson(p, { unitId: u0.id, xp: 10, words: {} }, 50);
  assert.equal(p.units[u0.id], 3);
  const review = buildSteps({ type: 'review' }, p, 52);
  assert.equal(review.length, 2);
  const learnedIds = new Set(learnedWords(p).map((w) => w.id));
  for (const st of review) {
    if (st.kind === 'choice' || st.kind === 'listen') for (const o of st.options) assert.ok(learnedIds.has(o.id));
  }
  assert.equal(buildSteps({ type: 'review' }, EMPTY_PROGRESS, 52).length, 0);
});

test('professeur IA : historique, choix du modele, partie allemande', () => {
  const h = trimHistory([
    { role: 'assistant', text: 'a' },
    { role: 'user', text: 'b' },
    { role: 'assistant', text: 'c' },
  ]);
  assert.equal(h[0].role, 'user');
  assert.equal(h.length, 2);
  assert.equal(pickGeminiModel(['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']), 'gemini-3.5-flash-lite');
  assert.equal(pickGeminiModel(['gemini-4-argon', 'gemini-3.8-flash']), 'gemini-3.8-flash');
  assert.equal(pickGeminiModel([]), null);
  assert.equal(germanPart('Hallo! Wie geht es dir?\nKorrektur: alles richtig!'), 'Hallo! Wie geht es dir?');
});

test('interface : chaque texte existe en francais et en arabe', () => {
  assert.ok(translate('fr', 'q_build').length > 0);
  assert.ok(ARABIC.test(translate('ar', 'q_build')));
});
