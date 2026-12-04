# Native parity and validation

Reference: `sideeq12/bonjour` commit `92c274c553b184680aedf20c08fd85506a002e51`. Native version 1.1.0 (3). The native app consumes the existing public catalogue and protected RPCs; answer keys are not bundled.

| Area | Implemented behavior | Verification / limit |
| --- | --- | --- |
| Navigation and plan | Five persistent tabs, six editable plan steps, nullable exam date, deliberate guest-plan import | Typechecked; native Release startup; interactive device review remains |
| Accounts | Email signup/sign-in/recovery, hosted Google OAuth, native Apple sign-in, warm/cold callback handling, secure sessions | Callback and credential tests pass; real provider accounts not exercised |
| Curriculum | 40 modules, four lessons per module, typed lesson blocks and fallback, prerequisites from persisted server passes | Live read-only counts verified; server progression integration tests pass |
| Quiz | Server-started 20-question attempts, draft saving/resume, server submission/corrections | Local SQL integration and native pure-contract tests pass; no local answer bank |
| Tasks | Writing drafts, counts, submissions/history, speaking recording and private playback | Typechecked and bundled; microphone/interruption/upload on physical device pending |
| Full mocks | TCF 39 reading questions and three writing tasks; TEF 40 reading questions and separate A/B writing stages; server deadlines, revisions, flags, recovery and results sharing | Local server mock integration and injected engine tests pass; live multi-device acceptance pending |
| Sync/security | Frozen per-request account tokens, account epochs, account-scoped caches/drafts, reconnect refresh, server-only grading | Scope-switch and stale-response tests pass; production RLS was not modified |
| Account deletion | Reauthentication, explicit DELETE, verified backend caller, owned recordings cleanup, Apple revocation, user cascade | Edge functions typecheck; isolated migration privilege/cascade tests pass; deployment and live deletion pending |
| Samples | Existing reading/listening/writing/speaking samples retained, native speech and local draft support | Samples remain distinct from verified curriculum progress |

## Completed checks

- Twenty automated tests: contrast, plan whitelisting, prerequisites, opaque question IDs, secure Unicode chunks, callback deduplication, identity changes, server-clock behavior, mock revision/save races, late edits and recovery.
- TypeScript and iOS/Android production JavaScript exports.
- Read-only live Supabase verification: 40 modules, 39 prerequisite links, two mock papers.
- Isolated PostgreSQL run of the reference schema, curriculum integration tests and mock-exam integration tests. Synthetic data was local and rolled back; no production test accounts or attempts were created.
- New native-token migration applied locally; authenticated-role read/delete denied, service role allowed, account cascade verified.
- Both Deno Edge Functions typechecked in an isolated dependency directory.
- iOS simulator Release build and three standalone cold launches passed; archive runtime guard checks the packaged React framework and embedded JavaScript.

## Acceptance still required

Physical iPhone testing: email confirmation/recovery, Google and Apple cancellation/success, account switching, offline/reconnect drafts, quiz end-to-end, mock expiry/background/multi-device conflict, microphone denial/interruption, private upload/playback, deletion of a test account, VoiceOver and largest Dynamic Type. Android JavaScript exports passed; no Android native binary was built. Live provider and deletion checks require owner-side configuration described in NATIVE_SETUP.md. Do not interpret startup survival as full functional parity verification.

The signed simulator Release rebuild passed three cold launches and the Home screen was visually inspected with restored guest data and no Keychain error. Simulator build used `CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES=YES` to accommodate the precompiled React headers. The device archive uses the normal guarded pipeline.

Distribution export succeeded for version 1.1.0 (3). The exported IPA passed deep signature verification, the production runtime guard, and explicit Apple/Keychain entitlement checks. The validated local artifact is `release/Bonjour-1.1.0-build3.ipa` (ignored by Git). It has not been uploaded to TestFlight; live provider/backend setup and acceptance remain pending.
