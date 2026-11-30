// Runs against the installed npm archive (see scripts/check-package.mjs).
const assert = require('node:assert/strict');
const utils = require('@oxog/utils');
const { mergeDeep } = require('@oxog/utils/deep');
const { timeout } = require('@oxog/utils/async');
const pkg = require('@oxog/utils/package.json');

assert.match(pkg.version, /^\d+\.\d+\.\d+/);
assert.equal(utils.get({ a: { b: 1 } }, 'a.b'), 1);
assert.deepEqual(mergeDeep({ a: { b: 1 } }, { a: { c: 2 } }), { a: { b: 1, c: 2 } });
assert.throws(() => utils.set({}, 'constructor.prototype.x', 1), utils.InvalidPathError);

timeout(new Promise(() => {}), 5).catch((error) => {
  assert.ok(error instanceof utils.TimeoutError, 'CJS entries share error classes');
  console.log('CJS smoke ok');
});
