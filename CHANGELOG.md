# Changelog

All notable changes to @oxog/utils will be documented in this file.

## [Unreleased]

### Fixed

- A plugin registered after `init()` that failed to initialize was silently ignored when
  nothing listened for `plugin:error`; the failure is now logged with `console.error`.
- A plugin `onError` that threw replaced the original error (`init()` rejected with a
  `PluginInitializationError` whose `cause` was the handler's error), and one that returned
  a rejecting promise caused an unhandled rejection. Its errors are now logged and the
  original initialization error propagates.
- `unregister()`: a plugin whose `onDestroy` threw or rejected stayed registered, so its
  name could not be registered again. The plugin is now removed (and `plugin:unregistered`
  emitted) before the error is rethrown.
- Kernel log messages (event handler, `destroy()` and rollback errors) now start with
  `[@oxog/utils]`.

## [1.2.6] - 2026-12-04

### Fixed

- An `async` event handler registered with `kernel.on()`, `EventBus.on()` or a plugin's
  `ScopedEventBus` that rejected escaped as an unhandled promise rejection (which terminates
  Node.js by default), while a handler that throws synchronously is caught and logged. Rejections
  are now logged through `console.error` the same way.

## [1.2.5] - 2026-12-04

### Fixed

- `timeout()` and `sleep()` passed delays longer than 2^31 - 1 ms (about 24.8 days) and
  `Infinity` straight to `setTimeout`, which runs them after about 1 ms:
  `timeout(promise, Infinity)` rejected with `TimeoutError` at once, `sleep(3_000_000_000)`
  returned at once and `retry()` backoff delays that large collapsed to ~1 ms. Long delays now
  wait their full time and `Infinity` never fires.
- `debounce()` and `throttle()` with a `wait` (or `maxWait`) longer than 2^31 - 1 ms re-armed a
  ~1 ms timer again and again until the wait was over, and with `Infinity` they did so forever
  (until `cancel()`), keeping the process busy and alive. Long waits now use one timer at a time,
  and an `Infinity` wait arms no timer (the trailing call then only runs through `flush()`).

## [1.2.4] - 2026-12-03

### Security

- Property paths (`get`, `set`, `has`, `unset`) were parsed in quadratic time when they held
  many `[` with no closing `]`, so a long caller-supplied path could block the event loop for
  seconds. Parsing is now linear and gives the same segments.

### Fixed

- `kebabCase()` and `snakeCase()` kept repeated separators when a space or `_`/`-` sat next
  to the other separator kind (`kebabCase('Hello - World')` returned `'hello---world'`,
  `snakeCase('foo _bar')` returned `'foo__bar'`); runs of mixed separators now collapse to one.
- `uniqBy(arr, 'prop')` compared `String(item.prop)`, so distinct object values all collapsed
  into one entry (`'[object Object]'`) and `1`/`'1'` were treated as duplicates. It now compares
  the raw value, like the function form `uniqBy(arr, (item) => item.prop)`.
- `truncate()` promised never to split an emoji but cut flags, skin-tone emoji and ZWJ
  sequences in the middle (`truncate('ab🇹🇷', 4)` returned `'ab🇹...'`). The cut now moves back
  to the start of the grapheme cluster (via `Intl.Segmenter` where available).

## [1.2.3] - 2026-12-02

## [1.2.2] - 2026-12-02

### Fixed

- `retry()` silently accepted invalid `attempts`: `0`, negative values and `NaN` rejected
  with `MaxRetriesExceededError` without ever calling `fn`, and fractional values were
  rounded up (`2.5` made 3 calls). `attempts` must now be an integer of at least 1;
  anything else rejects with a `RangeError` before `fn` is called.

## [1.2.1] - 2026-12-02

### Fixed

- `mergeDeep()` treated a source object that appears more than once (without being
  circular, e.g. `{ a: shared, b: shared }`) as a circular reference: the second place
  reused the result of the first, so the target's existing nested values there were
  dropped and both places became the same object. Each place is now merged on its own;
  circular sources still keep their cycles.

## [1.2.0] - 2026-12-02

### Added

- `typesVersions` for TypeScript projects with `moduleResolution: "node"` (node10), which ignores `exports`: `@oxog/utils/deep`, `/async`, `/guard` and `/transform` now resolve to their type declarations there.

### Changed

- Tooling: adopted oxog-standard (vitest 4 instead of Jest, ESLint 10 with typescript-eslint type-checked rules, TypeScript 5.9 with `noUncheckedIndexedAccess`, publint and Are The Types Wrong in `test:package`, managed CI and release workflows). Lint and type fixes in the sources are type-only; the built JavaScript and declarations are unchanged.

## [1.1.1] - 2026-12-01

### Fixed
- `merge()` typing: sources of different shapes no longer fail to compile. `merge({}, user, { email })` reported TS2353 because the source type was inferred from the first source, and literal sources were typed as a union (`merged.address` was "possibly undefined"). The result is now typed as the intersection of the target and all sources. Explicit `merge<T, S>()` type arguments still compile.
- `diff()` typing: `DiffResult.changed` claimed every entry was `{ from, to }`, but nested value-only changes are returned as nested maps (`diff({ user: { age: 30 } }, { user: { age: 31 } }).changed.user.age.from`). Entries are now typed as `DiffChange | DiffChangeMap`, so they must be narrowed (e.g. `'from' in entry`) before use. `DiffResult`, `DiffChange` and `DiffChangeMap` are exported as types from `@oxog/utils/deep`. Runtime output is unchanged.
- `retry()` documentation: the linear backoff example claimed three waits (1000ms, 2000ms, 3000ms) for `attempts: 3`; `attempts` is the total number of calls, so only two waits (1000ms, 2000ms) happen. The `attempts` option is now documented as the total number of attempts.

## [1.1.0] - 2026-11-30

### Fixed
- **Security:** `setMut()` no longer pollutes `Object.prototype` (`setMut({}, '__proto__.x', 1)` added `x` to every object). `set()` and `setMut()` now throw `InvalidPathError` for paths containing `__proto__`, `constructor` or `prototype`.
- **Security:** `cloneDeep()` no longer turns an own `"__proto__"` key (e.g. from `JSON.parse`) into the clone's prototype; `groupBy`, `keyBy`, `mapKeys`, `mapValues`, `invert`, `pick` and `diff` store such keys as data. `mergeDeep()` skips `__proto__`/`constructor`/`prototype` at every nesting level.
- `chunk(arr, 0)` (or a negative/`NaN` size) looped forever and exhausted memory; it now returns `[]`. Fractional sizes are truncated.
- `groupBy()` threw `TypeError` for group names such as `"constructor"`, `"toString"` or `"__proto__"`.
- `has()` returned `true` for any path after an array index (`has(o, 'items[0].missing')`) and for out-of-range indexes; it now checks every segment and only own properties (`has({}, 'toString')` is `false`).
- `set()` converted arrays on the path into plain objects and did not support bracket indexes in the middle of a path (`set(o, 'items[0].id', 2)` created an `"items[0]"` key). `setMut()` gained bracket support too; missing containers are created as arrays for numeric bracket segments.
- `get()`/`template()` no longer expose prototypes (`get(o, '__proto__')`, `template('{{constructor}}', {})` printed `function Object() ...`).
- `cloneDeep()` crashed when used as an `Array#map` callback, turned typed arrays/`Buffer`s into plain objects, dropped class prototypes, symbol keys and `Error` messages. It now also clones `ArrayBuffer` and `DataView`, and returns `WeakMap`/`WeakSet`/`Promise` by reference.
- `mergeDeep()` did not replace `Date`/`Map`/`Set` values (the target value was kept) and overflowed the stack on circular sources.
- `isEqual()` reported `[]` equal to `{}`, a `Date`/`Map` equal to `{}`, `Map` equal to `Set`, ignored prototypes, symbol keys and `Error` messages, compared Set members by reference only, treated two invalid Dates as different and overflowed the stack on circular structures.
- `diff()` reported nothing when a nested object gained or lost keys or an array changed length; those changes are now reported as `{ from, to }`.
- `slugify()` dropped upper-case Cyrillic and Greek letters (`slugify('Привет мир')` returned `rivet-mir`, the documented result is `privet-mir`) and accented Greek letters.
- `truncate()` could cut an emoji in half, leaving a lone surrogate.
- `first(arr, n)` returned a single element instead of an array when only one element was available (`first([1], 5)` is now `[1]`, as documented); `last(arr, 0)` returned the whole array; negative counts are treated as 0 in `first`, `last` and `sample`.
- `debounce()`: `flush()` left `pending()` stuck at `true` and suppressed later leading calls; the wrapper returned `undefined` instead of the last result; the `maxWait` option was accepted but ignored; `trailing: false` was not honoured by `flush()`.
- `throttle()`: returned `undefined` instead of the last result, ignored `leading: false` after the first window, and `cancel()` did not reset the window.
- `retry()` discarded the last error; `MaxRetriesExceededError` now carries it as `cause` and exposes `attempts`.
- Error classes are no longer duplicated per entry point: a `TimeoutError` thrown by `@oxog/utils/async` is now `instanceof` the `TimeoutError` exported by `@oxog/utils` (ESM and CommonJS).
- `Kernel`: the `kernel:destroyed` event was emitted after all listeners had been removed; a failed `init()` left rolled-back plugins inactive on the next `init()`, and a circular-dependency failure left the kernel stuck in `initializing` so the next `init()` resolved without initializing anything.

### Added
- `debounce(fn, wait, { maxWait })` is implemented; `throttle()` returns a function with `flush()`.
- `DebouncedFunction` and `ThrottledFunction` types are exported from `@oxog/utils/async`.
- `"./package.json"` is exported.

### Changed
- Types: `mergeDeep()` accepts sources that are not `Partial<target>` and returns the intersection of target and sources (the README "Safe Deep Merging" example did not compile); `diff()` accepts a second object with extra keys (its own JSDoc example did not compile); `groupBy`/`keyBy` key functions may return numbers and `uniqBy` key functions any value; plugin hooks are declared as methods and `onInit`/`onDestroy` may return any value or promise (e.g. `onInit: (ctx) => ctx.db.connect()`). `cloneDeep()` no longer declares its internal second parameter.
- Behaviour you may notice: `set`/`setMut` throw for `__proto__`/`constructor`/`prototype` path segments; `has()` is own-property based; `isEqual()` returns `false` for values with different prototypes (a class instance vs. an equal-looking plain object); `first(arr, n)` returns an array whenever `n !== 1`; debounce/throttle never run a leading call in the same `wait` window as a trailing call.
- Build: tsup code splitting is enabled; `dist/` now contains shared `chunk-*` files.
- Tooling: ESLint 9 flat config (the old `.eslintrc.js` was ignored and `npm run lint` failed), lint covers tests, tests are type-checked, Jest coverage thresholds are enforced (c8 removed), `npm run test:package` verifies the packed archive, CI runs on Node 18-24, and a manual `publish.yml` publishes with npm trusted publishing.

## [1.0.1] - 2026-01-25

### Added
- **Plugin State Tracking**: New `PluginState` type (`registered`, `initializing`, `active`, `error`, `destroyed`)
- **Scoped Event Bus**: Automatic listener cleanup when plugins are unregistered
  - `ScopedEventBus` class for plugin-specific event handling
  - `EventBus.onScoped()`, `EventBus.removeScope()`, `EventBus.hasScope()` methods
- **Kernel Options**: Constructor now accepts `KernelOptions<TContext>` for initial context
- **New API Methods**:
  - `kernel.getPluginState(name)` - Get plugin lifecycle state
  - `kernel.getState()` - Get kernel state (`idle`, `initializing`, `initialized`, `destroyed`)
  - `kernel.isInitialized()` - Check if kernel is initialized
  - `kernel.getScopedEventBus(name)` - Get scoped event bus for a plugin
- **New Error Classes**:
  - `CircularDependencyError` - Thrown when circular dependency detected
  - `PluginInitializationError` - Thrown with cause when plugin init fails
  - `KernelAlreadyInitializedError` - Thrown when kernel already initialized
  - `KernelInitializingError` - Thrown for race condition prevention

### Changed
- **BREAKING**: `kernel.unregister()` is now async and returns `Promise<void>`
- **Topological Sort**: Plugins now initialize in dependency order
- **Rollback Mechanism**: Failed initialization triggers rollback of already-initialized plugins
- **Race Condition Prevention**: Concurrent `init()` calls are now properly handled
- **Late Registration**: Plugins registered after `kernel.init()` are automatically initialized

### Fixed
- Plugins registered after `kernel.init()` now have their `onInit` called
- Event listeners are automatically cleaned up when plugins are unregistered
- Circular dependencies are now detected and throw clear errors
- Partial initialization failures now properly rollback

### Testing
- Added 23 new test cases for Kernel improvements
- Added 8 new test cases for ScopedEventBus
- Added 6 new test cases for new error classes
- Test coverage: 98.36% statements, 100% functions

## [1.0.0] - 2026-01-15

### Added
- Initial release of @oxog/utils
- Object utilities: get, set, setMut, has, pick, omit, merge, keys, values, entries, fromEntries
- Array utilities: groupBy, keyBy, chunk, uniq, uniqBy, flatten, compact, first, last, sample
- String utilities: camelCase, kebabCase, snakeCase, pascalCase, capitalize, truncate, slugify, template
- Deep utilities: cloneDeep, mergeDeep, isEqual, diff
- Async utilities: debounce, throttle, sleep, retry, timeout
- Type guards: isEmpty, isNil, isPlainObject, isArray, isString, isNumber, isFunction, isDate
- Transform utilities: mapKeys, mapValues, invert, flip, compose, pipe
- Full TypeScript support with strict mode
- Zero runtime dependencies
- 100% test coverage
- Micro-kernel plugin architecture
- Prototype pollution protection
- LLM-native design with llms.txt

### Features
- Type-safe path inference for object access
- Circular reference handling in deep operations
- Turkish character support in slugify
- Configurable debounce and throttle
- Exponential backoff for retry
- Immutable by default (with mutable alternatives)
- Tree-shakeable bundles
- ESM + CJS dual output

### Documentation
- Full API documentation
- Usage examples for all functions
- TypeScript examples
- Integration examples for Express, Fastify, NestJS, tRPC, Prisma
- LLM-optimized README

### Testing
- Vitest test suite with 100% coverage
- Unit tests for all functions
- Integration tests
- Mock timers for async utilities
