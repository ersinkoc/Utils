import { describe, it, expect, jest, afterEach } from '@jest/globals';
import { get, set, setMut, has, merge, pick } from '../src/plugins/core/object.js';
import { first, last } from '../src/plugins/core/array.js';
import { truncate, template } from '../src/plugins/core/string.js';
import { cloneDeep, isEqual, diff, mergeDeep } from '../src/plugins/optional/deep.js';
import { debounce } from '../src/plugins/optional/async.js';
import { parsePath } from '../src/internal.js';
import { Kernel } from '../src/kernel.js';

describe('path parsing', () => {
  it('supports dot, bracket and quoted bracket segments', () => {
    expect(parsePath('a.b[0].c')).toEqual([
      { key: 'a', index: false },
      { key: 'b', index: false },
      { key: '0', index: true },
      { key: 'c', index: false },
    ]);
    expect(parsePath("a['b.c'][\"d\"]")).toEqual([
      { key: 'a', index: false },
      { key: 'b.c', index: false },
      { key: 'd', index: false },
    ]);
    expect(parsePath('a[].b..c')).toEqual([
      { key: 'a', index: false },
      { key: 'b', index: false },
      { key: 'c', index: false },
    ]);
    expect(parsePath(3 as unknown as string)).toEqual([{ key: '3', index: false }]);
  });

  it("get supports quoted keys containing dots", () => {
    expect(get({ 'a.b': { c: 1 } }, "['a.b'].c")).toBe(1);
  });
});

describe('object edge cases', () => {
  it('get reads own "constructor" data but returns the default for inherited ones', () => {
    expect(get({ constructor: 'Bob' }, 'constructor')).toBe('Bob');
    expect(get({}, 'constructor', 'none')).toBe('none');
    expect(get({ s: 'abc' }, 's.length')).toBe(3);
    expect(get({ fn: () => 1 }, 'fn', 'dflt')).toBe('dflt');
  });

  it('set/setMut return the input unchanged for an empty path or a non-object', () => {
    const obj = { a: 1 };
    expect(set(obj, '', 2)).toBe(obj);
    expect(setMut(obj, '', 2)).toBe(obj);
    expect(setMut(null, 'a', 1)).toBeNull();
    expect(set(5 as unknown as object, 'a', 1)).toBe(5);
  });

  it('setMut replaces primitives on the path', () => {
    const target: any = { a: 'x' };
    setMut(target, 'a.b', 1);
    expect(target).toEqual({ a: { b: 1 } });
  });

  it('has handles primitives and undefined values', () => {
    expect(has({ s: 'abc' }, 's.length')).toBe(true);
    expect(has({ a: undefined }, 'a')).toBe(false);
    expect(has({ a: null }, 'a.b')).toBe(false);
  });

  it('merge skips null sources and pick keeps a "__proto__" data key', () => {
    expect(merge({ a: 1 }, null as unknown as object)).toEqual({ a: 1 });
    const picked: any = pick(JSON.parse('{"__proto__":{"x":1},"y":2}'), ['__proto__' as never]);
    expect(Object.getPrototypeOf(picked)).toBe(Object.prototype);
    expect(picked.x).toBeUndefined();
  });
});

describe('array and string edge cases', () => {
  it('first/last on empty arrays', () => {
    expect(first([], 3)).toBeUndefined();
    expect(last([], 3)).toBeUndefined();
    expect(last([1, 2, 3], 2)).toEqual([2, 3]);
  });

  it('truncate handles NaN/negative lengths and non-surrogate boundaries', () => {
    expect(truncate('hello', -1)).toBe('...');
    expect(truncate('hello', NaN)).toBe('...');
    expect(truncate('ab😀', 2)).toBe('ab...');
  });

  it('template renders null as "null" and missing as empty', () => {
    expect(template('{{a}}|{{b}}|{{c.d}}', { a: null, c: null })).toBe('null||');
  });
});

describe('deep edge cases', () => {
  it('clones Map/Set subclasses with their prototype and RegExp lastIndex', () => {
    class Registry extends Map<string, number> {}
    const reg = new Registry([['a', 1]]);
    const c = cloneDeep(reg);
    expect(c).toBeInstanceOf(Registry);
    expect(c.get('a')).toBe(1);

    const re = /a/g;
    re.lastIndex = 2;
    expect(cloneDeep(re).lastIndex).toBe(2);
  });

  it('copies only the viewed bytes of a typed array', () => {
    const pooled = new Uint8Array(new ArrayBuffer(64), 8, 4);
    const c = cloneDeep(pooled);
    expect(c.byteLength).toBe(4);
    expect(c.buffer.byteLength).toBe(4);
  });

  it('compares boxed primitives, ArrayBuffers and DataViews', () => {
    expect(isEqual(new Number(1), new Number(1))).toBe(true);
    expect(isEqual(new String('a'), new String('b'))).toBe(false);
    expect(isEqual(new Uint8Array([1, 2]).buffer, new Uint8Array([1, 2]).buffer)).toBe(true);
    expect(isEqual(new Uint8Array([1, 2]).buffer, new Uint8Array([1]).buffer)).toBe(false);
    expect(isEqual(new Uint8Array([1, 2]).buffer, new Uint8Array([1, 3]).buffer)).toBe(false);
    expect(isEqual(new DataView(new ArrayBuffer(2)), new DataView(new ArrayBuffer(2)))).toBe(true);
    expect(isEqual(new Uint8Array(2), new Uint8Array(3))).toBe(false);
    expect(isEqual([1], [1, 2])).toBe(false);
    expect(isEqual({ a: 1 }, { b: 1 })).toBe(false);
  });

  it('compares Map sizes and missing keys', () => {
    expect(isEqual(new Map([[1, 1]]), new Map())).toBe(false);
    expect(isEqual(new Map([[1, 1]]), new Map([[2, 1]]))).toBe(false);
    expect(isEqual(new Set([1]), new Set([1, 2]))).toBe(false);
  });

  it('diff reports removed and added keys via own-key assignment', () => {
    const d = diff(JSON.parse('{"__proto__":1}'), JSON.parse('{"x":2}'));
    expect(Object.keys(d.removed)).toEqual(['__proto__']);
    expect(d.added).toEqual({ x: 2 });
  });

  it('mergeDeep merges into class instances and keeps their prototype', () => {
    class Settings {
      theme = 'light';
      size = 1;
    }
    const merged = mergeDeep({ s: new Settings() }, { s: { theme: 'dark' } });
    expect(merged.s).toBeInstanceOf(Settings);
    expect(merged.s).toEqual(Object.assign(new Settings(), { theme: 'dark' }));
    expect(mergeDeep({ a: 1 }, null as unknown as object)).toEqual({ a: 1 });
  });
});

describe('debounce maxWait edge cases', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('invokes immediately when maxWait elapses while a timer is pending', () => {
    jest.useFakeTimers();
    const fn = jest.fn();
    const d = debounce(fn, 100, { maxWait: 100 });
    d();
    jest.advanceTimersByTime(99);
    d();
    // Simulate a delayed timer callback (e.g. a blocked event loop).
    jest.setSystemTime(Date.now() + 50);
    d();
    expect(fn).toHaveBeenCalledTimes(1);
    d.cancel();
  });

  it('treats a non-numeric wait as 0', () => {
    jest.useFakeTimers();
    const fn = jest.fn();
    const d = debounce(fn, NaN);
    d();
    jest.advanceTimersByTime(0);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('Kernel rollback edge cases', () => {
  it('does not run onDestroy twice for a rolled-back plugin', async () => {
    const kernel = new Kernel();
    const onDestroy = jest.fn();
    kernel.register({ name: 'dep', version: '1.0.0', install: () => {}, onDestroy });
    kernel.register({
      name: 'bad',
      version: '1.0.0',
      install: () => {},
      onInit: () => {
        throw new Error('fail');
      },
    });
    await expect(kernel.init()).rejects.toThrow('fail');
    expect(onDestroy).toHaveBeenCalledTimes(1);
    await kernel.unregister('dep');
    expect(onDestroy).toHaveBeenCalledTimes(1);
  });

  it('keeps a plugin whose rollback failed active on re-init', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const kernel = new Kernel();
    const onInit = jest.fn();
    let fail = true;
    kernel.register({
      name: 'sticky',
      version: '1.0.0',
      install: () => {},
      onInit,
      onDestroy: () => {
        throw new Error('cannot stop');
      },
    });
    kernel.register({
      name: 'flaky',
      version: '1.0.0',
      install: () => {},
      onInit: () => {
        if (fail) throw new Error('fail');
      },
    });
    await expect(kernel.init()).rejects.toThrow('fail');
    expect(kernel.getPluginState('sticky')).toBe('active');
    fail = false;
    await kernel.init();
    expect(onInit).toHaveBeenCalledTimes(1);
    expect(kernel.getPluginState('flaky')).toBe('active');
    consoleSpy.mockRestore();
  });
});
