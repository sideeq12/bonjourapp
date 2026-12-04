# TestFlight

## Version 1.1.0 (3)

The signed IPA is built and validated locally at `release/Bonjour-1.1.0-build3.ipa`. It has not been uploaded. Complete the owner-side [native setup](NATIVE_SETUP.md) and live acceptance checks before distributing this account-based update. The final IPA passed signature, runtime, Apple Sign In and private Keychain entitlement guards.

# TestFlight release

Bonjour uses bundle ID `com.bonjour.learning`, version `1.0.0`, build `2`, and Apple team `C7U69RT62K`. Increase the iOS build number in `app.json` for each subsequent upload. Keep the version and build number in generated native files aligned when using an existing prebuild.

The source lives at https://github.com/sideeq12/bonjourapp. Native folders and signing credentials are excluded from Git. The app uses no non-exempt encryption; the declaration is configured in `app.json`.

## Required App Store Connect record

Before the first upload, create a new iOS app in [App Store Connect](https://appstoreconnect.apple.com/apps):

- App Store Connect listing name: Bonjours.
- Primary language: English.
- Bundle ID: `com.bonjour.learning`.
- SKU: `bonjour-ios`.

The local distribution signing setup and version 1.0.0 build 1 export succeeded. The app record was created as Bonjours with SKU `bonjour-ios`; its bundle ID remains `com.bonjour.learning`.

## Latest upload: build 2

Apple accepted version **1.0.0 (build 2)** on November 30, 2026. The uploader reported “Upload succeeded”; the owner subsequently confirmed that build 2 works on their iPhone.

Build 2 corrects the debug/release native runtime mismatch that caused build 1 to close immediately. The corrected standalone release passed three cold launches with saved data and one isolated fresh-install startup. The actual build 2 archive passed the production runtime and build-number guards. See [STARTUP_FIX.md](STARTUP_FIX.md).

[Open Bonjours in TestFlight](https://appstoreconnect.apple.com/apps/6840914386/testflight/ios). After processing, select **1.0.0 (2)** and add it to the intended testing group if needed. Build 1 is superseded and should not be used for testing.

Apple reported missing vendor framework dSYMs for React, ReactNativeDependencies and Hermes. These did not block upload. Apple also noted the future April 2027 requirement for the iOS 27 SDK; the current iOS 26.5 SDK upload was accepted.

## Local release without Expo cloud

Install Node, npm, Xcode, CocoaPods and sign in to your Apple Developer team in Xcode Settings → Accounts. Your account must have permission to manage signing and upload builds.

```sh
npm ci
npm test
npm run typecheck
npx expo prebuild --platform ios
```

Generate the production archive with the guarded pipeline. It clears test-only runtime overrides and refreshes cached runtime podspecs before building, then inspects the actual packaged React binary to reject a debug/release C++ layout mismatch:

```sh
npm run archive:ios -- /tmp/Bonjour-1.1.0.xcarchive

xcodebuild -exportArchive \
  -archivePath /tmp/Bonjour-1.1.0.xcarchive \
  -exportPath /tmp/Bonjour-AppStore \
  -exportOptionsPlist scripts/ExportOptions.plist \
  -allowProvisioningUpdates

python3 scripts/check_ios_distribution.py /tmp/Bonjour-AppStore/Bonjour.ipa
```

Before submission, run a standalone **Release** simulator build and the startup regression check:

```sh
npx expo run:ios --configuration Release
python3 scripts/check_ios_archive.py /path/to/Release-iphonesimulator/Bonjour.app
python3 scripts/check_ios_release.py /path/to/Release-iphonesimulator/Bonjour.app
```

The archive pipeline preserves requested capabilities with an intermediate ad-hoc signature before Xcode performs real distribution signing. The IPA check verifies the final signature and Apple/Keychain entitlements; export success alone is insufficient.

The simulator check requires embedded JavaScript, launches the installed app repeatedly without Metro, and fails if the process exits during startup. A successful development-server launch does not replace this test.

For a direct upload, copy the export options to a temporary file and change `destination` from `export` to `upload`, then run the export command with that file. This submits the build to App Store Connect, not public App Store review. An App Store Connect app record with the same bundle ID is required.

Once Apple processes the upload, select the build under the app's TestFlight tab and add it to the intended internal testing group. External testers and public links may require Apple's beta review and additional beta metadata. No tester invitations are sent by these build commands.

Never commit Apple private keys, signing certificates, provisioning profiles, app-specific passwords, or exported IPAs.

References: [Apple upload guidance](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) and [TestFlight overview](https://developer.apple.com/testflight/).

## Beta testing notes

For version 1.1.0 (3), first complete [native provider and backend setup](NATIVE_SETUP.md). The new account-deletion functions must be deployed before testing deletion. Review the [parity checklist](NATIVE_PARITY.md) for unverified live flows.

Suggested “What to Test” text:

> Complete a study plan without an exam date. Sign in and compare your account progress with the web app. Study all four lessons in an unlocked module, resume its 20-question quiz, and submit it. Check that a server-confirmed 16/20 pass unlocks the next module and a failed retake preserves that pass. Test task drafts, private recording upload/playback, Google/Apple callbacks and recovery links. Start TCF and TEF mocks, background/reopen the app, flag questions, test TEF section locking and draft conflict recovery, and share writing responses. Test microphone denial, VoiceOver, large text, offline cached lessons and account switching. Use only a disposable account when testing permanent account deletion.
