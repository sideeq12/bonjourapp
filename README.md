# Bonjour native

Native React Native / Expo iOS and Android app sharing the Bonjour PWA’s Supabase curriculum, accounts and server-verified progress. Version 1.1.0, iOS build 3. No WebView or AI grading.

## Development

Use Node 24+ and Xcode/CocoaPods for iOS:

```sh
npm ci
npm run ios
```

A native development build is required for Apple authentication and the complete native recording flow. Public connection settings are in `src/config/public.json`. Never put server credentials in the app.

```sh
npm test
npm run typecheck
npx expo export --platform ios --platform android --output-dir /tmp/bonjour-export
```

## App

Five persistent tabs contain the study dashboard, 40-module curriculum, practice, full reading/writing mocks, and verified progress. Accounts use Supabase with native secure session storage. Quiz scoring and unlocks come from server RPCs. Lesson blocks are rendered as native components. Writing drafts and mock recovery copies are scoped to the account. Recordings stay local until explicit upload consent; cloud recordings use private storage and short-lived playback URLs.

TCF `tcf-01` and TEF `tef-01` use the existing server attempt state machine. The device displays server deadlines using a monotonic clock; local timers never award grades or extend attempts. These practice results are not official exam certification.

Guest study plans and sample drafts remain local. Old two-module quiz scores are not imported as verified account progress. Existing account plans take precedence; importing a guest plan requires an explicit action.

## Structure

- `src/auth`: secure sessions, PKCE/deep links, Apple and Google authentication.
- `src/cloud`: typed contracts, scoped repository, server mock engine and caches.
- `src/features`: native learning, task, exam, account and sample screens.
- `src/ui`: shared components and semantic design tokens.
- `supabase`: additive native token migration and protected account-deletion functions.

See [service contracts](docs/NATIVE_CONTRACTS.md), [parity and validation](docs/NATIVE_PARITY.md), [deployment setup](docs/NATIVE_SETUP.md), [privacy](docs/PRIVACY.md), and [TestFlight](docs/TESTFLIGHT.md).

## Distribution

Native projects are generated and ignored. Use `npm run archive:ios -- /tmp/Bonjour-1.1.0.xcarchive`, then export with `scripts/ExportOptions.plist`. The archive script refreshes official native runtime pods and rejects the Debug React runtime that caused the first TestFlight build’s startup crash. Never use test-only React/Hermes tarball overrides for distribution. `scripts/check_ios_release.py` checks repeated standalone simulator Release launches without Metro.

Live provider sign-in, recovery and account deletion require the server/provider setup in the deployment document and physical-device acceptance testing. Simulator startup and local contract tests do not establish those live behaviors.
