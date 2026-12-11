import { coerceDelay, computeTick, isPolicy } from '../core/tick';

// Mirrors android/src/test/java/com/bgtimerplus/TimerSchedulerTest.java.
describe('computeTick (drift-free grid)', () => {
  it.each(['coalesce', 'burst', 'skip'] as const)(
    '%s fires once exactly on the deadline',
    (policy) => {
      expect(computeTick(100, 25, 100, policy, 1000)).toEqual({
        count: 1,
        missed: 0,
        driftMs: 0,
        nextDeadline: 125,
      });
    }
  );

  it('does not report negative drift after an early wake-up', () => {
    expect(computeTick(100, 25, 90, 'coalesce', 1000)).toEqual({
      count: 1,
      missed: 0,
      driftMs: 0,
      nextDeadline: 125,
    });
  });

  it.each([
    ['coalesce', 1, 1],
    ['burst', 2, 0],
    ['skip', 0, 1],
  ] as const)('%s handles a wake-up exactly one period late', (policy, count, missed) => {
    expect(computeTick(100, 25, 125, policy, 1000)).toEqual({
      count,
      missed,
      driftMs: 0,
      nextDeadline: 150,
    });
  });

  it('keeps the grid when a wake-up is late', () => {
    const r = computeTick(100, 100, 130, 'coalesce', 1000);
    expect(r).toEqual({ count: 1, missed: 0, driftMs: 30, nextDeadline: 200 });
  });
  it('coalesce fires once and reports missed ticks', () => {
    expect(computeTick(100, 100, 1050, 'coalesce', 1000)).toEqual({
      count: 1,
      missed: 9,
      driftMs: 50,
      nextDeadline: 1100,
    });
  });
  it('burst fires every missed tick, capped', () => {
    expect(computeTick(100, 100, 1050, 'burst', 1000).count).toBe(10);
    const capped = computeTick(100, 100, 1050, 'burst', 3);
    expect(capped.count).toBe(3);
    expect(capped.missed).toBe(7);
    expect(computeTick(100, 100, 1050, 'burst', 1)).toEqual({
      count: 1,
      missed: 9,
      driftMs: 50,
      nextDeadline: 1100,
    });
  });
  it('skip drops late ticks but fires on-time ones', () => {
    expect(computeTick(100, 100, 1050, 'skip', 1000)).toMatchObject({ count: 0, missed: 9 });
    expect(computeTick(1100, 100, 1105, 'skip', 1000)).toMatchObject({ count: 1, missed: 0 });
  });
  it('never schedules in the past', () => {
    for (let now = 100; now < 2000; now += 37) {
      expect(computeTick(100, 100, now, 'coalesce', 1000).nextDeadline).toBeGreaterThan(now);
    }
  });
});

describe('coerceDelay', () => {
  it.each([
    [undefined, 0],
    [null, 0],
    [NaN, 0],
    [-5, 0],
    ['25', 25],
    [12.5, 12.5],
    [Infinity, Number.MAX_SAFE_INTEGER],
  ])('%p -> %p', (input, out) => {
    expect(coerceDelay(input)).toBe(out);
  });
});

describe('isPolicy', () => {
  it.each(['coalesce', 'burst', 'skip'])('accepts %p', (policy) => {
    expect(isPolicy(policy)).toBe(true);
  });

  it.each(['other', '', undefined, null, 1])('rejects %p', (value) => {
    expect(isPolicy(value)).toBe(false);
  });
});
