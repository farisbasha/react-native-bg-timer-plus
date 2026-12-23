// React Native CLI autolinking config for this library.
//
// The Android manifest has no `package` attribute: AGP 8 rejects it and the namespace is set in
// android/build.gradle instead. React Native CLI 7 and 8 (RN 0.68 and 0.69) still read the Java package
// from that attribute, so without this file their autolinking fails ("No package name found" or
// `import undefined.RNBackgroundTimerPackage`). `packageName` is part of the CLI's dependency config
// schema from CLI 7 to today; newer CLIs read the same value from the Gradle namespace.
// https://github.com/react-native-community/cli/blob/main/docs/dependencies.md#platformsandroidpackagename
module.exports = {
  dependency: {
    platforms: {
      android: {
        packageName: 'com.bgtimerplus',
      },
    },
  },
};
