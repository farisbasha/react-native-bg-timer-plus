# Changelog

All notable changes to `react-native-bg-timer-plus` are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Versions start at 2.5.0 so that `^2.4.1` peer ranges of
`react-native-background-timer` accept this package through an npm alias.

## [2.5.3] - 2026-12-24

### Fixed

- Autolinking on React Native 0.68 and 0.69 (React Native CLI 7 and 8). Those CLIs read the Java package from the
  `package` attribute of the library's `AndroidManifest.xml`, which this library cannot set because AGP 8 rejects it.
  RN 0.69 failed with "No package name found", and RN 0.68 generated `import undefined.RNBackgroundTimerPackage`. A
  `react-native.config.js` now points the CLI at a CLI-only manifest that declares the package. Gradle never reads
  it (#13).

### Compatibility

- The example app runs on React Native 0.89.1 (dev dependencies too). Device check on a Samsung Galaxy A22 (Android 13,
  release build, New Architecture): self-test pass, and a 3-minute screen-off interval run fired 180 of 180 ticks, 0 missed.
- React Native 0.68.7, 0.69.12, 0.70.15 and 0.71.19: fresh Old Architecture apps with the alias install build an Android
  release APK. This was a one-off check on GitHub-hosted runners, not part of CI. Before the fix above, 0.68 and 0.69
  did not build. On the A22, the RN 0.70.15 app (compile and target SDK raised to 33 for Play Protect) used the native
  backend on the Old Architecture, and `runBackgroundTimer` ticked and stopped.

### Docs

- README: a quick start for new projects, including how to check that the native backend is in the build
  (`getInfo().backend`). New troubleshooting entries: `pod install` duplicate, the `^2.4.1` peer warning, the Jest
  `NativeEventEmitter` error, and Expo plugin options that have no effect.
- AGENTS.md: "Verify the result" steps and a "Facts" list for coding agents.

### Tests

- `useBackgroundInterval`: the `missedTickPolicy` and `signal` options, restarting when `delay`, the policy or the signal
  changes (and not on a plain re-render), a stable handle, and `getStats()` while paused (#18).

## [2.5.2] - 2026-12-21

- npm keywords: multi-word keywords are now hyphenated (`timer-stops-in-background`, `react-native-background-timer-alternative`), because npm strips the spaces and the run-together words never matched a search.
- The Jest mock clears background task expiry and foreground service event listeners on reset, with test coverage for both.

## [2.5.1] - 2026-12-12

No changes to the library's behaviour. This release updates the README and package keywords on the npm page.

### Docs

- README: the opening line says what the package is (background `setTimeout` and `setInterval` for React Native,
  a drop-in for `react-native-background-timer`); a "Migrate in one minute" section at the top; badges for weekly
  downloads, New + Old Architecture and the bundled Jest mock.
- `package.json` keywords: the `react-native-background-timer` replacement and alternative terms come first.
- README: a "More from the maintainer" section.
- Example app README: what each device check does (#17).

### Tests

- Tests for the web bridge (`resolveBridge.web.ts`) (#16) and tick boundary cases (#21).

Thanks to @TariQMah, @dev-sarthi and @bugs0000 for their first contributions.

## [2.5.0] - 2026-12-08

First release of `react-native-bg-timer-plus`, a drop-in for `react-native-background-timer` 2.4.1. Use it through
the npm alias `"react-native-background-timer": "npm:react-native-bg-timer-plus@^2.5.0"`.

### Added

- Same default export, methods, fields, native module name (`RNBackgroundTimer`) and events as 2.4.1; ships its own
  types (`TimeoutId`, `IntervalId` and more).
- New Architecture (codegen TurboModule, bridgeless) and Old Architecture (hand-written legacy spec); RN 0.71+
  (0.68-0.70 best effort).
- Native-owned timers on the native clock (Android `elapsedRealtime`, iOS `mach_continuous_time`); missed-tick policies `coalesce` (default), `burst`, `skip`.
- One batched native event per scheduler pass with backpressure (`ack`, `ackTimeoutMs`).
- `sleep()`, `AbortSignal` on every scheduling API (`scheduleTimeout`, `scheduleInterval`, `runBackgroundTimer`),
  `useBackgroundInterval` hook, per-timer stats, `getInfo()`, `clearAll()`, named exports for every method.
- `patchGlobalTimers()`: collision-safe routing of the global timers through this library, with `unpatch()`.
- `configure({ idStart, forwardUnknownClears })` for apps whose SDKs patch the global timers.
- Android: wake lock modes (`start`, `whileTimersActive`, `never`) and timeout, optional AlarmManager backstop, opt-in
  foreground service (Expo config plugin, Gradle property or manual manifest) with typed errors and events.
- iOS: one shared background task with an expiration event (`onBackgroundTaskExpiring`),
  `getBackgroundTimeRemaining()`; privacy manifest.
- Jest mock (`/jest`, `/jest/setup`); JS fallback for web, Jest and missing native modules.
- Build-time duplicate detection (Gradle + CocoaPods) and `npx react-native-bg-timer-plus doctor` / `manifest`.

### Fixed (compared with react-native-background-timer 2.4.1)

- `clearTimeout` / `clearInterval` / `stopBackgroundTimer` now cancel the native timer
  ([#310](https://github.com/ocetnik/react-native-background-timer/issues/310)).
- Intervals no longer drift: native fixed grid instead of re-arming from JS after every tick.
- No `NativeEventEmitter` `addListener` / `removeListeners` warning
  ([#366](https://github.com/ocetnik/react-native-background-timer/issues/366)).
- Jest no longer fails with "new NativeEventEmitter() requires a non-null argument"
  ([#367](https://github.com/ocetnik/react-native-background-timer/issues/367)).
- Valid wake lock tag `RNBackgroundTimer:timers` (Android lint `InvalidWakeLockTag`,
  [#531](https://github.com/ocetnik/react-native-background-timer/issues/531)).
- One shared iOS background task instead of one per timer ("Background task creates the risk of termination",
  [#373](https://github.com/ocetnik/react-native-background-timer/issues/373)).
- `runBackgroundTimer` called twice no longer leaks the first timer; `stopBackgroundTimer` before the start event works.
- Extra `setTimeout(fn, ms, ...args)` arguments reach the callback; Android `start()` returns a Promise.
- Web no longer crashes (window timers with the same API).

[2.5.3]: https://github.com/farisbasha/react-native-bg-timer-plus/compare/v2.5.2...v2.5.3
[2.5.2]: https://github.com/farisbasha/react-native-bg-timer-plus/compare/v2.5.1...v2.5.2
[2.5.1]: https://github.com/farisbasha/react-native-bg-timer-plus/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/farisbasha/react-native-bg-timer-plus/releases/tag/v2.5.0
