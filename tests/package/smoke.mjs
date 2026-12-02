// Runs against the installed npm archive (see scripts/check-package.mjs).
import assert from 'node:assert/strict';
import * as utils from '@oxog/utils';
import { cloneDeep, mergeDeep, isEqual, diff } from '@oxog/utils/deep';
import { debounce, retry, timeout } from '@oxog/utils/async';
import { isPlainObject } from '@oxog/utils/guard';
import { pipe } from '@oxog/utils/transform';
import { createRequire } from 'node:module';

const pkg = createRequire(import.meta.url)('@oxog/utils/package.json');

assert.match(pkg.version, /^\d+\.\d+\.\d+/);

// Core behaviour
assert.equal(utils.get({ a: { b: [{ c: 1 }] } }, 'a.b[0].c'), 1);
assert.deepEqual(utils.set({ items: [{ id: 1 }] }, 'items[0].id', 2), { items: [{ id: 2 }] });
assert.deepEqual(utils.chunk([1, 2, 3], 0), []);
assert.equal(utils.slugify('Привет мир'), 'privet-mir');
assert.equal(utils.truncate('😀😀', 1), '...');

// Prototype pollution protection
assert.throws(() => utils.setMut({}, '__proto__.polluted', true), utils.InvalidPathError);
mergeDeep({}, JSON.parse('{"__proto__":{"polluted":true}}'));
assert.equal({}.polluted, undefined);

// Deep helpers
const circular = { a: 1 };
circular.self = circular;
assert.equal(cloneDeep(circular).self.a, 1);
assert.ok(Buffer.isBuffer(cloneDeep(Buffer.from('x'))));
assert.equal(isEqual([], {}), false);
assert.deepEqual(diff({ a: 1 }, { a: 2 }).changed, { a: { from: 1, to: 2 } });
assert.ok(isPlainObject({}));
assert.equal(
  pipe(
    (n) => n + 1,
    (n) => n * 2
  )(1),
  4
);

// Error classes are shared between entry points (code splitting)
const timedOut = await timeout(new Promise(() => {}), 5).catch((error) => error);
assert.ok(
  timedOut instanceof utils.TimeoutError,
  'TimeoutError from /async is the one exported by the root entry'
);
assert.ok(timedOut instanceof utils.UtilsError);
const retried = await retry({
  fn: async () => {
    throw new Error('boom');
  },
  attempts: 1,
  delay: 0,
}).catch((e) => e);
assert.ok(retried instanceof utils.MaxRetriesExceededError);
assert.equal(retried.cause.message, 'boom');

const debounced = debounce((x) => x, 10, { leading: true });
assert.equal(debounced(1), 1);
debounced.cancel();

console.log('ESM smoke ok');
