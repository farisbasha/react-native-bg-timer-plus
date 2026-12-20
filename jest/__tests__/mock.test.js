const path = require('path');

describe('jest mock', () => {
  let BT;
  let mod;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.isolateModules(() => {
      mod = require('../index.js');
    });
    BT = mod.default;
  });
  afterEach(() => jest.useRealTimers());

  it('exposes the 2.4.1 surface as jest.fn and drives fake timers', () => {
    const cb = jest.fn();
    const id = BT.setInterval(cb, 1000);
    expect(BT.setInterval).toHaveBeenCalledWith(cb, 1000);
    jest.advanceTimersByTime(3000);
    expect(cb).toHaveBeenCalledTimes(3);
    BT.clearTimeout(id); // cross-clear
    jest.advanceTimersByTime(3000);
    expect(cb).toHaveBeenCalledTimes(3);
    expect(BT.getTimerStats(id)).toMatchObject({ fires: 3, active: false });
  });

  it('runBackgroundTimer / stopBackgroundTimer', () => {
    const cb = jest.fn();
    BT.runBackgroundTimer(cb, 500);
    jest.advanceTimersByTime(1500);
    expect(cb).toHaveBeenCalledTimes(3);
    BT.stopBackgroundTimer();
    jest.advanceTimersByTime(1500);
    expect(cb).toHaveBeenCalledTimes(3);
  });

  it('uses the latest background interval callback and clears timers on pause or unmount', () => {
    const previous = global.IS_REACT_ACT_ENVIRONMENT;
    global.IS_REACT_ACT_ENVIRONMENT = true;
    let renderer;
    try {
      jest.isolateModules(() => {
        const React = require('react');
        const { act, create } = require('react-test-renderer');
        const { useBackgroundInterval } = require('../index.js');
        const first = jest.fn();
        const next = jest.fn();
        function Interval({ callback, delay }) {
          useBackgroundInterval(callback, delay);
          return null;
        }
        const render = (callback, delay) => React.createElement(Interval, { callback, delay });
        try {
          act(() => {
            renderer = create(render(first, 100));
          });
          jest.advanceTimersByTime(100);
          expect(first).toHaveBeenCalledTimes(1);
          jest.advanceTimersByTime(50);
          act(() => renderer.update(render(next, 100)));
          jest.advanceTimersByTime(50);
          expect(first).toHaveBeenCalledTimes(1);
          expect(next).toHaveBeenCalledTimes(1);

          act(() => renderer.update(render(next, null)));
          jest.advanceTimersByTime(200);
          expect(next).toHaveBeenCalledTimes(1);
          act(() => renderer.update(render(next, 100)));
          jest.advanceTimersByTime(100);
          expect(next).toHaveBeenCalledTimes(2);
        } finally {
          if (renderer) act(() => renderer.unmount());
        }
        jest.advanceTimersByTime(200);
        expect(next).toHaveBeenCalledTimes(2);
      });
    } finally {
      global.IS_REACT_ACT_ENVIRONMENT = previous;
    }
  });

  it('emits default and explicit background task expiry events until reset', () => {
    const listener = jest.fn();
    mod.onBackgroundTaskExpiring(listener);
    BT.__emitBackgroundTaskExpiring();
    expect(listener).toHaveBeenLastCalledWith({ remaining: 0 });
    BT.__emitBackgroundTaskExpiring({ remaining: 12 });
    expect(listener).toHaveBeenLastCalledWith({ remaining: 12 });
    BT.__reset();
    BT.__emitBackgroundTaskExpiring();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('clears onForegroundServiceEvent listeners on reset', () => {
    const listener = jest.fn();
    mod.onForegroundServiceEvent(listener);
    BT.__reset();
    BT.__emitForegroundServiceEvent({ state: 'started' });
    expect(listener).not.toHaveBeenCalled();
  });

  it('sleep + abort', async () => {
    const p = BT.sleep(100);
    jest.advanceTimersByTime(100);
    await expect(p).resolves.toBeUndefined();
    const ac = new AbortController();
    const q = BT.sleep(100, { signal: ac.signal });
    ac.abort();
    await expect(q).rejects.toBeDefined();
  });

  it('named exports and helpers', async () => {
    expect(Object.keys(mod)).toEqual(
      expect.arrayContaining([
        'default',
        'setTimeout',
        'sleep',
        'useBackgroundInterval',
        'configure',
      ])
    );
    await expect(mod.startForegroundService({})).resolves.toBe(false);
    const l = jest.fn();
    mod.onForegroundServiceEvent(l);
    BT.__emitForegroundServiceEvent({ state: 'started' });
    expect(l).toHaveBeenCalledWith({ state: 'started' });
    BT.setTimeout(() => {}, 5);
    BT.__reset();
    expect(BT.uniqueId).toBe(0);
  });

  it('mirrors round-2 semantics: cleared sleep rejects, old runBackgroundTimer signal is inert', async () => {
    jest.useFakeTimers();
    const p = BT.sleep(1000);
    BT.clearAll();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    const old = new AbortController();
    BT.runBackgroundTimer(() => {}, 100, { signal: old.signal });
    BT.runBackgroundTimer(() => {}, 100);
    const current = BT.backgroundTimer;
    old.abort();
    expect(BT.callbacks[current]).toBeDefined();
    BT.stop.mockClear();
    BT.clearAll();
    expect(BT.stop).toHaveBeenCalled();
    jest.useRealTimers();
    BT.__reset();
  });

  it('Infinity / > 2^31-1 ms never fire, like the native library (Node would fire at once)', () => {
    jest.useFakeTimers();
    const cb = jest.fn();
    const a = BT.setTimeout(cb, Infinity);
    BT.setTimeout(cb, 2 ** 40);
    jest.advanceTimersByTime(10 * 60 * 1000);
    expect(cb).not.toHaveBeenCalled();
    expect(BT.getTimerStats(a)).toMatchObject({ active: true, delayMs: Number.MAX_SAFE_INTEGER });
    BT.clearTimeout(a);
    expect(BT.getTimerStats(a).active).toBe(false);
    jest.useRealTimers();
    BT.__reset();
  });

  it('setup file mocks both module names', () => {
    const setupPath = path.join(__dirname, '..', 'setup.js');
    expect(require('fs').readFileSync(setupPath, 'utf8')).toContain(
      "'react-native-background-timer'"
    );
  });
});
