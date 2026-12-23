/**
 * React Native CLI 7 and 8 (RN 0.68 / 0.69) read the Android Java package from a manifest `package`
 * attribute, which the library's real manifest cannot have (AGP 8 rejects it). react-native.config.js
 * points the CLI at a CLI-only manifest instead; it must stay equal to the Gradle namespace and match
 * the real package class.
 */
import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..', '..');
const config = require(path.join(root, 'react-native.config.js'));
const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');

describe('react-native.config.js', () => {
  const android = config.dependency.platforms.android;
  const cliManifest = read('android', android.manifestPath);
  const cliPackage = /package="([^"]+)"/.exec(cliManifest)?.[1];

  it('the CLI-only manifest declares the Gradle namespace and the codegen Java package', () => {
    expect(cliPackage).toBe('com.bgtimerplus');
    expect(read('android', 'build.gradle')).toContain(`namespace "${cliPackage}"`);
    expect(JSON.parse(read('package.json')).codegenConfig.android.javaPackageName).toBe(cliPackage);
  });

  it('the package class lives in that Java package for both package variants', () => {
    for (const variant of ['package-modern', 'package-legacy']) {
      const file = path.join(
        'android',
        'src',
        variant,
        ...cliPackage!.split('.'),
        'RNBackgroundTimerPackage.java'
      );
      expect(read(file)).toContain(`package ${cliPackage};`);
    }
  });

  it('Gradle never uses the CLI-only manifest, and the real one has no package attribute (AGP 8)', () => {
    expect(read('android', 'build.gradle')).not.toContain('src/cli');
    expect(read('android', 'src', 'main', 'AndroidManifest.xml')).not.toMatch(/\bpackage="/);
    // Only a package attribute: no permissions or components that could leak into an app.
    expect(cliManifest).not.toMatch(/<(uses-permission|application|service|receiver)\b/);
  });

  it('uses only manifestPath, a key that React Native CLI 7 to today accept for a dependency', () => {
    expect(Object.keys(config)).toEqual(['dependency']);
    expect(Object.keys(config.dependency.platforms)).toEqual(['android']);
    expect(Object.keys(android)).toEqual(['manifestPath']);
  });

  it('ships in the npm package', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.files).toContain('react-native.config.js');
    expect(pkg.files).toContain('android');
  });
});
