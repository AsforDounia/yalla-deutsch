# Yalla Deutsch

Application mobile (Expo SDK 58, React Native 0.88, TypeScript) pour apprendre l'allemand de zero a B1.
Tout fonctionne hors ligne sauf le professeur IA.

## Ce que contient l'app

1. Lernen : 22 unites (10 en A1, 6 en A2, 6 en B1), 3 lecons par unite. Chaque lecon presente d'abord les mots et les phrases (texte, audio, traduction), puis pose des questions uniquement sur ce qui a deja ete presente. Un test (`npm test`) verifie cette regle pour toutes les unites.
2. Spielen : 4 jeux qui n'utilisent que les mots deja appris. Paare (paires mot et traduction), Wortsalat (lettres a remettre dans l'ordre), Blitz (vrai ou faux en 45 secondes), der die das (articles en 45 secondes).
3. Revision espacee des mots rates.
4. Sprechen : ecouter les phrases apprises (voix du telephone), enregistrer sa voix, reecouter et comparer. Un enregistrement garde par phrase.
5. Lehrer : discussion avec un professeur IA (Gemini ou Claude) qui corrige les fautes et connait les mots deja appris. Bouton pour ouvrir la meme consigne dans l'app Claude.
6. Profil : statistiques, langue des explications (francais ou arabe), objectif du jour, cles API.

Limite actuelle : 220 mots et 110 phrases. C'est une base de depart, pas un cours complet jusqu'a B1. Le contenu s'etend en ajoutant des unites (voir plus bas).

## Essayer tout de suite avec Expo Go

```bash
npm install
npx expo start
```

Scanner le QR code avec Expo Go sur le telephone. L'app n'utilise que des modules du SDK Expo, donc elle devrait tourner dans Expo Go, mais ce point n'a pas ete verifie sur un vrai appareil.

## APK automatique avec GitHub Actions

Chaque push sur `main` lance `.github/workflows/build-apk.yml` : verifications, generation du projet Android, build de l'APK (arm64), puis publication dans Releases.
Pour installer : ouvrir la page Releases du depot sur le telephone (connecte a GitHub), telecharger `yalla-deutsch.apk`, puis autoriser l'installation.
L'APK est signe avec la cle de debug du modele Expo : suffisant pour un usage personnel, pas pour le Play Store.

## Construire l'APK avec EAS

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

Au premier build, accepter la creation du projet EAS et du keystore. A la fin, EAS donne un lien : l'ouvrir sur le telephone pour telecharger et installer l'APK.

Build local possible avec Android Studio installe :

```bash
npx expo run:android --variant release
```

## Voix allemande hors ligne

La prononciation utilise la synthese vocale du telephone. Sur Samsung : Reglages, Gestion globale, Synthese vocale, puis telecharger la langue Deutsch. L'onglet Profil indique si une voix allemande est installee.

## Professeur IA

1. Gemini : creer une cle gratuite sur aistudio.google.com, la coller dans Profil. Modele par defaut : gemini-3.5-flash-lite (quota gratuit plus large que les modeles Flash). Si ce nom n'existe plus, l'app cherche seule un modele disponible ; le bouton "Chercher les modeles" permet aussi de choisir.
2. Claude : cle API de la Claude Console (payante a l'usage), modele par defaut claude-haiku-5-5. Un abonnement Claude Max ne donne pas de cle API.
3. Sans cle : le bouton Claude de l'onglet Lehrer copie la consigne du professeur et ouvre l'app Claude.

Les cles sont stockees dans le stockage chiffre du telephone (expo-secure-store).

## Ajouter du contenu

Les unites sont dans `src/data/a1.ts`, `a2.ts` et `b1.ts`. Format d'une unite :

```ts
{
  id: 'a1-11', level: 'A1', de: 'Titel', fr: 'Titre', ar: '...',
  tipFr: '...', tipAr: '...',
  words: [
    ['der', 'Hund', 'le chien', '...'],   // nom avec article
    ['laufen', 'courir', '...'],          // autre mot
  ],                                       // 10 mots
  phrases: [['Der Hund ist klein.', 'Le chien est petit.', '...']],   // 5 phrases
  cloze: [['Der Hund ___ klein.', ['ist', 'bin', 'sind'], 'explication fr', 'explication ar']],   // 3, bonne reponse en premier
}
```

Puis lancer `npm test` : les tests verifient que chaque unite est complete et que les lecons se generent correctement.

## Verifications

```bash
npm run lint        # ESLint (config Expo)
npm run typecheck   # TypeScript
npm test            # logique des lecons et contenu
npm run test:ui     # parcours complet de l'app avec des modules natifs simules
```

## Structure

```
App.tsx                  onglets et ecrans plein ecran
src/data/                contenu A1, A2, B1
src/logic.ts             lecons, revision espacee, serie de jours (sans React)
src/store.tsx            progression et reglages (AsyncStorage), cles API (SecureStore)
src/ai.ts                appels Gemini et Claude
src/speech.ts            synthese vocale allemande
src/recordings.ts        enregistrements de la voix
src/components/          AlertBox, useAlert, Recorder, composants de base
src/screens/             Home, Lesson, Games, MemoryGame, WordSaladGame, BlitzGame, ArticleGame, Speak, Teacher, Settings, Onboarding
```
