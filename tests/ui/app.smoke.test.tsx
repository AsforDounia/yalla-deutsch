import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import App from '../../App';

// Sur une machine lente (CI), le premier rendu peut depasser la seconde par defaut.
configure({ asyncUtilTimeout: 15000 });

const SKIP = new Set(['Fermer', 'Anhören', 'Langsam anhören']);

const state = async () => JSON.parse((await AsyncStorage.getItem('yd.state.v1')) ?? '{}');

/** Joue une lecon entiere en appuyant sur ce qui est affiche, comme le ferait un doigt presse. */
function driveLesson() {
  const seen = new Set<string>();
  const INSTR: Record<string, string> = {
    'Nouveau mot': 'intro',
    'Choisis la bonne traduction': 'choice-de',
    'Comment dit-on en allemand ?': 'choice-x',
    'Écoute et choisis ce que tu entends': 'listen',
    'der, die ou das ?': 'article',
    'Écris en allemand': 'type',
    "Traduis en mettant les mots dans l'ordre": 'build',
    "Écoute et mets les mots dans l'ordre": 'build-audio',
    'Complète la phrase': 'cloze',
    'Écoute, puis enregistre ta voix': 'speak',
    Grammaire: 'tip',
  };
  for (let n = 0; n < 150; n++) {
    if (screen.queryByText('Super!')) return seen;
    for (const [txt, kind] of Object.entries(INSTR)) if (screen.queryByText(txt)) seen.add(kind);
    const weiter = screen.queryByText('Weiter');
    if (weiter) {
      fireEvent.press(weiter);
      continue;
    }
    const buttons = screen
      .getAllByRole('button')
      .filter((b) => !SKIP.has(b.props.accessibilityLabel) && !b.props.accessibilityState?.disabled);
    const check = screen.queryByText('Prüfen');
    if (check) {
      const input = screen.queryByPlaceholderText('Deutsch...');
      if (input) fireEvent.changeText(input, 'xyz');
      else fireEvent.press(buttons[0]);
      fireEvent.press(screen.getByText('Prüfen'));
      continue;
    }
    fireEvent.press(buttons[0]);
  }
  throw new Error('la lecon ne se termine pas');
}

test('parcours complet : accueil, 3 lecons, jeu, prononciation, professeur, profil', async () => {
  render(<App />);

  // Accueil au premier lancement
  fireEvent.press(await screen.findByText("Los geht's!"));
  expect(await screen.findByText('Hallo!')).toBeTruthy();
  expect(screen.getByText('Begrüßung')).toBeTruthy();
  expect(screen.getByText('Leben in Deutschland')).toBeTruthy();

  // Unite verrouillee : boite d'alerte, pas de lecon
  fireEvent.press(screen.getByText('Sich vorstellen'));
  expect(screen.getByText('Unité verrouillée')).toBeTruthy();
  fireEvent.press(screen.getByText('OK'));

  // Trois lecons de la premiere unite (tous les types d'exercices)
  const kinds = new Set<string>();
  for (let round = 1; round <= 3; round++) {
    fireEvent.press(screen.getByText('Begrüßung'));
    for (const k of driveLesson()) kinds.add(k);
    expect(screen.getByText('Leçon terminée !')).toBeTruthy();
    fireEvent.press(screen.getByText('Weiter'));
    await waitFor(async () => expect((await state()).progress.units['a1-01']).toBe(round));
  }
  expect([...kinds].sort()).toEqual(
    ['build', 'build-audio', 'choice-de', 'choice-x', 'cloze', 'intro', 'listen', 'speak', 'tip', 'type'].sort(),
  );
  const saved = await state();
  expect(saved.progress.xp).toBeGreaterThanOrEqual(30);
  expect(saved.progress.streak).toBe(1);
  expect(Object.keys(saved.progress.words).length).toBeGreaterThan(5);

  // La deuxieme unite est maintenant ouverte ; on quitte la lecon avec confirmation
  fireEvent.press(screen.getByText('Sich vorstellen'));
  expect(screen.getByText('Nouveau mot')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Fermer'));
  expect(screen.getByText('Quitter la leçon ?')).toBeTruthy();
  fireEvent.press(screen.getByText('Quitter'));
  expect(screen.getByText('Hallo!')).toBeTruthy();

  // Une lecon de la deuxieme unite : elle contient des noms, donc l'exercice der/die/das
  fireEvent.press(screen.getByText('Sich vorstellen'));
  expect(driveLesson().has('article')).toBe(true);
  fireEvent.press(screen.getByText('Weiter'));
  await waitFor(async () => expect((await state()).progress.units['a1-02']).toBe(1));

  // Revision : des mots rates sont a revoir tout de suite
  fireEvent.press(screen.getByText('Révision'));
  driveLesson();
  fireEvent.press(screen.getByText('Weiter'));

  // Jeu der die das avec chrono
  jest.useFakeTimers();
  fireEvent.press(screen.getByText('Jeu der die das'));
  for (let k = 0; k < 6; k++) {
    fireEvent.press(screen.getByText('der'));
    act(() => jest.advanceTimersByTime(800));
  }
  act(() => jest.advanceTimersByTime(46000));
  expect(screen.getByText('Temps écoulé !')).toBeTruthy();
  fireEvent.press(screen.getByText('Rejouer'));
  expect(screen.queryByText('Temps écoulé !')).toBeNull();
  act(() => jest.advanceTimersByTime(46000));
  fireEvent.press(screen.getByText('Weiter'));
  jest.useRealTimers();
  expect(screen.getByText('Hallo!')).toBeTruthy();

  // Prononciation : ouvrir une phrase et lancer un enregistrement
  fireEvent.press(screen.getByText('Sprechen'));
  fireEvent.press(await screen.findByText('Ich heiße Dounia.'));
  fireEvent.press(screen.getByText('Enregistrer'));
  const audio = jest.requireMock('expo-audio');
  await waitFor(() => expect(audio.__recorder.record).toHaveBeenCalled());
  fireEvent.press(screen.getByText(/Mes enregistrements/));
  expect(screen.getByText('Aucun enregistrement pour le moment.')).toBeTruthy();

  // Professeur : sans cle, on propose d'en ajouter une
  fireEvent.press(screen.getByText('Lehrer'));
  expect(await screen.findByText('Ajouter une clé')).toBeTruthy();
  fireEvent.press(screen.getByText('Ajouter une clé'));

  // Profil : stats, cle API, passage en arabe, remise a zero
  expect(await screen.findByText('Statistiques')).toBeTruthy();
  fireEvent.changeText(screen.getByPlaceholderText('API key'), 'test-key');
  fireEvent.press(screen.getByText('Enregistrer'));
  expect(await screen.findByText('Enregistré')).toBeTruthy();
  fireEvent.press(screen.getByText('OK'));
  fireEvent.press(screen.getByText('العربية'));
  expect(screen.getByText('الإحصائيات')).toBeTruthy();
  fireEvent.press(screen.getByText('إعادة تعيين التقدم'));
  fireEvent.press(screen.getByText('حذف الكل'));
  await waitFor(async () => expect((await state()).progress.xp).toBe(0));

  // Professeur avec une cle : un message part vers l'API et la reponse s'affiche
  const fetchMock = jest.fn(async () => ({
    status: 200,
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: 'Hallo Dounia!\nKorrektur: alles richtig!' }] } }] }),
  }));
  (globalThis as any).fetch = fetchMock;
  fireEvent.press(screen.getByText('Lehrer'));
  fireEvent.press(await screen.findByText('Sich vorstellen'));
  expect(await screen.findByText(/Hallo Dounia!/)).toBeTruthy();
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, any];
  expect(url).toContain('generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  expect(init.headers['x-goog-api-key']).toBe('test-key');
  const body = JSON.parse(init.body);
  expect(body.contents[0].role).toBe('user');
  expect(body.system_instruction.parts[0].text).toContain('Arabic');
}, 180000);
