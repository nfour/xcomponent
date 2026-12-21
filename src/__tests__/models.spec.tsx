import { renderHook } from '@testing-library/react';
import { autorun, configure, isAction, observable, runInAction } from 'mobx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { X } from '../XComponent';
import { AsyncValue, BoolValue, Value } from '../mobx';

describe('models', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    configure({ enforceActions: 'always' });
    warn = vi.spyOn(console, 'warn');
  });

  afterEach(() => {
    const warnings = [...warn.mock.calls];

    warn.mockRestore();
    configure({ enforceActions: 'observed' });
    expect(warnings).toEqual([]);
  });

  it('Value.set is a bound action', () => {
    const v = new Value(1);
    const { set } = v;

    expect(isAction(v.set)).toBe(true);
    set(2);
    expect(v.value).toBe(2);
  });

  it('BoolValue methods are bound actions', () => {
    const b = new BoolValue(false);
    const { toggle, setTrue, setFalse, set } = b;

    expect([toggle, setTrue, setFalse, set].every(isAction)).toBe(true);
    toggle();
    expect(b.isTrue).toBe(true);
    setFalse();
    expect(b.isFalse).toBe(true);
    setTrue();
    expect(b.value).toBe(true);
    set(false);
    expect(b.value).toBe(false);
  });

  it('AsyncValue methods are bound actions and settle the queue in an action', async () => {
    const v = new AsyncValue(async (n: number) => n * 2);
    const { query, set, reset } = v;
    const pending: boolean[] = [];
    const dispose = autorun(() => pending.push(v.isPending));

    expect([query, set, reset].every(isAction)).toBe(true);

    await query(21);
    expect(v.value).toBe(42);
    expect(pending).toEqual([false, true, false]);

    set(1);
    expect(v.value).toBe(1);
    reset();
    expect(v.value).toBe(undefined);

    dispose();
  });

  it('useReaction compares values structurally by default', () => {
    const store = observable({ a: 1 });
    const effect = vi.fn();

    const { unmount } = renderHook(() =>
      X.useReaction(() => ({ list: [store.a % 2] }), effect),
    );

    expect(effect).toHaveBeenCalledTimes(1);
    // A new but structurally equal value doesn't fire the effect
    runInAction(() => (store.a = 3));
    expect(effect).toHaveBeenCalledTimes(1);
    runInAction(() => (store.a = 2));
    expect(effect).toHaveBeenCalledTimes(2);
    expect(effect).toHaveBeenLastCalledWith(
      { list: [0] },
      { list: [1] },
      expect.anything(),
    );

    unmount();
  });

  it.each([
    ['0 and -0', 0, -0],
    ['reordered Maps', new Map([[1, 1], [2, 2]]), new Map([[2, 2], [1, 1]])],
    ['reordered Sets', new Set([1, 2]), new Set([2, 1])],
  ])(
    'useReaction uses mobx\'s structural comparer, so %s are different',
    (_, first, second) => {
      const store = observable({ flip: false });
      const effect = vi.fn();

      const { unmount } = renderHook(() =>
        X.useReaction(() => (store.flip ? second : first), effect),
      );

      expect(effect).toHaveBeenCalledTimes(1);
      runInAction(() => (store.flip = true));
      expect(effect).toHaveBeenCalledTimes(2);

      unmount();
    },
  );
});
