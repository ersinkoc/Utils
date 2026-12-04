# @oxog/utils

> Zero-dependency, type-safe utility functions for Node.js backends.

[![npm version](https://badge.fury.io/js/@oxog/utils.svg)](https://www.npmjs.com/package/@oxog/utils)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/node-%3E%2018.0.0-green.svg)](https://nodejs.org/)
[![CI](https://github.com/ersinkoc/Utils/actions/workflows/ci.yml/badge.svg)](https://github.com/ersinkoc/Utils/actions/workflows/ci.yml)

Modern, tree-shakeable utility library for Node.js backend development with zero dependencies. Written in TypeScript, shipped as ESM and CommonJS with type definitions for both.

## ✨ Features

- 📦 **Zero dependencies** - No runtime dependencies
- 🔒 **Typed** - Written in TypeScript; ESM + CommonJS builds with matching `.d.ts` / `.d.cts`
- 🌳 **Tree-shakeable** - Import only what you need
- 🛡️ **Secure** - Prototype pollution protection built-in
- ⚡ **Performant** - Immutable by default, optimized for Node.js backends
- 🧪 **Well-tested** - coverage thresholds enforced in CI, packed archive verified for ESM, CJS and TypeScript
- 📝 **LLM-native** - Designed for AI/LLM code generation

## 📦 Installation

```bash
npm install @oxog/utils
```

## 🚀 Quick Start

```typescript
import { get, set, groupBy, camelCase } from '@oxog/utils';

// Object utilities
const user = { name: 'Ersin', address: { city: 'Istanbul' } };
const city = get(user, 'address.city'); // 'Istanbul'
const updated = set(user, 'name', 'Ali'); // new object, immutable

// Array utilities
const users = [
  { id: 1, name: 'Alice', role: 'admin' },
  { id: 2, name: 'Bob', role: 'user' }
];
const grouped = groupBy(users, 'role');
// { admin: [{ id: 1, ... }], user: [{ id: 2, ... }] }

// String utilities
const slug = camelCase('hello-world'); // 'helloWorld'
```

## 📖 Import Patterns

### Main Package

```typescript
// Direct imports (recommended for tree-shaking)
import { get, set, merge, pick, omit } from '@oxog/utils';

// Namespace imports
import * as utils from '@oxog/utils';
utils.get(obj, 'path');
```

### Optional Plugins

```typescript
// Deep operations (clone, merge, diff, equality)
import { cloneDeep, isEqual, mergeDeep } from '@oxog/utils/deep';

// Async utilities (debounce, throttle, retry, timeout)
import { debounce, throttle, retry, sleep } from '@oxog/utils/async';

// Type guards (isEmpty, isNil, isPlainObject, etc.)
import { isEmpty, isNil, isPlainObject } from '@oxog/utils/guard';

// Function utilities (compose, pipe, mapKeys, etc.)
import { compose, pipe, flip } from '@oxog/utils/transform';
```

## 📚 API Reference

### Object Utilities

| Function | Description |
|----------|-------------|
| `get(obj, path, defaultValue?)` | Safe nested property access (dot and `[0]` paths; returns `any`) |
| `set(obj, path, value)` | Immutable property setter (arrays stay arrays; throws `InvalidPathError` for `__proto__`/`constructor`/`prototype` segments) |
| `setMut(obj, path, value)` | Mutable property setter (same path rules as `set`) |
| `has(obj, path)` | Check if an own-property path exists (inherited keys and out-of-range indexes are `false`) |
| `pick(obj, keys)` | Create object with specified keys |
| `omit(obj, keys)` | Create object excluding specified keys |
| `merge(target, ...sources)` | Safe shallow merge with prototype pollution protection |
| `keys(obj)` | Type-safe Object.keys() |
| `values(obj)` | Type-safe Object.values() |
| `entries(obj)` | Type-safe Object.entries() |
| `fromEntries(entries)` | Type-safe Object.fromEntries() |

### Array Utilities

| Function | Description |
|----------|-------------|
| `groupBy(arr, key)` | Group array items by property or function |
| `keyBy(arr, key)` | Index array by property value |
| `chunk(arr, size)` | Split array into chunks (`size < 1` returns `[]`) |
| `uniq(arr)` | Remove duplicate values |
| `uniqBy(arr, key)` | Remove duplicates by key |
| `flatten(arr, depth?)` | Flatten nested arrays |
| `compact(arr)` | Remove falsy values |
| `first(arr, n?)` | First element, or an array of the first `n` elements when `n !== 1` |
| `last(arr, n?)` | Last element, or an array of the last `n` elements when `n !== 1` |
| `sample(arr, n?)` | Array of `n` random elements (default 1) |

### String Utilities

| Function | Description |
|----------|-------------|
| `camelCase(str)` | Convert to camelCase |
| `kebabCase(str)` | Convert to kebab-case |
| `snakeCase(str)` | Convert to snake_case |
| `pascalCase(str)` | Convert to PascalCase |
| `capitalize(str)` | Capitalize first letter |
| `truncate(str, length, suffix?)` | Keep `length` characters, then append `suffix` (never splits an emoji) |
| `slugify(str)` | URL-safe slug with Turkish, Cyrillic, Greek and accented-Latin transliteration |
| `template(str, data)` | String interpolation with `{{variable}}` / `{{a.b}}` (own properties only) |

### Deep Utilities (`@oxog/utils/deep`)

| Function | Description |
|----------|-------------|
| `cloneDeep(obj)` | Deep clone: circular refs, Date, RegExp, Map, Set, typed arrays/Buffer, ArrayBuffer, DataView, Error; keeps prototypes |
| `mergeDeep(target, ...sources)` | Deep merge of plain objects (arrays, Dates, Maps... are replaced) with prototype pollution protection |
| `isEqual(a, b)` | Deep equality (type- and prototype-aware, deep Set/Map, circular refs, `NaN === NaN`) |
| `diff(a, b)` | `{ changed, added, removed }` between two objects |

### Async Utilities (`@oxog/utils/async`)

| Function | Description |
|----------|-------------|
| `debounce(fn, wait, options?)` | Debounce (`leading`, `trailing`, `maxWait`; `cancel`/`flush`/`pending`) |
| `throttle(fn, wait, options?)` | Throttle (`leading`, `trailing`; `cancel`/`flush`/`pending`) |
| `sleep(ms)` | Sleep for specified milliseconds |
| `retry(options)` | Retry with backoff; throws `MaxRetriesExceededError` with the last error as `cause` |
| `timeout(promise, ms)` | Reject with `TimeoutError` if `promise` does not settle in `ms` |

### Type Guards (`@oxog/utils/guard`)

| Function | Description |
|----------|-------------|
| `isEmpty(value)` | Check if collection is empty |
| `isNil(value)` | Check if null or undefined |
| `isPlainObject(value)` | Check if plain object |
| `isArray(value)` | Type guard for arrays |
| `isString(value)` | Type guard for strings |
| `isNumber(value)` | Type guard for numbers (excludes NaN) |
| `isFunction(value)` | Type guard for functions |
| `isDate(value)` | Type guard for valid dates |

### Transform Utilities (`@oxog/utils/transform`)

| Function | Description |
|----------|-------------|
| `mapKeys(obj, fn)` | Transform object keys |
| `mapValues(obj, fn)` | Transform object values |
| `invert(obj)` | Swap keys and values |
| `flip(fn)` | Flip function argument order |
| `compose(...fns)` | Compose functions right-to-left |
| `pipe(...fns)` | Compose functions left-to-right |

### Kernel (Plugin System)

| Function/Class | Description |
|----------------|-------------|
| `Kernel<TContext>` | Micro-kernel for plugin management |
| `kernel.register(plugin)` | Register a plugin |
| `kernel.init()` | Initialize all plugins (async) |
| `kernel.unregister(name)` | Unregister a plugin (async) |
| `kernel.destroy()` | Destroy kernel and all plugins (async) |
| `kernel.getPluginState(name)` | Get plugin lifecycle state |
| `kernel.getScopedEventBus(name)` | Get scoped event bus for plugin |
| `ScopedEventBus` | Auto-cleanup event bus for plugins |

```typescript
import { Kernel, type Plugin } from '@oxog/utils';

interface AppContext {
  db: Database;
}

const kernel = new Kernel<AppContext>({
  context: { db: myDatabase }
});

const loggerPlugin: Plugin<AppContext> = {
  name: 'logger',
  version: '1.0.0',
  install: (kernel) => {
    // Setup during registration
  },
  onInit: async (ctx) => {
    // Async initialization
  },
  onDestroy: async () => {
    // Cleanup on unregister
  }
};

kernel.register(loggerPlugin);
await kernel.init();

// Plugin states: 'registered' | 'initializing' | 'active' | 'error' | 'destroyed'
console.log(kernel.getPluginState('logger')); // 'active'
```

Errors thrown by plugin hooks and event handlers: a failing `onInit` rejects
`init()` (already initialized plugins are rolled back) and a failing `onDestroy`
rejects `unregister()` after the plugin has been removed. A plugin registered
after `init()` initializes in the background: its failure is emitted as
`plugin:error` (logged with `console.error` when nobody listens). Errors from
event handlers, `destroy()` and a plugin's own `onError` are logged with
`console.error`.

## 💡 Usage Examples

### Type-Safe Property Access

```typescript
import { get, set } from '@oxog/utils';

interface User {
  profile?: {
    name: string;
    settings?: {
      theme: 'light' | 'dark';
    };
  };
}

const user: User = { profile: { name: 'Ersin' } };

// get() returns `any`: annotate the result you expect
const theme: 'light' | 'dark' | undefined = get(user, 'profile.settings.theme');
const updated = set(user, 'profile.settings.theme', 'dark' as const);
```

### Safe Deep Merging

```typescript
import { mergeDeep } from '@oxog/utils/deep';

const config = mergeDeep(
  { database: { host: 'localhost', port: 5432 } },
  { database: { credentials: { user: 'admin' } } }
);
```

### Retry with Exponential Backoff

```typescript
import { retry } from '@oxog/utils/async';

const data = await retry({
  fn: () => fetch('https://api.example.com'),
  attempts: 3,
  delay: 1000,
  backoff: 'exponential'
});
```

`attempts` is the total number of calls, including the first, and must be an integer of at
least 1; anything else (`0`, negative, fractional, `NaN`) makes `retry()` reject with a
`RangeError` without calling `fn`.

### Function Composition

```typescript
import { pipe } from '@oxog/utils/transform';

const processUser = pipe(
  (data: any) => validateUser(data),
  (user: User) => transformUser(user),
  (user: ProcessedUser) => saveUser(user)
);
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run coverage report
npm run test:coverage
```

Coverage thresholds (statements/lines 99.5%, branches 97%, functions 100%) are enforced by `npm run test:coverage`.

## 🔧 Scripts

```bash
npm run build         # Build the project
npm test              # Run tests once
npm run test:watch    # Watch mode
npm run test:coverage # Tests with enforced coverage thresholds
npm run test:package  # Pack, install and import the archive (ESM, CJS, TypeScript)
npm run lint          # Lint src, tests and scripts
npm run format        # Format code with Prettier
npm run typecheck     # Type-check source and tests
npm run check         # lint + typecheck + test:coverage
```

## 🏗️ Build Output

```text
dist/
├── index.js              # ESM entry
├── index.cjs             # CommonJS entry
├── index.d.ts            # TypeScript definitions
├── index.d.cts           # CommonJS definitions
├── chunk-*.js / *.cjs    # Shared code (one copy of errors/helpers for every entry)
├── plugins/
│   ├── deep.js           # Deep operations (+ .cjs, .d.ts, .d.cts)
│   ├── async.js          # Async utilities
│   ├── guard.js          # Type guards
│   └── transform.js      # Transform utilities
```

Entry points share code chunks, so `error instanceof TimeoutError` works no matter
whether the error came from `@oxog/utils/async` and the class from `@oxog/utils`.

## 🛡️ Security

This library includes built-in protection against prototype pollution attacks:

```typescript
import { merge, setMut } from '@oxog/utils';
import { mergeDeep } from '@oxog/utils/deep';

const payload = JSON.parse('{"__proto__": {"isAdmin": true}}');

// Dangerous keys (__proto__, constructor, prototype) are skipped by merge/mergeDeep
merge({}, payload);
mergeDeep({}, payload);
console.log(({} as any).isAdmin); // undefined

// Paths through them are rejected by set/setMut
setMut({}, '__proto__.isAdmin', true); // throws InvalidPathError
```

`groupBy`, `keyBy`, `mapKeys`, `invert`, `cloneDeep` and `diff` store a `"__proto__"`
key as ordinary data instead of replacing the result's prototype.

## 📄 License

MIT © [Ersin Koç](https://github.com/ersinkoc/Utils)

## 🔗 Links

- **Documentation**: [https://utils.oxog.dev](https://utils.oxog.dev)
- **GitHub**: [https://github.com/ersinkoc/Utils](https://github.com/ersinkoc/Utils)
- **Issues**: [https://github.com/ersinkoc/Utils/issues](https://github.com/ersinkoc/Utils/issues)

---

Made with ❤️ by [Ersin Koç](https://github.com/ersinkoc)
