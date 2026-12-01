# Bonjour native

A native React Native / Expo / TypeScript app for iOS and Android. No WebView, account, paid service, analytics, backend, or API credentials. Expo SDK 58 is aligned with its supported React Native dependencies in the lockfile.

## Run

Use Node 22.13+ (Node 24 recommended) and npm:

```sh
npm ci
npm start
```

For iOS, install Xcode and an iOS Simulator runtime, then run `npm run ios` to generate and build the native app. Alternatively use `npx expo start --ios` with a compatible Expo Go installed. To build the native app with its own microphone permissions and icon, run `npx expo run:ios` (requires CocoaPods and Xcode command line tools). This generates the `ios` project from app.json. No EAS account is needed for simulator builds.

For Android, install Android Studio, an SDK and emulator, start an emulator, then `npm run android` to build the native app, or `npx expo start --android` with compatible Expo Go. Use `npx expo run:android` for a native development build. Physical iOS distribution requires your own Apple signing configuration; Android release signing is also not configured.

## Verify

```sh
npm test
npm run typecheck
npx expo install --check
npx expo export --platform ios --platform android --output-dir /tmp/bonjour-export
```

Tests exercise functional text contrast, exact equivalence to the original quiz banks, corrupt-data recovery, both 20-question banks, pass thresholds, prerequisite guards, quiz resume, immutable checked answers, independent modules, best-score preservation, data serialization, queued disk writes and failure recovery.

## Implemented

- Six-step editable study plan, native date picker, explicit unbooked exam date.
- Five native bottom tabs and stack navigation; green/lime identity, Manrope and DM Sans bundled under `assets/fonts` with font licenses.
- Both three-lesson modules preserve original vocabulary, examples, translations, explanations and quiz content from the original [Bonjour web curriculum](https://github.com/sideeq12/bonjour) (`dist/modules.js`).
- Lessons marked studied individually; quizzes launched from Practice after all three lessons. Module 2 requires all Module 1 lessons and a best score of 16/20. UI and domain guards enforce prerequisites.
- Immediate answer feedback, locked checked answers, saved current question, resumable attempts, retries, dated result history and incorrect-answer review. Best scores never decrease.
- Original reading/listening samples, native French speech with stop behavior, offline lesson and quiz content, exam-specific saved writing drafts and word counts.
- Speaking permission requested only on record, recording duration, stop/play/pause/re-record/delete, self-review. Temporary local audio is removed on leaving the screen. No uploads or automated evaluation.
- Real lesson, module, quiz and skill progress. Local storage, save-error notice and retry, editable plan, audio preference and confirmed reset.
- Separate exam guides and learning samples. No full mock exam claim. TCF format sourced from France Éducation international; TEF from Le français des affaires (links below).

## Structure

- `src/ui/tokens.ts` and `theme.tsx`: semantic palette, spacing and reusable native UI.
- `src/content`: locally bundled original curriculum, generated quiz choices and practice samples.
- `src/domain`: pure progression/scoring, versioned state and injectable persistence queue.
- `src/services`: AsyncStorage, speech, disabled future feedback interface.
- `src/screens.tsx`, `src/speaking.tsx`, `App.tsx`: native screens, recording and navigation.
- `assets/source-modules.js`: original source snapshot for provenance; not executed by the app.

Progress uses a versioned `bonjour.device.v1` AsyncStorage snapshot. Writes are queued to preserve order. Invalid stored data is reported instead of silently reset. No web-browser progress migration or account sync is implemented. Uninstalling can remove device progress. OS backup behavior depends on device settings. French speech offline requires a downloaded native voice.

## Remaining release validation

Eleven automated tests, TypeScript checks, both Metro production exports, and an Xcode iOS simulator build have passed. Bonjour launched on an iPhone 17 Pro simulator; the first onboarding screen was visually inspected. Functional text colors pass a 4.5:1 contrast check. Automated simulator interactions were unavailable, so end-to-end touch flows and VoiceOver remain unverified. These are not a substitute for device acceptance testing. Before release, check onboarding with and without dates, all five tabs, both modules end to end, restart during a checked quiz question, microphone denial/interruption, offline voices, airplane-mode drafts, reset confirmation, VoiceOver/TalkBack, largest Dynamic Type, small phones, tablet landscape, keyboard avoidance and reduced motion. No custom continuous animation is used; navigation uses platform transitions.

A full exam simulator, professionally recorded listening bank, account sync, and AI feedback are intentionally not implemented. TestFlight signing and upload instructions are in [docs/TESTFLIGHT.md](docs/TESTFLIGHT.md). The existing 512px web icon is used as the brand reference; review its generated native exports at small sizes before App Store submission. No original artwork was replaced.

## Official references

- [Expo SDK reference](https://docs.expo.dev/versions/latest/)
- [TCF Canada](https://www.france-education-international.fr/test/tcf-canada)
- [TEF Canada format](https://www.lefrancaisdesaffaires.fr/en/candidate/test-evaluation-francais/tef-canada/examination/)

Exam format references checked November 29, 2026. Bonjour is independent of official providers. Self-reported levels and practice results are not official assessments or certifications.

Native `ios/` and `android/` folders are generated by Expo prebuild and ignored. App configuration lives in `app.json`. The initial distribution exposed a Debug/Release native runtime cache mismatch. Release builds must use `npm run archive:ios`, which clears test-only runtime overrides, refreshes the runtime podspecs, and verifies the packaged React runtime before export. For a clean native reproduction use `npx expo prebuild --clean` and then `npm run ios` with network access for CocoaPods.

To check startup in the actual production configuration, build with `npx expo run:ios --configuration Release`, then run `python3 scripts/check_ios_release.py /path/to/Release-iphonesimulator/Bonjour.app`. The script requires embedded JavaScript and checks repeated cold-launch survival without Metro.
