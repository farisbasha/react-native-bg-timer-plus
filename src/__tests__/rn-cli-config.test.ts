/**
 * React Native CLI 7 and 8 (RN 0.68 / 0.69) read the Android Java package from the manifest's `package`
 * attribute, which this library cannot set (AGP 8 rejects it). react-native.config.js supplies it instead;
 * it must stay equal to the Gradle namespace and point at the real package class.
 */
import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..', '..');
const config = require(path.join(root, 'react-native.config.js'));

describe('react-native.config.js', () => {
  const android = config.dependency.platforms.android;

  it('packageName matches the Gradle namespace and the codegen Java package', () => {
    const gradle = fs.readFileSync(path.join(root, 'android', 'build.gradle'), 'utf8');
    expect(gradle).toContain(`namespace "${android.packageName}"`);
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.codegenConfig.android.javaPackageName).toBe(android.packageName);
  });

  it('the package class lives in that Java package for both package variants', () => {
    for (const variant of ['package-modern', 'package-legacy']) {
      const file = path.join(
        root,
        'android',
        'src',
        variant,
        ...android.packageName.split('.'),
        'RNBackgroundTimerPackage.java'
      );
      expect(fs.readFileSync(file, 'utf8')).toContain(`package ${android.packageName};`);
    }
  });

  it('the manifest has no package attribute (AGP 8) and the file ships in the npm package', () => {
    const manifest = fs.readFileSync(
      path.join(root, 'android', 'src', 'main', 'AndroidManifest.xml'),
      'utf8'
    );
    expect(manifest).not.toMatch(/\bpackage="/);
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(pkg.files).toContain('react-native.config.js');
  });

  it('uses only keys that React Native CLI accepts for a dependency', () => {
    expect(Object.keys(config)).toEqual(['dependency']);
    expect(Object.keys(config.dependency.platforms)).toEqual(['android']);
    expect(Object.keys(android)).toEqual(['packageName']);
  });
});
