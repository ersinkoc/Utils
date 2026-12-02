import type { DiffChangeMap, DiffResult } from '../../types.js';
import { UNSAFE_KEYS, assignOwn, hasOwn } from '../../internal.js';

export type { DiffChange, DiffChangeMap, DiffResult } from '../../types.js';

/** `A | B` -> `A & B` (used to type the result of mergeDeep with several sources). */
type UnionToIntersection<U> = (U extends unknown ? (arg: U) => void : never) extends (
  arg: infer I
) => void
  ? I
  : never;

/**
 * Deep clone an object with circular reference support.
 *
 * Creates a deep copy of an object, handling circular references,
 * Date, RegExp, Map, Set, ArrayBuffer, DataView, typed arrays (including
 * Buffer) and Errors. Prototypes are preserved, own enumerable string and
 * symbol keys are copied. Values that cannot be copied (WeakMap, WeakSet,
 * WeakRef, Promise, generators) and functions are returned by reference.
 *
 * @param obj - Object to clone
 * @returns Deep cloned object
 *
 * @example Basic usage
 * ```typescript
 * const obj = { a: 1, b: { c: 2 } };
 * const clone = cloneDeep(obj);
 * console.log(clone === obj); // false (different references)
 * console.log(clone.b === obj.b); // false (deep clone)
 * ```
 *
 * @example Circular reference handling
 * ```typescript
 * const obj = { a: 1 };
 * obj.self = obj; // circular!
 * const clone = cloneDeep(obj); // Works! No infinite loop
 * ```
 *
 * @example Special types
 * ```typescript
 * const obj = {
 *   date: new Date(),
 *   regex: /test/g,
 *   map: new Map([['key', 'value']]),
 *   set: new Set([1, 2, 3])
 * };
 * const clone = cloneDeep(obj);
 * console.log(clone.date instanceof Date); // true
 * console.log(clone.regex instanceof RegExp); // true
 * console.log(clone.map instanceof Map); // true
 * console.log(clone.set instanceof Set); // true
 * ```
 */
export function cloneDeep<T>(obj: T): T {
  // Only the first argument is used, so `array.map(cloneDeep)` works.
  return cloneValue(obj, new WeakMap());
}

const objectToString = (value: unknown): string => Object.prototype.toString.call(value);

/** Objects that cannot be copied meaningfully and are returned by reference. */
const UNCLONEABLE_TAGS = new Set([
  '[object WeakMap]',
  '[object WeakSet]',
  '[object WeakRef]',
  '[object Promise]',
  '[object Generator]',
  '[object AsyncGenerator]',
]);

const typedArraySlice: (this: ArrayBufferView) => ArrayBufferView = Object.getPrototypeOf(
  Uint8Array.prototype
).slice;

/** Copy own enumerable string and symbol keys of `source` into `target`. */
function copyOwnEnumerable(source: object, target: any, seen: WeakMap<object, any>): void {
  for (const key of Reflect.ownKeys(source)) {
    if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue;
    assignOwn(target, key, cloneValue((source as any)[key], seen));
  }
}

function cloneValue<T>(obj: T, seen: WeakMap<object, any>): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (seen.has(obj)) {
    return seen.get(obj);
  }

  const tag = objectToString(obj);
  if (UNCLONEABLE_TAGS.has(tag)) {
    return obj;
  }

  const proto = Object.getPrototypeOf(obj);

  if (obj instanceof Date) {
    const clone = new Date(obj.getTime());
    seen.set(obj, clone);
    return clone as T;
  }

  if (obj instanceof RegExp) {
    const clone = new RegExp(obj.source, obj.flags);
    clone.lastIndex = obj.lastIndex;
    seen.set(obj, clone);
    return clone as T;
  }

  if (obj instanceof Map) {
    const clone = new Map();
    Object.setPrototypeOf(clone, proto);
    seen.set(obj, clone);
    for (const [key, value] of obj) {
      clone.set(cloneValue(key, seen), cloneValue(value, seen));
    }
    return clone as T;
  }

  if (obj instanceof Set) {
    const clone = new Set();
    Object.setPrototypeOf(clone, proto);
    seen.set(obj, clone);
    for (const value of obj) {
      clone.add(cloneValue(value, seen));
    }
    return clone as T;
  }

  if (obj instanceof ArrayBuffer) {
    const clone = obj.slice(0);
    seen.set(obj, clone);
    return clone as T;
  }

  if (obj instanceof DataView) {
    const buffer = cloneValue(obj.buffer, seen);
    const clone = new DataView(buffer, obj.byteOffset, obj.byteLength);
    seen.set(obj, clone);
    return clone as T;
  }

  if (ArrayBuffer.isView(obj)) {
    // %TypedArray%.prototype.slice copies the data (Buffer#slice would not).
    const clone = typedArraySlice.call(obj);
    Object.setPrototypeOf(clone, proto);
    seen.set(obj, clone);
    return clone as T;
  }

  if (Array.isArray(obj)) {
    const clone = [] as any;
    seen.set(obj, clone);
    for (let i = 0; i < obj.length; i++) {
      clone[i] = cloneValue(obj[i], seen);
    }
    return clone;
  }

  const clone = Object.create(proto);
  seen.set(obj, clone);

  if (obj instanceof Error) {
    // message/stack/cause are own but non-enumerable on native errors.
    for (const key of ['message', 'stack', 'cause'] as const) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        Object.defineProperty(clone, key, {
          value: cloneValue((obj as any)[key], seen),
          writable: true,
          enumerable: false,
          configurable: true,
        });
      }
    }
  }

  copyOwnEnumerable(obj, clone, seen);
  return clone;
}

/**
 * Deep merge objects with prototype pollution protection.
 *
 * Recursively merges sources into target, creating new objects for nested structures.
 * Only plain (or class-instance) objects are merged key by key; arrays, Dates,
 * Maps, Sets and other built-ins from a source replace the target value with a
 * deep clone. Circular sources are supported.
 * Prototype pollution protection: filters out __proto__, constructor, prototype
 * at every level.
 *
 * @param target - Target object
 * @param sources - Source objects to merge
 * @returns Deep merged object
 *
 * @example Basic usage
 * ```typescript
 * const target = { a: { b: 1, c: 1 } };
 * const source = { a: { b: 2, d: 2 }, e: 3 };
 * mergeDeep(target, source);
 * // { a: { b: 2, c: 1, d: 2 }, e: 3 }
 * ```
 *
 * @example Prototype pollution protection
 * ```typescript
 * mergeDeep({}, { a: { __proto__: { evil: true } } }); // { a: {} }
 * mergeDeep({}, { __proto__: { evil: true } }); // {}
 * ```
 *
 * @example Multiple sources
 * ```typescript
 * mergeDeep(
 *   { a: { b: 1 } },
 *   { a: { c: 2 } },
 *   { a: { d: 3 } }
 * );
 * // { a: { b: 1, c: 2, d: 3 } }
 * ```
 */
export function mergeDeep<T extends object, S extends object[]>(
  target: T,
  ...sources: S
): T & UnionToIntersection<S[number]> {
  const result = cloneDeep(target);

  for (const source of sources) {
    if (!source || typeof source !== 'object') continue;
    mergeInto(result, source, new WeakMap());
  }

  return result as T & UnionToIntersection<S[number]>;
}

/** Plain or class-instance objects whose keys mergeDeep merges recursively. */
const isMergeable = (value: unknown): value is object =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  objectToString(value) === '[object Object]';

/**
 * `merged` maps the source objects currently being merged (the ancestors of the
 * current key) to their results. Only those are reused, so a cycle in the source
 * stays a cycle while an object that is merely referenced twice is merged at
 * each place on its own.
 */
function mergeInto(result: any, source: object, merged: WeakMap<object, object>): any {
  merged.set(source, result);

  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) continue;

    const sourceValue = (source as any)[key];

    if (isMergeable(sourceValue)) {
      const done = merged.get(sourceValue);
      if (done !== undefined) {
        // Circular source (an ancestor of this key): reuse the object being produced for it.
        result[key] = done;
        continue;
      }
      const targetValue = hasOwn(result, key) ? result[key] : undefined;
      const base = isMergeable(targetValue) ? targetValue : {};
      result[key] = mergeInto(base, sourceValue, merged);
    } else {
      result[key] = cloneDeep(sourceValue);
    }
  }

  merged.delete(source);
  return result;
}

/**
 * Deep equality comparison.
 *
 * Recursively compares two values for deep equality.
 * Handles objects, arrays, Date, RegExp, Map, Set, typed arrays, ArrayBuffer,
 * DataView, Error, boxed primitives and circular references. Values of different
 * kinds (e.g. `[]` and `{}`) or with different prototypes are never equal;
 * `null`-prototype objects compare equal to plain objects. Set members and Map
 * values are compared deeply (Map keys by identity). Own enumerable symbol keys
 * are compared. `NaN` equals `NaN`.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns True if values are deeply equal
 *
 * @example Primitives
 * ```typescript
 * isEqual(1, 1); // true
 * isEqual('hello', 'hello'); // true
 * isEqual(true, true); // true
 * isEqual(1, '1'); // false
 * ```
 *
 * @example Arrays
 * ```typescript
 * isEqual([1, 2, 3], [1, 2, 3]); // true
 * isEqual([1, 2, 3], [1, 2, 4]); // false
 * isEqual([1, [2, 3]], [1, [2, 3]]); // true
 * ```
 *
 * @example Objects
 * ```typescript
 * isEqual({ a: 1, b: 2 }, { a: 1, b: 2 }); // true
 * isEqual({ a: 1, b: 2 }, { b: 2, a: 1 }); // true (order doesn't matter)
 * isEqual({ a: 1, b: 2 }, { a: 1, b: 3 }); // false
 * isEqual({ a: { b: 1 } }, { a: { b: 1 } }); // true
 * ```
 *
 * @example Special types
 * ```typescript
 * isEqual(new Date('2024-01-01'), new Date('2024-01-01')); // true
 * isEqual(/test/g, /test/g); // true
 * isEqual(new Set([1, 2]), new Set([1, 2])); // true
 * isEqual(new Map([['a', 1]]), new Map([['a', 1]])); // true
 * ```
 *
 * @example NaN handling
 * ```typescript
 * isEqual(NaN, NaN); // true
 * ```
 */
export function isEqual(a: unknown, b: unknown): boolean {
  return equalValues(a, b, new Map());
}

const isObjectPrototypeOrNull = (proto: unknown): boolean =>
  proto === null || proto === Object.prototype;

/** Own enumerable string and symbol keys. */
const ownEnumerableKeys = (obj: object): PropertyKey[] =>
  Reflect.ownKeys(obj).filter((key) => Object.prototype.propertyIsEnumerable.call(obj, key));

function equalValues(a: unknown, b: unknown, stack: Map<object, Set<object>>): boolean {
  if (a === b) return true;

  // NaN equals NaN
  if (a !== a && b !== b) return true;

  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }

  const tag = objectToString(a);
  if (tag !== objectToString(b)) return false;

  const protoA = Object.getPrototypeOf(a);
  const protoB = Object.getPrototypeOf(b);
  if (protoA !== protoB && !(isObjectPrototypeOrNull(protoA) && isObjectPrototypeOrNull(protoB))) {
    return false;
  }

  // Circular references: a pair already being compared is assumed equal.
  let pending = stack.get(a);
  if (pending?.has(b)) return true;
  if (!pending) {
    pending = new Set();
    stack.set(a, pending);
  }
  pending.add(b);

  try {
    return equalObjects(a, b, tag, stack);
  } finally {
    pending.delete(b);
  }
}

function equalObjects(a: any, b: any, tag: string, stack: Map<object, Set<object>>): boolean {
  switch (tag) {
    case '[object Date]': {
      const timeA = a.getTime();
      const timeB = b.getTime();
      return timeA === timeB || (timeA !== timeA && timeB !== timeB);
    }
    case '[object RegExp]':
      return a.source === b.source && a.flags === b.flags;
    case '[object Number]':
    case '[object String]':
    case '[object Boolean]':
      return equalValues(a.valueOf(), b.valueOf(), stack);
    case '[object Map]':
      if (a.size !== b.size) return false;
      for (const [key, value] of a) {
        if (!b.has(key) || !equalValues(value, b.get(key), stack)) return false;
      }
      return true;
    case '[object Set]': {
      if (a.size !== b.size) return false;
      // Values of `b` that are not identical to a value of `a` must be matched deeply, one-to-one.
      const unmatched = [...b].filter((value) => !a.has(value));
      for (const value of a) {
        if (b.has(value)) continue;
        const index = unmatched.findIndex((candidate) => equalValues(value, candidate, stack));
        if (index === -1) return false;
        unmatched.splice(index, 1);
      }
      return true;
    }
    case '[object ArrayBuffer]':
      return equalBytes(new Uint8Array(a), new Uint8Array(b));
    case '[object DataView]':
      return equalBytes(
        new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
        new Uint8Array(b.buffer, b.byteOffset, b.byteLength)
      );
  }

  if (ArrayBuffer.isView(a)) {
    const viewA = a as unknown as ArrayLike<unknown>;
    const viewB = b as unknown as ArrayLike<unknown>;
    if (viewA.length !== viewB.length) return false;
    for (let i = 0; i < viewA.length; i++) {
      if (!equalValues(viewA[i], viewB[i], stack)) return false;
    }
    return true;
  }

  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!equalValues(a[i], b[i], stack)) return false;
    }
    return true;
  }

  if (tag === '[object Error]' && (a.name !== b.name || a.message !== b.message)) {
    return false;
  }

  const keysA = ownEnumerableKeys(a);
  const keysB = ownEnumerableKeys(b);
  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!hasOwn(b, key) || !equalValues(a[key], b[key], stack)) {
      return false;
    }
  }

  return true;
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Get differences between two objects.
 *
 * Compares two objects and returns a summary of changes.
 * Nested plain objects/arrays whose only differences are changed values are
 * reported as a nested map of changes; any other nested difference (added or
 * removed nested keys, array length changes, type changes) is reported as
 * `{ from, to }`.
 *
 * @param a - First object
 * @param b - Second object
 * @returns Diff result with changed, added, and removed properties
 *
 * @example Basic usage
 * ```typescript
 * diff({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 });
 * // { changed: { b: { from: 2, to: 3 } }, added: { c: 4 }, removed: {} }
 * ```
 *
 * @example Complex object
 * ```typescript
 * diff(
 *   { user: { name: 'Alice', age: 30 } },
 *   { user: { name: 'Alice', age: 31 }, role: 'admin' }
 * );
 * // { changed: { user: { age: { from: 30, to: 31 } } }, added: { role: 'admin' }, removed: {} }
 * ```
 *
 * @example Removed properties
 * ```typescript
 * diff({ a: 1, b: 2, c: 3 }, { a: 1 });
 * // { changed: {}, added: {}, removed: { b: 2, c: 3 } }
 * ```
 */
export function diff<T extends object, U extends object = Partial<T>>(a: T, b: U): DiffResult {
  const result: DiffResult = {
    changed: {},
    added: {},
    removed: {},
  };

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  const allKeys = Array.from(new Set([...keysA, ...keysB]));

  for (const key of allKeys) {
    const valueA = (a as any)[key];
    const valueB = (b as any)[key];

    const hasA = Object.prototype.hasOwnProperty.call(a, key);
    const hasB = Object.prototype.hasOwnProperty.call(b, key);

    if (!hasA && hasB) {
      assignOwn(result.added, key, valueB);
    } else if (hasA && !hasB) {
      assignOwn(result.removed, key, valueA);
    } else if (!isEqual(valueA, valueB)) {
      let nestedChanged: DiffChangeMap | undefined;
      if (isSameContainerKind(valueA, valueB)) {
        const nestedDiff = diff(valueA as object, valueB as object);
        // A nested map is only reported when it fully describes the change
        // (no nested additions/removals); otherwise report { from, to }.
        if (
          Object.keys(nestedDiff.added).length === 0 &&
          Object.keys(nestedDiff.removed).length === 0 &&
          Object.keys(nestedDiff.changed).length > 0
        ) {
          nestedChanged = nestedDiff.changed;
        }
      }
      assignOwn(result.changed, key, nestedChanged ?? { from: valueA, to: valueB });
    }
  }

  return result;
}

/** Both arrays, or both plain/class objects (not Dates, Maps, ...). */
const isSameContainerKind = (a: unknown, b: unknown): boolean =>
  (Array.isArray(a) && Array.isArray(b)) || (isMergeable(a) && isMergeable(b));
