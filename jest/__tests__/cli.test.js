const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const cli = path.join(root, 'bin', 'cli.js');

function runCli(cwd, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 5000,
  });
  expect(result.error).toBeUndefined();
  return result;
}

describe('CLI', () => {
  let cwd;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-timer-cli-'));
  });

  afterEach(() => {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  function addProvider(name) {
    const dir = path.join(cwd, 'node_modules', name);
    const android = path.join(dir, 'android', 'src', 'main', 'java');
    fs.mkdirSync(android, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version: '1.0.0' }));
    fs.writeFileSync(
      path.join(android, 'Provider.java'),
      'class Provider { String name = "RNBackgroundTimer"; }\n'
    );
  }

  it('prints usage and exits successfully without arguments', () => {
    const result = runCli(cwd);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage:');
    expect(result.stdout).toContain('react-native-bg-timer-plus doctor');
  });

  it('doctor exits successfully if there is no provider', () => {
    const result = runCli(cwd, 'doctor');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('No RNBackgroundTimer provider found.');
  });

  it('doctor exits successfully and lists a single provider', () => {
    addProvider('timer-one');

    const result = runCli(cwd, 'doctor');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('timer-one@1.0.0');
  });

  it('doctor exits with code 1 and lists both unscoped and scoped providers', () => {
    addProvider('timer-one');
    addProvider('@fixture/timer-two');

    const result = runCli(cwd, 'doctor');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('2 packages provide the native module RNBackgroundTimer');
    expect(result.stderr).toContain('timer-one@1.0.0');
    expect(result.stderr).toContain('@fixture/timer-two@1.0.0');
  });

  const manifestBuilt = fs.existsSync(path.join(root, 'plugin', 'build', 'manifest.js'));
  const manifestCases = manifestBuilt ? describe : describe.skip;
  manifestCases('manifest (requires npm run build)', () => {
    it('prints manifest XML with the dataSync foreground-service permission', () => {
      const result = runCli(cwd, 'manifest', '--types', 'dataSync');
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('<uses-permission');
      expect(result.stdout).toContain('android.permission.FOREGROUND_SERVICE_DATA_SYNC');
      expect(result.stdout).toContain('android:foregroundServiceType="dataSync"');
    });

    it('omits notification permission when --no-notification-permission is set', () => {
      const result = runCli(cwd, 'manifest', '--no-notification-permission');
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('android.permission.FOREGROUND_SERVICE_DATA_SYNC');
      expect(result.stdout).not.toContain('android.permission.POST_NOTIFICATIONS');
    });
  });
});
