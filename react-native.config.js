// React Native CLI autolinking config for this library.
//
// The Android manifest in src/main has no `package` attribute: AGP 8 rejects it, and the namespace is
// set in android/build.gradle instead. React Native CLI 7 and 8 (RN 0.68 and 0.69) still read the Java
// package from that attribute. Without this file, RN 0.69 fails with "No package name found" and RN
// 0.68 generates `import undefined.RNBackgroundTimerPackage`. `manifestPath` (relative to android/) points
// the CLI at a manifest that only declares the package. Gradle never reads that file. Every CLI version
// from 7 to today accepts this key, while `packageName` is rejected by CLI 7. Newer CLIs read the same
// package from the Gradle namespace.
// https://github.com/react-native-community/cli/blob/main/docs/dependencies.md
module.exports = {
  dependency: {
    platforms: {
      android: {
        manifestPath: 'src/cli/AndroidManifest.xml',
      },
    },
  },
};
