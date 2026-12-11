# react-native-bg-timer-plus example app

The React Native 0.88 example uses this checkout under the `react-native-background-timer` alias. See the [Samsung A22 device results](../README.md#device-tested) for the recorded Android runs.

## Install and run

Set up the [React Native build tools](https://reactnative.dev/docs/set-up-your-environment) for your platform. From the repository root, install both sets of dependencies:

```sh
npm ci
cd example
npm ci
```

From `example/`, start Metro with `npm start`. In another terminal in `example/`, run `npm run android` with a device or emulator connected. On macOS, install the iOS pods before running the simulator build:

```sh
bundle install
(cd ios && bundle exec pod install)
npm run ios
```

## Run device checks

With the example app installed, send a `bgtp://run/<test>` link to the runner in [`src/deviceTests.ts`](src/deviceTests.ts).

```sh
# Android
adb shell am start -a android.intent.action.VIEW -d "bgtp://run/selftest" com.bgtimerplus.example

# iOS simulator
xcrun simctl openurl booted "bgtp://run/selftest"
```

Available checks are `info`, `cancel`, `policy`, `sleep`, `collision`, `drift`, `drift-stop`, `fgs-start`, `fgs-stop`, `fgs-race`, `fgs-badtype`, and `selftest`. The `fgs-*` checks are for Android. `selftest` runs a short set of checks, including the foreground-service checks on Android. Run the longer drift check separately.

For example, `bgtp://run/drift?seconds=900&period=1000` measures drift at one-second intervals for 15 minutes. The drift options are:

| Query parameter | Meaning | Default |
| --- | --- | --- |
| `period` | Interval in milliseconds | `1000` |
| `seconds` | Run duration in seconds | `600` |
| `wakelock` | Android wake-lock mode. Use `whileTimersActive`, `start`, or `never`. | `whileTimersActive` |
| `fgs=1` | Start the Android foreground service. | Off |

Use `bgtp://run/drift-stop` to end an active drift run early. When sending a query string through `adb shell`, quote the whole remote command so its shell receives the URL quoted:

```sh
adb shell 'am start -a android.intent.action.VIEW -d "bgtp://run/drift?seconds=900&period=1000" com.bgtimerplus.example'
```

Each check emits a `BGTP_RESULT` line containing a JSON object with `test` and `pass` fields. For `selftest`, use the final result with `"test":"selftest"` for the overall outcome. On Android, run `adb logcat | grep BGTP_` to see results and progress.
