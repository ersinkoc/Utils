/**
 * Regression tests for defects found while hardening 1.0.1.
 * Each block reproduces behaviour that was broken in the published build.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get, set, setMut, has, merge } from '../src/plugins/core/object.js';
import { groupBy, keyBy, chunk, first, last, sample, uniqBy } from '../src/plugins/core/array.js';
import { slugify, truncate, template, kebabCase, snakeCase } from '../src/plugins/core/string.js';
import { cloneDeep, mergeDeep, isEqual, diff } from '../src/plugins/optional/deep.js';
import type { DiffChange, DiffChangeMap, DiffResult } from '../src/plugins/optional/deep.js';
import { debounce, throttle, retry } from '../src/plugins/optional/async.js';
import { mapKeys, mapValues, invert } from '../src/plugins/optional/transform.js';
import { Kernel } from '../src/kernel.js';
import { InvalidPathError, MaxRetriesExceededError } from '../src/errors.js';

const protoKeys = () => Object.getOwnPropertyNames(Object.prototype).sort();

describe('prototype pollution', () => {
  const before = protoKeys();
  afterEach(() => {
    expect(protoKeys()).toEqual(before);
  });

  it('setMut rejects __proto__ paths instead of polluting Object.prototype', () => {
    expect(() => setMut({}, '__proto__.polluted', true)).toThrow(InvalidPathError);
    expect(({} as any).polluted).toBeUndefined();
  });

  it('setMut rejects constructor.prototype paths', () => {
    expect(() => setMut({}, 'constructor.prototype.polluted', true)).toThrow(InvalidPathError);
    expect(() => setMut({}, 'a[__proto__].b', true)).toThrow(InvalidPathError);
  });

  it('set rejects unsafe path segments', () => {
    expect(() => set({}, '__proto__.polluted', true)).toThrow(InvalidPathError);
    expect(() => set({}, 'a.constructor.prototype.x', true)).toThrow(InvalidPathError);
  });

  it('get does not expose prototypes', () => {
    expect(get({}, '__proto__')).toBeUndefined();
    expect(get({ a: {} }, 'a.__proto__', 'dflt')).toBe('dflt');
    expect(get({}, 'constructor.prototype', 'dflt')).toBe('dflt');
  });

  it('cloneDeep keeps an own "__proto__" key as data', () => {
    const clone: any = cloneDeep(JSON.parse('{"__proto__":{"isAdmin":true},"a":1}'));
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype);
    expect(clone.isAdmin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(clone, '__proto__')).toBe(true);
    expect(clone.a).toBe(1);
  });

  it('mergeDeep ignores "__proto__" keys from JSON input', () => {
    const merged: any = mergeDeep({ a: 1 }, JSON.parse('{"__proto__":{"isAdmin":true},"b":2}'));
    expect(merged.isAdmin).toBeUndefined();
    expect(merged).toEqual({ a: 1, b: 2 });
  });

  it('groupBy handles "__proto__" and "constructor" group names', () => {
    const items = [{ k: '__proto__' }, { k: 'constructor' }, { k: 'constructor' }];
    const grouped = groupBy(items, 'k');
    expect(Object.getPrototypeOf(grouped)).toBe(Object.prototype);
    expect(grouped['constructor']).toHaveLength(2);
    expect(Object.prototype.hasOwnProperty.call(grouped, '__proto__')).toBe(true);
    expect(grouped['__proto__']).toEqual([{ k: '__proto__' }]);
  });

  it('keyBy, mapKeys and invert store "__proto__" as an own key', () => {
    const keyed = keyBy([{ k: '__proto__', v: 1 }], 'k');
    expect(Object.getPrototypeOf(keyed)).toBe(Object.prototype);
    expect(Object.keys(keyed)).toEqual(['__proto__']);

    const mapped: any = mapKeys({ a: { evil: true } }, () => '__proto__');
    expect(mapped.evil).toBeUndefined();
    expect(Object.keys(mapped)).toEqual(['__proto__']);

    const values: any = mapValues(JSON.parse('{"__proto__":{"evil":true}}'), (v) => v);
    expect(values.evil).toBeUndefined();
    expect(Object.keys(values)).toEqual(['__proto__']);

    const inverted: any = invert({ a: '__proto__' });
    expect(Object.getPrototypeOf(inverted)).toBe(Object.prototype);
    expect(Object.keys(inverted)).toEqual(['__proto__']);
  });

  it('template only reads own properties', () => {
    expect(template('[{{constructor}}][{{toString}}]', {})).toBe('[][]');
    expect(template('{{user.__proto__}}', { user: {} })).toBe('');
    expect(template('{{list.length}}', { list: [1, 2] })).toBe('2');
  });
});

describe('object paths', () => {
  it('has() evaluates the whole path after an array index', () => {
    const data = { items: [{ id: 1 }] };
    expect(has(data, 'items[0].id')).toBe(true);
    expect(has(data, 'items[0].missing')).toBe(false);
    expect(has(data, 'items[5]')).toBe(false);
    expect(has(data, 'items[0]')).toBe(true);
  });

  it('has() only reports own properties', () => {
    expect(has({}, 'toString')).toBe(false);
    expect(has({}, 'constructor')).toBe(false);
    expect(has({ a: { constructor: 1 } }, 'a.constructor')).toBe(true);
  });

  it('set() keeps arrays as arrays', () => {
    const src = { list: [1, 2, 3] };
    const updated = set(src, 'list.1', 9);
    expect(Array.isArray(updated.list)).toBe(true);
    expect(updated.list).toEqual([1, 9, 3]);
    expect(src.list).toEqual([1, 2, 3]);
  });

  it('set() supports array indexes in the middle of a path', () => {
    const src = { items: [{ id: 1 }, { id: 2 }] };
    const updated = set(src, 'items[0].id', 10);
    expect(updated).toEqual({ items: [{ id: 10 }, { id: 2 }] });
    expect(Array.isArray(updated.items)).toBe(true);
    expect(src.items[0].id).toBe(1);
    expect(updated.items[1]).toBe(src.items[1]); // untouched branches are shared
  });

  it('set() and setMut() create arrays for missing bracket indexes', () => {
    expect(set({} as any, 'a[1].b', 1)).toEqual({ a: [undefined, { b: 1 }] });
    const target: any = {};
    setMut(target, 'a[0].b', 1);
    expect(target).toEqual({ a: [{ b: 1 }] });
  });

  it('setMut() supports bracket notation', () => {
    const target = { items: [{ id: 1 }] };
    setMut(target, 'items[0].id', 5);
    expect(target.items[0].id).toBe(5);
  });

  it('set() on an array root returns an array', () => {
    const updated = set([1, 2, 3], '[0]', 0);
    expect(Array.isArray(updated)).toBe(true);
    expect(updated).toEqual([0, 2, 3]);
  });
});

describe('arrays', () => {
  it('chunk() terminates for non-positive or invalid sizes', () => {
    expect(chunk([1, 2, 3], 0)).toEqual([]);
    expect(chunk([1, 2, 3], -1)).toEqual([]);
    expect(chunk([1, 2, 3], NaN)).toEqual([]);
    expect(chunk([1, 2, 3], 1.5)).toEqual([[1], [2], [3]]);
    expect(chunk([1, 2, 3], Infinity)).toEqual([[1, 2, 3]]);
  });

  it('first(arr, n) returns an array whenever n !== 1, as documented', () => {
    expect(first([1], 5)).toEqual([1]);
    expect(first([1, 2, 3], 0)).toEqual([]);
    expect(first([1, 2, 3], -2)).toEqual([]);
  });

  it('last(arr, 0) returns an empty array', () => {
    expect(last([1, 2, 3], 0)).toEqual([]);
    expect(last([1, 2, 3], -1)).toEqual([]);
  });

  it('sample() clamps n', () => {
    expect(sample([1, 2, 3], 0)).toEqual([]);
    expect(sample([1, 2, 3], -1)).toEqual([]);
  });

  it('uniqBy() handles "__proto__" keys', () => {
    expect(uniqBy([{ k: '__proto__' }, { k: '__proto__' }, { k: 'x' }], 'k')).toHaveLength(2);
  });
});

describe('strings', () => {
  it('slugify() transliterates upper-case Cyrillic and Greek', () => {
    expect(slugify('Москва')).toBe('moskva');
    expect(slugify('ПРИВЕТ мир')).toBe('privet-mir');
    expect(slugify('Αθήνα')).toBe('athina');
    expect(slugify('Ελλάς')).toBe('ellas');
    expect(slugify('İSTANBUL Şişli')).toBe('istanbul-sisli');
    expect(slugify('Ёжик')).toBe('yozhik');
  });

  it('truncate() never splits a surrogate pair', () => {
    expect(truncate('😀😀😀', 1)).toBe('...');
    expect(truncate('😀😀😀', 2)).toBe('😀...');
    expect(truncate('a😀b', 2)).toBe('a...');
    expect(truncate('Hello World', 5)).toBe('Hello...');
  });
});

describe('cloneDeep', () => {
  it('works as an Array#map callback', () => {
    const src = [{ a: 1 }, { a: 2 }];
    const out = src.map(cloneDeep);
    expect(out).toEqual(src);
    expect(out[0]).not.toBe(src[0]);
  });

  it('clones typed arrays, Buffers, ArrayBuffers and DataViews', () => {
    const u8 = new Uint8Array([1, 2, 3]);
    const c = cloneDeep(u8);
    expect(c).toBeInstanceOf(Uint8Array);
    expect(Array.from(c)).toEqual([1, 2, 3]);
    c[0] = 9;
    expect(u8[0]).toBe(1);

    const buf = Buffer.from('hi');
    const cb = cloneDeep({ buf }).buf;
    expect(Buffer.isBuffer(cb)).toBe(true);
    expect(cb.toString()).toBe('hi');
    expect(cb.buffer).not.toBe(buf.buffer);

    const f64 = cloneDeep(new Float64Array([1.5, -0]));
    expect(f64).toBeInstanceOf(Float64Array);
    expect(Object.is(f64[1], -0)).toBe(true);

    const ab = new Uint8Array([7]).buffer;
    const cab = cloneDeep(ab);
    expect(cab).toBeInstanceOf(ArrayBuffer);
    expect(cab).not.toBe(ab);
    expect(new Uint8Array(cab)[0]).toBe(7);

    const dv = new DataView(new Uint8Array([1, 2, 3, 4]).buffer, 1, 2);
    const cdv = cloneDeep(dv);
    expect(cdv).toBeInstanceOf(DataView);
    expect(cdv.byteLength).toBe(2);
    expect(cdv.getUint8(0)).toBe(2);
    expect(cdv.buffer).not.toBe(dv.buffer);
  });

  it('preserves the prototype of class instances', () => {
    class Point {
      constructor(public x: number) {}
      get double() {
        return this.x * 2;
      }
    }
    const c = cloneDeep({ p: new Point(2) });
    expect(c.p).toBeInstanceOf(Point);
    expect(c.p.double).toBe(4);
  });

  it('copies own symbol keys and Error messages', () => {
    const sym = Symbol('s');
    const c: any = cloneDeep({ [sym]: { v: 1 } });
    expect(c[sym]).toEqual({ v: 1 });

    const err = new TypeError('boom');
    const ce = cloneDeep({ err }).err;
    expect(ce).toBeInstanceOf(TypeError);
    expect(ce.message).toBe('boom');
    expect(ce).not.toBe(err);
  });

  it('returns uncloneable values (WeakMap, Promise) by reference', () => {
    const wm = new WeakMap();
    const p = Promise.resolve(1);
    const c = cloneDeep({ wm, p });
    expect(c.wm).toBe(wm);
    expect(c.p).toBe(p);
  });
});

describe('mergeDeep', () => {
  it('replaces Dates, Maps, Sets and class instances instead of merging into them', () => {
    const merged = mergeDeep({ at: new Date(1), m: new Map([[1, 'a']]), s: new Set([1]) } as any, {
      at: new Date(2),
      m: new Map([[2, 'b']]),
      s: new Set([2]),
    });
    expect(merged.at.getTime()).toBe(2);
    expect([...merged.m]).toEqual([[2, 'b']]);
    expect([...merged.s]).toEqual([2]);
  });

  it('does not overflow the stack on circular sources', () => {
    const a: any = { name: 'a' };
    a.self = a;
    const merged: any = mergeDeep(a, a);
    expect(merged.name).toBe('a');
    expect(merged.self).toBe(merged);
    expect(merged).not.toBe(a);
  });

  it('does not share nested source objects with the result', () => {
    const source = { nested: { deep: { v: 1 } } };
    const merged: any = mergeDeep({}, source);
    expect(merged.nested).not.toBe(source.nested);
    merged.nested.deep.v = 2;
    expect(source.nested.deep.v).toBe(1);
  });
});

describe('isEqual', () => {
  it('distinguishes different kinds of objects', () => {
    expect(isEqual([], {})).toBe(false);
    expect(isEqual({}, [])).toBe(false);
    expect(isEqual(new Date(0), {})).toBe(false);
    expect(isEqual(new Map([[1, 2]]), new Set([1]))).toBe(false);
    expect(isEqual(new Map(), {})).toBe(false);
    expect(isEqual(/a/, {})).toBe(false);
    expect(isEqual(new Uint8Array([1]), new Int8Array([1]))).toBe(false);
  });

  it('compares prototypes', () => {
    class A {
      x = 1;
    }
    expect(isEqual(new A(), { x: 1 })).toBe(false);
    expect(isEqual(new A(), new A())).toBe(true);
    expect(isEqual(Object.create(null), {})).toBe(true);
  });

  it('compares Set members and Map values deeply', () => {
    expect(isEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }]))).toBe(true);
    expect(isEqual(new Set([{ a: 1 }, { a: 1 }]), new Set([{ a: 1 }, { a: 2 }]))).toBe(false);
    expect(isEqual(new Map([['k', { a: [1] }]]), new Map([['k', { a: [1] }]]))).toBe(true);
    expect(isEqual(new Map([[NaN, 1]]), new Map([[NaN, 1]]))).toBe(true);
  });

  it('handles circular structures', () => {
    const a: any = { x: 1 };
    a.self = a;
    const b: any = { x: 1 };
    b.self = b;
    expect(isEqual(a, b)).toBe(true);
    const c: any = { x: 2 };
    c.self = c;
    expect(isEqual(a, c)).toBe(false);
  });

  it('handles NaN, invalid dates, typed arrays and sparse arrays', () => {
    expect(isEqual({ v: NaN }, { v: NaN })).toBe(true);
    expect(isEqual(new Date(NaN), new Date(NaN))).toBe(true);
    expect(isEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(isEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
    expect(isEqual([, 1], [undefined, 1])).toBe(true); // eslint-disable-line no-sparse-arrays
    expect(isEqual({ a: undefined }, { b: undefined })).toBe(false);
  });

  it('compares own symbol keys', () => {
    const s = Symbol('s');
    expect(isEqual({ [s]: 1 }, { [s]: 2 })).toBe(false);
    expect(isEqual({ [s]: 1 }, { [s]: 1 })).toBe(true);
  });

  it('compares Errors by type and message', () => {
    expect(isEqual(new Error('a'), new Error('a'))).toBe(true);
    expect(isEqual(new Error('a'), new Error('b'))).toBe(false);
    expect(isEqual(new Error('a'), new TypeError('a'))).toBe(false);
  });
});

describe('diff', () => {
  it('reports nested additions and removals', () => {
    expect(diff({ a: { x: 1 } }, { a: { x: 1, y: 2 } } as any)).toEqual({
      changed: { a: { from: { x: 1 }, to: { x: 1, y: 2 } } },
      added: {},
      removed: {},
    });
    expect(diff({ tags: ['a'] }, { tags: ['a', 'b'] })).toEqual({
      changed: { tags: { from: ['a'], to: ['a', 'b'] } },
      added: {},
      removed: {},
    });
  });

  it('reports a type change between object kinds', () => {
    const d = diff({ v: new Date(1) as any }, { v: { a: 1 } });
    expect(d.changed.v).toEqual({ from: new Date(1), to: { a: 1 } });
  });

  it('still reports nested value changes as a nested map', () => {
    expect(diff({ a: { x: 1, y: 1 } }, { a: { x: 2, y: 1 } }).changed).toEqual({
      a: { x: { from: 1, to: 2 } },
    });
  });
});

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('flush() clears the pending state', () => {
    const fn = vi.fn(() => 1);
    const d = debounce(fn, 50);
    d();
    expect(d.flush()).toBe(1);
    expect(d.pending()).toBe(false);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a leading call runs again after flush() once the wait has passed', () => {
    const fn = vi.fn();
    const d = debounce(fn, 50, { leading: true });
    d();
    d.flush();
    vi.advanceTimersByTime(100);
    d();
    expect(fn).toHaveBeenCalledTimes(2);
    d.cancel();
  });

  it('returns the result of the last invocation', () => {
    const d = debounce((x: number) => x * 2, 10, { leading: true });
    expect(d(2)).toBe(4);
    expect(d(3)).toBe(4); // trailing call not yet run
    vi.advanceTimersByTime(10);
    expect(d.flush()).toBe(6); // trailing call ran with the latest arguments
    vi.advanceTimersByTime(10);
    expect(d(5)).toBe(10); // leading call of the next burst
    d.cancel();
  });

  it('honours maxWait', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100, { maxWait: 250 });
    for (let t = 0; t < 600; t += 50) {
      d();
      vi.advanceTimersByTime(50);
    }
    // Without maxWait a steady stream of calls never fires.
    expect(fn).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('trailing:false skips the trailing call and flush() does not run it', () => {
    const fn = vi.fn();
    const d = debounce(fn, 50, { leading: true, trailing: false });
    d();
    d();
    d.flush();
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('waits above 2^31-1 ms keep a single timer and fire on time (1.2.5)', () => {
    const spy = vi.spyOn(globalThis, 'setTimeout');
    const fn = vi.fn();
    const d = debounce(fn, 3_000_000_000);
    d();
    vi.advanceTimersByTime(100);
    // Not re-armed every millisecond.
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    vi.advanceTimersByTime(3_000_000_000 - 101);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a wait of Infinity never fires by itself and arms no timer (1.2.5)', () => {
    const spy = vi.spyOn(globalThis, 'setTimeout');
    const fn = vi.fn();
    const d = debounce(fn, Infinity);
    const t = throttle(fn, Infinity);
    d();
    t();
    t();
    vi.advanceTimersByTime(100);
    expect(spy).not.toHaveBeenCalled();
    expect(fn).toHaveBeenCalledTimes(1); // throttle's leading call
    spy.mockRestore();
  });
});

describe('throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the result of the last invocation', () => {
    const t = throttle((x: number) => x * 2, 10);
    expect(t(2)).toBe(4);
    t.cancel();
  });

  it('leading:false is honoured after the first window', () => {
    const fn = vi.fn();
    const t = throttle(fn, 20, { leading: false });
    t();
    expect(fn).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(40);
    expect(fn).toHaveBeenCalledTimes(1);
    t();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(20);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('never runs a leading call right after a trailing call', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t(1);
    t(2);
    vi.advanceTimersByTime(100); // trailing call with 2
    t(3); // same instant: must wait for the next window
    expect(fn.mock.calls).toEqual([[1], [2]]);
    vi.advanceTimersByTime(100);
    expect(fn.mock.calls).toEqual([[1], [2], [3]]);
  });

  it('flush() runs the pending trailing call', () => {
    const fn = vi.fn((x: number) => x);
    const t = throttle(fn, 100);
    t(1);
    t(2);
    expect(t.flush()).toBe(2);
    expect(t.pending()).toBe(false);
  });

  it('cancel() resets the window', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t();
    t.cancel();
    t();
    expect(fn).toHaveBeenCalledTimes(2);
    t.cancel();
  });

  it('invokes at most once per window under a steady stream', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    for (let i = 0; i < 10; i++) {
      t(i);
      vi.advanceTimersByTime(25);
    }
    vi.advanceTimersByTime(100);
    // calls at 0, 100, 200, and a trailing one at 300
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(fn.mock.calls.length).toBeLessThanOrEqual(4);
    expect(fn).toHaveBeenLastCalledWith(9);
  });
});

describe('retry', () => {
  it('keeps the last error as the cause of MaxRetriesExceededError', async () => {
    const lastError = new Error('db down');
    const err = await retry({
      fn: async () => {
        throw lastError;
      },
      attempts: 2,
      delay: 1,
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MaxRetriesExceededError);
    expect((err as MaxRetriesExceededError).cause).toBe(lastError);
    expect((err as MaxRetriesExceededError).attempts).toBe(2);
  });
});

describe('Kernel', () => {
  it('delivers kernel:destroyed to listeners', async () => {
    const kernel = new Kernel();
    const handler = vi.fn();
    kernel.on('kernel:destroyed', handler);
    await kernel.destroy();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('re-initialises plugins after a failed init()', async () => {
    const kernel = new Kernel();
    let fail = true;
    const dep = { name: 'dep', version: '1.0.0', install: () => {}, onInit: vi.fn() };
    kernel.register(dep);
    kernel.register({
      name: 'flaky',
      version: '1.0.0',
      dependencies: ['dep'],
      install: () => {},
      onInit: () => {
        if (fail) throw new Error('not yet');
      },
    });
    await expect(kernel.init()).rejects.toThrow('not yet');
    expect(kernel.getPluginState('flaky')).toBe('error');

    fail = false;
    await kernel.init();
    expect(kernel.isInitialized()).toBe(true);
    expect(kernel.getPluginState('dep')).toBe('active');
    expect(kernel.getPluginState('flaky')).toBe('active');
    expect(dep.onInit).toHaveBeenCalledTimes(2);
  });
});

describe('mergeDeep with shared references across sources', () => {
  it('does not confuse an object seen in an earlier source with a circular reference', () => {
    const shared = { v: 1 };
    const merged: any = mergeDeep({}, shared as any, { k: shared } as any);
    expect(merged).toEqual({ v: 1, k: { v: 1 } });
    expect(merged.k).not.toBe(merged);
  });
});

describe('Kernel init failures', () => {
  it('a failed dependency sort does not leave init() resolving silently', async () => {
    const kernel = new Kernel();
    kernel.register({ name: 'a', version: '1.0.0', install: () => {} });
    kernel.register({ name: 'b', version: '1.0.0', dependencies: ['a'], install: () => {} });
    // Create a cycle after registration (dependencies are validated only on register).
    kernel.getPlugin('a')!.dependencies = ['b'];

    await expect(kernel.init()).rejects.toThrow('Circular dependency');
    expect(kernel.getState()).toBe('idle');
    // Previously the second call returned the stale (null) init promise and resolved.
    await expect(kernel.init()).rejects.toThrow('Circular dependency');
    expect(kernel.isInitialized()).toBe(false);
  });
});

/**
 * 1.1.1: type-level regressions. These are checked by `tsc -p tsconfig.test.json`
 * (`npm run typecheck`), so the file fails to compile on 1.1.0.
 */
type Equals<A, B> =
  (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false;
const assertType = <T extends true>(_value?: T): void => undefined;

describe('merge typing (1.1.1)', () => {
  it('accepts sources of different shapes and types the result as their intersection', () => {
    const user = { name: 'Ersin', address: { city: 'Istanbul' } };
    // 1.1.0 inferred the source type from the first source: TS2353 on `email`.
    const merged = merge({}, user, { email: 'ersin@example.com' });
    assertType<Equals<(typeof merged)['email'], string>>();
    assertType<Equals<(typeof merged)['address'], { city: string }>>();
    expect(merged.address.city).toBe('Istanbul');
    expect(merged.email).toBe('ersin@example.com');

    // 1.1.0 typed literal sources as a union, so `address` was possibly undefined.
    const literal = merge({}, { name: 'E', address: { city: 'I' } }, { email: 'x' });
    assertType<Equals<(typeof literal)['address'], { city: string }>>();
    expect(literal.address.city).toBe('I');
    expect(literal.email).toBe('x');
  });

  it('keeps the target type when there are no sources and supports explicit type arguments', () => {
    const only = merge({ a: 1 });
    expect(only).toEqual({ a: 1 });
    assertType<Equals<typeof only, { a: number }>>();
    const explicit = merge<{ a: number }, { b: number }>({ a: 1 }, { b: 2 }, { b: 3 });
    assertType<Equals<typeof explicit, { a: number } & { b: number }>>();
    expect(explicit).toEqual({ a: 1, b: 3 });
  });
});

describe('DiffResult typing (1.1.1)', () => {
  it('types nested value-only changes as nested maps', () => {
    const result: DiffResult = diff({ user: { age: 30 } }, { user: { age: 31 } });
    const entry = result.changed.user;
    assertType<Equals<typeof entry, DiffChange | DiffChangeMap>>();
    // 1.1.0 typed every entry as { from, to }, so this assignment compiled.
    // @ts-expect-error a nested map is not a { from, to } change
    const leaf: DiffChange = entry;
    expect(leaf).not.toHaveProperty('from');

    if ('from' in entry && 'to' in entry) {
      throw new Error('expected a nested map');
    }
    const age = entry.age;
    expect(age).toEqual({ from: 30, to: 31 });
  });
});

describe('retry linear backoff documentation (1.1.1)', () => {
  it('waits only between attempts, matching the JSDoc example', async () => {
    const waits: number[] = [];
    const spy = vi
      .spyOn(globalThis, 'setTimeout')
      .mockImplementation((fn: () => void, ms?: number) => {
        waits.push(ms ?? 0);
        fn();
        return 0 as unknown as ReturnType<typeof setTimeout>;
      });
    try {
      await expect(
        retry({
          fn: async () => Promise.reject(new Error('x')),
          attempts: 3,
          delay: 1000,
          backoff: 'linear',
        })
      ).rejects.toThrow(MaxRetriesExceededError);
    } finally {
      spy.mockRestore();
    }
    expect(waits).toEqual([1000, 2000]);

    // 1.1.0's JSDoc claimed "Waits 1000ms, 2000ms, 3000ms" for 3 attempts.
    const source = readFileSync(join(__dirname, '../src/plugins/optional/async.ts'), 'utf8');
    expect(source).not.toContain('3000ms');
    expect(source).toContain('waits 1000ms after the first failure and');
  });
});

describe('kebabCase/snakeCase mixed separators (1.2.4)', () => {
  it('collapses runs of mixed separators into one', () => {
    expect(kebabCase('Hello - World')).toBe('hello-world');
    expect(kebabCase('foo_-bar')).toBe('foo-bar');
    expect(snakeCase('foo _bar')).toBe('foo_bar');
    expect(snakeCase('foo-_bar')).toBe('foo_bar');
  });
});

describe('uniqBy property key (1.2.4)', () => {
  it('compares raw property values like the function form', () => {
    const a = { name: 'a' };
    const b = { name: 'b' };
    expect(uniqBy([{ owner: a }, { owner: b }, { owner: a }], 'owner')).toHaveLength(2);
    expect(uniqBy([{ id: 1 }, { id: '1' }], 'id')).toHaveLength(2);
  });
});

describe('truncate emoji sequences (1.2.4)', () => {
  it('never splits a flag, skin-tone or ZWJ emoji', () => {
    const flag = '\u{1F1F9}\u{1F1F7}';
    const thumb = '\u{1F44D}\u{1F3FD}';
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    expect(truncate(`ab${flag}`, 4)).toBe('ab...');
    expect(truncate(`ab${thumb}`, 4)).toBe('ab...');
    expect(truncate(`ab${family}c`, 5)).toBe('ab...');
    expect(truncate(`ab${flag}x`, 6)).toBe(`ab${flag}...`);
  });
});

describe('path parsing stays linear on unclosed brackets', () => {
  it('get() with a 50k-character path of "[" returns quickly', () => {
    const start = performance.now();
    // No segments: like an empty path, it returns the object itself
    expect(get({ a: 1 }, '['.repeat(50_000))).toEqual({ a: 1 });
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('still parses dotted segments after the last bracket', () => {
    expect(get({ a: [{ b: { c: 3 } }] }, 'a[0].b.c')).toBe(3);
    expect(get({ a: { b: 1 } }, 'a[.b')).toBe(1);
    expect(has({ x: { y: 1 } }, 'x.y')).toBe(true);
  });
});

describe('async event handler rejections (1.2.6)', () => {
  it('reports a rejecting async handler like a throwing one instead of leaving it unhandled', async () => {
    const unhandled: unknown[] = [];
    const probe = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', probe);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const kernel = new Kernel();
      const error = new Error('async handler failed');
      const next = vi.fn();
      kernel.on('evt', async () => {
        throw error;
      });
      kernel.on('evt', next);
      kernel.emit('evt', 1);
      expect(next).toHaveBeenCalledWith(1);
      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).toEqual([]);
      expect(errSpy).toHaveBeenCalledWith('[@oxog/utils] Error in event handler for "evt":', error);
    } finally {
      errSpy.mockRestore();
      process.off('unhandledRejection', probe);
    }
  });
});

describe('errors from plugin hooks (1.2.7)', () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

  it('logs a background plugin init failure nobody listens for', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const kernel = new Kernel();
      await kernel.init();
      kernel.register({
        name: 'late',
        version: '1.0.0',
        install() {},
        onInit: async () => {
          throw new Error('init failed');
        },
      });
      await tick();
      expect(errSpy).toHaveBeenCalledWith(
        '[@oxog/utils] Plugin "late" failed to initialize:',
        expect.objectContaining({ message: 'init failed' })
      );
    } finally {
      errSpy.mockRestore();
    }
  });

  it('keeps the init error when the plugin onError throws or rejects', async () => {
    const unhandled: unknown[] = [];
    const probe = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', probe);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (const onError of [
        () => {
          throw new Error('handler failed');
        },
        () => Promise.reject(new Error('handler failed')),
      ]) {
        const kernel = new Kernel();
        kernel.register({
          name: 'p',
          version: '1.0.0',
          install() {},
          onInit: () => {
            throw new Error('init failed');
          },
          // eslint-disable-next-line @typescript-eslint/no-misused-promises -- async on purpose
          onError,
        });
        await expect(kernel.init()).rejects.toMatchObject({ cause: { message: 'init failed' } });
      }
      await tick();
      expect(unhandled).toEqual([]);
      expect(errSpy).toHaveBeenCalledTimes(2);
    } finally {
      process.off('unhandledRejection', probe);
      errSpy.mockRestore();
    }
  });

  it('unregister() removes a plugin whose onDestroy throws, then rethrows', async () => {
    const kernel = new Kernel();
    kernel.register({
      name: 'p',
      version: '1.0.0',
      install() {},
      onDestroy: () => {
        throw new Error('destroy failed');
      },
    });
    await kernel.init();
    await expect(kernel.unregister('p')).rejects.toThrow('destroy failed');
    expect(kernel.getPluginState('p')).toBeUndefined();
    expect(() => kernel.register({ name: 'p', version: '1.0.0', install() {} })).not.toThrow();
  });
});
