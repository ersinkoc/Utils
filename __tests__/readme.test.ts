/**
 * README / JSDoc examples, compiled by `npm run typecheck` (tsconfig.test.json)
 * and executed here. Several of them did not compile or behave as documented in 1.0.1.
 */
import { describe, it, expect } from '@jest/globals';
import {
  get,
  set,
  groupBy,
  camelCase,
  merge,
  slugify,
  uniqBy,
  Kernel,
  type Plugin,
} from '../src/index.js';
import { cloneDeep, mergeDeep, isEqual, diff } from '../src/plugins/optional/deep.js';
import { debounce, throttle, retry, sleep, timeout } from '../src/plugins/optional/async.js';
import { isEmpty, isNil, isPlainObject } from '../src/plugins/optional/guard.js';
import { compose, pipe, flip } from '../src/plugins/optional/transform.js';

describe('README examples', () => {
  it('Quick Start', () => {
    const user = { name: 'Ersin', address: { city: 'Istanbul' } };
    expect(get(user, 'address.city')).toBe('Istanbul');
    const updated = set(user, 'name', 'Ali');
    expect(updated).toEqual({ name: 'Ali', address: { city: 'Istanbul' } });
    expect(user.name).toBe('Ersin');

    const users = [
      { id: 1, name: 'Alice', role: 'admin' },
      { id: 2, name: 'Bob', role: 'user' },
    ];
    expect(groupBy(users, 'role')).toEqual({ admin: [users[0]], user: [users[1]] });
    expect(camelCase('hello-world')).toBe('helloWorld');
  });

  it('Type-safe property access example compiles and works', () => {
    interface User {
      profile?: {
        name: string;
        settings?: {
          theme: 'light' | 'dark';
        };
      };
    }
    const user: User = { profile: { name: 'Ersin' } };
    const theme: 'light' | 'dark' | undefined = get(user, 'profile.settings.theme');
    expect(theme).toBeUndefined();
    const updated = set(user, 'profile.settings.theme', 'dark' as const);
    expect(updated.profile?.settings?.theme).toBe('dark');
    expect(updated.profile?.name).toBe('Ersin');
  });

  it('Safe deep merging example compiles (sources need not be Partial<target>)', () => {
    const config = mergeDeep(
      { database: { host: 'localhost', port: 5432 } },
      { database: { credentials: { user: 'admin' } } }
    );
    expect(config.database.credentials.user).toBe('admin');
    expect(config.database.port).toBe(5432);

    const multi = mergeDeep({ a: { b: 1 } }, { a: { c: 2 } }, { a: { d: 3 } });
    expect(multi.a.b + multi.a.c + multi.a.d).toBe(6);
  });

  it('diff example with added keys compiles', () => {
    expect(diff({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 })).toEqual({
      changed: { b: { from: 2, to: 3 } },
      added: { c: 4 },
      removed: {},
    });
  });

  it('Security example', () => {
    const payload = JSON.parse('{"__proto__": {"isAdmin": true}, "name": "x"}');
    const result = merge({}, payload);
    expect(result.isAdmin).toBeUndefined();
    expect(result).toEqual({ name: 'x' });
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('documented slugify examples', () => {
    expect(slugify('Привет мир')).toBe('privet-mir');
    expect(slugify('Türkçe Başlık')).toBe('turkce-baslik');
    expect(slugify('Café au lait')).toBe('cafe-au-lait');
  });

  it('key functions may return numbers', () => {
    const users = [
      { id: 1, name: 'a' },
      { id: 1, name: 'b' },
    ];
    expect(uniqBy(users, (u) => u.id)).toEqual([users[0]]);
    expect(groupBy(users, (u) => u.id)).toEqual({ 1: users });
  });

  it('plugin hooks may return any promise', async () => {
    interface AppContext {
      db: { connect(): Promise<{ ok: boolean }> };
    }
    const kernel = new Kernel<AppContext>({
      context: { db: { connect: async () => ({ ok: true }) } },
    });
    const loggerPlugin: Plugin<AppContext> = {
      name: 'logger',
      version: '1.0.0',
      install: () => {},
      onInit: (ctx) => ctx.db.connect(),
      onDestroy: async () => 'closed',
    };
    kernel.register(loggerPlugin);
    await kernel.init();
    expect(kernel.getPluginState('logger')).toBe('active');
    await kernel.destroy();
  });

  it('optional plugin imports from README work', async () => {
    expect(isEqual(cloneDeep({ a: [1] }), { a: [1] })).toBe(true);
    expect(typeof debounce(() => 1, 1).cancel).toBe('function');
    expect(typeof throttle(() => 1, 1).flush).toBe('function');
    await sleep(1);
    await expect(timeout(Promise.resolve(1), 100)).resolves.toBe(1);
    await expect(retry({ fn: async () => 'ok', attempts: 1, delay: 0 })).resolves.toBe('ok');
    expect(isEmpty({}) && isNil(null) && isPlainObject({})).toBe(true);
    const inc = (n: number) => n + 1;
    const dbl = (n: number) => n * 2;
    expect(compose(inc, dbl)(3)).toBe(7);
    expect(pipe(inc, dbl)(3)).toBe(8);
    expect(flip((a: string, b: string) => a + b)('a', 'b')).toBe('ba');
  });
});
