# Build 2 startup fix

Build 1 crashed immediately in the standalone Release configuration. The issue was reproduced on an iPhone 17 Pro simulator, independently of Metro.

The native crash was an `EXC_BAD_ACCESS` in `facebook::react::Props::Props`, called by `expo::ExpoViewProps` during `AppContext.registerNativeViews()`.

The packaged React.framework was the debug binary. Local test-only tarball overrides had removed the standard configuration-switching build phases. Changing those environment values followed by `pod install` did not refresh the already-cached runtime podspecs. As a result, the Release application and Expo modules used a React binary with the debug C++ Props/Sealable layout.

## Correction

- Remove the local runtime overrides before distribution builds.
- Refresh React-Core-prebuilt, ReactNativeDependencies and hermes-engine with their normal podspecs, restoring the Debug/Release selection phases.
- Keep the existing dependency versions and app behavior.
- Verify the actual packaged React framework. `Sealable`'s debug-only constructor must be absent in this pinned React Native release.
- Increment the TestFlight build to 2.

`scripts/archive-ios-release.sh` applies this pipeline. `scripts/check_ios_archive.py` rejects the original build 1 archive and accepts the corrected Release runtime. `scripts/check_ios_release.py` checks three standalone cold launches; the corrected runtime passed all three and restored the saved Home screen. The initial, source-build-only experiment did not fix the issue and is not included in the final configuration.

The guarded production archive identified itself as version 1.0.0 build 2 and passed runtime verification. The signed build 2 package was uploaded successfully to App Store Connect on November 30, 2026. An additional isolated fresh-install check reached onboarding without a crash. Physical iPhone verification of the replacement TestFlight build remains necessary after Apple processes the upload.
