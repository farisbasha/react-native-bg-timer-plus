import { act, create } from 'react-test-renderer';
import { setup } from './fakeBridge';

let mockFake: ReturnType<typeof setup>;
jest.mock('../instance', () => ({
  __esModule: true,
  get default() {
    return mockFake.timer;
  },
}));

import { useBackgroundInterval } from '../useBackgroundInterval';
import type { AbortSignalLike, MissedTickPolicy } from '../types';

interface Props {
  delay: number | null;
  missedTickPolicy?: MissedTickPolicy;
  signal?: AbortSignalLike;
}

describe('useBackgroundInterval', () => {
  beforeEach(() => {
    mockFake = setup();
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  });

  it('schedules on mount, uses the latest callback, pauses with null, clears on unmount', () => {
    const calls: string[] = [];
    let handle: any;
    function C({ label, delay }: { label: string; delay: number | null }) {
      handle = useBackgroundInterval(() => calls.push(label), delay);
      return null;
    }
    let r: any;
    act(() => {
      r = create(<C label="a" delay={100} />);
    });
    expect(handle.id).toBe(1);
    expect(mockFake.bridge.scheduled.get(1)).toMatchObject({ periodMs: 100 });

    act(() => r.update(<C label="b" delay={100} />));
    expect(handle.id).toBe(1); // not restarted on re-render
    mockFake.bridge.fire([1]);
    expect(calls).toEqual(['b']);
    expect(handle.getStats()).toMatchObject({ fires: 1 });

    act(() => r.update(<C label="b" delay={null} />));
    expect(handle.id).toBeNull();
    expect(mockFake.bridge.scheduled.size).toBe(0);

    act(() => r.update(<C label="b" delay={50} />));
    expect(handle.id).toBe(2);
    act(() => r.unmount());
    expect(mockFake.bridge.scheduled.size).toBe(0);
  });

  function mount(initial: Props) {
    const handles: any[] = [];
    function C({ delay, missedTickPolicy, signal }: Props) {
      handles.push(useBackgroundInterval(() => {}, delay, { missedTickPolicy, signal }));
      return null;
    }
    let r: any;
    act(() => {
      r = create(<C {...initial} />);
    });
    return {
      get handle() {
        return handles[handles.length - 1];
      },
      handles,
      update: (p: Props) => act(() => r.update(<C {...p} />)),
      unmount: () => act(() => r.unmount()),
    };
  }

  it('forwards missedTickPolicy to the native schedule and the stats', () => {
    const m = mount({ delay: 100, missedTickPolicy: 'skip' });
    expect(mockFake.bridge.scheduled.get(1)).toMatchObject({ periodMs: 100, policy: 'skip' });
    expect(m.handle.getStats()).toMatchObject({
      id: 1,
      kind: 'interval',
      missedTickPolicy: 'skip',
    });
    m.unmount();
  });

  it('uses the configured default policy when missedTickPolicy is not given', () => {
    const m = mount({ delay: 100 });
    expect(mockFake.bridge.scheduled.get(1)).toMatchObject({ policy: 'coalesce' });
    m.unmount();
  });

  it('restarts when missedTickPolicy changes', () => {
    const m = mount({ delay: 100, missedTickPolicy: 'skip' });
    m.update({ delay: 100, missedTickPolicy: 'burst' });
    expect(m.handle.id).toBe(2);
    expect(mockFake.bridge.scheduled.has(1)).toBe(false);
    expect(mockFake.bridge.scheduled.get(2)).toMatchObject({ policy: 'burst' });
    m.unmount();
  });

  it('clears the interval when the signal aborts; the handle keeps the cleared id', () => {
    const ac = new AbortController();
    const m = mount({ delay: 100, signal: ac.signal });
    expect(m.handle.id).toBe(1);
    expect(mockFake.bridge.scheduled.has(1)).toBe(true);

    act(() => ac.abort());
    expect(mockFake.bridge.scheduled.size).toBe(0);
    expect(mockFake.timer.getActiveTimerCount()).toBe(0);
    // The hook does not re-render on abort: id still names the finished timer, whose stats say inactive.
    expect(m.handle.id).toBe(1);
    expect(m.handle.getStats()).toMatchObject({ id: 1, active: false });

    // Re-rendering with the same aborted signal does not schedule again.
    m.update({ delay: 100, signal: ac.signal });
    expect(mockFake.bridge.calls.filter((c) => c.method === 'schedule')).toHaveLength(1);

    // Unmount after abort does not throw and leaves nothing scheduled.
    m.unmount();
    expect(mockFake.bridge.scheduled.size).toBe(0);
  });

  it('never schedules natively with an already-aborted signal', () => {
    const ac = new AbortController();
    ac.abort();
    const m = mount({ delay: 100, signal: ac.signal });
    expect(mockFake.bridge.calls.filter((c) => c.method === 'schedule')).toHaveLength(0);
    expect(m.handle.getStats()).toMatchObject({ active: false });
    m.unmount();
  });

  it('restarts with a new signal and stops listening to the old one', () => {
    const first = new AbortController();
    const second = new AbortController();
    const m = mount({ delay: 100, signal: first.signal });
    m.update({ delay: 100, signal: second.signal });
    expect(m.handle.id).toBe(2);
    expect(mockFake.bridge.scheduled.has(1)).toBe(false);

    act(() => first.abort()); // the old signal must not clear the new interval
    expect(mockFake.bridge.scheduled.has(2)).toBe(true);
    act(() => second.abort());
    expect(mockFake.bridge.scheduled.size).toBe(0);
    m.unmount();
  });

  it('restarts when delay changes, but not on a re-render with the same props', () => {
    const m = mount({ delay: 100, missedTickPolicy: 'skip' });
    const schedules = () => mockFake.bridge.calls.filter((c) => c.method === 'schedule').length;
    const cancels = () => mockFake.bridge.calls.filter((c) => c.method === 'cancel').length;

    m.update({ delay: 100, missedTickPolicy: 'skip' });
    m.update({ delay: 100, missedTickPolicy: 'skip' });
    expect(schedules()).toBe(1);
    expect(cancels()).toBe(0);
    expect(m.handle.id).toBe(1);

    m.update({ delay: 200, missedTickPolicy: 'skip' });
    expect(cancels()).toBe(1);
    expect(mockFake.bridge.calls.find((c) => c.method === 'cancel')!.args[0]).toBe(1);
    expect(schedules()).toBe(2);
    expect(m.handle.id).toBe(2);
    expect(mockFake.bridge.scheduled.get(2)).toMatchObject({ periodMs: 200, policy: 'skip' });
    expect([...mockFake.bridge.scheduled.keys()]).toEqual([2]);
    m.unmount();
  });

  it('returns the same handle object across re-renders', () => {
    const m = mount({ delay: 100 });
    m.update({ delay: 200 });
    m.update({ delay: null });
    expect(new Set(m.handles).size).toBe(1);
    m.unmount();
  });

  it('getStats() returns undefined while paused', () => {
    const m = mount({ delay: null });
    expect(m.handle.id).toBeNull();
    expect(m.handle.getStats()).toBeUndefined();
    expect(mockFake.bridge.calls.filter((c) => c.method === 'schedule')).toHaveLength(0);

    m.update({ delay: 100 });
    expect(m.handle.getStats()).toMatchObject({ id: 1, active: true });
    m.update({ delay: null });
    expect(m.handle.getStats()).toBeUndefined();
    m.unmount();
  });
});
